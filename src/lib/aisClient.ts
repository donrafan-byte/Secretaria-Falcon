import {
  detectGeofencesForPoint,
  type AeroMarCategory,
  type AeroMarSvgVariant,
  type AeroMarTrack,
} from '../data/aeromarData';

export interface LiveAisVessel {
  mmsi: string;
  imo: string;
  name: string;
  callsign: string;
  flagCode: string;
  flagName: string;
  aisType: number;
  lat: number;
  lng: number;
  speedKts: number;
  sog: number;
  headingDeg: number;
  draught: number | null;
  lengthM: number | null;
  beamM: number | null;
  destination: string;
  navStatus: string;
  seenIso: string;
  station: string;
}

export interface AisSyncReport {
  ok: boolean;
  provider: 'openwaters' | 'none';
  cached: boolean;
  stale: boolean;
  vesselCount: number;
  tracks: AeroMarTrack[];
  syncedAtIso: string | null;
  lastErrorReason: string | null;
  detail: string;
  warning: string | null;
}

function classifyLiveVessel(v: LiveAisVessel): {
  category: AeroMarCategory;
  modelName: string;
  modelKey: string;
  svgVariant: AeroMarSvgVariant;
} {
  const t = v.aisType;
  const nameUpper = v.name.toUpperCase();

  // Tankers (AIS 80-89)
  if (t >= 80 && t <= 89) {
    const isLarge = (v.lengthM ?? 0) >= 220;
    return {
      category: 'tanquero',
      modelName: isLarge ? 'Tanquero Petrolero / Gran Porte (AIS)' : 'Tanquero / Quimiquero (AIS)',
      modelKey: isLarge ? 'suezmax_tanker' : 'aframax_tanker',
      svgVariant: 'tanker',
    };
  }

  // Law enforcement / Military / SAR / Patrol (AIS 35, 51, 55)
  if (t === 35 || t === 51 || t === 55 || /COAST\s*GUARD|GUARDACOSTAS|PATROL|NAVY|ARBV/.test(nameUpper)) {
    return {
      category: 'guardacostas',
      modelName: 'Buque Patrullero / Guardacostas (AIS)',
      modelKey: 'avante_patrol',
      svgVariant: 'patrol_ship',
    };
  }

  // Cargo ships (AIS 70-79)
  if (t >= 70 && t <= 79) {
    const isContainer = (v.lengthM ?? 0) >= 150;
    return {
      category: 'carguero',
      modelName: isContainer ? 'Buque Portacontenedores / Carguero (AIS)' : 'Carguero General (AIS)',
      modelKey: isContainer ? 'container_feeder' : 'general_cargo',
      svgVariant: 'cargo',
    };
  }

  // Passenger / Cruise vessels (AIS 60-69)
  if (t >= 60 && t <= 69) {
    return {
      category: (v.lengthM ?? 0) >= 60 ? 'carguero' : 'pesquero_remolcador',
      modelName: (v.lengthM ?? 0) >= 80 ? 'Buque de Pasajeros / Crucero (AIS)' : 'Embarcación de Pasajeros (AIS)',
      modelKey: (v.lengthM ?? 0) >= 80 ? 'container_feeder' : 'asd_tugboat',
      svgVariant: (v.lengthM ?? 0) >= 80 ? 'cargo' : 'tug_fishing',
    };
  }

  // Tugs, towing, fishing, pilot, pleasure craft (AIS 30-37, 50, 52)
  if (t === 30) {
    return {
      category: 'pesquero_remolcador',
      modelName: 'Embarcación Pesquera (AIS)',
      modelKey: 'asd_tugboat',
      svgVariant: 'tug_fishing',
    };
  }
  if (t === 31 || t === 32 || t === 52 || /TUG|REMOLC|KTK/.test(nameUpper)) {
    return {
      category: 'pesquero_remolcador',
      modelName: 'Remolcador Portuario (AIS)',
      modelKey: 'asd_tugboat',
      svgVariant: 'tug_fishing',
    };
  }
  if (t === 36 || t === 37) {
    return {
      category: 'pesquero_remolcador',
      modelName: t === 36 ? 'Velero / Embarcación Deportiva (AIS)' : 'Yate / Embarcación de Recreo (AIS)',
      modelKey: 'interceptor_boat',
      svgVariant: 'tug_fishing',
    };
  }

  return {
    category: (v.lengthM ?? 0) >= 90 ? 'carguero' : 'pesquero_remolcador',
    modelName: 'Embarcación AIS en Vivo',
    modelKey: (v.lengthM ?? 0) >= 90 ? 'general_cargo' : 'asd_tugboat',
    svgVariant: (v.lengthM ?? 0) >= 90 ? 'cargo' : 'tug_fishing',
  };
}

function formatSeenAge(seenIso: string): string {
  if (!seenIso) return '';
  const ts = Date.parse(seenIso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60_000));
  if (diffMin < 2) return 'Hace <2 min';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 48) return `Hace ${diffH}h`;
  const diffD = Math.round(diffH / 24);
  return `Hace ${diffD}d`;
}

function mapVesselToTrack(v: LiveAisVessel): AeroMarTrack {
  const meta = classifyLiveVessel(v);
  const geofenceIds = detectGeofencesForPoint(v.lat, v.lng, 'maritimo');
  const destLabel = v.destination ? `Destino AIS: ${v.destination}` : 'Zona Caribe Sur / Paraguaná-ABC';
  const ageLabel = formatSeenAge(v.seenIso);
  const sizeLabel =
    v.lengthM && v.beamM
      ? `${v.lengthM}m × ${v.beamM}m`
      : v.lengthM
        ? `Eslora ${v.lengthM}m`
        : 'AIS Abierto';

  return {
    id: `ais_${v.mmsi}`,
    domain: 'maritimo',
    category: meta.category,
    source: 'ais_live',
    feedLabel: `OpenWaters AIS (${v.station})`,
    seenIso: v.seenIso || undefined,
    callsign: v.name,
    registration: v.imo ? `IMO ${v.imo}` : v.callsign,
    identifier: v.mmsi,
    operator: `AIS en Vivo (${v.station}) · ${v.flagName}`,
    flag: v.flagName,
    modelName: meta.modelName,
    modelKey: meta.modelKey,
    svgVariant: meta.svgVariant,
    routeLabel: `${destLabel}${ageLabel ? ` · Reporte ${ageLabel}` : ''}`,
    origin: v.flagName,
    destination: v.destination || 'No reportado en AIS',
    lat: v.lat,
    lng: v.lng,
    headingDeg: v.headingDeg,
    speedKts: v.speedKts,
    altitudeFt: 0,
    draftM: v.draught ?? undefined,
    lengthM: v.lengthM ?? undefined,
    tonnageOrMtow: sizeLabel,
    statusLabel: `${v.navStatus}${v.sog > 0 ? ` · ${v.sog} kts` : ''}`,
    trail: [{ lat: v.lat, lng: v.lng }],
    geofenceIds,
    lastUpdatedMs: Date.now(),
  };
}

/**
 * Fetches live maritime AIS vessels from the same-origin proxy `/api/ais` (Open Waters AIS).
 */
export async function fetchLiveAis(): Promise<AisSyncReport> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 9_000);
  try {
    const resp = await fetch(`/api/ais?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
    window.clearTimeout(timer);

    const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
    if (resp.ok && payload && payload.ok === true && Array.isArray(payload.vessels)) {
      const vessels = payload.vessels as LiveAisVessel[];
      const cached = Boolean(payload.cached);
      const stale = Boolean(payload.stale);
      return {
        ok: true,
        provider: 'openwaters',
        cached,
        stale,
        vesselCount: vessels.length,
        tracks: vessels.map(mapVesselToTrack),
        syncedAtIso:
          typeof payload.fetchedAt === 'string' ? payload.fetchedAt : new Date().toISOString(),
        lastErrorReason: null,
        detail: cached
          ? `OK vía /api/ais (OpenWaters · caché ${Math.round(Number(payload.cacheAgeMs ?? 0) / 1000)}s · ${vessels.length} embarcaciones)`
          : `OK vía /api/ais (OpenWaters AIS · ${vessels.length} embarcaciones reales)`,
        warning: typeof payload.warning === 'string' ? payload.warning : null,
      };
    }

    const msg =
      payload && typeof payload.message === 'string'
        ? payload.message
        : `HTTP ${resp.status} desde /api/ais`;
    return {
      ok: false,
      provider: 'none',
      cached: false,
      stale: false,
      vesselCount: 0,
      tracks: [],
      syncedAtIso: null,
      lastErrorReason: msg,
      detail: `Proxy /api/ais falló: ${msg}`,
      warning: 'No se recibieron embarcaciones AIS en vivo en este ciclo.',
    };
  } catch (err) {
    window.clearTimeout(timer);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const reason = isTimeout
      ? 'Timeout (>9s) consultando /api/ais'
      : `Error de red en /api/ais (${err instanceof Error ? err.message : 'desconocido'})`;
    return {
      ok: false,
      provider: 'none',
      cached: false,
      stale: false,
      vesselCount: 0,
      tracks: [],
      syncedAtIso: null,
      lastErrorReason: reason,
      detail: reason,
      warning: 'No se pudo consultar la red abierta AIS.',
    };
  }
}
