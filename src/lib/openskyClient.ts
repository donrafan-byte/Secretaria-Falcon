import {
  detectGeofencesForPoint,
  type AeroMarCategory,
  type AeroMarSvgVariant,
  type AeroMarTrack,
} from '../data/aeromarData';

const OPENSKY_DIRECT_URL =
  'https://opensky-network.org/api/states/all?lamin=5.5&lomin=-76.0&lamax=18.0&lomax=-60.5';

let lastDirectCache: { fetchedAtMs: number; ok: boolean; vectors: OpenSkyAircraftVector[]; detail: string } | null = null;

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
  feedSource?: string;
}

export interface ProviderBreakdownItem {
  ok: boolean;
  count: number;
  detail: string;
}

export interface OpenSkySyncReport {
  ok: boolean;
  channel: 'proxy' | 'proxy_plus_direct' | 'direct_fallback' | 'simulado_only';
  provider: 'opensky' | 'adsb.fi' | 'adsb.lol' | 'multi_adsb' | 'simulado';
  activeProviders: string[];
  providerBreakdown: Record<string, ProviderBreakdownItem>;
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

  if (/^(AMB|FANB|GNB|ARBV|FAV|MIL|PAT|RCH|CNV)/.test(cs)) {
    return {
      category: 'militar_osc',
      modelName:
        desc || (v.speedKts < 160 ? 'Aeronave Patrulla / Ala Rotatoria' : 'Aeronave Oficial / Patrulla'),
      modelKey: v.speedKts < 160 ? 'bell_412' : 'king_air_350',
      svgVariant: v.speedKts < 160 ? 'helicopter' : 'turboprop',
    };
  }

  if (
    /^(AT4|AT7|BE20|BE30|BE35|B350|C208|DH8|DHC|PC12|PA31|SF34|E120|BN2|C172|C182|PA28)/.test(typeCode) ||
    /ATR|KING AIR|CARAVAN|TURBOPROP|DASH|ISLANDER|CESSNA/.test(descUpper)
  ) {
    return {
      category: /^(AT4|AT7|DH8|SF34|E120)/.test(typeCode) ? 'comercial' : 'privado',
      modelName: desc || `Turbohélice ${typeCode || 'Regional'} (${v.originCountry})`,
      modelKey: 'king_air_350',
      svgVariant: 'turboprop',
    };
  }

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

  if (
    /^(B7|B38|B39|A3|A20|A21|E17|E19|E75|MD8|CRJ|BCS)/.test(typeCode) ||
    /BOEING|AIRBUS|EMBRAER|MCDONNELL/.test(descUpper) ||
    /^(VCV|LRC|RUT|CMP|AVA|RPB|JEC|EST|AAL|UAL|DAL|KLM|IBE|TAP|WML|TUR|NSE|VVC|JBU|SWA|TUI|DWI|LNE)/.test(cs) ||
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

function mapVectorToTrack(v: OpenSkyAircraftVector, defaultProviderLabel: string): AeroMarTrack {
  const meta = classifyLiveAircraft(v);
  const geofenceIds = detectGeofencesForPoint(v.lat, v.lng, 'aereo');
  const feedLabel = v.feedSource || defaultProviderLabel;
  return {
    id: `opensky_${v.icao24}`,
    domain: 'aereo',
    category: meta.category,
    source: 'opensky_live',
    feedLabel,
    seenIso: new Date().toISOString(),
    callsign: v.callsign || v.icao24.toUpperCase(),
    registration: v.registration || v.icao24.toUpperCase(),
    identifier: v.icao24,
    operator: `ADS-B en Vivo (${feedLabel}) · ${v.originCountry}`,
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
  for (let i = 0; i < rawStates.length && list.length < 220; i++) {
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
      feedSource: 'OpenSky (Directo)',
    });
  }
  return list;
}

function mergeVectorLists(
  primary: OpenSkyAircraftVector[],
  secondary: OpenSkyAircraftVector[]
): OpenSkyAircraftVector[] {
  const map = new Map<string, OpenSkyAircraftVector>();
  for (const v of primary) {
    map.set(v.icao24, v);
  }
  for (const v of secondary) {
    const existing = map.get(v.icao24);
    if (!existing) {
      map.set(v.icao24, v);
    } else {
      map.set(v.icao24, {
        ...existing,
        callsign:
          existing.callsign && existing.callsign !== existing.icao24.toUpperCase()
            ? existing.callsign
            : v.callsign,
        originCountry:
          existing.originCountry && existing.originCountry !== 'Internacional (ADS-B)'
            ? existing.originCountry
            : v.originCountry,
        feedSource: existing.feedSource
          ? `${existing.feedSource}+OpenSky`
          : v.feedSource || 'OpenSky',
      });
    }
  }
  return Array.from(map.values());
}

async function queryOpenSkyFromBrowser(timeoutMs: number): Promise<{
  ok: boolean;
  vectors: OpenSkyAircraftVector[];
  detail: string;
}> {
  if (lastDirectCache && Date.now() - lastDirectCache.fetchedAtMs < 20_000) {
    return {
      ok: lastDirectCache.ok,
      vectors: lastDirectCache.vectors,
      detail: lastDirectCache.detail,
    };
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(OPENSKY_DIRECT_URL, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
    window.clearTimeout(timer);
    if (!resp.ok) {
      const res = {
        ok: false,
        vectors: [],
        detail:
          resp.status === 429
            ? 'OpenSky directo HTTP 429 (límite de tasa)'
            : `OpenSky directo HTTP ${resp.status}`,
      };
      lastDirectCache = { fetchedAtMs: Date.now(), ...res };
      return res;
    }
    const rawJson = (await resp.json()) as { states?: unknown };
    const vectors = parseRawOpenSkyStates(rawJson?.states);
    const res = {
      ok: true,
      vectors,
      detail: `OpenSky directo desde navegador OK (${vectors.length} aeronaves)`,
    };
    lastDirectCache = { fetchedAtMs: Date.now(), ...res };
    return res;
  } catch (err) {
    window.clearTimeout(timer);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const res = {
      ok: false,
      vectors: [],
      detail: isTimeout
        ? `OpenSky directo timeout (>${Math.round(timeoutMs / 1000)}s)`
        : 'OpenSky directo bloqueado por CORS/red del navegador',
    };
    lastDirectCache = { fetchedAtMs: Date.now(), ...res };
    return res;
  }
}

/**
 * Fetches live ADS-B aircraft from `/api/opensky` (OpenSky + adsb.fi + adsb.lol aggregated)
 * AND runs direct browser OpenSky in parallel so residential/mobile IPs capture Aruba/Curacao/Venezuela
 * receivers even when cloud datacenter IPs time out.
 */
export async function fetchOpenSky(): Promise<OpenSkySyncReport> {
  const proxyFetchPromise = (async () => {
    const proxyCtrl = new AbortController();
    const proxyTimer = window.setTimeout(() => proxyCtrl.abort(), 9_500);
    try {
      const resp = await fetch(`/api/opensky?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: proxyCtrl.signal,
      });
      window.clearTimeout(proxyTimer);
      const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
      return { resp, payload, err: null as Error | null };
    } catch (err) {
      window.clearTimeout(proxyTimer);
      return { resp: null, payload: null, err: err instanceof Error ? err : new Error('error de red') };
    }
  })();

  const [proxyResult, directRes] = await Promise.all([
    proxyFetchPromise,
    queryOpenSkyFromBrowser(7_000),
  ]);

  let proxyAttemptDetail = 'No ejecutado';
  let proxyVectors: OpenSkyAircraftVector[] = [];
  let proxyOk = false;
  let proxyProvider: OpenSkySyncReport['provider'] = 'simulado';
  let proxyActiveProviders: string[] = [];
  let proxyBreakdown: Record<string, ProviderBreakdownItem> = {};
  let proxyCached = false;
  let proxyStale = false;
  let proxySyncedAt: string | null = null;
  let proxyWarning: string | null = null;

  if (proxyResult.err) {
    const isTimeout = proxyResult.err.name === 'AbortError';
    proxyAttemptDetail = isTimeout
      ? 'Proxy /api/opensky falló: Timeout (>9.5s)'
      : `Proxy /api/opensky falló: Error de red (${proxyResult.err.message})`;
  } else if (proxyResult.resp) {
    const { resp, payload } = proxyResult;
    if (payload?.providerBreakdown && typeof payload.providerBreakdown === 'object') {
      proxyBreakdown = payload.providerBreakdown as Record<string, ProviderBreakdownItem>;
    }
    if (resp.ok && payload && payload.ok === true && Array.isArray(payload.aircraft)) {
      proxyOk = true;
      proxyVectors = payload.aircraft as OpenSkyAircraftVector[];
      proxyCached = Boolean(payload.cached);
      proxyStale = Boolean(payload.stale);
      proxySyncedAt =
        typeof payload.fetchedAt === 'string' ? payload.fetchedAt : new Date().toISOString();
      proxyWarning = typeof payload.warning === 'string' ? payload.warning : null;
      proxyActiveProviders = Array.isArray(payload.activeProviders)
        ? (payload.activeProviders as string[])
        : ['ADS-B'];
      const rawProv = String(payload.provider || 'multi_adsb');
      proxyProvider =
        rawProv === 'opensky' ||
        rawProv === 'adsb.fi' ||
        rawProv === 'adsb.lol' ||
        rawProv === 'multi_adsb'
          ? rawProv
          : 'multi_adsb';
      proxyAttemptDetail = proxyCached
        ? `OK vía /api/opensky (${proxyActiveProviders.join(' + ')} · caché ${Math.round(Number(payload.cacheAgeMs ?? 0) / 1000)}s · ${proxyVectors.length} aeronaves)`
        : `OK vía /api/opensky (${proxyActiveProviders.join(' + ')} · ${proxyVectors.length} aeronaves)`;
    } else {
      const msg =
        payload && typeof payload.message === 'string'
          ? payload.message
          : `HTTP ${resp.status} desde /api/opensky`;
      proxyAttemptDetail = `Proxy /api/opensky falló: HTTP ${resp.status} — ${msg}`;
    }
  }

  const directOk = directRes.ok;
  const directVectors = directRes.vectors;
  const directDetail = directRes.detail;

  if (directOk) {
    proxyBreakdown = {
      ...proxyBreakdown,
      'opensky (navegador)': {
        ok: true,
        count: directVectors.length,
        detail: `${directVectors.length} aeronaves desde IP local`,
      },
    };
  }

  if (proxyOk || directOk) {
    const mergedVectors = mergeVectorLists(proxyVectors, directVectors);
    mergedVectors.sort((a, b) => {
      const da = Math.hypot(a.lat - 11.4, a.lng + 69.7);
      const db = Math.hypot(b.lat - 11.4, b.lng + 69.7);
      return da - db;
    });

    const activeProviders = [...proxyActiveProviders];
    if (directOk && !activeProviders.includes('OpenSky')) {
      activeProviders.unshift('OpenSky');
    }
    const provider: OpenSkySyncReport['provider'] =
      activeProviders.length > 1
        ? 'multi_adsb'
        : directOk && !proxyOk
          ? 'opensky'
          : proxyProvider;

    const channel: OpenSkySyncReport['channel'] =
      proxyOk && directOk
        ? 'proxy_plus_direct'
        : proxyOk
          ? 'proxy'
          : 'direct_fallback';

    return {
      ok: true,
      channel,
      provider,
      activeProviders,
      providerBreakdown: proxyBreakdown,
      cached: proxyOk && !directOk ? proxyCached : false,
      stale: proxyOk && !directOk ? proxyStale : false,
      aircraftCount: mergedVectors.length,
      tracks: mergedVectors.map((v) => mapVectorToTrack(v, activeProviders.join('+'))),
      syncedAtIso: proxySyncedAt || new Date().toISOString(),
      lastErrorReason: null,
      proxyAttemptDetail,
      directFallbackDetail: directDetail,
      warning: directOk ? null : proxyWarning,
    };
  }

  return {
    ok: false,
    channel: 'simulado_only',
    provider: 'simulado',
    activeProviders: [],
    providerBreakdown: proxyBreakdown,
    cached: false,
    stale: false,
    aircraftCount: 0,
    tracks: [],
    syncedAtIso: null,
    lastErrorReason: directDetail || proxyAttemptDetail,
    proxyAttemptDetail,
    directFallbackDetail: directDetail,
    warning: 'Sin respuesta de feeds ADS-B abiertos. Puede alternar a Simulación Táctica si lo requiere.',
  };
}
