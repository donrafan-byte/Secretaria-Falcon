/**
 * Vercel Serverless Function & shared Express handler: /api/opensky
 * Proxies live ADS-B aircraft telemetry over Venezuela / Falcón / FIR Maiquetía & Caribbean.
 *
 * Strategy:
 * 1) Checks 15-second in-memory cache first.
 * 2) Queries OpenSky Network (optional OPENSKY_USERNAME/OPENSKY_PASSWORD; public if omitted)
 *    with a bounded timeout.
 * 3) If OpenSky times out, throttles (429), or fails (5xx/datacenter block), transparently falls back
 *    to the open real-time ADS-B community feed (opendata.adsb.fi · 250 NM radius over Falcón/Caribe)
 *    so live aircraft keep updating without interruption.
 */

const OPENSKY_URL =
  'https://opensky-network.org/api/states/all?lamin=0.6&lomin=-73.5&lamax=12.8&lomax=-59.5';
const ADSB_FI_URL = 'https://opendata.adsb.fi/api/v2/lat/11.2/lon/-70.0/dist/250';

const CACHE_TTL_MS = 15_000;
const STALE_FALLBACK_MAX_MS = 180_000;
const OPENSKY_TIMEOUT_MS = 4_000;
const ADSB_FI_TIMEOUT_MS = 4_500;

let memoryCache = {
  payload: null,
  fetchedAtMs: 0,
};

function sanitizeOpenSkyVector(raw) {
  if (!Array.isArray(raw) || raw.length < 11) return null;
  const icao24 = typeof raw[0] === 'string' ? raw[0].trim().toLowerCase().slice(0, 12) : '';
  const callsign = typeof raw[1] === 'string' ? raw[1].trim().slice(0, 16) : '';
  const originCountry = typeof raw[2] === 'string' ? raw[2].trim().slice(0, 64) : 'Desconocido';
  const lng = typeof raw[5] === 'number' && Number.isFinite(raw[5]) ? raw[5] : null;
  const lat = typeof raw[6] === 'number' && Number.isFinite(raw[6]) ? raw[6] : null;
  if (!icao24 || lat === null || lng === null) return null;
  if (lat < 0.4 || lat > 15.5 || lng < -76.0 || lng > -58.0) return null;

  const baroAltitudeM =
    typeof raw[7] === 'number' && Number.isFinite(raw[7]) ? Math.round(raw[7]) : null;
  const onGround = Boolean(raw[8]);
  const velocityMs =
    typeof raw[9] === 'number' && Number.isFinite(raw[9]) ? Number(raw[9].toFixed(1)) : null;
  const headingDeg =
    typeof raw[10] === 'number' && Number.isFinite(raw[10])
      ? Math.round(((raw[10] % 360) + 360) % 360)
      : 0;
  const verticalRateMs =
    typeof raw[11] === 'number' && Number.isFinite(raw[11]) ? Number(raw[11].toFixed(1)) : 0;
  const geoAltitudeM =
    typeof raw[13] === 'number' && Number.isFinite(raw[13]) ? Math.round(raw[13]) : baroAltitudeM;
  const squawk = typeof raw[14] === 'string' ? raw[14].trim().slice(0, 8) : '';

  const altM = geoAltitudeM ?? baroAltitudeM ?? 0;

  return {
    icao24,
    callsign: callsign || icao24.toUpperCase(),
    registration: '',
    aircraftType: '',
    modelDescription: '',
    originCountry,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    altitudeM: altM,
    altitudeFt: Math.round(altM * 3.28084),
    speedKts: velocityMs !== null ? Math.round(velocityMs * 1.94384) : 0,
    speedKmh: velocityMs !== null ? Math.round(velocityMs * 3.6) : 0,
    headingDeg,
    verticalRateMs,
    onGround,
    squawk,
  };
}

function inferCountryFromRegistration(reg, hex) {
  const r = (reg || '').toUpperCase();
  if (r.startsWith('YV')) return 'Venezuela';
  if (r.startsWith('HK') || r.startsWith('HJ')) return 'Colombia';
  if (r.startsWith('HP')) return 'Panamá';
  if (r.startsWith('P4')) return 'Aruba';
  if (r.startsWith('PJ')) return 'Curazao / Antillas';
  if (r.startsWith('N')) return 'Estados Unidos';
  if (r.startsWith('CC')) return 'Chile';
  if (r.startsWith('PP') || r.startsWith('PR') || r.startsWith('PT') || r.startsWith('PS')) {
    return 'Brasil';
  }
  if (r.startsWith('XA') || r.startsWith('XB') || r.startsWith('XC')) return 'México';
  if (r.startsWith('HI')) return 'Rep. Dominicana';
  if (r.startsWith('HC')) return 'Ecuador';
  if (r.startsWith('OB')) return 'Perú';
  if (r.startsWith('9Y')) return 'Trinidad y Tobago';
  if (r.startsWith('EC')) return 'España';
  if (r.startsWith('F-')) return 'Francia';
  if (r.startsWith('PH')) return 'Países Bajos';
  const h = (hex || '').toLowerCase();
  if (h.startsWith('0d')) return 'Venezuela';
  if (h.startsWith('0a')) return 'Colombia';
  if (h.startsWith('0c2')) return 'Panamá';
  return 'Internacional (ADS-B)';
}

function sanitizeAdsbFiAircraft(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const icao24 = typeof raw.hex === 'string' ? raw.hex.trim().toLowerCase().slice(0, 12) : '';
  const lat = typeof raw.lat === 'number' && Number.isFinite(raw.lat) ? raw.lat : null;
  const lng = typeof raw.lon === 'number' && Number.isFinite(raw.lon) ? raw.lon : null;
  if (!icao24 || lat === null || lng === null) return null;

  const registration = typeof raw.r === 'string' ? raw.r.trim().slice(0, 16) : '';
  const callsign =
    (typeof raw.flight === 'string' ? raw.flight.trim().slice(0, 16) : '') ||
    registration ||
    icao24.toUpperCase();
  const aircraftType = typeof raw.t === 'string' ? raw.t.trim().slice(0, 16) : '';
  const modelDescription = typeof raw.desc === 'string' ? raw.desc.trim().slice(0, 80) : '';

  const onGround = raw.alt_baro === 'ground';
  const altFtRaw =
    typeof raw.alt_baro === 'number' && Number.isFinite(raw.alt_baro)
      ? raw.alt_baro
      : typeof raw.alt_geom === 'number' && Number.isFinite(raw.alt_geom)
        ? raw.alt_geom
        : 0;
  const altitudeFt = onGround ? 0 : Math.max(0, Math.round(altFtRaw));
  const altitudeM = Math.round(altitudeFt * 0.3048);

  const speedKts =
    typeof raw.gs === 'number' && Number.isFinite(raw.gs) ? Math.max(0, Math.round(raw.gs)) : 0;
  const speedKmh = Math.round(speedKts * 1.852);

  const rawTrack =
    typeof raw.track === 'number' && Number.isFinite(raw.track)
      ? raw.track
      : typeof raw.true_heading === 'number' && Number.isFinite(raw.true_heading)
        ? raw.true_heading
        : 0;
  const headingDeg = Math.round(((rawTrack % 360) + 360) % 360);

  const baroRateFpm =
    typeof raw.baro_rate === 'number' && Number.isFinite(raw.baro_rate) ? raw.baro_rate : 0;
  const verticalRateMs = Number((baroRateFpm / 196.85).toFixed(1));
  const squawk = typeof raw.squawk === 'string' ? raw.squawk.trim().slice(0, 8) : '';

  return {
    icao24,
    callsign,
    registration,
    aircraftType,
    modelDescription,
    originCountry: inferCountryFromRegistration(registration, icao24),
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    altitudeM,
    altitudeFt,
    speedKts,
    speedKmh,
    headingDeg,
    verticalRateMs,
    onGround,
    squawk,
  };
}

async function queryOpenSkyNetwork() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPENSKY_TIMEOUT_MS);

  try {
    const baseHeaders = {
      'User-Agent': 'SSC-Falcon-AeroMar-Monitor/1.0 (https://sscfalcon.com)',
      Accept: 'application/json',
    };

    const env = typeof process !== 'undefined' && process.env ? process.env : {};
    const user = typeof env.OPENSKY_USERNAME === 'string' ? env.OPENSKY_USERNAME.trim() : '';
    const pass = typeof env.OPENSKY_PASSWORD === 'string' ? env.OPENSKY_PASSWORD.trim() : '';
    const hasCredentials = Boolean(user && pass);
    let authMode = 'public';

    const requestHeaders = { ...baseHeaders };
    if (hasCredentials) {
      const encoded = Buffer.from(`${user}:${pass}`, 'utf8').toString('base64');
      requestHeaders.Authorization = `Basic ${encoded}`;
      authMode = 'authenticated';
    }

    let upstream = await fetch(OPENSKY_URL, {
      method: 'GET',
      redirect: 'error',
      headers: requestHeaders,
      signal: controller.signal,
    });

    // If optional credentials are rejected (401/403), retry publicly without auth
    if (hasCredentials && (upstream.status === 401 || upstream.status === 403)) {
      authMode = 'public';
      upstream = await fetch(OPENSKY_URL, {
        method: 'GET',
        redirect: 'error',
        headers: baseHeaders,
        signal: controller.signal,
      });
    }

    if (!upstream.ok) {
      return {
        ok: false,
        authMode,
        httpStatus: upstream.status,
        reason:
          upstream.status === 429
            ? 'OpenSky HTTP 429 (límite de tasa alcanzado)'
            : `OpenSky HTTP ${upstream.status}`,
      };
    }

    const rawJson = await upstream.json();
    const rawStates = Array.isArray(rawJson?.states) ? rawJson.states : [];
    const aircraft = [];
    for (let i = 0; i < rawStates.length && aircraft.length < 180; i++) {
      const parsed = sanitizeOpenSkyVector(rawStates[i]);
      if (parsed) aircraft.push(parsed);
    }

    return {
      ok: true,
      provider: 'opensky',
      authMode,
      openskyTime: typeof rawJson?.time === 'number' ? rawJson.time : Math.floor(Date.now() / 1000),
      aircraft,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(err.message));
    return {
      ok: false,
      authMode: 'public',
      httpStatus: isAbort ? 504 : 502,
      reason: isAbort
        ? `OpenSky timeout (>${OPENSKY_TIMEOUT_MS / 1000}s)`
        : 'Error de red consultando OpenSky',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function queryAdsbFiFallback() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), ADSB_FI_TIMEOUT_MS);

  try {
    const upstream = await fetch(ADSB_FI_URL, {
      method: 'GET',
      redirect: 'error',
      headers: {
        'User-Agent': 'SSC-Falcon-AeroMar-Monitor/1.0 (https://sscfalcon.com)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return {
        ok: false,
        httpStatus: upstream.status,
        reason: `adsb.fi HTTP ${upstream.status}`,
      };
    }

    const rawJson = await upstream.json();
    const rawList = Array.isArray(rawJson?.aircraft) ? rawJson.aircraft : [];
    const aircraft = [];
    for (let i = 0; i < rawList.length && aircraft.length < 180; i++) {
      const parsed = sanitizeAdsbFiAircraft(rawList[i]);
      if (parsed) aircraft.push(parsed);
    }

    return {
      ok: true,
      provider: 'adsb.fi',
      authMode: 'public',
      openskyTime: typeof rawJson?.now === 'number' ? Math.floor(rawJson.now) : Math.floor(Date.now() / 1000),
      aircraft,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(err.message));
    return {
      ok: false,
      httpStatus: isAbort ? 504 : 502,
      reason: isAbort ? 'adsb.fi timeout' : 'Error de red consultando adsb.fi',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchOpenSkyProxyData() {
  const now = Date.now();

  // 15-second fresh memory cache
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

  // Primary: OpenSky Network (public or optional credentials)
  const openSkyRes = await queryOpenSkyNetwork();
  if (openSkyRes.ok) {
    const payload = {
      ok: true,
      source: 'proxy:/api/opensky',
      provider: 'opensky',
      authMode: openSkyRes.authMode,
      openskyTime: openSkyRes.openskyTime,
      fetchedAt: new Date(now).toISOString(),
      bbox: { lamin: 0.6, lomin: -73.5, lamax: 12.8, lomax: -59.5 },
      count: openSkyRes.aircraft.length,
      aircraft: openSkyRes.aircraft,
      warning: null,
    };
    memoryCache = { payload, fetchedAtMs: now };
    return {
      status: 200,
      body: { ...payload, cached: false, stale: false, cacheAgeMs: 0 },
    };
  }

  // Secondary real-time ADS-B fallback: opendata.adsb.fi (works reliably on cloud/Vercel IPs)
  const adsbFiRes = await queryAdsbFiFallback();
  if (adsbFiRes.ok) {
    const payload = {
      ok: true,
      source: 'proxy:/api/opensky (adsb.fi)',
      provider: 'adsb.fi',
      authMode: 'public',
      openskyTime: adsbFiRes.openskyTime,
      fetchedAt: new Date(now).toISOString(),
      bbox: { lamin: 7.0, lomin: -74.5, lamax: 15.5, lomax: -65.5 },
      count: adsbFiRes.aircraft.length,
      aircraft: adsbFiRes.aircraft,
      warning: `${openSkyRes.reason} — enlace ADS-B en vivo activo automáticamente vía red abierta adsb.fi.`,
    };
    memoryCache = { payload, fetchedAtMs: now };
    return {
      status: 200,
      body: { ...payload, cached: false, stale: false, cacheAgeMs: 0 },
    };
  }

  // Stale cache grace fallback if both upstreams fail temporarily
  if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
    return {
      status: 200,
      body: {
        ...memoryCache.payload,
        cached: true,
        stale: true,
        warning: `${openSkyRes.reason} / ${adsbFiRes.reason}. Mostrando última caché válida.`,
      },
    };
  }

  return {
    status: openSkyRes.httpStatus || 504,
    body: {
      ok: false,
      authMode: openSkyRes.authMode,
      errorType: openSkyRes.httpStatus === 429 ? 'rate_limit' : 'timeout',
      httpStatus: openSkyRes.httpStatus || 504,
      message: `${openSkyRes.reason}; respaldo ADS-B (${adsbFiRes.reason}) tampoco respondió.`,
      fetchedAt: new Date(now).toISOString(),
    },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end();
    return;
  }

  const result = await fetchOpenSkyProxyData();
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (result.status === 200 && result.body?.ok && !result.body?.stale) {
    res.setHeader('Cache-Control', 'public, s-maxage=15, max-age=0, must-revalidate');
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
