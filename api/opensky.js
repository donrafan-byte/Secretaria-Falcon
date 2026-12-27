/**
 * Vercel Serverless Function & shared Express handler: /api/opensky
 * Multi-source live ADS-B aggregator over Venezuela, Falcón, Aruba, Curaçao, FIR Maiquetía & Southern Caribbean.
 *
 * Strategy:
 * 1) Checks 15-second in-memory cache first.
 * 2) Queries OpenSky Network (optional OPENSKY_USERNAME/OPENSKY_PASSWORD; public if omitted),
 *    api.adsb.lol (West/Maracaibo/Falcón + East/Curaçao/Caracas + North Caribbean), and
 *    opendata.adsb.fi (2 rate-limit-safe sectors spaced by 1.15s: West Zulia/Falcón/Colombia + North/East Caribe/ABC)
 *    with bounded AbortController timeouts.
 * 3) Merges & deduplicates all live aircraft by ICAO24, retaining the richest metadata.
 */

const OPENSKY_URL =
  'https://opensky-network.org/api/states/all?lamin=5.5&lomin=-76.0&lamax=18.0&lomax=-60.5';
const ADSB_FI_WEST_URL = 'https://opendata.adsb.fi/api/v2/lat/10.5/lon/-71.8/dist/250';
const ADSB_FI_CARIB_URL = 'https://opendata.adsb.fi/api/v2/lat/13.2/lon/-68.5/dist/250';
const ADSB_LOL_WEST_URL = 'https://api.adsb.lol/v2/lat/11.0/lon/-71.0/dist/250';
const ADSB_LOL_EAST_URL = 'https://api.adsb.lol/v2/lat/11.2/lon/-67.5/dist/250';

const CACHE_TTL_MS = 15_000;
const STALE_FALLBACK_MAX_MS = 180_000;
const OPENSKY_TIMEOUT_MS = 3_800;
const COMMUNITY_TIMEOUT_MS = 4_200;

const USER_AGENT = 'SSC-Falcon-AeroMar-Monitor/1.0 (https://sscfalcon.com)';

let memoryCache = {
  payload: null,
  fetchedAtMs: 0,
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeOpenSkyVector(raw) {
  if (!Array.isArray(raw) || raw.length < 11) return null;
  const icao24 = typeof raw[0] === 'string' ? raw[0].trim().toLowerCase().slice(0, 12) : '';
  const callsign = typeof raw[1] === 'string' ? raw[1].trim().slice(0, 16) : '';
  const originCountry = typeof raw[2] === 'string' ? raw[2].trim().slice(0, 64) : 'Desconocido';
  const lng = typeof raw[5] === 'number' && Number.isFinite(raw[5]) ? raw[5] : null;
  const lat = typeof raw[6] === 'number' && Number.isFinite(raw[6]) ? raw[6] : null;
  if (!icao24 || lat === null || lng === null) return null;
  if (lat < 5.0 || lat > 18.8 || lng < -76.5 || lng > -60.0) return null;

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
    feedSource: 'opensky',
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
  if (r.startsWith('C-')) return 'Canadá';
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
  if (h.startsWith('48')) return 'Países Bajos / Antillas';
  return 'Internacional (ADS-B)';
}

function sanitizeTar1090Aircraft(raw, feedSource) {
  if (!raw || typeof raw !== 'object') return null;
  const icao24 = typeof raw.hex === 'string' ? raw.hex.trim().toLowerCase().slice(0, 12) : '';
  const lat = typeof raw.lat === 'number' && Number.isFinite(raw.lat) ? raw.lat : null;
  const lng = typeof raw.lon === 'number' && Number.isFinite(raw.lon) ? raw.lon : null;
  if (!icao24 || lat === null || lng === null) return null;
  if (lat < 5.0 || lat > 18.8 || lng < -76.5 || lng > -60.0) return null;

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
    feedSource,
  };
}

async function queryOpenSkyNetwork() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPENSKY_TIMEOUT_MS);

  try {
    const baseHeaders = {
      'User-Agent': USER_AGENT,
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
        provider: 'opensky',
        authMode,
        httpStatus: upstream.status,
        reason:
          upstream.status === 429
            ? 'OpenSky HTTP 429 (límite de tasa)'
            : `OpenSky HTTP ${upstream.status}`,
        aircraft: [],
      };
    }

    const rawJson = await upstream.json();
    const rawStates = Array.isArray(rawJson?.states) ? rawJson.states : [];
    const aircraft = [];
    for (let i = 0; i < rawStates.length && aircraft.length < 240; i++) {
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
      provider: 'opensky',
      authMode: 'public',
      httpStatus: isAbort ? 504 : 502,
      reason: isAbort
        ? `OpenSky timeout (>${(OPENSKY_TIMEOUT_MS / 1000).toFixed(1)}s desde IP cloud)`
        : 'OpenSky sin respuesta de red',
      aircraft: [],
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function queryTar1090Feed(url, providerName) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), COMMUNITY_TIMEOUT_MS);

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return {
        ok: false,
        provider: providerName,
        httpStatus: upstream.status,
        reason: `${providerName} HTTP ${upstream.status}`,
        aircraft: [],
      };
    }

    const rawJson = await upstream.json();
    const rawList = Array.isArray(rawJson?.aircraft)
      ? rawJson.aircraft
      : Array.isArray(rawJson?.ac)
        ? rawJson.ac
        : [];
    const aircraft = [];
    for (let i = 0; i < rawList.length && aircraft.length < 240; i++) {
      const parsed = sanitizeTar1090Aircraft(rawList[i], providerName);
      if (parsed) aircraft.push(parsed);
    }

    return {
      ok: true,
      provider: providerName,
      openskyTime:
        typeof rawJson?.now === 'number'
          ? Math.floor(rawJson.now > 1e12 ? rawJson.now / 1000 : rawJson.now)
          : Math.floor(Date.now() / 1000),
      aircraft,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(err.message));
    return {
      ok: false,
      provider: providerName,
      httpStatus: isAbort ? 504 : 502,
      reason: isAbort ? `${providerName} timeout` : `${providerName} error de red`,
      aircraft: [],
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

// Query 2 staggered sectors on adsb.fi (respecting its 1 req/sec rate limit) to cover Zulia/Colombia/Falcón + Caribbean/ABC
async function queryAdsbFiMultiSector() {
  const west = await queryTar1090Feed(ADSB_FI_WEST_URL, 'adsb.fi');
  await sleep(1_150);
  const carib = await queryTar1090Feed(ADSB_FI_CARIB_URL, 'adsb.fi');
  const merged = mergeAircraftVectors([west.aircraft, carib.aircraft]);
  return {
    ok: west.ok || carib.ok,
    provider: 'adsb.fi',
    openskyTime: west.openskyTime || carib.openskyTime,
    reason: !west.ok && !carib.ok ? west.reason || carib.reason : undefined,
    aircraft: merged,
  };
}

function mergeAircraftVectors(lists) {
  const byHex = new Map();
  for (const list of lists) {
    for (const item of list) {
      const existing = byHex.get(item.icao24);
      if (!existing) {
        byHex.set(item.icao24, item);
        continue;
      }
      const merged = {
        ...existing,
        callsign:
          existing.callsign && existing.callsign !== existing.icao24.toUpperCase()
            ? existing.callsign
            : item.callsign,
        registration: existing.registration || item.registration,
        aircraftType: existing.aircraftType || item.aircraftType,
        modelDescription: existing.modelDescription || item.modelDescription,
        originCountry:
          existing.originCountry && existing.originCountry !== 'Internacional (ADS-B)'
            ? existing.originCountry
            : item.originCountry,
        squawk: existing.squawk || item.squawk,
        altitudeFt: existing.altitudeFt || item.altitudeFt,
        altitudeM: existing.altitudeM || item.altitudeM,
        speedKts: existing.speedKts || item.speedKts,
        speedKmh: existing.speedKmh || item.speedKmh,
        headingDeg: existing.headingDeg || item.headingDeg,
        feedSource:
          existing.feedSource === item.feedSource
            ? existing.feedSource
            : `${existing.feedSource}+${item.feedSource}`,
      };
      byHex.set(item.icao24, merged);
    }
  }
  return Array.from(byHex.values()).slice(0, 280);
}

export async function fetchOpenSkyProxyData() {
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

  // Query all free open ADS-B feeds in parallel (adsb.fi runs 2 rate-limit-safe sectors while OpenSky & adsb.lol run alongside)
  const [openSkyRes, adsbFiRes, adsbLolWestRes, adsbLolEastRes] = await Promise.all([
    queryOpenSkyNetwork(),
    queryAdsbFiMultiSector(),
    queryTar1090Feed(ADSB_LOL_WEST_URL, 'adsb.lol'),
    queryTar1090Feed(ADSB_LOL_EAST_URL, 'adsb.lol'),
  ]);

  const adsbLolMerged = mergeAircraftVectors([adsbLolWestRes.aircraft, adsbLolEastRes.aircraft]);
  const adsbLolOk = adsbLolWestRes.ok || adsbLolEastRes.ok;

  const providerBreakdown = {
    opensky: {
      ok: openSkyRes.ok,
      count: openSkyRes.aircraft.length,
      detail: openSkyRes.ok ? `${openSkyRes.aircraft.length} aeronaves` : openSkyRes.reason,
    },
    'adsb.fi': {
      ok: adsbFiRes.ok,
      count: adsbFiRes.aircraft.length,
      detail: adsbFiRes.ok ? `${adsbFiRes.aircraft.length} aeronaves` : adsbFiRes.reason,
    },
    'adsb.lol': {
      ok: adsbLolOk,
      count: adsbLolMerged.length,
      detail: adsbLolOk
        ? `${adsbLolMerged.length} aeronaves`
        : adsbLolWestRes.reason || adsbLolEastRes.reason,
    },
  };

  const anyOk = openSkyRes.ok || adsbFiRes.ok || adsbLolOk;

  if (anyOk) {
    const mergedAircraft = mergeAircraftVectors([
      adsbFiRes.aircraft,
      adsbLolMerged,
      openSkyRes.aircraft,
    ]);

    // Sort closest to Falcón (11.4, -69.7) first so nearest regional flights appear at top of track list
    mergedAircraft.sort((a, b) => {
      const da = Math.hypot(a.lat - 11.4, a.lng + 69.7);
      const db = Math.hypot(b.lat - 11.4, b.lng + 69.7);
      return da - db;
    });

    const activeProviders = [];
    if (openSkyRes.ok) activeProviders.push('OpenSky');
    if (adsbFiRes.ok) activeProviders.push('adsb.fi');
    if (adsbLolOk) activeProviders.push('adsb.lol');

    const primaryProvider = openSkyRes.ok
      ? activeProviders.length > 1
        ? 'multi_adsb'
        : 'opensky'
      : activeProviders.length > 1
        ? 'multi_adsb'
        : adsbFiRes.ok
          ? 'adsb.fi'
          : 'adsb.lol';

    const warning = !openSkyRes.ok
      ? `${openSkyRes.reason}. Agregación ADS-B en vivo activa vía ${activeProviders.join(' + ')}.`
      : null;

    const payload = {
      ok: true,
      source: `proxy:/api/opensky (${activeProviders.join('+')})`,
      provider: primaryProvider,
      activeProviders,
      providerBreakdown,
      authMode: openSkyRes.authMode || 'public',
      openskyTime:
        openSkyRes.openskyTime ||
        adsbFiRes.openskyTime ||
        adsbLolWestRes.openskyTime ||
        Math.floor(now / 1000),
      fetchedAt: new Date(now).toISOString(),
      bbox: { lamin: 5.5, lomin: -76.0, lamax: 18.0, lomax: -60.5 },
      count: mergedAircraft.length,
      aircraft: mergedAircraft,
      warning,
    };
    memoryCache = { payload, fetchedAtMs: now };
    return {
      status: 200,
      body: { ...payload, cached: false, stale: false, cacheAgeMs: 0 },
    };
  }

  if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
    return {
      status: 200,
      body: {
        ...memoryCache.payload,
        cached: true,
        stale: true,
        providerBreakdown,
        warning: `Sin respuesta temporal de redes ADS-B (${openSkyRes.reason} / ${adsbFiRes.reason}). Mostrando última caché válida.`,
      },
    };
  }

  return {
    status: openSkyRes.httpStatus || 504,
    body: {
      ok: false,
      authMode: openSkyRes.authMode || 'public',
      errorType: openSkyRes.httpStatus === 429 ? 'rate_limit' : 'timeout',
      httpStatus: openSkyRes.httpStatus || 504,
      providerBreakdown,
      message: `${openSkyRes.reason}; adsb.fi (${adsbFiRes.reason}); adsb.lol (${adsbLolWestRes.reason || 'sin respuesta'}).`,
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
