import {
  TRUJILLO_BOUNDS,
  TRUJILLO_SECTORS,
  type Commission,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type OperationMode,
} from '../types/operations';
import { getCuadranteByCode, type CuadrantePaz } from '../data/trujilloCuadrantes';
import {
  TRUJILLO_MUNICIPALITY_BOUNDARIES,
  type LatLngPoint,
  type MunicipalityBoundary,
} from '../data/trujilloBoundaries';

const EARTH_RADIUS_KM = 6371;

function pointInPolygon(lat: number, lng: number, polygon: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function findTrujilloMunicipalityAtCoords(
  lat: number,
  lng: number
): MunicipalityBoundary | null {
  for (const mun of TRUJILLO_MUNICIPALITY_BOUNDARIES) {
    const rings = mun.polygons ?? [mun.polygon];
    if (rings.some((ring) => pointInPolygon(lat, lng, ring))) {
      return mun;
    }
  }
  return null;
}

export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function estimateResponseMinutes(
  km: number,
  mode: OperationMode | 'mixta' = 'terrestre'
): number {
  const speedKmh = mode === 'lacustre' ? 38 : mode === 'aereo_dron' ? 52 : 58;
  return Math.max(3, Math.round((km / speedKmh) * 60));
}

export function clampTrujilloCoords(lat: number, lng: number): { lat: number; lng: number } {
  const safeLat = Number.isFinite(lat) ? lat : TRUJILLO_SECTORS[0].lat;
  const safeLng = Number.isFinite(lng) ? lng : TRUJILLO_SECTORS[0].lng;
  return {
    lat: Math.min(TRUJILLO_BOUNDS.maxLat, Math.max(TRUJILLO_BOUNDS.minLat, Number(safeLat.toFixed(6)))),
    lng: Math.min(TRUJILLO_BOUNDS.maxLng, Math.max(TRUJILLO_BOUNDS.minLng, Number(safeLng.toFixed(6)))),
  };
}

/**
 * Heuristic check for Estado Falcón coastal/maritime zones (Paraguaná coast,
 * Golfo de Venezuela waters, Parque Nacional Morrocoy / Tucacas / Chichiriviche).
 */
export function inferOperationModeFromCoords(lat: number, lng: number): OperationMode {
  // Costa de Morrocoy / Chichiriviche / Tucacas (mar abierto / cayos)
  if (lng >= -68.31 && lat >= 10.75 && lat <= 11.05) {
    return 'lacustre';
  }
  // Extremo norte y oeste costero de Paraguaná (Cabo San Román / Guaranao / Amuay)
  if ((lat >= 12.15 && lng >= -70.18 && lng <= -69.78) || (lng <= -70.225 && lat >= 11.63 && lat <= 11.95)) {
    return 'lacustre';
  }
  return 'terrestre';
}

export type LatHemisphere = 'N' | 'S';
export type LngHemisphere = 'E' | 'O';
export type GeoHemisphere = LatHemisphere | LngHemisphere;

export interface DmsParts {
  degrees: number;
  minutes: number;
  seconds: number;
  hemisphere: GeoHemisphere;
}

export function decimalToDms(value: number, axis: 'lat' | 'lng'): DmsParts {
  const defaultHemisphere: GeoHemisphere = axis === 'lat' ? 'N' : 'O';
  if (!Number.isFinite(value)) {
    return { degrees: 0, minutes: 0, seconds: 0, hemisphere: defaultHemisphere };
  }
  const hemisphere: GeoHemisphere =
    axis === 'lat' ? (value < 0 ? 'S' : 'N') : value < 0 ? 'O' : 'E';
  const totalTenthsOfSecond = Math.round(Math.abs(value) * 36000);
  const degrees = Math.floor(totalTenthsOfSecond / 36000);
  const remAfterDeg = totalTenthsOfSecond % 36000;
  const minutes = Math.floor(remAfterDeg / 600);
  const seconds = (remAfterDeg % 600) / 10;
  return { degrees, minutes, seconds, hemisphere };
}

export function dmsToDecimal(
  degrees: number,
  minutes: number,
  seconds: number,
  hemisphere: GeoHemisphere | 'W'
): number {
  const safeDeg = Number.isFinite(degrees) ? Math.abs(degrees) : 0;
  const safeMin = Number.isFinite(minutes) ? Math.abs(minutes) : 0;
  const safeSec = Number.isFinite(seconds) ? Math.abs(seconds) : 0;
  const abs = safeDeg + safeMin / 60 + safeSec / 3600;
  const sign = hemisphere === 'S' || hemisphere === 'O' || hemisphere === 'W' ? -1 : 1;
  return Number((sign * abs).toFixed(6));
}

export function formatDmsPart(value: number, axis: 'lat' | 'lng'): string {
  const { degrees, minutes, seconds, hemisphere } = decimalToDms(value, axis);
  const degStr = String(degrees).padStart(2, '0');
  const minStr = String(minutes).padStart(2, '0');
  const secStr = seconds.toFixed(1).padStart(4, '0');
  return `${degStr}°${minStr}'${secStr}" ${hemisphere}`;
}

export function formatCoords(lat: number, lng: number): string {
  return `${formatDmsPart(lat, 'lat')}, ${formatDmsPart(lng, 'lng')}`;
}

/**
 * Parses either geographic DMS/DM coordinates (e.g. `09°28'06.6" N, 71°03'59.4" O`
 * or `9°28'7"N 71°03'59"W`) or decimal coordinates (`9.4685, -71.0665`).
 */
export function parseGeographicCoords(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Geographic DMS or DM pair (supports °, ', ", ′, ″, N/S/E/O/W before or after)
  const dmsToken =
    /([NSEOW])?\s*(\d{1,3})\s*[°º]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["”″]|'')?)?)?\s*([NSEOW])?/gi;
  const matches = Array.from(trimmed.matchAll(dmsToken)).filter(
    (m) => m[0].trim().length >= 4
  );

  if (matches.length === 2) {
    let latVal: number | null = null;
    let lngVal: number | null = null;

    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const deg = Number(m[2]);
      const min = Number(m[3].replace(',', '.'));
      const sec = m[4] ? Number(m[4].replace(',', '.')) : 0;
      const hemiRaw = (m[1] || m[5] || '').toUpperCase();
      if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;
      if (min >= 60 || sec >= 60) return null;

      if (hemiRaw === 'N' || hemiRaw === 'S') {
        latVal = dmsToDecimal(deg, min, sec, hemiRaw);
      } else if (hemiRaw === 'E' || hemiRaw === 'O' || hemiRaw === 'W') {
        lngVal = dmsToDecimal(deg, min, sec, hemiRaw === 'W' ? 'O' : hemiRaw);
      } else if (i === 0 && latVal === null) {
        latVal = dmsToDecimal(deg, min, sec, 'N');
      } else if (lngVal === null) {
        lngVal = dmsToDecimal(deg, min, sec, 'O');
      }
    }

    if (
      latVal !== null &&
      lngVal !== null &&
      latVal >= -90 &&
      latVal <= 90 &&
      lngVal >= -180 &&
      lngVal <= 180
    ) {
      return { lat: latVal, lng: lngVal };
    }
  }

  // 2. Fallback: decimal degrees pair (e.g. pasted from Google Maps)
  const decMatch = trimmed.match(/^(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})$/);
  if (decMatch) {
    const lat = Number(decMatch[1]);
    const lng = Number(decMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }
  }

  return null;
}

export function sanitizePhoneForTel(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export interface AssignedSectorAnchor {
  label: string;
  lat: number;
  lng: number;
}

export interface CommissionDeviationInfo {
  commission: Commission;
  sectorAnchor: AssignedSectorAnchor;
  distanceKm: number;
  maxRadiusKm: number;
  excessKm: number;
  isDeviated: boolean;
}

function normalizeGeoText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const SECTOR_KEYWORD_ANCHORS: Array<{ keywords: string[]; anchor: AssignedSectorAnchor }> = [
  {
    keywords: ['coro', 'santa ana de coro', 'miranda', 'sede ssc', 'ssc falcon'],
    anchor: { label: 'Santa Ana de Coro — Municipio Miranda', lat: 11.4045, lng: -69.6734 },
  },
  {
    keywords: ['punto fijo', 'carirubana', 'punta cardon', 'cardon', 'guaranao', 'las piedras'],
    anchor: { label: 'Punto Fijo — Municipio Carirubana', lat: 11.6956, lng: -70.1996 },
  },
  {
    keywords: ['los taques', 'judibana', 'amuay', 'villa marina'],
    anchor: { label: 'Los Taques / Judibana', lat: 11.7785, lng: -70.218 },
  },
  {
    keywords: ['pueblo nuevo', 'adicora', 'cabo san roman', 'moruy', 'jadacaquiva', 'municipio falcon'],
    anchor: { label: 'Pueblo Nuevo / Adícora — Municipio Falcón', lat: 11.9585, lng: -69.9182 },
  },
  {
    keywords: ['la vela', 'colina', 'muaco', 'guaibacoa'],
    anchor: { label: 'La Vela de Coro — Colina', lat: 11.4562, lng: -69.5665 },
  },
  {
    keywords: ['cumarebo', 'puerto cumarebo', 'zamora'],
    anchor: { label: 'Puerto Cumarebo — Zamora', lat: 11.4895, lng: -69.3522 },
  },
  {
    keywords: ['tucacas', 'boca de aroa', 'silva', 'morrocoy'],
    anchor: { label: 'Tucacas — José Laurencio Silva', lat: 10.7905, lng: -68.3256 },
  },
  {
    keywords: ['chichiriviche', 'iturriza', 'tocuyo de la costa'],
    anchor: { label: 'Chichiriviche — Monseñor Iturriza', lat: 10.9285, lng: -68.2735 },
  },
  {
    keywords: ['san juan de los cayos', 'acosta', 'capadare'],
    anchor: { label: 'San Juan de los Cayos — Acosta', lat: 11.1748, lng: -68.4142 },
  },
  {
    keywords: ['yaracal', 'cacique manaure'],
    anchor: { label: 'Yaracal — Cacique Manaure', lat: 10.9782, lng: -68.4362 },
  },
  {
    keywords: ['mirimire', 'san francisco'],
    anchor: { label: 'Mirimire — San Francisco', lat: 11.1632, lng: -68.7275 },
  },
  {
    keywords: ['palmasola'],
    anchor: { label: 'Palmasola', lat: 10.6052, lng: -68.5548 },
  },
  {
    keywords: ['churuguara', 'federacion', 'maparari'],
    anchor: { label: 'Churuguara — Federación', lat: 10.8165, lng: -69.5382 },
  },
  {
    keywords: ['san luis', 'bolivar', 'aracua'],
    anchor: { label: 'San Luis — Bolívar', lat: 11.1152, lng: -69.6962 },
  },
  {
    keywords: ['cabure', 'curimagua', 'petit'],
    anchor: { label: 'Cabure — Petit', lat: 11.1485, lng: -69.6122 },
  },
  {
    keywords: ['santa cruz de bucaral', 'bucaral', 'union'],
    anchor: { label: 'Santa Cruz de Bucaral — Unión', lat: 10.8225, lng: -69.2662 },
  },
  {
    keywords: ['taratara', 'pecaya', 'sucre'],
    anchor: { label: 'La Cruz de Taratara — Sucre', lat: 11.0642, lng: -69.7565 },
  },
  {
    keywords: ['jacura', 'araurima'],
    anchor: { label: 'Jacura', lat: 11.0802, lng: -68.842 },
  },
  {
    keywords: ['piritu', 'san jose de la costa'],
    anchor: { label: 'Píritu', lat: 11.3752, lng: -69.1305 },
  },
  {
    keywords: ['tocopero'],
    anchor: { label: 'Tocópero', lat: 11.495, lng: -69.254 },
  },
  {
    keywords: ['dabajuro'],
    anchor: { label: 'Dabajuro', lat: 11.0235, lng: -70.6762 },
  },
  {
    keywords: ['capatarida', 'buchivacoa', 'zazarida', 'borojo'],
    anchor: { label: 'Capatárida — Buchivacoa', lat: 11.1755, lng: -70.6202 },
  },
  {
    keywords: ['mauroa', 'mene de mauroa', 'casigua'],
    anchor: { label: 'Mene de Mauroa — Mauroa', lat: 10.7275, lng: -71.032 },
  },
  {
    keywords: ['pedregal', 'democracia'],
    anchor: { label: 'Pedregal — Democracia', lat: 11.0185, lng: -70.1152 },
  },
  {
    keywords: ['urumaco', 'bruzual'],
    anchor: { label: 'Urumaco', lat: 11.2015, lng: -70.255 },
  },
  {
    keywords: ['medanos', 'istmo', 'tacuato'],
    anchor: { label: 'Istmo de los Médanos / Tacuato', lat: 11.572, lng: -69.754 },
  },
];

export function resolveAssignedSectorPoint(
  sectorText: string,
  cuadrantePaz?: string,
  cuadrantesList?: CuadrantePaz[]
): AssignedSectorAnchor | null {
  // 0. If commission has an explicit Cuadrante de Paz assigned, anchor to it
  const cuadrante = getCuadranteByCode(cuadrantePaz, cuadrantesList);
  if (cuadrante) {
    return {
      label: `${cuadrante.codigo} — ${cuadrante.nombre}`,
      lat: cuadrante.lat,
      lng: cuadrante.lng,
    };
  }

  const normalized = normalizeGeoText(sectorText);
  if (!normalized) return null;

  // 1. Exact match against registered Trujillo sectors
  for (const sec of TRUJILLO_SECTORS) {
    if (normalizeGeoText(sec.label) === normalized) {
      return { label: sec.label, lat: sec.lat, lng: sec.lng };
    }
  }

  // 2. Specific sector / town / municipality keyword match
  for (const entry of SECTOR_KEYWORD_ANCHORS) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.anchor;
    }
  }

  return null;
}

export function evaluateCommissionDeviation(
  commission: Commission,
  maxRadiusKm: number,
  cuadrantesList?: CuadrantePaz[]
): CommissionDeviationInfo | null {
  if (commission.estado === 'finalizada') return null;
  const anchor = resolveAssignedSectorPoint(
    commission.sector,
    commission.cuadrantePaz,
    cuadrantesList
  );
  if (!anchor) return null;

  const dist = distanceKm(
    { lat: commission.lat, lng: commission.lng },
    { lat: anchor.lat, lng: anchor.lng }
  );
  const excessKm = Math.max(0, dist - maxRadiusKm);

  return {
    commission,
    sectorAnchor: anchor,
    distanceKm: dist,
    maxRadiusKm,
    excessKm,
    isDeviated: dist > maxRadiusKm,
  };
}

export interface GangAdvisoryMatch {
  zone: GangZone;
  distanceKm: number;
  insideRadius: boolean;
}

export interface FriendlySupportMatch {
  force: FriendlyForce;
  distanceKm: number;
  etaMinutes: number;
}

export interface NearbyCommissionMatch {
  commission: Commission;
  distanceKm: number;
  etaMinutes: number;
}

export interface NearbyIncidentMatch {
  incident: Incident;
  distanceKm: number;
}

export function computeZoneIntelligence(
  point: { lat: number; lng: number },
  gangZones: GangZone[],
  friendlyForces: FriendlyForce[],
  incidents: Incident[],
  commissions: Commission[],
  excludeCommissionId?: string
): {
  gangMatches: GangAdvisoryMatch[];
  friendlyMatches: FriendlySupportMatch[];
  nearbyIncidents: NearbyIncidentMatch[];
  nearbyCommissions: NearbyCommissionMatch[];
} {
  const gangMatches: GangAdvisoryMatch[] = gangZones
    .filter((z) => z.activa)
    .map((zone) => {
      const dist = distanceKm(point, { lat: zone.lat, lng: zone.lng });
      return {
        zone,
        distanceKm: dist,
        insideRadius: dist <= zone.radioKm,
      };
    })
    .sort((a, b) => {
      if (a.insideRadius !== b.insideRadius) return a.insideRadius ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });

  const friendlyMatches: FriendlySupportMatch[] = friendlyForces
    .map((force) => {
      const dist = distanceKm(point, { lat: force.lat, lng: force.lng });
      const mode: OperationMode = force.organismo === 'GUARDACOSTAS' ? 'lacustre' : 'terrestre';
      return {
        force,
        distanceKm: dist,
        etaMinutes: estimateResponseMinutes(dist, mode),
      };
    })
    .sort((a, b) => {
      if (a.force.disponible !== b.force.disponible) return a.force.disponible ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });

  const nearbyIncidents: NearbyIncidentMatch[] = incidents
    .map((incident) => ({
      incident,
      distanceKm: distanceKm(point, { lat: incident.lat, lng: incident.lng }),
    }))
    .filter((m) => m.distanceKm <= 30)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const nearbyCommissions: NearbyCommissionMatch[] = commissions
    .filter((c) => c.id !== excludeCommissionId && c.estado !== 'finalizada')
    .map((commission) => {
      const dist = distanceKm(point, { lat: commission.lat, lng: commission.lng });
      return {
        commission,
        distanceKm: dist,
        etaMinutes: estimateResponseMinutes(dist, commission.modalidad),
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return { gangMatches, friendlyMatches, nearbyIncidents, nearbyCommissions };
}

/**
 * Generates a short dual-tone tactical alert chime using Web Audio API.
 */
export function playTacticalAlertTone(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.15);
    });
  } catch {
    // Ignore autoplay blocks silently
  }
}

/**
 * Generates a crisp two-tone dispatch notification chime for newly registered incidents.
 */
export function playIncidentAlertTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.1, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.18);
    });
  } catch {
    // Ignore autoplay blocks silently
  }
}
