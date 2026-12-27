/**
 * Vercel Serverless Function & shared Express handler: /api/opensky
 * Proxies live ADS-B aircraft state vectors over Venezuela / FIR Maiquetía & Caribbean
 * with 15-second in-memory cache, 8-second AbortController timeout, and HTTP 429/5xx handling.
 */

const OPENSKY_URL =
  'https://opensky-network.org/api/states/all?lamin=0.6&lomin=-73.5&lamax=12.8&lomax=-59.5';
const CACHE_TTL_MS = 15_000;
const STALE_FALLBACK_MAX_MS = 180_000;
const REQUEST_TIMEOUT_MS = 8_000;

let memoryCache = {
  payload: null,
  fetchedAtMs: 0,
};

function sanitizeStateVector(raw) {
  if (!Array.isArray(raw) || raw.length < 11) return null;
  const icao24 = typeof raw[0] === 'string' ? raw[0].trim().toLowerCase().slice(0, 12) : '';
  const callsign = typeof raw[1] === 'string' ? raw[1].trim().slice(0, 16) : '';
  const originCountry = typeof raw[2] === 'string' ? raw[2].trim().slice(0, 64) : 'Desconocido';
  const lng = typeof raw[5] === 'number' && Number.isFinite(raw[5]) ? raw[5] : null;
  const lat = typeof raw[6] === 'number' && Number.isFinite(raw[6]) ? raw[6] : null;
  if (!icao24 || lat === null || lng === null) return null;
  if (lat < 0.4 || lat > 13.2 || lng < -74.0 || lng > -59.0) return null;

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

  return {
    icao24,
    callsign: callsign || icao24.toUpperCase(),
    originCountry,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    altitudeM: geoAltitudeM ?? baroAltitudeM ?? 0,
    altitudeFt: Math.round(((geoAltitudeM ?? baroAltitudeM ?? 0) * 3.28084)),
    speedKts: velocityMs !== null ? Math.round(velocityMs * 1.94384) : 0,
    speedKmh: velocityMs !== null ? Math.round(velocityMs * 3.6) : 0,
    headingDeg,
    verticalRateMs,
    onGround,
    squawk,
  };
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

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const baseHeaders = {
      'User-Agent': 'SSC-Falcon-AeroMar-Monitor/1.0 (https://sscfalcon.com)',
      Accept: 'application/json',
    };

    // Optional server-side OpenSky credentials (never exposed to client).
    // If omitted or empty, OpenSky is queried publicly without authentication.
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

    if (upstream.status === 429) {
      const retryAfter = upstream.headers.get('retry-after') || '60';
      if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
        return {
          status: 200,
          body: {
            ...memoryCache.payload,
            cached: true,
            stale: true,
            upstreamStatus: 429,
            warning: `OpenSky limitó temporalmente la tasa de consultas (HTTP 429 · reintentar en ${retryAfter}s). Mostrando última caché válida.`,
          },
        };
      }
      return {
        status: 429,
        body: {
          ok: false,
          authMode,
          errorType: 'rate_limit',
          httpStatus: 429,
          retryAfterSec: Number.parseInt(retryAfter, 10) || 60,
          message: `OpenSky Network devolvió HTTP 429 (límite de solicitudes alcanzado). Reintente en ${retryAfter}s.`,
          fetchedAt: new Date(now).toISOString(),
        },
      };
    }

    if (upstream.status >= 500) {
      if (memoryCache.payload && now - memoryCache.fetchedAtMs <= STALE_FALLBACK_MAX_MS) {
        return {
          status: 200,
          body: {
            ...memoryCache.payload,
            cached: true,
            stale: true,
            upstreamStatus: upstream.status,
            warning: `OpenSky presentó indisponibilidad temporal (HTTP ${upstream.status}). Mostrando última caché válida.`,
          },
        };
      }
      return {
        status: 502,
        body: {
          ok: false,
          authMode,
          errorType: 'upstream_5xx',
          httpStatus: upstream.status,
          message: `Servidor OpenSky Network no disponible temporalmente (HTTP ${upstream.status}).`,
          fetchedAt: new Date(now).toISOString(),
        },
      };
    }

    if (!upstream.ok) {
      return {
        status: upstream.status,
        body: {
          ok: false,
          authMode,
          errorType: 'http_error',
          httpStatus: upstream.status,
          message: `Respuesta HTTP ${upstream.status} desde OpenSky Network.`,
          fetchedAt: new Date(now).toISOString(),
        },
      };
    }

    const rawJson = await upstream.json();
    const rawStates = Array.isArray(rawJson?.states) ? rawJson.states : [];
    const aircraft = [];
    for (let i = 0; i < rawStates.length && aircraft.length < 180; i++) {
      const parsed = sanitizeStateVector(rawStates[i]);
      if (parsed) aircraft.push(parsed);
    }

    const payload = {
      ok: true,
      source: 'proxy:/api/opensky',
      authMode,
      openskyTime: typeof rawJson?.time === 'number' ? rawJson.time : Math.floor(now / 1000),
      fetchedAt: new Date(now).toISOString(),
      bbox: { lamin: 0.6, lomin: -73.5, lamax: 12.8, lomax: -59.5 },
      count: aircraft.length,
      aircraft,
    };

    memoryCache = {
      payload,
      fetchedAtMs: now,
    };

    return {
      status: 200,
      body: {
        ...payload,
        cached: false,
        stale: false,
        cacheAgeMs: 0,
      },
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
            ? 'Timeout de 8s consultando OpenSky; usando última caché válida.'
            : 'Error de red temporal con OpenSky; usando última caché válida.',
        },
      };
    }

    return {
      status: isAbort ? 504 : 502,
      body: {
        ok: false,
        errorType: isAbort ? 'timeout' : 'network',
        httpStatus: isAbort ? 504 : 502,
        message: isAbort
          ? 'Tiempo de espera agotado (8s) al consultar OpenSky Network desde el proxy.'
          : 'No se pudo conectar con OpenSky Network desde el servidor proxy.',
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
