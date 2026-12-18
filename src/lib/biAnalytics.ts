import {
  getDestacamentoMeta,
  getIncidentCategory,
  TRUJILLO_SECTORS,
  type Commission,
  type DestacamentoId,
  type FleetVehicle,
  type Incident,
  type PacCheckpoint,
  type PatrolPoint,
  type PreventionActivity,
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

export interface BiFilterState {
  timeRange: BiTimeRangePreset;
  customStartDate: string; // YYYY-MM-DD
  customEndDate: string; // YYYY-MM-DD
  subregion: BiSubregionId;
  organismo: string; // 'ALL' or normalized OSC id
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
  | 'emergencia'
  | 'prevencion';

export type BiTypologyDomain =
  | 'seguridad_ciudadana'
  | 'orden_publico'
  | 'gestion_riesgo'
  | 'transito_terrestre'
  | 'prevencion_comunitaria';

export type BiTimeSlotId = 'madrugada' | 'manana' | 'tarde' | 'noche';

export type BiPreventiveGapStatus =
  | 'brecha_critica'
  | 'reforzar'
  | 'equilibrado'
  | 'preventivo';

export interface BiKpiMetric {
  id: 'incidencia' | 'efectividad' | 'prevencion' | 'respuesta';
  label: string;
  valueDisplay: string;
  rawValue: number;
  previousDisplay: string;
  deltaPct: number | null;
  deltaLabel: string;
  tone: 'positive' | 'info' | 'warning' | 'negative' | 'neutral';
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
  prevencion: number;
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
  prevencion: number;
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
  preventivos: number;
  emergenciasPcBomberos: number;
  tiempoRespuestaMin: number | null;
  efectividadPct: number | null;
  actividadSharePct: number;
}

export interface BiPreventiveGapRow {
  municipio: string;
  subregionId: Exclude<BiSubregionId, 'ALL'>;
  subregionLabel: string;
  incidencias: number;
  incidenciasCriticas: number;
  actividadesPrevencion: number;
  patrullajes: number;
  pacsActivos: number;
  sedesOsc: number;
  coberturaTotal: number;
  ciudadanosAbordados: number;
  horasPatrullaje: number;
  ratioCobertura: number | null;
  prioridad: BiPreventiveGapStatus;
  lat: number;
  lng: number;
}

export interface BiOperationalSnapshot {
  fleetTotal: number;
  fleetOperative: number;
  fleetReadinessPct: number | null;
  pacsActivos: number;
  pacsConNovedadVial: number;
  emergenciasPcBomberos: number;
  ciudadanosAbordados: number;
  horasPatrullaje: number;
  sedesOperativas: number;
  detenidosPeriodo: number;
}

export interface BiDashboardAnalytics {
  periodLabel: string;
  previousPeriodLabel: string;
  scopeLabel: string;
  totalEventosPeriodo: number;
  totalLiveMatched: number;
  totalBaselineMatched: number;
  kpis: BiKpiMetric[];
  operationalSnapshot: BiOperationalSnapshot;
  byMunicipality: BiMunicipalityChartRow[];
  byOrganism: BiOscEffectivenessRow[];
  temporalTrend: BiTrendPoint[];
  peakDayLabel: string;
  peakDayCount: number;
  timeSlots: BiTimeSlotSummary[];
  criticalTimeSlot: BiTimeSlotSummary | null;
  typologyDistribution: BiTypologySlice[];
  performanceTable: BiPerformanceTableRow[];
  preventiveGapMatrix: BiPreventiveGapRow[];
  filteredIncidentsPeriod: Incident[];
  filteredPreventionPeriod: PreventionActivity[];
}

interface NormalizedBiEvent {
  id: string;
  timestampMs: number;
  municipio: string;
  subregion: Exclude<BiSubregionId, 'ALL'>;
  organismoId: string;
  crimeDomain: BiCrimeDomain;
  typology: BiTypologyDomain;
  isIncidentRecord: boolean;
  isIncidentResolved: boolean;
  isCrimeIncident: boolean;
  isHighCriticalIncident: boolean;
  isPositiveProcedure: boolean;
  isEmergencyService: boolean;
  isPreventionRecord: boolean;
  isPatrolRecord: boolean;
  aprehendidos: number;
  recuperados: number;
  armas: number;
  preventivos: number;
  ciudadanosAbordados: number;
  horasPatrullaje: number;
  /** Strictly real elapsed minutes from incident creation to attention/closure, or null if unavailable */
  responseTimeMin: number | null;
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

function canonicalMunicipalityName(
  raw?: string | null,
  subregionFallback: Exclude<BiSubregionId, 'ALL'> = 'CENTRO'
): string {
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

function getMunicipalityCentroid(municipio: string): { lat: number; lng: number } {
  const match = TRUJILLO_SECTORS.find(
    (s) => s.municipio.toLowerCase() === municipio.toLowerCase()
  );
  if (match) return { lat: match.lat, lng: match.lng };
  return { lat: 11.4045, lng: -69.6734 };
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

function toPreventionTimestampMs(act: PreventionActivity): number {
  if (act.createdAt) {
    const created = toTimestampMs({ createdAt: act.createdAt });
    if (created > 0) return created;
  }
  if (act.fechaActividad && /^\d{4}-\d{2}-\d{2}$/.test(act.fechaActividad)) {
    const parsed = Date.parse(`${act.fechaActividad}T12:00:00`);
    if (Number.isFinite(parsed)) return parsed;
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
  if (
    upper.includes('PROTECCIÓN CIVIL') ||
    upper.includes('PROTECCION CIVIL') ||
    upper.includes('ZOEDAN') ||
    /\bPC\b/.test(upper)
  ) {
    return 'PROTECCION_CIVIL';
  }
  if (upper.includes('POLIFALC') || upper.includes('CPEF')) return 'POLIFALCON';
  return normalizeOscAgencyId(raw);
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
  preventionActivities: PreventionActivity[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  startMs: number;
  endMs: number;
}): NormalizedBiEvent[] {
  const {
    incidents,
    commissions,
    patrolPoints,
    preventionActivities,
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

    let respMin: number | null = null;
    if (isResolved) {
      const createdMs = toTimestampMs({ createdAt: inc.createdAt });
      const updatedMs = toTimestampMs({ updatedAt: inc.updatedAt });
      if (createdMs > 0 && updatedMs >= createdMs) {
        const diffMin = Math.max(1, (updatedMs - createdMs) / 60_000);
        if (diffMin <= 1440) {
          respMin = Number(diffMin.toFixed(1));
        }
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
      isIncidentRecord: true,
      isIncidentResolved: isResolved,
      isCrimeIncident: domains.isCrimeIncident,
      isHighCriticalIncident: inc.severidad === 'alta' || inc.severidad === 'critica',
      isPositiveProcedure:
        isResolved ||
        (inc.detenidosCount ?? 0) > 0 ||
        Boolean(inc.armaTipo || inc.armaSerial) ||
        hasRecoveredVehicle,
      isEmergencyService: domains.isEmergencyService,
      isPreventionRecord: false,
      isPatrolRecord: false,
      aprehendidos: inc.detenidosCount ?? 0,
      recuperados: hasRecoveredVehicle ? 1 : 0,
      armas: inc.armaTipo || inc.armaSerial ? 1 : 0,
      preventivos: 0,
      ciudadanosAbordados: 0,
      horasPatrullaje: 0,
      responseTimeMin: respMin,
    });
  }

  for (const act of preventionActivities) {
    const tsMs = toPreventionTimestampMs(act);
    if (!tsMs || tsMs < startMs || tsMs > endMs) continue;

    const subregion = resolveSubregionFromMunicipioAndDest(act.municipio, null);
    const municipio = canonicalMunicipalityName(act.municipio, subregion);
    const primaryOrg =
      act.organismos && act.organismos.length > 0
        ? inferOrganismFromText(act.organismos[0], 'POLIFALCON')
        : 'POLIFALCON';
    const isRoad = act.tipoActividad === 'dispositivo_vial';

    events.push({
      id: `prev_${act.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: primaryOrg,
      crimeDomain: isRoad ? 'vial' : 'prevencion',
      typology: isRoad ? 'transito_terrestre' : 'prevencion_comunitaria',
      isIncidentRecord: false,
      isIncidentResolved: false,
      isCrimeIncident: false,
      isHighCriticalIncident: false,
      isPositiveProcedure: false,
      isEmergencyService: false,
      isPreventionRecord: true,
      isPatrolRecord: act.tipoActividad === 'patrullaje',
      aprehendidos: 0,
      recuperados: 0,
      armas: 0,
      preventivos: 1,
      ciudadanosAbordados: Number(act.personasAbordadas || 0),
      horasPatrullaje: Number(act.duracionHoras || 0),
      responseTimeMin: null,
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
      crimeDomain: comm.modalidad === 'lacustre' ? 'emergencia' : 'prevencion',
      typology:
        orgId === 'PROTECCION_CIVIL' || orgId === 'BOMBEROS'
          ? 'gestion_riesgo'
          : 'seguridad_ciudadana',
      isIncidentRecord: false,
      isIncidentResolved: false,
      isCrimeIncident: false,
      isHighCriticalIncident: false,
      isPositiveProcedure:
        comm.estado === 'finalizada' ||
        comm.resultadoCategoria === 'con_detenidos' ||
        comm.resultadoCategoria === 'incautacion_retencion' ||
        comm.resultadoCategoria === 'apoyo_prestado',
      isEmergencyService: orgId === 'PROTECCION_CIVIL' || orgId === 'BOMBEROS',
      isPreventionRecord: false,
      isPatrolRecord: false,
      aprehendidos: comm.detenidosCount ?? 0,
      recuperados: hasVeh ? 1 : 0,
      armas: hasArma ? 1 : 0,
      preventivos: 1,
      ciudadanosAbordados: 0,
      horasPatrullaje: 0,
      responseTimeMin: null,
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
    const isRoad =
      pt.condicionSector === 'control_vial' || pt.condicionSector === 'via_obstruida';
    const isPublicOrder = pt.condicionSector === 'manifestacion_cierre';

    events.push({
      id: `pt_${pt.id}`,
      timestampMs: tsMs,
      municipio,
      subregion,
      organismoId: orgId,
      crimeDomain: isRoad ? 'vial' : 'prevencion',
      typology: isRoad
        ? 'transito_terrestre'
        : isPublicOrder
          ? 'orden_publico'
          : 'prevencion_comunitaria',
      isIncidentRecord: false,
      isIncidentResolved: false,
      isCrimeIncident: false,
      isHighCriticalIncident: false,
      isPositiveProcedure: false,
      isEmergencyService: false,
      isPreventionRecord: false,
      isPatrolRecord: true,
      aprehendidos: 0,
      recuperados: 0,
      armas: 0,
      preventivos: 1,
      ciudadanosAbordados: 0,
      horasPatrullaje: 0,
      responseTimeMin: null,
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
      crimeDomain: v.tipo === 'vehiculo' ? 'vial' : 'prevencion',
      typology: 'seguridad_ciudadana',
      isIncidentRecord: false,
      isIncidentResolved: false,
      isCrimeIncident: false,
      isHighCriticalIncident: false,
      isPositiveProcedure: isHit,
      isEmergencyService: false,
      isPreventionRecord: false,
      isPatrolRecord: false,
      aprehendidos: v.resultado === 'retenido' ? 1 : 0,
      recuperados: v.tipo === 'vehiculo' && isHit ? 1 : 0,
      armas: 0,
      preventivos: 1,
      ciudadanosAbordados: 0,
      horasPatrullaje: 0,
      responseTimeMin: null,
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

function calcRealDelta(
  curr: number,
  prev: number,
  suffix: string
): { deltaPct: number | null; deltaLabel: string } {
  if (prev <= 0 && curr <= 0) {
    return { deltaPct: null, deltaLabel: 'Sin variación en el período' };
  }
  if (prev <= 0 && curr > 0) {
    return { deltaPct: null, deltaLabel: `Nuevo registro (${curr}) sin base previa` };
  }
  const pct = Number((((curr - prev) / prev) * 100).toFixed(1));
  const sign = pct > 0 ? '+' : '';
  return { deltaPct: pct, deltaLabel: `${sign}${pct}% ${suffix}` };
}

export function buildBiIntelligenceDashboard(params: {
  filter: BiFilterState;
  incidents: Incident[];
  commissions: Commission[];
  patrolPoints: PatrolPoint[];
  preventionActivities?: PreventionActivity[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  pacCheckpoints?: PacCheckpoint[];
  fleetVehicles?: FleetVehicle[];
  now?: Date;
}): BiDashboardAnalytics {
  const {
    filter,
    incidents,
    commissions,
    patrolPoints,
    preventionActivities = [],
    verificationLogs,
    zoneUnits,
    pacCheckpoints = [],
    fleetVehicles = [],
    now = new Date(),
  } = params;

  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel, previousPeriodLabel } =
    resolveBiWindowMs(filter, now);

  const liveAll = normalizeLiveOperationalEvents({
    incidents,
    commissions,
    patrolPoints,
    preventionActivities,
    verificationLogs,
    zoneUnits,
    startMs: prevStartMs,
    endMs,
  });

  const matchesScope = (ev: NormalizedBiEvent): boolean => {
    if (filter.subregion !== 'ALL' && ev.subregion !== filter.subregion) {
      return false;
    }
    if (filter.organismo !== 'ALL' && ev.organismoId !== filter.organismo) {
      return false;
    }
    return true;
  };

  const scopedAll = liveAll.filter(matchesScope);
  const currentEvents = scopedAll.filter(
    (e) => e.timestampMs >= startMs && e.timestampMs <= endMs
  );
  const previousEvents = scopedAll.filter(
    (e) => e.timestampMs >= prevStartMs && e.timestampMs <= prevEndMs
  );

  // Scoped raw records for Excel export
  const filteredIncidentsPeriod = incidents.filter((inc) => {
    const ts = toTimestampMs(inc);
    if (!ts || ts < startMs || ts > endMs) return false;
    const sub = resolveSubregionFromMunicipioAndDest(inc.municipio, inc.destacamento);
    if (filter.subregion !== 'ALL' && sub !== filter.subregion) return false;
    if (filter.organismo !== 'ALL') {
      const orgId = inc.organismo
        ? normalizeOscAgencyId(inc.organismo)
        : inferOrganismFromText(inc.reportadoPor, 'POLIFALCON');
      if (orgId !== filter.organismo) return false;
    }
    return true;
  });

  const filteredPreventionPeriod = preventionActivities.filter((act) => {
    const ts = toPreventionTimestampMs(act);
    if (!ts || ts < startMs || ts > endMs) return false;
    const sub = resolveSubregionFromMunicipioAndDest(act.municipio, null);
    if (filter.subregion !== 'ALL' && sub !== filter.subregion) return false;
    if (filter.organismo !== 'ALL') {
      const matchesOrg = (act.organismos || []).some(
        (o) => inferOrganismFromText(o, 'POLIFALCON') === filter.organismo
      );
      if (!matchesOrg) return false;
    }
    return true;
  });

  // 1. Strictly Real Comparative KPIs
  const currIncidentsAll = currentEvents.filter((e) => e.isIncidentRecord);
  const prevIncidentsAll = previousEvents.filter((e) => e.isIncidentRecord);
  const currIncResolved = currIncidentsAll.filter((e) => e.isIncidentResolved).length;

  const currCrime = currentEvents.filter((e) => e.isCrimeIncident).length;
  const prevCrime = previousEvents.filter((e) => e.isCrimeIncident).length;
  const crimeDeltaInfo = calcRealDelta(currCrime, prevCrime, 'vs. período anterior');

  const currProc = currentEvents.filter((e) => e.isPositiveProcedure).length;
  const prevProc = previousEvents.filter((e) => e.isPositiveProcedure).length;
  const procDeltaInfo = calcRealDelta(currProc, prevProc, 'en procedimientos');

  const currDet = currentEvents.reduce((a, b) => a + b.aprehendidos, 0);
  const currRec = currentEvents.reduce((a, b) => a + b.recuperados, 0);
  const currResolutionPct =
    currIncidentsAll.length > 0
      ? Number(((currIncResolved / currIncidentsAll.length) * 100).toFixed(1))
      : null;

  const currPrevActions = currentEvents.filter(
    (e) => e.isPreventionRecord || e.isPatrolRecord
  ).length;
  const prevPrevActions = previousEvents.filter(
    (e) => e.isPreventionRecord || e.isPatrolRecord
  ).length;
  const prevDeltaInfo = calcRealDelta(currPrevActions, prevPrevActions, 'en gestión preventiva');
  const currCiudadanos = currentEvents.reduce((a, b) => a + b.ciudadanosAbordados, 0);
  const currHorasPatrullaje = Number(
    currentEvents.reduce((a, b) => a + b.horasPatrullaje, 0).toFixed(1)
  );
  const currEmerg = currentEvents.filter((e) => e.isEmergencyService).length;

  const avgRealResponse = (
    list: NormalizedBiEvent[]
  ): { avg: number | null; samples: number } => {
    const valid = list.filter(
      (e) => e.responseTimeMin !== null && Number.isFinite(e.responseTimeMin)
    );
    if (valid.length === 0) return { avg: null, samples: 0 };
    const sum = valid.reduce((a, b) => a + (b.responseTimeMin ?? 0), 0);
    return { avg: Number((sum / valid.length).toFixed(1)), samples: valid.length };
  };
  const currRespObj = avgRealResponse(currentEvents);
  const prevRespObj = avgRealResponse(previousEvents);
  const respDeltaInfo =
    currRespObj.avg !== null && prevRespObj.avg !== null
      ? calcRealDelta(currRespObj.avg, prevRespObj.avg, 'en tiempo de respuesta')
      : {
          deltaPct: null,
          deltaLabel:
            currRespObj.samples > 0
              ? `Basado en ${currRespObj.samples} incidencia(s) atendida(s)`
              : 'Sin incidencias atendidas o cerradas',
        };

  const kpis: BiKpiMetric[] = [
    {
      id: 'incidencia',
      label: 'Incidencia Delictiva Registrada',
      valueDisplay: currCrime.toLocaleString('es-VE'),
      rawValue: currCrime,
      previousDisplay: `${prevCrime.toLocaleString('es-VE')} (${previousPeriodLabel})`,
      deltaPct: crimeDeltaInfo.deltaPct,
      deltaLabel: crimeDeltaInfo.deltaLabel,
      tone:
        crimeDeltaInfo.deltaPct === null
          ? 'neutral'
          : crimeDeltaInfo.deltaPct <= 0
            ? 'positive'
            : 'negative',
      subtext: `${currIncidentsAll.length} novedades totales · ${currEmerg} emergencias PC/B`,
    },
    {
      id: 'efectividad',
      label: 'Tasa de Atención y Resolución',
      valueDisplay: currResolutionPct !== null ? `${currResolutionPct.toFixed(1)}%` : '—',
      rawValue: currProc,
      previousDisplay: `${prevProc.toLocaleString('es-VE')} proc. (${previousPeriodLabel})`,
      deltaPct: procDeltaInfo.deltaPct,
      deltaLabel: procDeltaInfo.deltaLabel,
      tone:
        procDeltaInfo.deltaPct === null
          ? 'neutral'
          : procDeltaInfo.deltaPct >= 0
            ? 'info'
            : 'warning',
      subtext: `${currIncResolved}/${currIncidentsAll.length} atendidas · ${currDet} det. · ${currRec} veh.`,
    },
    {
      id: 'prevencion',
      label: 'Gestión Preventiva y Patrullaje',
      valueDisplay: currPrevActions.toLocaleString('es-VE'),
      rawValue: currPrevActions,
      previousDisplay: `${prevPrevActions.toLocaleString('es-VE')} (${previousPeriodLabel})`,
      deltaPct: prevDeltaInfo.deltaPct,
      deltaLabel: prevDeltaInfo.deltaLabel,
      tone:
        prevDeltaInfo.deltaPct === null
          ? 'neutral'
          : prevDeltaInfo.deltaPct >= 0
            ? 'positive'
            : 'warning',
      subtext: `${currCiudadanos.toLocaleString('es-VE')} ciudadanos · ${currHorasPatrullaje} h patrullaje`,
    },
    {
      id: 'respuesta',
      label: 'Tiempo Promedio de Respuesta Real',
      valueDisplay: currRespObj.avg !== null ? `${currRespObj.avg.toFixed(1)} min` : '—',
      rawValue: currRespObj.avg ?? 0,
      previousDisplay:
        prevRespObj.avg !== null
          ? `${prevRespObj.avg.toFixed(1)} min (${previousPeriodLabel})`
          : 'Sin muestras previas',
      deltaPct: respDeltaInfo.deltaPct,
      deltaLabel: respDeltaInfo.deltaLabel,
      tone:
        respDeltaInfo.deltaPct === null
          ? 'neutral'
          : respDeltaInfo.deltaPct <= 0
            ? 'positive'
            : 'warning',
      subtext:
        currRespObj.samples > 0
          ? `Creación → atención/cierre (${currRespObj.samples} muestra${currRespObj.samples === 1 ? '' : 's'})`
          : 'Se calcula al atender o cerrar novedades reales',
    },
  ];

  // Operational Snapshot (Fleet Readiness + PACs + Active Units in Scope)
  const scopedFleet = fleetVehicles.filter((v) => {
    const sub = resolveSubregionFromMunicipioAndDest(v.municipio, v.destacamento);
    if (filter.subregion !== 'ALL' && sub !== filter.subregion) return false;
    if (filter.organismo !== 'ALL' && normalizeOscAgencyId(v.organismo) !== filter.organismo) {
      return false;
    }
    return true;
  });
  const fleetOperative = scopedFleet.filter((v) => v.estatus === 'operativa').length;
  const fleetReadinessPct =
    scopedFleet.length > 0
      ? Number(((fleetOperative / scopedFleet.length) * 100).toFixed(1))
      : null;

  const scopedPacs = pacCheckpoints.filter((p) => {
    if (!p.activo) return false;
    const sub = resolveSubregionFromMunicipioAndDest(p.municipio, null);
    if (filter.subregion !== 'ALL' && sub !== filter.subregion) return false;
    if (
      filter.organismo !== 'ALL' &&
      !(p.organismos || []).some((o) => inferOrganismFromText(o, '') === filter.organismo)
    ) {
      return false;
    }
    return true;
  });
  const pacsConNovedadVial = scopedPacs.filter(
    (p) => p.estatusVia === 'restringido' || p.estatusVia === 'cerrado'
  ).length;

  const scopedUnits = zoneUnits.filter((u) => {
    if (u.estadoOperativo === 'inactivo') return false;
    const sub = resolveSubregionFromMunicipioAndDest(u.municipio, u.destacamento);
    if (filter.subregion !== 'ALL' && sub !== filter.subregion) return false;
    if (filter.organismo !== 'ALL' && resolveZoneUnitOsc(u).id !== filter.organismo) {
      return false;
    }
    return true;
  });

  const operationalSnapshot: BiOperationalSnapshot = {
    fleetTotal: scopedFleet.length,
    fleetOperative,
    fleetReadinessPct,
    pacsActivos: scopedPacs.length,
    pacsConNovedadVial,
    emergenciasPcBomberos: currEmerg,
    ciudadanosAbordados: currCiudadanos,
    horasPatrullaje: currHorasPatrullaje,
    sedesOperativas: scopedUnits.length,
    detenidosPeriodo: currDet,
  };

  // 2. Gráfico 1 & Tabla Municipal: Real Breakdown by Municipality
  const muniMap = new Map<
    string,
    {
      municipio: string;
      subregionId: Exclude<BiSubregionId, 'ALL'>;
      propiedad: number;
      personas: number;
      vial: number;
      emergencia: number;
      prevencion: number;
      incidenciasTotal: number;
      incidenciasAtendidas: number;
      incidenciasCriticas: number;
      procedimientos: number;
      aprehendidos: number;
      actividadesPrevencion: number;
      patrullajes: number;
      ciudadanosAbordados: number;
      horasPatrullaje: number;
      emergenciasPcBomberos: number;
      respSum: number;
      respCount: number;
      orgCounts: Map<string, number>;
    }
  >();

  const ensureMuniEntry = (
    rawMunicipio: string,
    subregionId: Exclude<BiSubregionId, 'ALL'>
  ) => {
    const municipio = canonicalMunicipalityName(rawMunicipio, subregionId);
    let entry = muniMap.get(municipio);
    if (!entry) {
      entry = {
        municipio,
        subregionId,
        propiedad: 0,
        personas: 0,
        vial: 0,
        emergencia: 0,
        prevencion: 0,
        incidenciasTotal: 0,
        incidenciasAtendidas: 0,
        incidenciasCriticas: 0,
        procedimientos: 0,
        aprehendidos: 0,
        actividadesPrevencion: 0,
        patrullajes: 0,
        ciudadanosAbordados: 0,
        horasPatrullaje: 0,
        emergenciasPcBomberos: 0,
        respSum: 0,
        respCount: 0,
        orgCounts: new Map(),
      };
      muniMap.set(municipio, entry);
    }
    return entry;
  };

  for (const ev of currentEvents) {
    const entry = ensureMuniEntry(ev.municipio, ev.subregion);
    entry[ev.crimeDomain] += 1;
    if (ev.isIncidentRecord) {
      entry.incidenciasTotal += 1;
      if (ev.isIncidentResolved) entry.incidenciasAtendidas += 1;
      if (ev.isHighCriticalIncident) entry.incidenciasCriticas += 1;
    }
    if (ev.isPositiveProcedure) entry.procedimientos += 1;
    entry.aprehendidos += ev.aprehendidos;
    if (ev.isPreventionRecord) entry.actividadesPrevencion += 1;
    if (ev.isPatrolRecord && !ev.isPreventionRecord) entry.patrullajes += 1;
    entry.ciudadanosAbordados += ev.ciudadanosAbordados;
    entry.horasPatrullaje += ev.horasPatrullaje;
    if (ev.isEmergencyService) entry.emergenciasPcBomberos += 1;
    if (ev.responseTimeMin !== null && Number.isFinite(ev.responseTimeMin)) {
      entry.respSum += ev.responseTimeMin;
      entry.respCount += 1;
    }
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
      prevencion: m.prevencion,
      total: m.propiedad + m.personas + m.vial + m.emergencia + m.prevencion,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  // 3. Gráfico 2: Real Operational Effectiveness by OSC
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
          stats.preventivos,
      };
    })
    .filter((o) => o.score > 0 || o.preventivos > 0)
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

  // 4. Gráfico 3: Temporal Trend (with Real Prevention Series)
  const spanDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000));
  const isHourly = spanDays <= 2;
  const trendMap = new Map<
    string,
    {
      tsSample: number;
      incidencia: number;
      procedimientos: number;
      prevencion: number;
      emergencias: number;
      vial: number;
    }
  >();

  if (isHourly) {
    const stepMs = 3_600_000;
    for (let t = startMs; t <= endMs; t += stepMs) {
      const k = formatTrendBucketKey(t, spanDays, true);
      if (!trendMap.has(k)) {
        trendMap.set(k, {
          tsSample: t,
          incidencia: 0,
          procedimientos: 0,
          prevencion: 0,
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
          prevencion: 0,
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
        prevencion: 0,
        emergencias: 0,
        vial: 0,
      };
      trendMap.set(k, b);
    }
    if (ev.isCrimeIncident) b.incidencia += 1;
    if (ev.isPositiveProcedure) b.procedimientos += 1;
    if (ev.isPreventionRecord || ev.isPatrolRecord) b.prevencion += 1;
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
        prevencion: b.prevencion,
        emergencias: b.emergencias,
        vial: b.vial,
      };
    });

  let peakDayLabel = '—';
  let peakDayCount = 0;
  for (const pt of temporalTrend) {
    const totalPt = pt.incidencia + pt.emergencias + pt.vial + pt.prevencion;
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
      sharePct:
        currentEvents.length > 0
          ? Number(((c.eventos / totalSlotsEvents) * 100).toFixed(1))
          : 0,
    };
  });

  const criticalTimeSlot =
    currentEvents.length > 0
      ? [...timeSlots].sort((a, b) => b.eventos - a.eventos)[0]
      : null;

  // 5. Gráfico 4: Typology Distribution (Including Prevention)
  const typologyCounts: Record<BiTypologyDomain, number> = {
    seguridad_ciudadana: 0,
    prevencion_comunitaria: 0,
    transito_terrestre: 0,
    gestion_riesgo: 0,
    orden_publico: 0,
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
      pct:
        currentEvents.length > 0
          ? Number(((typologyCounts.seguridad_ciudadana / typologyTotal) * 100).toFixed(1))
          : 0,
      color: '#2563EB',
    },
    {
      id: 'prevencion_comunitaria',
      label: 'Prevención y Patrullaje',
      count: typologyCounts.prevencion_comunitaria,
      pct:
        currentEvents.length > 0
          ? Number(((typologyCounts.prevencion_comunitaria / typologyTotal) * 100).toFixed(1))
          : 0,
      color: '#14B8A6',
    },
    {
      id: 'transito_terrestre',
      label: 'Tránsito Terrestre / Vial',
      count: typologyCounts.transito_terrestre,
      pct:
        currentEvents.length > 0
          ? Number(((typologyCounts.transito_terrestre / typologyTotal) * 100).toFixed(1))
          : 0,
      color: '#0EA5E9',
    },
    {
      id: 'gestion_riesgo',
      label: 'Gestión de Riesgo / Emergencias',
      count: typologyCounts.gestion_riesgo,
      pct:
        currentEvents.length > 0
          ? Number(((typologyCounts.gestion_riesgo / typologyTotal) * 100).toFixed(1))
          : 0,
      color: '#F97316',
    },
    {
      id: 'orden_publico',
      label: 'Orden Público',
      count: typologyCounts.orden_publico,
      pct:
        currentEvents.length > 0
          ? Number(((typologyCounts.orden_publico / typologyTotal) * 100).toFixed(1))
          : 0,
      color: '#A855F7',
    },
  ];

  // 6. Real Performance Table by Municipality
  const rawTable = Array.from(muniMap.values()).map((m) => {
    const volumenTotal = m.propiedad + m.personas + m.vial + m.emergencia + m.prevencion;
    let liderId = 'POLIFALCON';
    let liderCount = 0;
    m.orgCounts.forEach((cnt, orgId) => {
      if (cnt > liderCount) {
        liderCount = cnt;
        liderId = orgId;
      }
    });
    const liderMeta = getOscAgencyMeta(liderId);
    const respAvg =
      m.respCount > 0 ? Number((m.respSum / m.respCount).toFixed(1)) : null;
    const efectividadPct =
      m.incidenciasTotal > 0
        ? Number(((m.incidenciasAtendidas / m.incidenciasTotal) * 100).toFixed(1))
        : null;

    return {
      municipio: m.municipio,
      subregionId: m.subregionId,
      subregionLabel: getSubregionLabel(m.subregionId),
      liderOrganismoId: liderId,
      liderOrganismoLabel: liderMeta.shortLabel,
      liderProcedimientos: liderCount,
      volumenTotal,
      incidencias: m.incidenciasTotal,
      procedimientos: m.procedimientos,
      aprehendidos: m.aprehendidos,
      preventivos: m.actividadesPrevencion + m.patrullajes,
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

  // 7. NEW C2 MODULE: Matriz de Brecha Preventiva por Municipio (Incidencia vs Cobertura Real)
  const pacsByMuni = new Map<string, number>();
  for (const p of scopedPacs) {
    const sub = resolveSubregionFromMunicipioAndDest(p.municipio, null);
    const mun = canonicalMunicipalityName(p.municipio, sub);
    pacsByMuni.set(mun, (pacsByMuni.get(mun) || 0) + 1);
  }

  const unitsByMuni = new Map<string, number>();
  for (const u of scopedUnits) {
    const sub = resolveSubregionFromMunicipioAndDest(u.municipio, u.destacamento);
    const mun = canonicalMunicipalityName(u.municipio, sub);
    unitsByMuni.set(mun, (unitsByMuni.get(mun) || 0) + 1);
  }

  const gapMuniNames = new Set<string>();
  muniMap.forEach((_v, k) => gapMuniNames.add(k));
  pacsByMuni.forEach((_v, k) => gapMuniNames.add(k));

  const priorityOrder: Record<BiPreventiveGapStatus, number> = {
    brecha_critica: 0,
    reforzar: 1,
    equilibrado: 2,
    preventivo: 3,
  };

  const preventiveGapMatrix: BiPreventiveGapRow[] = Array.from(gapMuniNames)
    .map((mun) => {
      const m = muniMap.get(mun);
      const subId = m?.subregionId ?? resolveSubregionFromMunicipioAndDest(mun, null);
      const incidencias = m?.incidenciasTotal ?? 0;
      const incidenciasCriticas = m?.incidenciasCriticas ?? 0;
      const actividadesPrevencion = m?.actividadesPrevencion ?? 0;
      const patrullajes = m?.patrullajes ?? 0;
      const pacsActivos = pacsByMuni.get(mun) ?? 0;
      const sedesOsc = unitsByMuni.get(mun) ?? 0;
      const coberturaTotal = actividadesPrevencion + patrullajes + pacsActivos;
      const ciudadanosAbordados = m?.ciudadanosAbordados ?? 0;
      const horasPatrullaje = Number((m?.horasPatrullaje ?? 0).toFixed(1));
      const ratioCobertura =
        incidencias > 0 ? Number((coberturaTotal / incidencias).toFixed(2)) : null;

      let prioridad: BiPreventiveGapStatus = 'preventivo';
      if (
        (incidencias > 0 && coberturaTotal === 0) ||
        (incidenciasCriticas >= 2 && coberturaTotal < incidencias)
      ) {
        prioridad = 'brecha_critica';
      } else if (incidencias > coberturaTotal) {
        prioridad = 'reforzar';
      } else if (incidencias > 0) {
        prioridad = 'equilibrado';
      }

      const coords = getMunicipalityCentroid(mun);
      return {
        municipio: mun,
        subregionId: subId,
        subregionLabel: getSubregionLabel(subId),
        incidencias,
        incidenciasCriticas,
        actividadesPrevencion,
        patrullajes,
        pacsActivos,
        sedesOsc,
        coberturaTotal,
        ciudadanosAbordados,
        horasPatrullaje,
        ratioCobertura,
        prioridad,
        lat: coords.lat,
        lng: coords.lng,
      };
    })
    .filter((row) => row.incidencias > 0 || row.coberturaTotal > 0)
    .sort((a, b) => {
      if (priorityOrder[a.prioridad] !== priorityOrder[b.prioridad]) {
        return priorityOrder[a.prioridad] - priorityOrder[b.prioridad];
      }
      if (b.incidencias !== a.incidencias) return b.incidencias - a.incidencias;
      return b.coberturaTotal - a.coberturaTotal;
    });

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
    totalLiveMatched: currentEvents.length,
    totalBaselineMatched: 0,
    kpis,
    operationalSnapshot,
    byMunicipality,
    byOrganism,
    temporalTrend,
    peakDayLabel,
    peakDayCount,
    timeSlots,
    criticalTimeSlot,
    typologyDistribution,
    performanceTable,
    preventiveGapMatrix,
    filteredIncidentsPeriod,
    filteredPreventionPeriod,
  };
}
