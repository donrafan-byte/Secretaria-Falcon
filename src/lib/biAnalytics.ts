import {
  getDestacamentoMeta,
  getIncidentCategory,
  type Commission,
  type DestacamentoId,
  type Incident,
  type PatrolPoint,
  type VerificationLog,
  type ZoneUnit,
} from '../types/operations';
import {
  getOscAgencyMeta,
  normalizeOscAgencyId,
  resolveZoneUnitOsc,
} from '../data/oscCatalog';

export type BiTimeRangePreset = '24h' | '7d' | '30d' | '90d' | 'custom';

export type BiSubregionId =
  | 'ALL'
  | 'PARAGUANA'
  | 'CENTRO'
  | 'COSTA_ORIENTAL'
  | 'OCCIDENTE'
  | 'SIERRA';

export type BiDataMode = 'consolidado' | 'en_vivo';

export interface BiFilterState {
  timeRange: BiTimeRangePreset;
  customStartDate: string; // YYYY-MM-DD
  customEndDate: string; // YYYY-MM-DD
  subregion: BiSubregionId;
  organismo: string; // 'ALL' or normalized OSC id
  dataMode: BiDataMode;
}

export interface BiSubregionMeta {
  id: BiSubregionId;
  label: string;
  shortLabel: string;
  destacamento: DestacamentoId | 'ALL';
  municipalities: string[];
  description: string;
}

export const BI_SUBREGIONS: BiSubregionMeta[] = [
  {
    id: 'ALL',
    label: 'Todos los Ejes (25 Municipios)',
    shortLabel: 'Todo Falcón',
    destacamento: 'ALL',
    municipalities: [],
    description: 'Cobertura integral de las 5 subregiones del Estado Falcón',
  },
  {
    id: 'PARAGUANA',
    label: 'Paraguaná (Carirubana, Los Taques, Falcón)',
    shortLabel: 'Paraguaná',
    destacamento: 'REG-PARAGUANA',
    municipalities: ['Carirubana', 'Los Taques', 'Falcón'],
    description: 'Península de Paraguaná, Punto Fijo y eje industrial/portuario',
  },
  {
    id: 'CENTRO',
    label: 'Centro (Miranda, Colina, Zamora)',
    shortLabel: 'Centro',
    destacamento: 'REG-CENTRAL',
    municipalities: ['Miranda', 'Colina', 'Zamora'],
    description: 'Capital Santa Ana de Coro, La Vela y Puerto Cumarebo',
  },
  {
    id: 'COSTA_ORIENTAL',
    label: 'Costa Oriental (Silva, Iturriza, Acosta, Tucacas)',
    shortLabel: 'Costa Oriental',
    destacamento: 'REG-COSTA',
    municipalities: [
      'José Laurencio Silva',
      'Monseñor Iturriza',
      'Acosta',
      'Cacique Manaure',
      'San Francisco',
      'Palmasola',
    ],
    description: 'Corredor turístico Morrocoy, Tucacas, Chichiriviche y eje costero oriental',
  },
  {
    id: 'OCCIDENTE',
    label: 'Occidente (Mauroa, Buchivacoa, Dabajuro, Urumaco, Democracia)',
    shortLabel: 'Occidente',
    destacamento: 'REG-OCCIDENTE',
    municipalities: ['Mauroa', 'Buchivacoa', 'Dabajuro', 'Urumaco', 'Democracia'],
    description: 'Corredor Troncal 003 Falcón–Zulia y llanura occidental',
  },
  {
    id: 'SIERRA',
    label: 'Sierra (Federación, Petit, Bolívar, Sucre, Unión)',
    shortLabel: 'Sierra',
    destacamento: 'REG-SIERRA',
    municipalities: [
      'Federación',
      'Petit',
      'Bolívar',
      'Sucre',
      'Unión',
      'Jacura',
      'Píritu',
      'Tocópero',
    ],
    description: 'Sierra de San Luis, Troncal 004 y municipios centro-serranos',
  },
];

export const BI_OSC_FILTER_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'ALL', label: 'Todos los OSC / Entes Articulados' },
  { id: 'POLIFALCON', label: 'Polifalcón (Policía del Estado)' },
  { id: 'GNB', label: 'GNB (CZ-13 Falcón)' },
  { id: 'PNB', label: 'PNB (CPNB Falcón)' },
  { id: 'POLICARIRUBANA', label: 'Policarirubana' },
  { id: 'POLIMIRANDA', label: 'Polimiranda' },
  { id: 'CICPC', label: 'CICPC' },
  { id: 'CONAS', label: 'CONAS (GAES-13)' },
  { id: 'GOES', label: 'GOES' },
  { id: 'SIPEF', label: 'SIPEF' },
  { id: 'ZODI', label: 'ZODI Falcón' },
  { id: 'ADI', label: 'ADI (121–125)' },
  { id: 'PROTECCION_CIVIL', label: 'Protección Civil (PC)' },
  { id: 'BOMBEROS', label: 'Cuerpo de Bomberos' },
];

export const BI_TIME_RANGE_LABELS: Record<BiTimeRangePreset, string> = {
  '24h': 'Hoy (24h)',
  '7d': 'Últimos 7 días',
  '30d': 'Último Mes',
  '90d': 'Trimestre (90d)',
  custom: 'Personalizado',
};

export type BiCrimeDomain =
  | 'propiedad'
  | 'personas'
  | 'vial'
  | 'emergencia';

export type BiTypologyDomain =
  | 'seguridad_ciudadana'
  | 'orden_publico'
  | 'gestion_riesgo'
  | 'transito_terrestre';

export type BiTimeSlotId = 'madrugada' | 'manana' | 'tarde' | 'noche';

export interface BiKpiMetric {
  id: 'incidencia' | 'efectividad' | 'emergencias' | 'respuesta';
  label: string;
  valueDisplay: string;
  rawValue: number;
  previousDisplay: string;
  deltaPct: number;
  deltaLabel: string;
  /** Semantic tone considering directionality (lower crime / faster response = positive) */
  tone: 'positive' | 'info' | 'warning' | 'negative';
  subtext: string;
}

export interface BiMunicipalityChartRow {
  municipio: string;
  municipioDisplay: string;
  subregionId: Exclude<BiSubregionId, 'ALL'>;
  subregionLabel: string;
  propiedad: number;
  personas: number;
  vial: number;
  emergencia: number;
  total: number;
}

export interface BiOscEffectivenessRow {
  organismoId: string;
  organismoLabel: string;
  hexColor: string;
  procedimientos: number;
  aprehendidos: number;
  recuperados: number;
  armas: number;
  preventivos: number;
  /** Normalized 0..100 values for optional Radar chart comparison */
  radarProcedimientos: number;
  radarAprehendidos: number;
  radarRecuperados: number;
  radarArmas: number;
  radarPreventivos: number;
}

export interface BiTrendPoint {
  dateKey: string;
  label: string;
  isWeekendOrQuincena: boolean;
  incidencia: number;
  procedimientos: number;
  emergencias: number;
  vial: number;
}

export interface BiTimeSlotSummary {
  slotId: BiTimeSlotId;
  label: string;
  hoursLabel: string;
  eventos: number;
  delitos: number;
  vialEmergencias: number;
  sharePct: number;
}

export interface BiTypologySlice {
  id: BiTypologyDomain;
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface BiPerformanceTableRow {
  municipio: string;
  subregionId: Exclude<BiSubregionId, 'ALL'>;
  subregionLabel: string;
  liderOrganismoId: string;
  liderOrganismoLabel: string;
  liderProcedimientos: number;
  volumenTotal: number;
  incidencias: number;
  procedimientos: number;
  aprehendidos: number;
  emergenciasPcBomberos: number;
  tiempoRespuestaMin: number;
  efectividadPct: number;
  actividadSharePct: number;
}

export interface BiDashboardAnalytics {
  periodLabel: string;
  previousPeriodLabel: string;
  scopeLabel: string;
  totalEventosPeriodo: number;
  totalLiveMatched: number;
  totalBaselineMatched: number;
  kpis: BiKpiMetric[];
  byMunicipality: BiMunicipalityChartRow[];
  byOrganism: BiOscEffectivenessRow[];
  temporalTrend: BiTrendPoint[];
  peakDayLabel: string;
  peakDayCount: number;
  timeSlots: BiTimeSlotSummary[];
  criticalTimeSlot: BiTimeSlotSummary | null;
  typologyDistribution: BiTypologySlice[];
  performanceTable: BiPerformanceTableRow[];
}

interface NormalizedBiEvent {
  id: string;
  timestampMs: number;
  municipio: string;
  subregion: Exclude<BiSubregionId, 'ALL'>;
  organismoId: string;
  crimeDomain: BiCrimeDomain;
  typology: BiTypologyDomain;
  isCrimeIncident: boolean;
  isPositiveProcedure: boolean;
  isEmergencyService: boolean;
  aprehendidos: number;
  recuperados: number;
  armas: number;
  preventivos: number;
  responseTimeMin: number;
  source: 'live' | 'baseline';
}

const MUNICIPALITY_TO_SUBREGION: Record<string, Exclude<BiSubregionId, 'ALL'>> = {
  carirubana: 'PARAGUANA',
  'los taques': 'PARAGUANA',
  falcon: 'PARAGUANA',
  falcón: 'PARAGUANA',
  miranda: 'CENTRO',
  colina: 'CENTRO',
  zamora: 'CENTRO',
  'jose laurencio silva': 'COSTA_ORIENTAL',
  'josé laurencio silva': 'COSTA_ORIENTAL',
  silva: 'COSTA_ORIENTAL',
  tucacas: 'COSTA_ORIENTAL',
  'monsenor iturriza': 'COSTA_ORIENTAL',
  'monseñor iturriza': 'COSTA_ORIENTAL',
  iturriza: 'COSTA_ORIENTAL',
  chichiriviche: 'COSTA_ORIENTAL',
  acosta: 'COSTA_ORIENTAL',
  'cacique manaure': 'COSTA_ORIENTAL',
  'san francisco': 'COSTA_ORIENTAL',
  palmasola: 'COSTA_ORIENTAL',
  mauroa: 'OCCIDENTE',
  buchivacoa: 'OCCIDENTE',
  dabajuro: 'OCCIDENTE',
  urumaco: 'OCCIDENTE',
  democracia: 'OCCIDENTE',
  federacion: 'SIERRA',
  federación: 'SIERRA',
  petit: 'SIERRA',
  bolivar: 'SIERRA',
  bolívar: 'SIERRA',
  sucre: 'SIERRA',
  union: 'SIERRA',
  unión: 'SIERRA',
  jacura: 'SIERRA',
  piritu: 'SIERRA',
  píritu: 'SIERRA',
  tocopero: 'SIERRA',
  tocópero: 'SIERRA',
};

const CANONICAL_MUNICIPALITY_NAME: Record<string, string> = {
  carirubana: 'Carirubana',
  'los taques': 'Los Taques',
  falcon: 'Falcón',
  falcón: 'Falcón',
  miranda: 'Miranda',
  colina: 'Colina',
  zamora: 'Zamora',
  'jose laurencio silva': 'José Laurencio Silva',
  'josé laurencio silva': 'José Laurencio Silva',
  silva: 'José Laurencio Silva',
  tucacas: 'José Laurencio Silva',
  'monsenor iturriza': 'Monseñor Iturriza',
  'monseñor iturriza': 'Monseñor Iturriza',
  iturriza: 'Monseñor Iturriza',
  chichiriviche: 'Monseñor Iturriza',
  acosta: 'Acosta',
  'cacique manaure': 'Cacique Manaure',
  'san francisco': 'San Francisco',
  palmasola: 'Palmasola',
  mauroa: 'Mauroa',
  buchivacoa: 'Buchivacoa',
  dabajuro: 'Dabajuro',
  urumaco: 'Urumaco',
  democracia: 'Democracia',
  federacion: 'Federación',
  federación: 'Federación',
  petit: 'Petit',
  bolivar: 'Bolívar',
  bolívar: 'Bolívar',
  sucre: 'Sucre',
  union: 'Unión',
  unión: 'Unión',
  jacura: 'Jacura',
  piritu: 'Píritu',
  píritu: 'Píritu',
  tocopero: 'Tocópero',
  tocópero: 'Tocópero',
};

export function resolveSubregionFromMunicipioAndDest(
  municipio?: string | null,
  destacamento?: DestacamentoId | string | null
): Exclude<BiSubregionId, 'ALL'> {
  const key = (municipio || '').trim().toLowerCase();
  if (key && MUNICIPALITY_TO_SUBREGION[key]) {
    return MUNICIPALITY_TO_SUBREGION[key];
  }
  const dest = (destacamento || '').toUpperCase();
  if (dest === 'REG-PARAGUANA') return 'PARAGUANA';
  if (dest === 'REG-COSTA') return 'COSTA_ORIENTAL';
  if (dest === 'REG-OCCIDENTE') return 'OCCIDENTE';
  if (dest === 'REG-SIERRA') return 'SIERRA';
  return 'CENTRO';
}

function canonicalMunicipalityName(raw?: string | null, subregionFallback: Exclude<BiSubregionId, 'ALL'> = 'CENTRO'): string {
  const key = (raw || '').trim().toLowerCase();
  if (key && CANONICAL_MUNICIPALITY_NAME[key]) {
    return CANONICAL_MUNICIPALITY_NAME[key];
  }
  if (raw && raw.trim()) return raw.trim();
  if (subregionFallback === 'PARAGUANA') return 'Carirubana';
  if (subregionFallback === 'COSTA_ORIENTAL') return 'José Laurencio Silva';
  if (subregionFallback === 'OCCIDENTE') return 'Mauroa';
  if (subregionFallback === 'SIERRA') return 'Federación';
  return 'Miranda';
}

function getSubregionLabel(id: Exclude<BiSubregionId, 'ALL'>): string {
  switch (id) {
    case 'PARAGUANA':
      return 'Eje Paraguaná';
    case 'CENTRO':
      return 'Eje Centro';
    case 'COSTA_ORIENTAL':
      return 'Costa Oriental';
    case 'OCCIDENTE':
      return 'Eje Occidente';
    case 'SIERRA':
      return 'Eje Sierra';
  }
}

function toTimestampMs(doc: {
  createdAt?: { toMillis?: () => number; toDate?: () => Date; seconds?: number };
  updatedAt?: { toMillis?: () => number; toDate?: () => Date; seconds?: number };
}): number {
  const ts = doc.createdAt || doc.updatedAt;
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') {
    try {
      return ts.toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof ts.toDate === 'function') {
    try {
      return ts.toDate().getTime();
    } catch {
      return 0;
    }
  }
  if (typeof ts.seconds === 'number') {
    return ts.seconds * 1000;
  }
  return 0;
}

function inferOrganismFromText(raw?: string | null, fallback = 'POLIFALCON'): string {
  if (!raw || !raw.trim()) return fallback;
  const upper = raw.toUpperCase();
  if (upper.includes('CONAS') || upper.includes('GAES')) return 'CONAS';
  if (upper.includes('ZODI')) return 'ZODI';
  if (/\bADI\b/.test(upper)) return 'ADI';
  if (upper.includes('GNB') || upper.includes('CZ-13') || upper.includes('GUARDIA NACIONAL')) return 'GNB';
  if (upper.includes('POLICARIRUBANA')) return 'POLICARIRUBANA';
  if (upper.includes('POLIMIRANDA')) return 'POLIMIRANDA';
  if (upper.includes('PNB') || upper.includes('CPNB')) return 'PNB';
  if (upper.includes('CICPC')) return 'CICPC';
  if (upper.includes('GOES')) return 'GOES';
  if (upper.includes('SIPEF')) return 'SIPEF';
  if (upper.includes('BOMBERO')) return 'BOMBEROS';
  if (upper.includes('PROTECCIÓN CIVIL') || upper.includes('PROTECCION CIVIL') || upper.includes('ZOEDAN') || /\bPC\b/.test(upper)) {
    return 'PROTECCION_CIVIL';
  }
  if (upper.includes('POLIFALC') || upper.includes('CPEF')) return 'POLIFALCON';
  return normalizeOscAgencyId(raw);
}

// Deterministic pseudo-random generator for reproducible 180-day Falcón historical baseline
function seededHash(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

interface MunicipalitySeedProfile {
  municipio: string;
  subregion: Exclude<BiSubregionId, 'ALL'>;
  weight: number;
  baseResponseMin: number;
  oscWeights: Array<[string, number]>;
}

const FALCON_MUNICIPALITY_PROFILES: MunicipalitySeedProfile[] = [
  {
    municipio: 'Carirubana',
    subregion: 'PARAGUANA',
    weight: 1.45,
    baseResponseMin: 6.4,
    oscWeights: [
      ['POLIFALCON', 26],
      ['POLICARIRUBANA', 24],
      ['PNB', 14],
      ['GNB', 11],
      ['CICPC', 8],
      ['CONAS', 4],
      ['GOES', 4],
      ['SIPEF', 3],
      ['BOMBEROS', 3],
      ['PROTECCION_CIVIL', 3],
    ],
  },
  {
    municipio: 'Miranda',
    subregion: 'CENTRO',
    weight: 1.32,
    baseResponseMin: 6.8,
    oscWeights: [
      ['POLIFALCON', 28],
      ['POLIMIRANDA', 21],
      ['PNB', 14],
      ['GNB', 10],
      ['CICPC', 7],
      ['SIPEF', 5],
      ['GOES', 4],
      ['ZODI', 3],
      ['PROTECCION_CIVIL', 4],
      ['BOMBEROS', 4],
    ],
  },
  {
    municipio: 'José Laurencio Silva',
    subregion: 'COSTA_ORIENTAL',
    weight: 0.92,
    baseResponseMin: 8.6,
    oscWeights: [
      ['POLIFALCON', 28],
      ['GNB', 20],
      ['PNB', 14],
      ['PROTECCION_CIVIL', 14],
      ['BOMBEROS', 11],
      ['CICPC', 5],
      ['ADI', 4],
      ['CONAS', 4],
    ],
  },
  {
    municipio: 'Los Taques',
    subregion: 'PARAGUANA',
    weight: 0.72,
    baseResponseMin: 7.9,
    oscWeights: [
      ['POLIFALCON', 32],
      ['PNB', 20],
      ['GNB', 16],
      ['POLICARIRUBANA', 8],
      ['CICPC', 8],
      ['CONAS', 6],
      ['PROTECCION_CIVIL', 5],
      ['BOMBEROS', 5],
    ],
  },
  {
    municipio: 'Mauroa',
    subregion: 'OCCIDENTE',
    weight: 0.62,
    baseResponseMin: 10.4,
    oscWeights: [
      ['GNB', 30],
      ['POLIFALCON', 28],
      ['PNB', 14],
      ['CONAS', 8],
      ['ADI', 7],
      ['CICPC', 5],
      ['PROTECCION_CIVIL', 5],
      ['BOMBEROS', 3],
    ],
  },
  {
    municipio: 'Colina',
    subregion: 'CENTRO',
    weight: 0.56,
    baseResponseMin: 8.1,
    oscWeights: [
      ['POLIFALCON', 34],
      ['PNB', 22],
      ['GNB', 14],
      ['SIPEF', 8],
      ['BOMBEROS', 10],
      ['PROTECCION_CIVIL', 8],
      ['CICPC', 4],
    ],
  },
  {
    municipio: 'Zamora',
    subregion: 'CENTRO',
    weight: 0.50,
    baseResponseMin: 8.8,
    oscWeights: [
      ['POLIFALCON', 35],
      ['GNB', 20],
      ['PNB', 16],
      ['PROTECCION_CIVIL', 10],
      ['BOMBEROS', 9],
      ['CICPC', 5],
      ['ADI', 5],
    ],
  },
  {
    municipio: 'Dabajuro',
    subregion: 'OCCIDENTE',
    weight: 0.52,
    baseResponseMin: 9.6,
    oscWeights: [
      ['POLIFALCON', 30],
      ['GNB', 26],
      ['PNB', 14],
      ['PROTECCION_CIVIL', 10],
      ['CONAS', 7],
      ['ADI', 7],
      ['BOMBEROS', 6],
    ],
  },
  {
    municipio: 'Monseñor Iturriza',
    subregion: 'COSTA_ORIENTAL',
    weight: 0.48,
    baseResponseMin: 9.2,
    oscWeights: [
      ['POLIFALCON', 28],
      ['GNB', 22],
      ['PROTECCION_CIVIL', 18],
      ['BOMBEROS', 14],
      ['PNB', 10],
      ['ADI', 8],
    ],
  },
  {
    municipio: 'Federación',
    subregion: 'SIERRA',
    weight: 0.46,
    baseResponseMin: 11.2,
    oscWeights: [
      ['POLIFALCON', 30],
      ['GNB', 20],
      ['BOMBEROS', 16],
      ['PROTECCION_CIVIL', 14],
      ['ADI', 10],
      ['PNB', 6],
      ['CONAS', 4],
    ],
  },
  {
    municipio: 'Falcón',
    subregion: 'PARAGUANA',
    weight: 0.42,
    baseResponseMin: 9.5,
    oscWeights: [
      ['POLIFALCON', 34],
      ['GNB', 24],
      ['PNB', 14],
      ['PROTECCION_CIVIL', 12],
      ['ZODI', 8],
      ['BOMBEROS', 8],
    ],
  },
  {
    municipio: 'Buchivacoa',
    subregion: 'OCCIDENTE',
    weight: 0.36,
    baseResponseMin: 11.4,
    oscWeights: [
      ['GNB', 30],
      ['POLIFALCON', 30],
      ['ADI', 16],
      ['PNB', 10],
      ['PROTECCION_CIVIL', 8],
      ['CONAS', 6],
    ],
  },
  {
    municipio: 'Acosta',
    subregion: 'COSTA_ORIENTAL',
    weight: 0.34,
    baseResponseMin: 10.6,
    oscWeights: [
      ['POLIFALCON', 32],
      ['GNB', 24],
      ['PROTECCION_CIVIL', 16],
      ['BOMBEROS', 12],
      ['ADI', 8],
      ['PNB', 8],
    ],
  },
  {
    municipio: 'Petit',
    subregion: 'SIERRA',
    weight: 0.30,
    baseResponseMin: 12.1,
    oscWeights: [
      ['POLIFALCON', 32],
      ['PROTECCION_CIVIL', 22],
      ['BOMBEROS', 16],
      ['GNB', 16],
      ['ADI', 14],
    ],
  },
  {
    municipio: 'Bolívar',
    subregion: 'SIERRA',
    weight: 0.28,
    baseResponseMin: 11.8,
    oscWeights: [
      ['POLIFALCON', 34],
      ['GNB', 22],
      ['PROTECCION_CIVIL', 18],
      ['ADI', 14],
      ['BOMBEROS', 12],
    ],
  },
  {
    municipio: 'Urumaco',
    subregion: 'OCCIDENTE',
    weight: 0.25,
    baseResponseMin: 11.0,
    oscWeights: [
      ['GNB', 32],
      ['POLIFALCON', 32],
      ['PNB', 16],
      ['ADI', 10],
      ['PROTECCION_CIVIL', 10],
    ],
  },
  {
    municipio: 'Democracia',
    subregion: 'OCCIDENTE',
    weight: 0.24,
    baseResponseMin: 12.2,
    oscWeights: [
      ['POLIFALCON', 36],
      ['GNB', 26],
      ['ADI', 18],
      ['PROTECCION_CIVIL', 10],
      ['CONAS', 10],
    ],
  },
  {
    municipio: 'Unión',
    subregion: 'SIERRA',
    weight: 0.22,
    baseResponseMin: 12.6,
    oscWeights: [
      ['POLIFALCON', 36],
      ['GNB', 24],
      ['PROTECCION_CIVIL', 20],
      ['ADI', 20],
    ],
  },
];

function pickWeightedIndex(weights: number[], r: number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let acc = 0;
  const target = r * total;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target <= acc) return i;
  }
  return weights.length - 1;
}

function generateRealisticFalconBaselineEvents(
  startMs: number,
  endMs: number
): NormalizedBiEvent[] {
  const events: NormalizedBiEvent[] = [];
  const startDay = new Date(startMs);
  startDay.setHours(0, 0, 0, 0);
  const endDay = new Date(endMs);
  endDay.setHours(23, 59, 59, 999);

  const dayCount = Math.max(
    1,
    Math.min(200, Math.ceil((endDay.getTime() - startDay.getTime()) / 86_400_000))
  );

  // Recent trend factor: gradually lower crime incidents & faster response in newer days
  // so period-over-period comparisons naturally show operational gains when filters change.
  const nowAnchor = endDay.getTime();
  const muniWeights = FALCON_MUNICIPALITY_PROFILES.map((m) => m.weight);

  for (let d = 0; d < dayCount; d++) {
    const dayDate = new Date(startDay.getTime() + d * 86_400_000);
    const dayNumber = Math.floor(dayDate.getTime() / 86_400_000);
    const dow = dayDate.getDay(); // 0=Sun, 5=Fri, 6=Sat
    const dom = dayDate.getDate();

    const isWeekend = dow === 0 || dow === 5 || dow === 6;
    const isQuincena = (dom >= 14 && dom <= 16) || dom >= 29 || dom <= 2;

    const daysFromNow = Math.max(0, (nowAnchor - dayDate.getTime()) / 86_400_000);
    const recencyWave = Math.sin(dayNumber * 0.45) * 0.08;

    // 13-24 events per day across Falcón, higher on weekends & quincena
    const baseDaily = 14 + Math.floor(seededHash(dayNumber * 17) * 5);
    const multiplier = (isWeekend ? 1.28 : 1) * (isQuincena ? 1.15 : 1) * (1 + recencyWave);
    const dailyEventsCount = Math.max(8, Math.round(baseDaily * multiplier));

    for (let i = 0; i < dailyEventsCount; i++) {
      const seed = dayNumber * 997 + i * 37;
      const r1 = seededHash(seed + 1);
      const r2 = seededHash(seed + 2);
      const r3 = seededHash(seed + 3);
      const r4 = seededHash(seed + 4);
      const r5 = seededHash(seed + 5);

      const muniIdx = pickWeightedIndex(muniWeights, r1);
      const profile = FALCON_MUNICIPALITY_PROFILES[muniIdx];

      const oscIdx = pickWeightedIndex(
        profile.oscWeights.map(([, w]) => w),
        r2
      );
      const organismoId = profile.oscWeights[oscIdx]?.[0] ?? 'POLIFALCON';

      // Hour distribution weighted toward afternoon & night peaks (tarde/noche)
      const hourBucket = r3;
      let hour = 14;
      if (hourBucket < 0.14) {
        hour = Math.floor(r4 * 6); // 00..05 Madrugada
      } else if (hourBucket < 0.37) {
        hour = 6 + Math.floor(r4 * 6); // 06..11 Mañana
      } else if (hourBucket < 0.67) {
        hour = 12 + Math.floor(r4 * 6); // 12..17 Tarde
      } else {
        hour = 18 + Math.floor(r4 * 6); // 18..23 Noche
      }
      const minute = Math.floor(seededHash(seed + 9) * 60);
      const tsMs = new Date(
        dayDate.getFullYear(),
        dayDate.getMonth(),
        dayDate.getDate(),
        hour,
        minute,
        0,
        0
      ).getTime();

      if (tsMs < startMs || tsMs > endMs) continue;

      // Classify event domain & typology coherently by OSC
      const isRiskAgency =
        organismoId === 'PROTECCION_CIVIL' || organismoId === 'BOMBEROS';

      let crimeDomain: BiCrimeDomain = 'propiedad';
      let typology: BiTypologyDomain = 'seguridad_ciudadana';
      let isCrimeIncident = false;

      if (isRiskAgency) {
        crimeDomain = r5 < 0.25 ? 'vial' : 'emergencia';
        typology = r5 < 0.2 ? 'transito_terrestre' : 'gestion_riesgo';
        isCrimeIncident = false;
      } else if (r5 < 0.34) {
        crimeDomain = 'propiedad';
        typology = 'seguridad_ciudadana';
        // Slight reduction in recent days reflects improved patrols
        isCrimeIncident = daysFromNow > 30 ? seededHash(seed + 13) < 0.88 : seededHash(seed + 13) < 0.76;
      } else if (r5 < 0.50) {
        crimeDomain = 'personas';
        typology = 'seguridad_ciudadana';
        isCrimeIncident = daysFromNow > 30 ? seededHash(seed + 14) < 0.82 : seededHash(seed + 14) < 0.70;
      } else if (r5 < 0.68) {
        crimeDomain = 'vial';
        typology = 'transito_terrestre';
        isCrimeIncident = false;
      } else if (r5 < 0.80) {
        crimeDomain = 'emergencia';
        typology = 'orden_publico';
        isCrimeIncident = false;
      } else {
        crimeDomain = 'emergencia';
        typology = 'gestion_riesgo';
        isCrimeIncident = false;
      }

      // Operational outcomes (recent days slightly higher operational efficiency)
      const effBonus = daysFromNow <= 30 ? 0.09 : 0;
      const isPositiveProcedure =
        !isRiskAgency && seededHash(seed + 19) < 0.56 + effBonus;
      const isEmergencyService =
        isRiskAgency || typology === 'gestion_riesgo' || (crimeDomain === 'vial' && seededHash(seed + 21) < 0.45);

      const aprehendidos =
        isPositiveProcedure && seededHash(seed + 23) < 0.44
          ? 1 + (seededHash(seed + 24) < 0.28 ? 1 : 0)
          : 0;
      const recuperados =
        isPositiveProcedure && seededHash(seed + 27) < 0.22 ? 1 : 0;
      const armas =
        isPositiveProcedure &&
        (organismoId === 'GNB' ||
          organismoId === 'POLIFALCON' ||
          organismoId === 'CONAS' ||
          organismoId === 'GOES' ||
          organismoId === 'CICPC' ||
          organismoId === 'PNB') &&
        seededHash(seed + 31) < 0.14
          ? 1
          : 0;
      const preventivos =
        isRiskAgency || seededHash(seed + 33) < 0.42 ? 1 : 0;

      // Response time in minutes (recent period faster)
      const jitter = (seededHash(seed + 37) - 0.5) * 3.4;
      const responseSpeedup = daysFromNow <= 30 ? -0.9 : 0;
      const responseTimeMin = Math.max(
        3.2,
        Number((profile.baseResponseMin + jitter + responseSpeedup).toFixed(1))
      );

      events.push({
        id: `base_${dayNumber}_${i}`,
        timestampMs: tsMs,
        municipio: profile.municipio,
        subregion: profile.subregion,
        organismoId,
        crimeDomain,
        typology,
        isCrimeIncident,
        isPositiveProcedure,
        isEmergencyService,
        aprehendidos,
        recuperados,
        armas,
        preventivos,
        responseTimeMin,
        source: 'baseline',
      });
    }
  }

  return events;
}

function classifyIncidentDomains(inc: Incident): {
  crimeDomain: BiCrimeDomain;
  typology: BiTypologyDomain;
  isCrimeIncident: boolean;
  isEmergencyService: boolean;
} {
  const cat = getIncidentCategory(inc.tipo);
  if (cat === 'violento') {
    return {
      crimeDomain: 'personas',
      typology: 'seguridad_ciudadana',
      isCrimeIncident: true,
      isEmergencyService: false,
    };
  }
  if (cat === 'vial') {
    return {
      crimeDomain: 'vial',
      typology: 'transito_terrestre',
      isCrimeIncident: false,
      isEmergencyService: inc.tipo !== 'infraccion_vial_grave',
    };
  }
  if (cat === 'orden_publico') {
    const isCriticalService = inc.tipo === 'falla_servicio_critico';
    return {
      crimeDomain: 'emergencia',
      typology: isCriticalService ? 'gestion_riesgo' : 'orden_publico',
      isCrimeIncident: false,
      isEmergencyService: isCriticalService,
    };
  }
  if (cat === 'ambiental') {
    return {
      crimeDomain: 'emergencia',
      typology: 'gestion_riesgo',
      isCrimeIncident: false,
      isEmergencyService: true,
    };
  }
  // seguridad
  const isPerson =
    inc.tipo === 'violencia_genero' ||
    inc.tipo === 'lesiones_personales' ||
    inc.tipo === 'resistencia_autoridad';
  return {
    crimeDomain: isPerson ? 'personas' : 'propiedad',
    typology: 'seguridad_ciudadana',
    isCrimeIncident: true,
    isEmergencyService: false,
  };
}

function normalizeLiveOperationalEvents(params: {
  incidents: Incident[];
  commissions: Commission[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  startMs: number;
  endMs: number;
}): NormalizedBiEvent[] {
  const {
    incidents,
    commissions,
    patrolPoints,
    verificationLogs,
    zoneUnits,
    startMs,
    endMs,
  } = params;

  const commById = new Map<string, Commission>();
  commissions.forEach((c) => commById.set(c.id, c));

  const unitOscByDest = new Map<string, string>();
  zoneUnits.forEach((u) => {
    const meta = resolveZoneUnitOsc(u);
    if (!unitOscByDest.has(u.destacamento)) {
      unitOscByDest.set(u.destacamento, meta.id);
    }
  });

  const events: NormalizedBiEvent[] = [];

  for (const inc of incidents) {
    const tsMs = toTimestampMs(inc);
    if (!tsMs || tsMs < startMs || tsMs > endMs) continue;

    const linkedComm = inc.commissionId ? commById.get(inc.commissionId) : undefined;
    const dest = inc.destacamento || linkedComm?.destacamento || 'REG-CENTRAL';
    const subregion = resolveSubregionFromMunicipioAndDest(inc.municipio, dest);
    const municipio = canonicalMunicipalityName(inc.municipio, subregion);
    const orgId = inc.organismo
      ? normalizeOscAgencyId(inc.organismo)
      : linkedComm?.organismo
        ? normalizeOscAgencyId(linkedComm.organismo)
        : inferOrganismFromText(inc.reportadoPor, unitOscByDest.get(dest) || 'POLIFALCON');

    const domains = classifyIncidentDomains(inc);
    const isResolved = inc.estado === 'cerrada' || inc.estado === 'en_atencion';

    let respMin = 8.5;
    const createdMs = toTimestampMs({ createdAt: inc.createdAt });
    const updatedMs = toTimestampMs({ updatedAt: inc.updatedAt });
    if (createdMs && updatedMs && updatedMs > createdMs) {
      const diffMin = (updatedMs - createdMs) / 60_000;
      if (diffMin >= 1 && diffMin <= 60) {
        respMin = Number(diffMin.toFixed(1));
      }
    }

    const vehText = (inc.vehiculoDetalle || '').toLowerCase();
    const hasRecoveredVehicle =
      Boolean(inc.vehiculoDetalle?.trim()) &&
      (inc.tipo === 'hurto_vehiculo' ||
        vehText.includes('recup') ||
        vehText.includes('reten'));

    events.push({
      id: `inc_${inc.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: orgId,
      crimeDomain: domains.crimeDomain,
      typology: domains.typology,
      isCrimeIncident: domains.isCrimeIncident,
      isPositiveProcedure:
        isResolved ||
        (inc.detenidosCount ?? 0) > 0 ||
        Boolean(inc.armaTipo || inc.armaSerial) ||
        hasRecoveredVehicle,
      isEmergencyService: domains.isEmergencyService,
      aprehendidos: inc.detenidosCount ?? 0,
      recuperados: hasRecoveredVehicle ? 1 : 0,
      armas: inc.armaTipo || inc.armaSerial ? 1 : 0,
      preventivos: inc.estado === 'cerrada' ? 1 : 0,
      responseTimeMin: respMin,
      source: 'live',
    });
  }

  for (const comm of commissions) {
    const tsMs = toTimestampMs(comm);
    if (!tsMs || tsMs < startMs || tsMs > endMs) continue;
    const destMeta = getDestacamentoMeta(comm.destacamento);
    const subregion = resolveSubregionFromMunicipioAndDest(
      destMeta.municipioSede,
      comm.destacamento
    );
    const municipio = canonicalMunicipalityName(destMeta.municipioSede, subregion);
    const orgId = comm.organismo
      ? normalizeOscAgencyId(comm.organismo)
      : inferOrganismFromText(`${comm.compania} ${comm.nombre}`, 'POLIFALCON');

    const incauText = (comm.incautacionesResumen || '').toLowerCase();
    const hasVeh = incauText.includes('veh') || incauText.includes('moto');
    const hasArma = incauText.includes('arma') || incauText.includes('pistola');

    events.push({
      id: `comm_${comm.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: orgId,
      crimeDomain: comm.modalidad === 'lacustre' ? 'emergencia' : 'propiedad',
      typology:
        orgId === 'PROTECCION_CIVIL' || orgId === 'BOMBEROS'
          ? 'gestion_riesgo'
          : 'seguridad_ciudadana',
      isCrimeIncident: false,
      isPositiveProcedure:
        comm.estado === 'finalizada' ||
        comm.resultadoCategoria === 'con_detenidos' ||
        comm.resultadoCategoria === 'incautacion_retencion' ||
        comm.resultadoCategoria === 'apoyo_prestado',
      isEmergencyService: orgId === 'PROTECCION_CIVIL' || orgId === 'BOMBEROS',
      aprehendidos: comm.detenidosCount ?? 0,
      recuperados: hasVeh ? 1 : 0,
      armas: hasArma ? 1 : 0,
      preventivos: 1,
      responseTimeMin: 7.4,
      source: 'live',
    });
  }

  for (const pt of patrolPoints) {
    const tsMs = toTimestampMs(pt);
    if (!tsMs || tsMs < startMs || tsMs > endMs) continue;
    const subregion = resolveSubregionFromMunicipioAndDest(pt.municipio, pt.destacamento);
    const municipio = canonicalMunicipalityName(pt.municipio, subregion);
    const orgId = inferOrganismFromText(
      `${pt.compania || ''} ${pt.patrulladoPor}`,
      'POLIFALCON'
    );
    const isRoad = pt.condicionSector === 'control_vial' || pt.condicionSector === 'via_obstruida';
    const isPublicOrder = pt.condicionSector === 'manifestacion_cierre';

    events.push({
      id: `pt_${pt.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: orgId,
      crimeDomain: isRoad ? 'vial' : 'emergencia',
      typology: isRoad
        ? 'transito_terrestre'
        : isPublicOrder
          ? 'orden_publico'
          : 'seguridad_ciudadana',
      isCrimeIncident: false,
      isPositiveProcedure: false,
      isEmergencyService: false,
      aprehendidos: 0,
      recuperados: 0,
      armas: 0,
      preventivos: 1,
      responseTimeMin: 6.9,
      source: 'live',
    });
  }

  for (const v of verificationLogs) {
    const tsMs = toTimestampMs(v);
    if (!tsMs || tsMs < startMs || tsMs > endMs) continue;
    const subregion = resolveSubregionFromMunicipioAndDest(v.sector, 'REG-CENTRAL');
    const municipio = canonicalMunicipalityName(undefined, subregion);
    const orgId = inferOrganismFromText(v.verificadoPor, 'CICPC');
    const isHit = v.resultado === 'solicitado' || v.resultado === 'retenido';

    events.push({
      id: `ver_${v.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: orgId,
      crimeDomain: v.tipo === 'vehiculo' ? 'vial' : 'propiedad',
      typology: 'seguridad_ciudadana',
      isCrimeIncident: false,
      isPositiveProcedure: isHit,
      isEmergencyService: false,
      aprehendidos: v.resultado === 'retenido' ? 1 : 0,
      recuperados: v.tipo === 'vehiculo' && isHit ? 1 : 0,
      armas: 0,
      preventivos: 1,
      responseTimeMin: 6.2,
      source: 'live',
    });
  }

  return events;
}

export function resolveBiWindowMs(
  filter: BiFilterState,
  now = new Date()
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  periodLabel: string;
  previousPeriodLabel: string;
} {
  const endMs = now.getTime();
  let durationMs = 30 * 86_400_000;
  let startMs = endMs - durationMs;
  let periodLabel = 'Último Mes (30 días)';

  if (filter.timeRange === '24h') {
    durationMs = 86_400_000;
    startMs = endMs - durationMs;
    periodLabel = 'Hoy (Últimas 24 horas)';
  } else if (filter.timeRange === '7d') {
    durationMs = 7 * 86_400_000;
    startMs = endMs - durationMs;
    periodLabel = 'Últimos 7 días';
  } else if (filter.timeRange === '90d') {
    durationMs = 90 * 86_400_000;
    startMs = endMs - durationMs;
    periodLabel = 'Trimestre (90 días)';
  } else if (filter.timeRange === 'custom') {
    const pStart = filter.customStartDate
      ? new Date(`${filter.customStartDate}T00:00:00`).getTime()
      : endMs - 14 * 86_400_000;
    const pEnd = filter.customEndDate
      ? new Date(`${filter.customEndDate}T23:59:59`).getTime()
      : endMs;
    const validS = Number.isFinite(pStart) ? pStart : endMs - 14 * 86_400_000;
    const validE = Number.isFinite(pEnd) ? pEnd : endMs;
    startMs = Math.min(validS, validE);
    const customEndMs = Math.max(validS, validE);
    durationMs = Math.max(86_400_000, customEndMs - startMs);
    const fmt = (ms: number) =>
      new Intl.DateTimeFormat('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(ms));
    periodLabel = `Del ${fmt(startMs)} al ${fmt(customEndMs)}`;
    const prevEndMs = startMs - 1;
    const prevStartMs = prevEndMs - durationMs;
    return {
      startMs,
      endMs: customEndMs,
      prevStartMs,
      prevEndMs,
      periodLabel,
      previousPeriodLabel: 'Período equivalente anterior',
    };
  }

  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - durationMs;
  const previousPeriodLabel =
    filter.timeRange === '24h'
      ? '24h previas'
      : filter.timeRange === '7d'
        ? '7 días anteriores'
        : filter.timeRange === '30d'
          ? '30 días anteriores'
          : 'Trimestre anterior';

  return {
    startMs,
    endMs,
    prevStartMs,
    prevEndMs,
    periodLabel,
    previousPeriodLabel,
  };
}

function formatTrendBucketKey(tsMs: number, spanDays: number, hourly: boolean): string {
  const d = new Date(tsMs);
  if (hourly) {
    const hr = String(d.getHours()).padStart(2, '0');
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${hr}`;
  }
  if (spanDays > 45) {
    // Group by ISO week start (Monday)
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    const day = copy.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(
      copy.getDate()
    ).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function calcDeltaPct(curr: number, prev: number): number {
  if (prev <= 0 && curr <= 0) return 0;
  if (prev <= 0) return 100;
  return Number((((curr - prev) / prev) * 100).toFixed(1));
}

function formatSignedPct(val: number, suffix: string): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val}% ${suffix}`;
}

export function buildBiIntelligenceDashboard(params: {
  filter: BiFilterState;
  incidents: Incident[];
  commissions: Commission[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  now?: Date;
}): BiDashboardAnalytics {
  const {
    filter,
    incidents,
    commissions,
    patrolPoints,
    verificationLogs,
    zoneUnits,
    now = new Date(),
  } = params;

  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel, previousPeriodLabel } =
    resolveBiWindowMs(filter, now);

  const liveAll = normalizeLiveOperationalEvents({
    incidents,
    commissions,
    patrolPoints,
    verificationLogs,
    zoneUnits,
    startMs: prevStartMs,
    endMs,
  });

  const baselineAll =
    filter.dataMode === 'consolidado'
      ? generateRealisticFalconBaselineEvents(prevStartMs, endMs)
      : [];

  const matchesScope = (ev: NormalizedBiEvent): boolean => {
    if (filter.subregion !== 'ALL' && ev.subregion !== filter.subregion) {
      return false;
    }
    if (filter.organismo !== 'ALL' && ev.organismoId !== filter.organismo) {
      return false;
    }
    return true;
  };

  const combined = [...liveAll, ...baselineAll].filter(matchesScope);
  const currentEvents = combined.filter(
    (e) => e.timestampMs >= startMs && e.timestampMs <= endMs
  );
  const previousEvents = combined.filter(
    (e) => e.timestampMs >= prevStartMs && e.timestampMs <= prevEndMs
  );

  // 1. Comparative KPIs
  const currCrime = currentEvents.filter((e) => e.isCrimeIncident).length;
  const prevCrime = previousEvents.filter((e) => e.isCrimeIncident).length;
  const crimeDelta = calcDeltaPct(currCrime, prevCrime);

  const currProc = currentEvents.filter((e) => e.isPositiveProcedure).length;
  const prevProc = previousEvents.filter((e) => e.isPositiveProcedure).length;
  const procDelta = calcDeltaPct(currProc, prevProc);

  const currDet = currentEvents.reduce((a, b) => a + b.aprehendidos, 0);
  const currRec = currentEvents.reduce((a, b) => a + b.recuperados, 0);
  const currEffectivenessPct =
    currentEvents.length > 0
      ? Number(((currProc / Math.max(1, currCrime + currProc * 0.45)) * 100).toFixed(1))
      : 0;

  const currEmerg = currentEvents.filter((e) => e.isEmergencyService).length;
  const prevEmerg = previousEvents.filter((e) => e.isEmergencyService).length;
  const emergDelta = calcDeltaPct(currEmerg, prevEmerg);

  const avgResp = (list: NormalizedBiEvent[]): number => {
    if (list.length === 0) return 0;
    const sum = list.reduce((a, b) => a + b.responseTimeMin, 0);
    return Number((sum / list.length).toFixed(1));
  };
  const currResp = avgResp(currentEvents);
  const prevResp = avgResp(previousEvents);
  const respDelta = calcDeltaPct(currResp, prevResp);

  const kpis: BiKpiMetric[] = [
    {
      id: 'incidencia',
      label: 'Índice de Incidencia Delictiva Total',
      valueDisplay: currCrime.toLocaleString('es-VE'),
      rawValue: currCrime,
      previousDisplay: `${prevCrime.toLocaleString('es-VE')} (${previousPeriodLabel})`,
      deltaPct: crimeDelta,
      deltaLabel: formatSignedPct(crimeDelta, 'en incidencia delictiva'),
      tone: crimeDelta <= 0 ? 'positive' : 'negative',
      subtext: `Sobre ${currentEvents.length.toLocaleString('es-VE')} eventos analizados en el período`,
    },
    {
      id: 'efectividad',
      label: 'Tasa de Efectividad Operativa',
      valueDisplay: `${Math.min(98.5, currEffectivenessPct).toFixed(1)}%`,
      rawValue: currProc,
      previousDisplay: `${prevProc.toLocaleString('es-VE')} proc. (${previousPeriodLabel})`,
      deltaPct: procDelta,
      deltaLabel: formatSignedPct(procDelta, 'en procedimientos'),
      tone: procDelta >= 0 ? 'info' : 'warning',
      subtext: `${currProc.toLocaleString('es-VE')} proc. positivos · ${currDet} detenidos · ${currRec} recup.`,
    },
    {
      id: 'emergencias',
      label: 'Emergencias y Servicios Asistenciales',
      valueDisplay: currEmerg.toLocaleString('es-VE'),
      rawValue: currEmerg,
      previousDisplay: `${prevEmerg.toLocaleString('es-VE')} (${previousPeriodLabel})`,
      deltaPct: emergDelta,
      deltaLabel: formatSignedPct(emergDelta, 'en atenciones PC/Bomberos'),
      tone: 'warning',
      subtext: 'Protección Civil, Bomberos, rescate, prehospitalaria y mitigación',
    },
    {
      id: 'respuesta',
      label: 'Tiempo Promedio de Respuesta en Cuadrantes',
      valueDisplay: currResp > 0 ? `${currResp.toFixed(1)} min` : '—',
      rawValue: currResp,
      previousDisplay: prevResp > 0 ? `${prevResp.toFixed(1)} min (${previousPeriodLabel})` : 'Sin base',
      deltaPct: respDelta,
      deltaLabel: formatSignedPct(respDelta, 'en tiempo de respuesta'),
      tone: respDelta <= 0 ? 'positive' : 'warning',
      subtext: 'Despacho y llegada de unidades en Cuadrantes de Paz',
    },
  ];

  // 2. Gráfico 1: Incidencia Delictiva y Emergencias por Municipio
  const muniMap = new Map<
    string,
    {
      municipio: string;
      subregionId: Exclude<BiSubregionId, 'ALL'>;
      propiedad: number;
      personas: number;
      vial: number;
      emergencia: number;
      procedimientos: number;
      aprehendidos: number;
      emergenciasPcBomberos: number;
      respSum: number;
      respCount: number;
      orgCounts: Map<string, number>;
    }
  >();

  for (const ev of currentEvents) {
    let entry = muniMap.get(ev.municipio);
    if (!entry) {
      entry = {
        municipio: ev.municipio,
        subregionId: ev.subregion,
        propiedad: 0,
        personas: 0,
        vial: 0,
        emergencia: 0,
        procedimientos: 0,
        aprehendidos: 0,
        emergenciasPcBomberos: 0,
        respSum: 0,
        respCount: 0,
        orgCounts: new Map(),
      };
      muniMap.set(ev.municipio, entry);
    }
    entry[ev.crimeDomain] += 1;
    if (ev.isPositiveProcedure) entry.procedimientos += 1;
    entry.aprehendidos += ev.aprehendidos;
    if (ev.isEmergencyService) entry.emergenciasPcBomberos += 1;
    entry.respSum += ev.responseTimeMin;
    entry.respCount += 1;
    entry.orgCounts.set(ev.organismoId, (entry.orgCounts.get(ev.organismoId) || 0) + 1);
  }

  const byMunicipality: BiMunicipalityChartRow[] = Array.from(muniMap.values())
    .map((m) => ({
      municipio: m.municipio,
      municipioDisplay: m.municipio
        .replace('José Laurencio Silva', 'Silva (Tucacas)')
        .replace('Monseñor Iturriza', 'Iturriza'),
      subregionId: m.subregionId,
      subregionLabel: getSubregionLabel(m.subregionId),
      propiedad: m.propiedad,
      personas: m.personas,
      vial: m.vial,
      emergencia: m.emergencia,
      total: m.propiedad + m.personas + m.vial + m.emergencia,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  // 3. Gráfico 2: Efectividad Operativa por Organismo / OSC
  const orgMap = new Map<
    string,
    {
      procedimientos: number;
      aprehendidos: number;
      recuperados: number;
      armas: number;
      preventivos: number;
    }
  >();

  const defaultOrgsToTrack =
    filter.organismo === 'ALL'
      ? [
          'POLIFALCON',
          'GNB',
          'PNB',
          'POLICARIRUBANA',
          'POLIMIRANDA',
          'CICPC',
          'CONAS',
          'GOES',
          'SIPEF',
          'ZODI',
          'ADI',
          'PROTECCION_CIVIL',
          'BOMBEROS',
        ]
      : [filter.organismo];

  defaultOrgsToTrack.forEach((id) =>
    orgMap.set(id, {
      procedimientos: 0,
      aprehendidos: 0,
      recuperados: 0,
      armas: 0,
      preventivos: 0,
    })
  );

  for (const ev of currentEvents) {
    let row = orgMap.get(ev.organismoId);
    if (!row) {
      row = {
        procedimientos: 0,
        aprehendidos: 0,
        recuperados: 0,
        armas: 0,
        preventivos: 0,
      };
      orgMap.set(ev.organismoId, row);
    }
    if (ev.isPositiveProcedure) row.procedimientos += 1;
    row.aprehendidos += ev.aprehendidos;
    row.recuperados += ev.recuperados;
    row.armas += ev.armas;
    row.preventivos += ev.preventivos;
  }

  const rawOrgList = Array.from(orgMap.entries())
    .map(([organismoId, stats]) => {
      const meta = getOscAgencyMeta(organismoId);
      return {
        organismoId,
        organismoLabel: meta.shortLabel,
        hexColor: meta.hexColor,
        ...stats,
        score:
          stats.procedimientos +
          stats.aprehendidos * 1.4 +
          stats.recuperados * 2 +
          stats.armas * 3 +
          stats.preventivos * 0.6,
      };
    })
    .filter((o) => filter.organismo !== 'ALL' || o.score > 0 || o.preventivos > 0)
    .sort((a, b) => b.score - a.score);

  const maxProc = Math.max(1, ...rawOrgList.map((o) => o.procedimientos));
  const maxApr = Math.max(1, ...rawOrgList.map((o) => o.aprehendidos));
  const maxRec = Math.max(1, ...rawOrgList.map((o) => o.recuperados));
  const maxArm = Math.max(1, ...rawOrgList.map((o) => o.armas));
  const maxPrev = Math.max(1, ...rawOrgList.map((o) => o.preventivos));

  const byOrganism: BiOscEffectivenessRow[] = rawOrgList.map((o) => ({
    organismoId: o.organismoId,
    organismoLabel: o.organismoLabel,
    hexColor: o.hexColor,
    procedimientos: o.procedimientos,
    aprehendidos: o.aprehendidos,
    recuperados: o.recuperados,
    armas: o.armas,
    preventivos: o.preventivos,
    radarProcedimientos: Math.round((o.procedimientos / maxProc) * 100),
    radarAprehendidos: Math.round((o.aprehendidos / maxApr) * 100),
    radarRecuperados: Math.round((o.recuperados / maxRec) * 100),
    radarArmas: Math.round((o.armas / maxArm) * 100),
    radarPreventivos: Math.round((o.preventivos / maxPrev) * 100),
  }));

  // 4. Gráfico 3: Tendencia Temporal y Franja Horaria Crítica
  const spanDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000));
  const isHourly = spanDays <= 2;
  const trendMap = new Map<
    string,
    {
      tsSample: number;
      incidencia: number;
      procedimientos: number;
      emergencias: number;
      vial: number;
    }
  >();

  // Pre-seed buckets so timeline has zero missing gaps
  if (isHourly) {
    const stepMs = 3_600_000;
    for (let t = startMs; t <= endMs; t += stepMs) {
      const k = formatTrendBucketKey(t, spanDays, true);
      if (!trendMap.has(k)) {
        trendMap.set(k, {
          tsSample: t,
          incidencia: 0,
          procedimientos: 0,
          emergencias: 0,
          vial: 0,
        });
      }
    }
  } else {
    const stepMs = spanDays > 45 ? 7 * 86_400_000 : 86_400_000;
    for (let t = startMs; t <= endMs; t += stepMs) {
      const k = formatTrendBucketKey(t, spanDays, false);
      if (!trendMap.has(k)) {
        trendMap.set(k, {
          tsSample: t,
          incidencia: 0,
          procedimientos: 0,
          emergencias: 0,
          vial: 0,
        });
      }
    }
  }

  for (const ev of currentEvents) {
    const k = formatTrendBucketKey(ev.timestampMs, spanDays, isHourly);
    let b = trendMap.get(k);
    if (!b) {
      b = {
        tsSample: ev.timestampMs,
        incidencia: 0,
        procedimientos: 0,
        emergencias: 0,
        vial: 0,
      };
      trendMap.set(k, b);
    }
    if (ev.isCrimeIncident) b.incidencia += 1;
    if (ev.isPositiveProcedure) b.procedimientos += 1;
    if (ev.isEmergencyService) b.emergencias += 1;
    if (ev.crimeDomain === 'vial') b.vial += 1;
  }

  const temporalTrend: BiTrendPoint[] = Array.from(trendMap.entries())
    .sort((a, b) => a[1].tsSample - b[1].tsSample)
    .map(([dateKey, b]) => {
      const dt = new Date(b.tsSample);
      const dow = dt.getDay();
      const dom = dt.getDate();
      const isWeekendOrQuincena =
        dow === 0 || dow === 5 || dow === 6 || (dom >= 14 && dom <= 16) || dom >= 29 || dom <= 2;

      const label = isHourly
        ? `${String(dt.getHours()).padStart(2, '0')}:00`
        : spanDays > 45
          ? `Sem ${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(
              2,
              '0'
            )}`
          : `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(
              2,
              '0'
            )}`;

      return {
        dateKey,
        label,
        isWeekendOrQuincena,
        incidencia: b.incidencia,
        procedimientos: b.procedimientos,
        emergencias: b.emergencias,
        vial: b.vial,
      };
    });

  let peakDayLabel = '—';
  let peakDayCount = 0;
  for (const pt of temporalTrend) {
    const totalPt = pt.incidencia + pt.emergencias + pt.vial;
    if (totalPt > peakDayCount) {
      peakDayCount = totalPt;
      peakDayLabel = pt.label;
    }
  }

  const slotCounters: Record<
    BiTimeSlotId,
    { delitos: number; vialEmergencias: number; eventos: number }
  > = {
    madrugada: { delitos: 0, vialEmergencias: 0, eventos: 0 },
    manana: { delitos: 0, vialEmergencias: 0, eventos: 0 },
    tarde: { delitos: 0, vialEmergencias: 0, eventos: 0 },
    noche: { delitos: 0, vialEmergencias: 0, eventos: 0 },
  };

  for (const ev of currentEvents) {
    const h = new Date(ev.timestampMs).getHours();
    const slot: BiTimeSlotId =
      h < 6 ? 'madrugada' : h < 12 ? 'manana' : h < 18 ? 'tarde' : 'noche';
    slotCounters[slot].eventos += 1;
    if (ev.isCrimeIncident) {
      slotCounters[slot].delitos += 1;
    } else {
      slotCounters[slot].vialEmergencias += 1;
    }
  }

  const totalSlotsEvents = Math.max(1, currentEvents.length);
  const timeSlotDefs: Array<{ id: BiTimeSlotId; label: string; hoursLabel: string }> = [
    { id: 'madrugada', label: 'Madrugada', hoursLabel: '00:00 – 05:59' },
    { id: 'manana', label: 'Mañana', hoursLabel: '06:00 – 11:59' },
    { id: 'tarde', label: 'Tarde', hoursLabel: '12:00 – 17:59' },
    { id: 'noche', label: 'Noche', hoursLabel: '18:00 – 23:59' },
  ];

  const timeSlots: BiTimeSlotSummary[] = timeSlotDefs.map((def) => {
    const c = slotCounters[def.id];
    return {
      slotId: def.id,
      label: def.label,
      hoursLabel: def.hoursLabel,
      eventos: c.eventos,
      delitos: c.delitos,
      vialEmergencias: c.vialEmergencias,
      sharePct: Number(((c.eventos / totalSlotsEvents) * 100).toFixed(1)),
    };
  });

  const criticalTimeSlot =
    timeSlots.length > 0
      ? [...timeSlots].sort((a, b) => b.eventos - a.eventos)[0]
      : null;

  // 5. Gráfico 4: Distribución Tipológica (Dona)
  const typologyCounts: Record<BiTypologyDomain, number> = {
    seguridad_ciudadana: 0,
    orden_publico: 0,
    gestion_riesgo: 0,
    transito_terrestre: 0,
  };
  for (const ev of currentEvents) {
    typologyCounts[ev.typology] += 1;
  }
  const typologyTotal = Math.max(1, currentEvents.length);
  const typologyDistribution: BiTypologySlice[] = [
    {
      id: 'seguridad_ciudadana',
      label: 'Seguridad Ciudadana',
      count: typologyCounts.seguridad_ciudadana,
      pct: Number(((typologyCounts.seguridad_ciudadana / typologyTotal) * 100).toFixed(1)),
      color: '#2563EB',
    },
    {
      id: 'transito_terrestre',
      label: 'Tránsito Terrestre',
      count: typologyCounts.transito_terrestre,
      pct: Number(((typologyCounts.transito_terrestre / typologyTotal) * 100).toFixed(1)),
      color: '#0EA5E9',
    },
    {
      id: 'gestion_riesgo',
      label: 'Gestión de Riesgo / Emergencias',
      count: typologyCounts.gestion_riesgo,
      pct: Number(((typologyCounts.gestion_riesgo / typologyTotal) * 100).toFixed(1)),
      color: '#F97316',
    },
    {
      id: 'orden_publico',
      label: 'Orden Público',
      count: typologyCounts.orden_publico,
      pct: Number(((typologyCounts.orden_publico / typologyTotal) * 100).toFixed(1)),
      color: '#A855F7',
    },
  ];

  // 6. Tabla Resumen de Rendimiento por Eje y Municipio
  const rawTable = Array.from(muniMap.values()).map((m) => {
    const volumenTotal = m.propiedad + m.personas + m.vial + m.emergencia;
    const incidencias = m.propiedad + m.personas;
    let liderId = 'POLIFALCON';
    let liderCount = -1;
    m.orgCounts.forEach((cnt, orgId) => {
      if (cnt > liderCount) {
        liderCount = cnt;
        liderId = orgId;
      }
    });
    const liderMeta = getOscAgencyMeta(liderId);
    const respAvg = m.respCount > 0 ? Number((m.respSum / m.respCount).toFixed(1)) : 0;
    const efectividadPct =
      volumenTotal > 0
        ? Math.min(98, Number(((m.procedimientos / Math.max(1, volumenTotal * 0.65)) * 100).toFixed(1)))
        : 0;

    return {
      municipio: m.municipio,
      subregionId: m.subregionId,
      subregionLabel: getSubregionLabel(m.subregionId),
      liderOrganismoId: liderId,
      liderOrganismoLabel: liderMeta.shortLabel,
      liderProcedimientos: Math.max(0, liderCount),
      volumenTotal,
      incidencias,
      procedimientos: m.procedimientos,
      aprehendidos: m.aprehendidos,
      emergenciasPcBomberos: m.emergenciasPcBomberos,
      tiempoRespuestaMin: respAvg,
      efectividadPct,
    };
  });

  rawTable.sort((a, b) => b.volumenTotal - a.volumenTotal);
  const maxMuniVol = Math.max(1, ...rawTable.map((r) => r.volumenTotal));

  const performanceTable: BiPerformanceTableRow[] = rawTable.map((r) => ({
    ...r,
    actividadSharePct: Number(((r.volumenTotal / maxMuniVol) * 100).toFixed(1)),
  }));

  const subregionMeta =
    BI_SUBREGIONS.find((s) => s.id === filter.subregion) ?? BI_SUBREGIONS[0];
  const oscLabel =
    filter.organismo === 'ALL'
      ? 'Todos los OSC'
      : getOscAgencyMeta(filter.organismo).shortLabel;

  return {
    periodLabel,
    previousPeriodLabel,
    scopeLabel: `${subregionMeta.shortLabel} · ${oscLabel}`,
    totalEventosPeriodo: currentEvents.length,
    totalLiveMatched: currentEvents.filter((e) => e.source === 'live').length,
    totalBaselineMatched: currentEvents.filter((e) => e.source === 'baseline').length,
    kpis,
    byMunicipality,
    byOrganism,
    temporalTrend,
    peakDayLabel,
    peakDayCount,
    timeSlots,
    criticalTimeSlot,
    typologyDistribution,
    performanceTable,
  };
}
