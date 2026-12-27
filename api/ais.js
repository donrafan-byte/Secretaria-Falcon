/**
 * Vercel Serverless Function & shared Express handler: /api/ais
 * Proxies real-time maritime AIS vessel positions over Falcón, Paraguaná, Aruba, Curaçao,
 * Golfo de Venezuela, and Lago de Maracaibo from Open Waters AIS (https://ais.openwaters.io/v1/vessels).
 *
 * - Free public access by default (no API key required; optional server-side OPENWATERS_API_KEY
 *   can be added in Vercel to raise rate limits without exposing secrets to the browser).
 * - 30-second in-memory cache + 6-second AbortController timeout + strict GeoJSON sanitization.
 */

// OpenWaters bbox order: minLat,minLon,maxLat,maxLon
const OPENWATERS_URL =
  'https://ais.openwaters.io/v1/vessels?bbox=8.5,-72.5,13.6,-67.2';

const CACHE_TTL_MS = 30_000;
const STALE_FALLBACK_MAX_MS = 300_000;
const UPSTREAM_TIMEOUT_MS = 6_000;
const USER_AGENT = 'SSC-Falcon-AeroMar-Monitor/1.0 (https://sscfalcon.com)';

let memoryCache = {
  payload: null,
  fetchedAtMs: 0,
};

const NAV_STATUS_LABELS = {
  0: 'Navegando a motor',
  1: 'Fondeado',
  2: 'Sin gobierno',
  3: 'Maniobra restringida',
  4: 'Restringido por calado',
  5: 'Atracado en muelle',
  6: 'Varado',
  7: 'En faena de pesca',
  8: 'Navegando a vela',
  15: 'En operación AIS',
};

const FLAG_NAMES = {
  VE: 'Venezuela',
  AW: 'Aruba',
  CW: 'Curazao',
  NL: 'Países Bajos',
  PA: 'Panamá',
  CO: 'Colombia',
  US: 'Estados Unidos',
  BS: 'Bahamas',
  LR: 'Liberia',
  MH: 'Islas Marshall',
  MT: 'Malta',
  SG: 'Singapur',
  CY: 'Chipre',
  AG: 'Antigua y Barbuda',
  VC: 'San Vicente',
  BB: 'Barbados',
  KY: 'Islas Caimán',
  VG: 'Islas Vírgenes Brit.',
  CA: 'Canadá',
  GB: 'Reino Unido',
  FR: 'Francia',
  ES: 'España',
  NO: 'Noruega',
  DK: 'Dinamarca',
  CH: 'Suiza',
  GM: 'Gambia',
  KN: 'San Cristóbal y Nieves',
  BZ: 'Belice',
  HN: 'Honduras',
  TT: 'Trinidad y Tobago',
};

function sanitizeVesselFeature(feature) {
  if (!feature || typeof feature !== 'object') return null;
  const coords = feature.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = typeof coords[0] === 'number' && Number.isFinite(coords[0]) ? coords[0] : null;
  const lat = typeof coords[1] === 'number' && Number.isFinite(coords[1]) ? coords[1] : null;
  if (lat === null || lng === null) return null;
  if (lat < 8.0 || lat > 14.2 || lng < -73.0 || lng > -66.5) return null;

  const p = feature.properties && typeof feature.properties === 'object' ? feature.properties : {};
  const mmsiNum = typeof p.mmsi === 'number' && Number.isFinite(p.mmsi) ? Math.trunc(p.mmsi) : null;
  const mmsi = mmsiNum ? String(mmsiNum) : String(feature.id ?? '').replace(/[^0-9]/g, '').slice(0, 12);
  if (!mmsi) return null;

  const nameRaw = typeof p.name === 'string' ? p.name.trim().slice(0, 48) : '';
  const callsignRaw = typeof p.callsign === 'string' ? p.callsign.trim().slice(0, 16) : '';
  const name = nameRaw || callsignRaw || `MMSI ${mmsi}`;
  const flagCode = typeof p.flag === 'string' ? p.flag.trim().toUpperCase().slice(0, 4) : '';
  const flagName = FLAG_NAMES[flagCode] || flagCode || 'Internacional (AIS)';

  const aisType = typeof p.type === 'number' && Number.isFinite(p.type) ? Math.trunc(p.type) : 0;
  const sog = typeof p.sog === 'number' && Number.isFinite(p.sog) ? Math.max(0, Number(p.sog.toFixed(1))) : 0;
  const cogRaw =
    typeof p.heading === 'number' && Number.isFinite(p.heading) && p.heading >= 0 && p.heading <= 360
      ? p.heading
      : typeof p.cog === 'number' && Number.isFinite(p.cog)
        ? p.cog
        : 0;
  const headingDeg = Math.round(((cogRaw % 360) + 360) % 360);

  const draught =
    typeof p.draught === 'number' && Number.isFinite(p.draught) && p.draught > 0
      ? Number(p.draught.toFixed(1))
      : null;
  const lengthM =
    typeof p.length === 'number' && Number.isFinite(p.length) && p.length > 0
      ? Math.round(p.length)
      : null;
  const beamM =
    typeof p.beam === 'number' && Number.isFinite(p.beam) && p.beam > 0
      ? Math.round(p.beam)
      : null;
  const imo =
    typeof p.imo === 'number' && Number.isFinite(p.imo) && p.imo > 0 ? String(Math.trunc(p.imo)) : '';
  const destination =
    typeof p.destination === 'string' ? p.destination.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
  const navStatusCode =
    typeof p.nav_status === 'number' && Number.isFinite(p.nav_status) ? Math.trunc(p.nav_status) : 15;
  const navStatus = NAV_STATUS_LABELS[navStatusCode] || (sog > 0.5 ? 'En navegación' : 'Estacionario / Fondeado');
  const seenIso = typeof p.seen === 'string' ? p.seen.trim().slice(0, 32) : '';
  const station = typeof p.source === 'string' ? p.source.trim().slice(0, 24) : 'openwaters';

  return {
    mmsi,
    imo,
    name,
    callsign: callsignRaw || mmsi,
    flagCode,
    flagName,
    aisType,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    speedKts: Math.round(sog),
    sog,
    headingDeg,
    draught,
    lengthM,
    beamM,
    destination,
    navStatus,
    seenIso,
    station,
  };
}

export async function fetchAisProxyData() {
  const now = Date.now();

  if (memoryCache.payload && now - memoryCache.fetchedAtMs < CACHE_TTL_MS) {
    return {
      status: 200,
      body: {
        ...memoryCache.payload,
        cached: true,
        stale: false,
        cacheAgeMs: now - memoryCache.fetchedAtMs,
      },
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const headers = {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    };
    const env = typeof process !== 'undefined' && process.env ? process.env : {};
    const apiKey = typeof env.OPENWATERS_API_KEY === 'string' ? env.OPENWATERS_API_KEY.trim() : '';
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const upstream = await fetch(OPENWATERS_URL, {
      method: 'GET',
      redirect: 'error',
      headers,
      signal: controller.signal,
    });

    if (!upstream.ok) {
      if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
        return {
          status: 200,
          body: {
            ...memoryCache.payload,
            cached: true,
            stale: true,
            warning: `OpenWaters AIS devolvió HTTP ${upstream.status}. Mostrando última caché válida.`,
          },
        };
      }
      return {
        status: upstream.status === 429 ? 429 : 502,
        body: {
          ok: false,
          provider: 'openwaters',
          httpStatus: upstream.status,
          message: `OpenWaters AIS HTTP ${upstream.status}`,
          fetchedAt: new Date(now).toISOString(),
        },
      };
    }

    const rawJson = await upstream.json();
    const rawFeatures = Array.isArray(rawJson?.features) ? rawJson.features : [];
    const vessels = [];
    for (let i = 0; i < rawFeatures.length && vessels.length < 220; i++) {
      const parsed = sanitizeVesselFeature(rawFeatures[i]);
      if (parsed) vessels.push(parsed);
    }

    // Sort moving vessels first, then most recently seen
    vessels.sort((a, b) => {
      if ((b.sog > 0.5 ? 1 : 0) !== (a.sog > 0.5 ? 1 : 0)) {
        return (b.sog > 0.5 ? 1 : 0) - (a.sog > 0.5 ? 1 : 0);
      }
      return (b.seenIso || '').localeCompare(a.seenIso || '');
    });

    const payload = {
      ok: true,
      source: 'proxy:/api/ais (openwaters)',
      provider: 'openwaters',
      authMode: apiKey ? 'authenticated' : 'public',
      fetchedAt: new Date(now).toISOString(),
      bbox: { lamin: 8.5, lomin: -72.5, lamax: 13.6, lomax: -67.2 },
      count: vessels.length,
      vessels,
      warning: null,
    };

    memoryCache = { payload, fetchedAtMs: now };
    return {
      status: 200,
      body: { ...payload, cached: false, stale: false, cacheAgeMs: 0 },
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(err.message));

    if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
      return {
        status: 200,
        body: {
          ...memoryCache.payload,
          cached: true,
          stale: true,
          warning: isAbort
            ? 'Timeout consultando OpenWaters AIS. Mostrando última caché válida.'
            : 'Error temporal consultando OpenWaters AIS. Mostrando última caché válida.',
        },
      };
    }

    return {
      status: isAbort ? 504 : 502,
      body: {
        ok: false,
        provider: 'openwaters',
        httpStatus: isAbort ? 504 : 502,
        message: isAbort
          ? `Timeout (>${UPSTREAM_TIMEOUT_MS / 1000}s) consultando OpenWaters AIS`
          : 'Error de red consultando OpenWaters AIS',
        fetchedAt: new Date(now).toISOString(),
      },
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end();
    return;
  }

  const result = await fetchAisProxyData();
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (result.status === 200 && result.body?.ok && !result.body?.stale) {
    res.setHeader('Cache-Control', 'public, s-maxage=30, max-age=0, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(JSON.stringify(result.body));
}
