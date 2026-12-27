import {
  detectGeofencesForPoint,
  type AeroMarCategory,
  type AeroMarSvgVariant,
  type AeroMarTrack,
} from '../data/aeromarData';

const OPENSKY_DIRECT_URL =
  'https://opensky-network.org/api/states/all?lamin=0.6&lomin=-73.5&lamax=12.8&lomax=-59.5';

export interface OpenSkyAircraftVector {
  icao24: string;
  callsign: string;
  registration?: string;
  aircraftType?: string;
  modelDescription?: string;
  originCountry: string;
  lat: number;
  lng: number;
  altitudeM: number;
  altitudeFt: number;
  speedKts: number;
  speedKmh: number;
  headingDeg: number;
  verticalRateMs: number;
  onGround: boolean;
  squawk: string;
}

export interface OpenSkySyncReport {
  ok: boolean;
  channel: 'proxy' | 'direct_fallback' | 'simulado_only';
  provider: 'opensky' | 'adsb.fi' | 'simulado';
  cached: boolean;
  stale: boolean;
  aircraftCount: number;
  tracks: AeroMarTrack[];
  syncedAtIso: string | null;
  lastErrorReason: string | null;
  proxyAttemptDetail: string;
  directFallbackDetail: string | null;
  warning: string | null;
}

function classifyLiveAircraft(v: OpenSkyAircraftVector): {
  category: AeroMarCategory;
  modelName: string;
  modelKey: string;
  svgVariant: AeroMarSvgVariant;
} {
  const cs = v.callsign.toUpperCase();
  const typeCode = (v.aircraftType || '').toUpperCase();
  const desc = (v.modelDescription || '').trim();
  const descUpper = desc.toUpperCase();

  // Helicopter detection
  if (
    /^(B412|B407|B212|B206|AS50|AS55|EC35|EC45|S76|S92|AW13|UH1|MI17|R44|R66)/.test(typeCode) ||
    /HELICOPTER|BELL 4|SIKORSKY|ROBINSON|EUROCOPTER/.test(descUpper)
  ) {
    return {
      category: /^(AMB|FANB|GNB|ARBV|FAV|MIL|PAT)/.test(cs) ? 'militar_osc' : 'privado',
      modelName: desc || 'Helicóptero ADS-B en Vivo',
      modelKey: 'bell_412',
      svgVariant: 'helicopter',
    };
  }

  // Military / OSC patrol detection
  if (/^(AMB|FANB|GNB|ARBV|FAV|MIL|PAT|RCH|CNV)/.test(cs)) {
    return {
      category: 'militar_osc',
      modelName:
        desc || (v.speedKts < 160 ? 'Aeronave Patrulla / Ala Rotatoria' : 'Aeronave Oficial / Patrulla'),
      modelKey: v.speedKts < 160 ? 'bell_412' : 'king_air_350',
      svgVariant: v.speedKts < 160 ? 'helicopter' : 'turboprop',
    };
  }

  // Turboprop detection (ATR, King Air, Caravan, Dash-8, Twin Otter)
  if (
    /^(AT4|AT7|BE20|BE30|BE35|B350|C208|DH8|DHC|PC12|PA31|SF34|E120)/.test(typeCode) ||
    /ATR|KING AIR|CARAVAN|TURBOPROP|DASH/.test(descUpper)
  ) {
    return {
      category: /^(AT4|AT7|DH8|SF34|E120)/.test(typeCode) ? 'comercial' : 'privado',
      modelName: desc || `Turbohélice ${typeCode || 'Regional'} (${v.originCountry})`,
      modelKey: 'king_air_350',
      svgVariant: 'turboprop',
    };
  }

  // Business jet detection (Hawker, Citation, Learjet, Gulfstream, Challenger, Phenom)
  if (
    /^(H25|C5|C6|C7|LJ|GLF|CL3|CL6|E50|E55|FA|GLEX|F900|F2TH)/.test(typeCode) ||
    /HAWKER|CITATION|LEARJET|GULFSTREAM|CHALLENGER|FALCON|PHENOM/.test(descUpper)
  ) {
    return {
      category: 'privado',
      modelName: desc || `Jet Ejecutivo ${typeCode || ''} (${v.originCountry})`,
      modelKey: 'citation_jet',
      svgVariant: 'business_jet',
    };
  }

  // Commercial airliner detection (Boeing, Airbus, Embraer, MD-80)
  if (
    /^(B7|A3|A20|A21|E17|E19|E75|MD8|CRJ|BCS)/.test(typeCode) ||
    /BOEING|AIRBUS|EMBRAER|MCDONNELL/.test(descUpper) ||
    /^(VCV|LRC|RUT|CMP|AVA|RPB|JEC|EST|AAL|UAL|DAL|KLM|IBE|TAP|WML|TUR|NSE|VVC)/.test(cs) ||
    v.altitudeFt >= 20000
  ) {
    const modelKey =
      typeCode.startsWith('E19') || typeCode.startsWith('E17') || cs.startsWith('VCV')
        ? 'embraer_e190'
        : typeCode.startsWith('MD8')
          ? 'md82'
          : 'boeing_737';
    return {
      category: 'comercial',
      modelName: desc || `Aeronave Comercial ADS-B ${typeCode ? `(${typeCode})` : ''}`.trim(),
      modelKey,
      svgVariant: 'airliner',
    };
  }

  return {
    category: 'privado',
    modelName: desc || `Aviación General (${v.originCountry})`,
    modelKey: 'king_air_350',
    svgVariant: 'turboprop',
  };
}

function mapVectorToTrack(
  v: OpenSkyAircraftVector,
  providerLabel: string
): AeroMarTrack {
  const meta = classifyLiveAircraft(v);
  const geofenceIds = detectGeofencesForPoint(v.lat, v.lng, 'aereo');
  return {
    id: `opensky_${v.icao24}`,
    domain: 'aereo',
    category: meta.category,
    source: 'opensky_live',
    callsign: v.callsign || v.icao24.toUpperCase(),
    registration: v.registration || v.icao24.toUpperCase(),
    identifier: v.icao24,
    operator: `ADS-B en Vivo (${providerLabel}) · ${v.originCountry}`,
    flag: v.originCountry,
    modelName: meta.modelName,
    modelKey: meta.modelKey,
    svgVariant: meta.svgVariant,
    routeLabel: `Tráfico ADS-B real · ${v.originCountry} (FIR Maiquetía / Caribe)`,
    origin: v.originCountry,
    destination: 'Seguimiento ADS-B en vivo',
    lat: v.lat,
    lng: v.lng,
    headingDeg: v.headingDeg,
    speedKts: v.speedKts,
    altitudeFt: v.altitudeFt,
    verticalRateFpm: Math.round(v.verticalRateMs * 196.85),
    squawk: v.squawk || '—',
    onGround: v.onGround,
    statusLabel: v.onGround
      ? 'En Tierra (ADS-B Vivo)'
      : `En Vuelo Real · FL${Math.round(v.altitudeFt / 100)}`,
    trail: [{ lat: v.lat, lng: v.lng }],
    geofenceIds,
    lastUpdatedMs: Date.now(),
  };
}

function parseRawOpenSkyStates(rawStates: unknown): OpenSkyAircraftVector[] {
  if (!Array.isArray(rawStates)) return [];
  const list: OpenSkyAircraftVector[] = [];
  for (let i = 0; i < rawStates.length && list.length < 180; i++) {
    const r = rawStates[i];
    if (!Array.isArray(r) || r.length < 11) continue;
    const icao24 = typeof r[0] === 'string' ? r[0].trim().toLowerCase().slice(0, 12) : '';
    const callsign = typeof r[1] === 'string' ? r[1].trim().slice(0, 16) : '';
    const originCountry = typeof r[2] === 'string' ? r[2].trim().slice(0, 64) : 'Desconocido';
    const lng = typeof r[5] === 'number' && Number.isFinite(r[5]) ? r[5] : null;
    const lat = typeof r[6] === 'number' && Number.isFinite(r[6]) ? r[6] : null;
    if (!icao24 || lat === null || lng === null) continue;
    const altM =
      typeof r[13] === 'number' && Number.isFinite(r[13])
        ? Math.round(r[13])
        : typeof r[7] === 'number' && Number.isFinite(r[7])
          ? Math.round(r[7])
          : 0;
    const velMs = typeof r[9] === 'number' && Number.isFinite(r[9]) ? r[9] : 0;
    const headingDeg =
      typeof r[10] === 'number' && Number.isFinite(r[10])
        ? Math.round(((r[10] % 360) + 360) % 360)
        : 0;
    const vRate = typeof r[11] === 'number' && Number.isFinite(r[11]) ? r[11] : 0;

    list.push({
      icao24,
      callsign: callsign || icao24.toUpperCase(),
      originCountry,
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      altitudeM: altM,
      altitudeFt: Math.round(altM * 3.28084),
      speedKts: Math.round(velMs * 1.94384),
      speedKmh: Math.round(velMs * 3.6),
      headingDeg,
      verticalRateMs: vRate,
      onGround: Boolean(r[8]),
      squawk: typeof r[14] === 'string' ? r[14].trim().slice(0, 8) : '',
    });
  }
  return list;
}

/**
 * Fetches live aircraft from the same-origin proxy `/api/opensky` (OpenSky + automatic adsb.fi fallback),
 * falling back to direct OpenSky API if the proxy is unreachable.
 */
export async function fetchOpenSky(): Promise<OpenSkySyncReport> {
  let proxyAttemptDetail = 'No ejecutado';

  // Attempt 1: Same-origin proxy (/api/opensky) with cache bypass
  const proxyCtrl = new AbortController();
  const proxyTimer = window.setTimeout(() => proxyCtrl.abort(), 10_000);
  try {
    const resp = await fetch(`/api/opensky?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: proxyCtrl.signal,
    });
    window.clearTimeout(proxyTimer);

    const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;

    if (resp.ok && payload && payload.ok === true && Array.isArray(payload.aircraft)) {
      const vectors = payload.aircraft as OpenSkyAircraftVector[];
      const provider: 'opensky' | 'adsb.fi' =
        payload.provider === 'adsb.fi' ? 'adsb.fi' : 'opensky';
      const providerLabel = provider === 'adsb.fi' ? 'adsb.fi' : 'OpenSky';
      return {
        ok: true,
        channel: 'proxy',
        provider,
        cached: Boolean(payload.cached),
        stale: Boolean(payload.stale),
        aircraftCount: vectors.length,
        tracks: vectors.map((v) => mapVectorToTrack(v, providerLabel)),
        syncedAtIso:
          typeof payload.fetchedAt === 'string' ? payload.fetchedAt : new Date().toISOString(),
        lastErrorReason: null,
        proxyAttemptDetail: payload.cached
          ? `OK vía /api/opensky (${providerLabel} · caché ${Math.round(Number(payload.cacheAgeMs ?? 0) / 1000)}s)`
          : `OK vía /api/opensky (${providerLabel} en vivo · ${vectors.length} aeronaves)`,
        directFallbackDetail: null,
        warning: typeof payload.warning === 'string' ? payload.warning : null,
      };
    }

    const msg =
      payload && typeof payload.message === 'string'
        ? payload.message
        : `HTTP ${resp.status} desde /api/opensky`;
    proxyAttemptDetail = `Proxy /api/opensky falló: HTTP ${resp.status} — ${msg}`;
  } catch (err) {
    window.clearTimeout(proxyTimer);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    proxyAttemptDetail = isTimeout
      ? 'Proxy /api/opensky falló: Timeout (>10s)'
      : `Proxy /api/opensky falló: Error de red (${err instanceof Error ? err.message : 'desconocido'})`;
  }

  // Attempt 2: Direct browser fallback to OpenSky API with 8s timeout
  const directCtrl = new AbortController();
  const directTimer = window.setTimeout(() => directCtrl.abort(), 8000);
  try {
    const directResp = await fetch(OPENSKY_DIRECT_URL, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: directCtrl.signal,
    });
    window.clearTimeout(directTimer);

    if (directResp.ok) {
      const rawJson = (await directResp.json()) as { states?: unknown };
      const vectors = parseRawOpenSkyStates(rawJson?.states);
      return {
        ok: true,
        channel: 'direct_fallback',
        provider: 'opensky',
        cached: false,
        stale: false,
        aircraftCount: vectors.length,
        tracks: vectors.map((v) => mapVectorToTrack(v, 'OpenSky')),
        syncedAtIso: new Date().toISOString(),
        lastErrorReason: null,
        proxyAttemptDetail,
        directFallbackDetail: `Fallback directo OpenSky OK (${vectors.length} aeronaves)`,
        warning: 'Conectado mediante fallback directo al no responder el proxy.',
      };
    }

    const httpReason =
      directResp.status === 429
        ? 'HTTP 429 (Límite de tasa OpenSky alcanzado)'
        : directResp.status >= 500
          ? `HTTP ${directResp.status} (Error del servidor OpenSky)`
          : `HTTP ${directResp.status}`;

    return {
      ok: false,
      channel: 'simulado_only',
      provider: 'simulado',
      cached: false,
      stale: false,
      aircraftCount: 0,
      tracks: [],
      syncedAtIso: null,
      lastErrorReason: httpReason,
      proxyAttemptDetail,
      directFallbackDetail: `Fallback directo devolvió ${httpReason}`,
      warning: 'Simulación local mantenida activa automáticamente.',
    };
  } catch (err) {
    window.clearTimeout(directTimer);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const reason = isTimeout
      ? 'Timeout (>8s) sin respuesta de OpenSky Network'
      : 'CORS / Bloqueo de red del navegador al consultar OpenSky directo';

    return {
      ok: false,
      channel: 'simulado_only',
      provider: 'simulado',
      cached: false,
      stale: false,
      aircraftCount: 0,
      tracks: [],
      syncedAtIso: null,
      lastErrorReason: reason,
      proxyAttemptDetail,
      directFallbackDetail: reason,
      warning: 'Simulación local mantenida activa automáticamente.',
    };
  }
}
