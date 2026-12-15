import {
  COMMISSION_OUTCOME_LABELS,
  DESTACAMENTO_META,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  getDestacamentoMeta,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  isViolentIncidentType,
  type Commission,
  type DestacamentoId,
  type Incident,
  type IncidentSeverity,
  type PatrolPoint,
  type VerificationLog,
  type ZoneUnit,
} from '../types/operations';
import {
  formatOscDisplayBadge,
  getOscAgencyMeta,
  normalizeOscAgencyId,
  resolveZoneUnitOsc,
  type OscAgencyMeta,
} from '../data/oscCatalog';

export type SitrepRangeMode = '24h' | 'diurno' | 'nocturno' | 'personalizado';

export interface SitrepDateRange {
  mode: SitrepRangeMode;
  label: string;
  startAt: Date;
  endAt: Date;
}

export interface SitrepKpiSummary {
  totalProcedimientos: number;
  novedadesRegistradas: number;
  comisionesActivas: number;
  comisionesFinalizadas: number;
  patrullajesRegistrados: number;
  verificacionesRealizadas: number;
  efectivosDesplegados: number;
  ciudadanosDetenidos: number;
  vehiculosRecuperados: number;
  motosRecuperadas: number;
  totalVehiculosMotosRecuperados: number;
  armasIncautadas: number;
  municionesIncautadas: number;
  drogaIncautadaGramos: number;
  drogaIncautadaLabel: string;
  drogaProcedimientos: number;
  serviciosAsistencialesEmergencias: number;
  fallecidos: number;
  lesionados: number;
}

export interface SitrepOrganismBreakdown {
  key: string;
  label: string;
  shortLabel: string;
  categoryLabel: string;
  meta: OscAgencyMeta;
  sortOrder: number;
  unidadesActivas: number;
  efectivosDesplegados: number;
  patrullasMotos: number;
  procedimientos: number;
  novedadesCount: number;
  comisionesCount: number;
  detenidos: number;
  vehiculosMotos: number;
  armas: number;
  municiones: number;
  drogaGramos: number;
  asistenciasEmergencias: number;
  adiDetalles: string[];
  municipiosActuacion: string[];
  resumenCualitativo: string;
}

export interface SitrepCriticalEvent {
  id: string;
  timestampMs: number;
  horaFechaLabel: string;
  municipio: string;
  sector: string;
  organismoKey: string;
  organismoBadge: string;
  organismoMeta: OscAgencyMeta;
  tipoLabel: string;
  severidad: IncidentSeverity;
  severidadLabel: string;
  titulo: string;
  descripcion: string;
  estado: Incident['estado'];
  impactoItems: string[];
}

export interface SitrepReportData {
  codigoSitrep: string;
  institucion: string;
  subtitulo: string;
  clasificacion: string;
  alcanceLabel: string;
  fechaCorte: Date;
  fechaCorteLabel: string;
  range: SitrepDateRange;
  kpis: SitrepKpiSummary;
  organismos: SitrepOrganismBreakdown[];
  novedadesRelevantes: SitrepCriticalEvent[];
  armasDetalle: string[];
  vehiculosDetalle: string[];
  drogasDetalle: string[];
}

export const SITREP_RANGE_LABELS: Record<SitrepRangeMode, string> = {
  '24h': 'Últimas 24 Horas',
  diurno: 'Turno Diurno (06:00 – 18:00)',
  nocturno: 'Turno Nocturno (18:00 – 06:00)',
  personalizado: 'Rango Personalizado',
};

export function formatSitrepDateTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatSitrepShortTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString().slice(5, 16).replace('T', ' ');
  }
}

export function resolveSitrepDateRange(params: {
  mode: SitrepRangeMode;
  referenceDateStr?: string; // YYYY-MM-DD
  customStartStr?: string; // YYYY-MM-DDTHH:mm
  customEndStr?: string; // YYYY-MM-DDTHH:mm
  now?: Date;
}): SitrepDateRange {
  const now = params.now ?? new Date();

  if (params.mode === 'diurno') {
    const base = parseYmdDate(params.referenceDateStr) ?? new Date(now);
    const startAt = new Date(base);
    startAt.setHours(6, 0, 0, 0);
    const endAt = new Date(base);
    endAt.setHours(18, 0, 0, 0);
    return {
      mode: 'diurno',
      label: `Turno Diurno (06:00 – 18:00 VET · ${formatYmdDisplay(startAt)})`,
      startAt,
      endAt,
    };
  }

  if (params.mode === 'nocturno') {
    const base = parseYmdDate(params.referenceDateStr) ?? new Date(now);
    const startAt = new Date(base);
    // Nocturno ends at 06:00 on the selected reference day if before 18:00 or explicitly selected,
    // or starts at 18:00 of that day if currently after 18:00 on today's date.
    const isToday =
      base.getFullYear() === now.getFullYear() &&
      base.getMonth() === now.getMonth() &&
      base.getDate() === now.getDate();

    if (isToday && now.getHours() >= 18) {
      startAt.setHours(18, 0, 0, 0);
      const endAt = new Date(startAt);
      endAt.setDate(endAt.getDate() + 1);
      endAt.setHours(6, 0, 0, 0);
      return {
        mode: 'nocturno',
        label: `Turno Nocturno en Curso (18:00 ${formatYmdDisplay(startAt)} – 06:00 ${formatYmdDisplay(endAt)})`,
        startAt,
        endAt,
      };
    }

    const endAt = new Date(base);
    endAt.setHours(6, 0, 0, 0);
    startAt.setDate(startAt.getDate() - 1);
    startAt.setHours(18, 0, 0, 0);
    return {
      mode: 'nocturno',
      label: `Turno Nocturno (18:00 ${formatYmdDisplay(startAt)} – 06:00 ${formatYmdDisplay(endAt)})`,
      startAt,
      endAt,
    };
  }

  if (params.mode === 'personalizado') {
    const fallbackStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const parsedStart = params.customStartStr ? new Date(params.customStartStr) : fallbackStart;
    const parsedEnd = params.customEndStr ? new Date(params.customEndStr) : now;
    const validStart = Number.isNaN(parsedStart.getTime()) ? fallbackStart : parsedStart;
    const validEnd = Number.isNaN(parsedEnd.getTime()) ? now : parsedEnd;
    const startAt = validStart.getTime() <= validEnd.getTime() ? validStart : validEnd;
    const endAt = validStart.getTime() <= validEnd.getTime() ? validEnd : validStart;
    return {
      mode: 'personalizado',
      label: `Rango Personalizado (${formatSitrepDateTime(startAt)} al ${formatSitrepDateTime(endAt)})`,
      startAt,
      endAt,
    };
  }

  const endAt = new Date(now);
  const startAt = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return {
    mode: '24h',
    label: `Últimas 24 Horas (${formatSitrepShortTime(startAt)} al ${formatSitrepShortTime(endAt)} VET)`,
    startAt,
    endAt,
  };
}

function parseYmdDate(ymd?: string): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatYmdDisplay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function toDateInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${toDateInputValue(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getTimestampMs(doc: {
  createdAt?: { toDate?: () => Date; seconds?: number };
  updatedAt?: { toDate?: () => Date; seconds?: number };
  finalizadaAt?: { toDate?: () => Date; seconds?: number };
}): number {
  if (doc.createdAt?.toDate) return doc.createdAt.toDate().getTime();
  if (typeof doc.createdAt?.seconds === 'number') return doc.createdAt.seconds * 1000;
  if (doc.updatedAt?.toDate) return doc.updatedAt.toDate().getTime();
  if (typeof doc.updatedAt?.seconds === 'number') return doc.updatedAt.seconds * 1000;
  if (doc.finalizadaAt?.toDate) return doc.finalizadaAt.toDate().getTime();
  if (typeof doc.finalizadaAt?.seconds === 'number') return doc.finalizadaAt.seconds * 1000;
  return 0;
}

function isInRange(ms: number, startMs: number, endMs: number): boolean {
  if (!ms) return false;
  return ms >= startMs && ms <= endMs;
}

function resolveCommissionOscId(c: Commission): string {
  if (c.organismo && c.organismo.trim()) {
    return normalizeOscAgencyId(c.organismo);
  }
  const haystack = `${c.codigo} ${c.nombre} ${c.compania || ''} ${c.puesto || ''}`.toUpperCase();
  if (haystack.includes('ZODI')) return 'ZODI';
  if (/\bADI\b/.test(haystack)) return 'ADI';
  if (haystack.includes('CONAS') || haystack.includes('GAES')) return 'CONAS';
  if (haystack.includes('GNB') || haystack.includes('CZ-13')) return 'GNB';
  if (haystack.includes('PNB') || haystack.includes('CPNB')) return 'PNB';
  if (haystack.includes('POLIMIRANDA')) return 'POLIMIRANDA';
  if (haystack.includes('POLICARIRUBANA')) return 'POLICARIRUBANA';
  if (haystack.includes('CICPC')) return 'CICPC';
  if (haystack.includes('GOES')) return 'GOES';
  if (haystack.includes('SIPEF')) return 'SIPEF';
  if (haystack.includes('BOMBERO')) return 'BOMBEROS';
  if (haystack.includes('PROTECCIÓN CIVIL') || haystack.includes('PROTECCION CIVIL') || haystack.includes('ZOEDAN')) {
    return 'PROTECCION_CIVIL';
  }
  if (c.destacamento === 'SSC-FALCON') return 'SSC_FALCON';
  return 'POLIFALCON';
}

function resolveIncidentOscId(inc: Incident, commissionById: Map<string, Commission>): string {
  if (inc.organismo && inc.organismo.trim()) {
    return normalizeOscAgencyId(inc.organismo);
  }
  if (inc.commissionId && commissionById.has(inc.commissionId)) {
    return resolveCommissionOscId(commissionById.get(inc.commissionId)!);
  }
  const haystack = `${inc.reportadoPor} ${inc.compania || ''} ${inc.puesto || ''} ${inc.titulo}`.toUpperCase();
  if (haystack.includes('ZODI')) return 'ZODI';
  if (/\bADI\b/.test(haystack)) return 'ADI';
  if (haystack.includes('CONAS') || haystack.includes('GAES')) return 'CONAS';
  if (haystack.includes('GNB') || haystack.includes('CZ-13')) return 'GNB';
  if (haystack.includes('PNB') || haystack.includes('CPNB')) return 'PNB';
  if (haystack.includes('POLIMIRANDA')) return 'POLIMIRANDA';
  if (haystack.includes('POLICARIRUBANA')) return 'POLICARIRUBANA';
  if (haystack.includes('CICPC')) return 'CICPC';
  if (haystack.includes('GOES')) return 'GOES';
  if (haystack.includes('SIPEF')) return 'SIPEF';
  if (haystack.includes('BOMBERO')) return 'BOMBEROS';
  if (haystack.includes('PROTECCIÓN CIVIL') || haystack.includes('PROTECCION CIVIL') || haystack.includes('ZOEDAN')) {
    return 'PROTECCION_CIVIL';
  }
  return 'POLIFALCON';
}

interface OrganismGroupBucketSpec {
  key: string;
  label: string;
  shortLabel: string;
  categoryLabel: string;
  meta: OscAgencyMeta;
  sortOrder: number;
}

function getSitrepOrganismBucket(rawOscId: string): OrganismGroupBucketSpec {
  const norm = normalizeOscAgencyId(rawOscId);
  if (norm === 'ZODI' || norm === 'ADI') {
    return {
      key: 'ZODI_ADI',
      label: 'ZODI Falcón / Áreas de Defensa Integral (ADI)',
      shortLabel: 'ZODI / ADI',
      categoryLabel: 'Articulación Militar / Defensa Integral',
      meta: getOscAgencyMeta('ZODI'),
      sortOrder: 1,
    };
  }
  if (norm === 'GNB') {
    return {
      key: 'GNB',
      label: 'Guardia Nacional Bolivariana (GNB CZ-13)',
      shortLabel: 'GNB',
      categoryLabel: 'Articulación Militar / Defensa Integral',
      meta: getOscAgencyMeta('GNB'),
      sortOrder: 2,
    };
  }
  if (norm === 'CONAS') {
    return {
      key: 'CONAS',
      label: 'CONAS Falcón (Antiextorsión y Secuestro)',
      shortLabel: 'CONAS',
      categoryLabel: 'Articulación Militar / Defensa Integral',
      meta: getOscAgencyMeta('CONAS'),
      sortOrder: 3,
    };
  }
  if (norm === 'POLIFALCON') {
    return {
      key: 'POLIFALCON',
      label: 'Polifalcón — Policía del Estado Falcón (Brazo Principal)',
      shortLabel: 'Polifalcón',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta('POLIFALCON'),
      sortOrder: 4,
    };
  }
  if (norm === 'PNB') {
    return {
      key: 'PNB',
      label: 'CPNB — Policía Nacional Bolivariana',
      shortLabel: 'PNB',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta('PNB'),
      sortOrder: 5,
    };
  }
  if (norm === 'POLIMIRANDA' || norm === 'POLICARIRUBANA') {
    return {
      key: 'POLICIAS_MUNICIPALES',
      label: 'Policías Municipales (Polimiranda / Policarirubana)',
      shortLabel: 'Policías Municipales',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta(norm),
      sortOrder: 6,
    };
  }
  if (norm === 'CICPC') {
    return {
      key: 'CICPC',
      label: 'CICPC — Investigaciones Científicas, Penales y Criminalísticas',
      shortLabel: 'CICPC',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta('CICPC'),
      sortOrder: 7,
    };
  }
  if (norm === 'GOES') {
    return {
      key: 'GOES',
      label: 'GOES — Grupo de Operaciones Estratégicas',
      shortLabel: 'GOES',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta('GOES'),
      sortOrder: 8,
    };
  }
  if (norm === 'SIPEF') {
    return {
      key: 'SIPEF',
      label: 'SIPEF — Servicio de Investigación Penal del Estado Falcón',
      shortLabel: 'SIPEF',
      categoryLabel: 'Cuerpos Policiales y de Investigación',
      meta: getOscAgencyMeta('SIPEF'),
      sortOrder: 9,
    };
  }
  if (norm === 'BOMBEROS') {
    return {
      key: 'BOMBEROS',
      label: 'Cuerpo de Bomberos del Estado Falcón',
      shortLabel: 'Bomberos',
      categoryLabel: 'Gestión de Riesgo y Emergencias',
      meta: getOscAgencyMeta('BOMBEROS'),
      sortOrder: 10,
    };
  }
  if (norm === 'PROTECCION_CIVIL') {
    return {
      key: 'PROTECCION_CIVIL',
      label: 'Protección Civil (PC) — ZOEDAN Falcón',
      shortLabel: 'Protección Civil (PC)',
      categoryLabel: 'Gestión de Riesgo y Emergencias',
      meta: getOscAgencyMeta('PROTECCION_CIVIL'),
      sortOrder: 11,
    };
  }
  if (norm === 'SSC_FALCON') {
    return {
      key: 'SSC_FALCON',
      label: 'Secretaría de Seguridad Ciudadana (Ente Rector)',
      shortLabel: 'SSC Falcón',
      categoryLabel: 'Ente Rector Estatal',
      meta: getOscAgencyMeta('SSC_FALCON'),
      sortOrder: 0,
    };
  }

  const customMeta = getOscAgencyMeta(norm, 'otros_osc');
  return {
    key: `OTRO_${norm}`,
    label: customMeta.fullName,
    shortLabel: customMeta.shortLabel,
    categoryLabel: 'Otros OSC / Entes Articulados',
    meta: customMeta,
    sortOrder: 20,
  };
}

const BASELINE_BUCKET_IDS: string[] = [
  'ZODI',
  'GNB',
  'CONAS',
  'POLIFALCON',
  'PNB',
  'POLIMIRANDA',
  'CICPC',
  'GOES',
  'SIPEF',
  'BOMBEROS',
  'PROTECCION_CIVIL',
];

function formatDrugWeight(grams: number): string {
  if (grams <= 0) return '0 g';
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg.toFixed(kg >= 10 ? 1 : 2)} kg`;
  }
  return `${Math.round(grams * 10) / 10} g`;
}

function isEmergencyOrAssistanceIncident(inc: Incident, oscId: string): boolean {
  if (oscId === 'BOMBEROS' || oscId === 'PROTECCION_CIVIL') return true;
  if (isTrafficIncidentType(inc.tipo)) return true;
  if (
    inc.tipo === 'incendio_forestal' ||
    inc.tipo === 'contaminacion_hidrica' ||
    inc.tipo === 'falla_servicio_critico' ||
    inc.tipo === 'cierre_via_servicios' ||
    inc.tipo === 'obstruccion_vial'
  ) {
    return true;
  }
  const text = `${inc.titulo} ${inc.descripcion}`.toLowerCase();
  return /rescate|emergencia|ambulancia|prehospital|incendio|inundaci[oó]n|auxilio|asistenc|deslizamiento|socorro/.test(
    text
  );
}

function classifyVehicleRecovery(inc: Incident): { vehiculos: number; motos: number; detail?: string } {
  const txt = `${inc.titulo} ${inc.vehiculoDetalle || ''} ${inc.descripcion}`.toLowerCase();
  const mentionsRecovery =
    /recupera|retenci[oó]n|retenid|incautad.*veh|incautad.*moto|veh[ií]culo.*recuper|moto.*recuper/.test(
      txt
    );
  const isClosedVehicleCrime = inc.tipo === 'hurto_vehiculo' && inc.estado === 'cerrada';
  const hasExplicitVehicleDetail = Boolean(inc.vehiculoDetalle && inc.vehiculoDetalle.trim().length > 2);

  if (!mentionsRecovery && !isClosedVehicleCrime && !(hasExplicitVehicleDetail && !isTrafficIncidentType(inc.tipo))) {
    return { vehiculos: 0, motos: 0 };
  }

  const count = Math.max(1, inc.vehiculosInvolucrados ?? 1);
  const isMoto = /\bmoto(cicleta)?s?\b|biker|empire|bera|ek\s*xpress|horse/.test(txt);
  const detail = inc.vehiculoDetalle?.trim() || `${inc.titulo} (${inc.municipio})`;
  if (isMoto) {
    return { vehiculos: 0, motos: count, detail };
  }
  return { vehiculos: count, motos: 0, detail };
}

function classifyCommissionSeizures(comm: Commission): {
  vehiculos: number;
  motos: number;
  armas: number;
  municiones: number;
  drogaGramos: number;
} {
  const raw = (comm.incautacionesResumen || '').trim();
  if (!raw) return { vehiculos: 0, motos: 0, armas: 0, municiones: 0, drogaGramos: 0 };
  const txt = raw.toLowerCase();

  let vehiculos = 0;
  let motos = 0;
  let armas = 0;
  let municiones = 0;
  let drogaGramos = 0;

  if (/\bmoto(cicleta)?s?\b/.test(txt)) motos += 1;
  if (/veh[ií]culo|camioneta|autom[oó]vil|carro|camion/.test(txt)) vehiculos += 1;
  if (/arma|pistola|rev[oó]lver|escopeta|fusil|facs[ií]mil/.test(txt)) armas += 1;

  const ammoMatch = txt.match(/(\d+)\s*(cartucho|munici[oó]n|bala|proyectil)/);
  if (ammoMatch) municiones += Math.min(5000, Number(ammoMatch[1]) || 0);

  const drugKgMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*kg\b/);
  const drugGMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramo)/);
  if (drugKgMatch) {
    drogaGramos += Number(drugKgMatch[1].replace(',', '.')) * 1000;
  } else if (drugGMatch) {
    drogaGramos += Number(drugGMatch[1].replace(',', '.'));
  }

  return { vehiculos, motos, armas, municiones, drogaGramos };
}

function getSeverityRank(sev: IncidentSeverity): number {
  switch (sev) {
    case 'critica':
      return 4;
    case 'alta':
      return 3;
    case 'media':
      return 2;
    default:
      return 1;
  }
}

export function buildSitrepReport(params: {
  incidents: Incident[];
  commissions: Commission[];
  zoneUnits: ZoneUnit[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  range: SitrepDateRange;
  destacamentoFilter?: DestacamentoId | 'ALL';
  organismoFilter?: string | 'ALL';
  customOscAgencies?: string[];
}): SitrepReportData {
  const startMs = params.range.startAt.getTime();
  const endMs = params.range.endAt.getTime();
  const now = new Date();
  const destFilter = params.destacamentoFilter ?? 'ALL';
  const orgFilter = params.organismoFilter ?? 'ALL';

  const commissionById = new Map<string, Commission>();
  params.commissions.forEach((c) => commissionById.set(c.id, c));

  const matchesDest = (d?: DestacamentoId) =>
    destFilter === 'ALL' || (d || 'REG-CENTRAL') === destFilter;
  const matchesOrg = (oscId: string) =>
    orgFilter === 'ALL' || normalizeOscAgencyId(oscId) === normalizeOscAgencyId(orgFilter);

  const incidentsInRange = params.incidents.filter((inc) => {
    if (!matchesDest(inc.destacamento)) return false;
    const oscId = resolveIncidentOscId(inc, commissionById);
    if (!matchesOrg(oscId)) return false;
    const ms = getTimestampMs(inc);
    return isInRange(ms, startMs, endMs);
  });

  const commissionsInRange = params.commissions.filter((c) => {
    if (!matchesDest(c.destacamento)) return false;
    const oscId = resolveCommissionOscId(c);
    if (!matchesOrg(oscId)) return false;
    const ms = getTimestampMs(c);
    const closedMs = c.finalizadaAt?.toDate ? c.finalizadaAt.toDate().getTime() : 0;
    return c.estado !== 'finalizada' || isInRange(ms, startMs, endMs) || isInRange(closedMs, startMs, endMs);
  });

  const finalizedCommissionsInRange = params.commissions.filter((c) => {
    if (c.estado !== 'finalizada') return false;
    if (!matchesDest(c.destacamento)) return false;
    const oscId = resolveCommissionOscId(c);
    if (!matchesOrg(oscId)) return false;
    const closedMs = c.finalizadaAt?.toDate ? c.finalizadaAt.toDate().getTime() : getTimestampMs(c);
    return isInRange(closedMs, startMs, endMs);
  });

  const activeCommissionsNow = params.commissions.filter((c) => {
    if (c.estado === 'finalizada') return false;
    if (!matchesDest(c.destacamento)) return false;
    const oscId = resolveCommissionOscId(c);
    return matchesOrg(oscId);
  });

  const patrolsInRange = params.patrolPoints.filter((p) => {
    if (!matchesDest(p.destacamento)) return false;
    const comm = p.commissionId ? commissionById.get(p.commissionId) : undefined;
    const oscId = comm ? resolveCommissionOscId(comm) : 'POLIFALCON';
    if (!matchesOrg(oscId)) return false;
    return isInRange(getTimestampMs(p), startMs, endMs);
  });

  const verifsInRange = params.verificationLogs.filter((v) =>
    isInRange(getTimestampMs(v), startMs, endMs)
  );

  const scopedUnits = params.zoneUnits.filter((u) => {
    if (u.estadoOperativo === 'inactivo') return false;
    if (!matchesDest(u.destacamento)) return false;
    const osc = resolveZoneUnitOsc(u);
    return matchesOrg(osc.id);
  });

  // Initialize buckets so standard OSC agencies always appear clearly (or filtered scope)
  interface MutableBucket extends SitrepOrganismBreakdown {
    narrativeHighlights: string[];
    adiSet: Set<string>;
    muniSet: Set<string>;
    outcomeCounts: number;
  }

  const buckets = new Map<string, MutableBucket>();
  const ensureBucket = (rawOscId: string): MutableBucket => {
    const spec = getSitrepOrganismBucket(rawOscId);
    const existing = buckets.get(spec.key);
    if (existing) return existing;
    const created: MutableBucket = {
      key: spec.key,
      label: spec.label,
      shortLabel: spec.shortLabel,
      categoryLabel: spec.categoryLabel,
      meta: spec.meta,
      sortOrder: spec.sortOrder,
      unidadesActivas: 0,
      efectivosDesplegados: 0,
      patrullasMotos: 0,
      procedimientos: 0,
      novedadesCount: 0,
      comisionesCount: 0,
      detenidos: 0,
      vehiculosMotos: 0,
      armas: 0,
      municiones: 0,
      drogaGramos: 0,
      asistenciasEmergencias: 0,
      adiDetalles: [],
      municipiosActuacion: [],
      resumenCualitativo: '',
      narrativeHighlights: [],
      adiSet: new Set<string>(),
      muniSet: new Set<string>(),
      outcomeCounts: 0,
    };
    buckets.set(spec.key, created);
    return created;
  };

  if (orgFilter === 'ALL') {
    BASELINE_BUCKET_IDS.forEach((id) => ensureBucket(id));
    (params.customOscAgencies ?? []).forEach((c) => ensureBucket(c));
  } else {
    ensureBucket(orgFilter);
  }

  // 1. Fold active ZoneUnits (for force & unit deployment footprint)
  for (const unit of scopedUnits) {
    const osc = resolveZoneUnitOsc(unit);
    const b = ensureBucket(osc.id);
    b.unidadesActivas += 1;
    b.efectivosDesplegados += unit.efectivosGuardia || 0;
    b.patrullasMotos += (unit.patrullasActivas ?? 0) + (unit.motosActivas ?? 0);
    if (unit.adiDetalle?.trim()) {
      b.adiSet.add(unit.adiDetalle.trim());
    }
    if (unit.municipio?.trim()) {
      b.muniSet.add(unit.municipio.trim());
    }
  }

  // Global KPI accumulators
  let ciudadanosDetenidos = 0;
  let vehiculosRecuperados = 0;
  let motosRecuperadas = 0;
  let armasIncautadas = 0;
  let municionesIncautadas = 0;
  let drogaIncautadaGramos = 0;
  let drogaProcedimientos = 0;
  let serviciosAsistencialesEmergencias = 0;
  let fallecidos = 0;
  let lesionados = 0;

  const armasDetalle: string[] = [];
  const vehiculosDetalle: string[] = [];
  const drogasDetalle: string[] = [];
  const incidentCommIdsWithDetainees = new Set<string>();

  // 2. Fold Incidents in range
  for (const inc of incidentsInRange) {
    const oscId = resolveIncidentOscId(inc, commissionById);
    const b = ensureBucket(oscId);
    b.novedadesCount += 1;
    b.procedimientos += 1;
    if (inc.adiDetalle?.trim()) b.adiSet.add(inc.adiDetalle.trim());
    if (inc.municipio?.trim()) b.muniSet.add(inc.municipio.trim());

    const det = inc.detenidosCount ?? 0;
    if (det > 0) {
      ciudadanosDetenidos += det;
      b.detenidos += det;
      if (inc.commissionId) incidentCommIdsWithDetainees.add(inc.commissionId);
    }

    fallecidos += inc.fallecidos ?? 0;
    lesionados += inc.lesionados ?? 0;

    // Weapons & Ammo
    const hasWeapon =
      inc.tipo === 'porte_ilicito_arma' ||
      Boolean(inc.armaTipo?.trim() || inc.armaMarca?.trim() || inc.armaSerial?.trim());
    if (hasWeapon) {
      armasIncautadas += 1;
      b.armas += 1;
      const ammo = inc.armaCantidadMunicion ?? 0;
      municionesIncautadas += ammo;
      b.municiones += ammo;
      const label = [inc.armaTipo || 'Arma de fuego', inc.armaMarca, inc.armaCalibre, inc.armaSerial ? `S/${inc.armaSerial}` : '']
        .filter(Boolean)
        .join(' ');
      armasDetalle.push(`${label}${ammo > 0 ? ` (${ammo} cart.)` : ''} — ${inc.municipio}`);
    } else if ((inc.armaCantidadMunicion ?? 0) > 0) {
      const ammo = inc.armaCantidadMunicion ?? 0;
      municionesIncautadas += ammo;
      b.municiones += ammo;
    }

    // Drugs
    const hasDrug = inc.tipo === 'posesion_trafico_drogas' || Boolean(inc.drogaPeso && inc.drogaPeso > 0) || Boolean(inc.drogaTipo?.trim());
    if (hasDrug) {
      drogaProcedimientos += 1;
      const grams =
        inc.drogaPeso && inc.drogaPeso > 0
          ? inc.drogaUnidad === 'kg'
            ? inc.drogaPeso * 1000
            : inc.drogaPeso
          : 0;
      drogaIncautadaGramos += grams;
      b.drogaGramos += grams;
      drogasDetalle.push(
        `${inc.drogaTipo || 'Sustancia estupefaciente'}${grams > 0 ? ` (${formatDrugWeight(grams)})` : ''} — ${inc.municipio}`
      );
    }

    // Recovered Vehicles / Motos
    const recov = classifyVehicleRecovery(inc);
    if (recov.vehiculos > 0 || recov.motos > 0) {
      vehiculosRecuperados += recov.vehiculos;
      motosRecuperadas += recov.motos;
      b.vehiculosMotos += recov.vehiculos + recov.motos;
      if (recov.detail) vehiculosDetalle.push(recov.detail);
    }

    // Assistance / Emergencies
    if (isEmergencyOrAssistanceIncident(inc, oscId)) {
      serviciosAsistencialesEmergencias += 1;
      b.asistenciasEmergencias += 1;
    }

    if (b.narrativeHighlights.length < 3) {
      b.narrativeHighlights.push(`${inc.titulo} (${inc.municipio})`);
    }
  }

  // 3. Fold Commissions in range
  for (const comm of commissionsInRange) {
    const oscId = resolveCommissionOscId(comm);
    const b = ensureBucket(oscId);
    b.comisionesCount += 1;
    if (comm.adiDetalle?.trim()) b.adiSet.add(comm.adiDetalle.trim());
    if (comm.sector?.trim()) b.muniSet.add(comm.sector.trim());
    if (comm.estado !== 'finalizada') {
      // Also count live commission personnel if no units exist for that org yet
      if (b.unidadesActivas === 0) {
        b.efectivosDesplegados += comm.efectivos.length;
      }
    }
  }

  for (const comm of finalizedCommissionsInRange) {
    const oscId = resolveCommissionOscId(comm);
    const b = ensureBucket(oscId);
    b.procedimientos += 1;
    b.outcomeCounts += 1;

    if ((comm.detenidosCount ?? 0) > 0 && !incidentCommIdsWithDetainees.has(comm.id)) {
      const det = comm.detenidosCount ?? 0;
      ciudadanosDetenidos += det;
      b.detenidos += det;
    }

    const commSeizure = classifyCommissionSeizures(comm);
    vehiculosRecuperados += commSeizure.vehiculos;
    motosRecuperadas += commSeizure.motos;
    armasIncautadas += commSeizure.armas;
    municionesIncautadas += commSeizure.municiones;
    drogaIncautadaGramos += commSeizure.drogaGramos;
    if (commSeizure.drogaGramos > 0) drogaProcedimientos += 1;

    b.vehiculosMotos += commSeizure.vehiculos + commSeizure.motos;
    b.armas += commSeizure.armas;
    b.municiones += commSeizure.municiones;
    b.drogaGramos += commSeizure.drogaGramos;

    if (comm.resultadoCategoria === 'apoyo_prestado') {
      serviciosAsistencialesEmergencias += 1;
      b.asistenciasEmergencias += 1;
    }

    if (b.narrativeHighlights.length < 3 && comm.resultadoResumen?.trim()) {
      const outcomeLbl = comm.resultadoCategoria
        ? COMMISSION_OUTCOME_LABELS[comm.resultadoCategoria]
        : 'Cierre operativo';
      b.narrativeHighlights.push(`${comm.codigo} (${outcomeLbl}): ${comm.resultadoResumen.trim().slice(0, 75)}`);
    }
  }

  // 4. Fold Patrol Points with assistance/observations
  for (const p of patrolsInRange) {
    const comm = p.commissionId ? commissionById.get(p.commissionId) : undefined;
    const oscId = comm ? resolveCommissionOscId(comm) : 'POLIFALCON';
    const b = ensureBucket(oscId);
    if (p.municipio?.trim()) b.muniSet.add(p.municipio.trim());
    if (p.condicionSector === 'control_vial' || p.condicionSector === 'via_obstruida') {
      serviciosAsistencialesEmergencias += 1;
      b.asistenciasEmergencias += 1;
    }
  }

  // Build qualitative narratives per organism
  const organismos: SitrepOrganismBreakdown[] = Array.from(buckets.values())
    .map((b) => {
      const adiDetalles = Array.from(b.adiSet);
      const municipiosActuacion = Array.from(b.muniSet).slice(0, 6);
      const parts: string[] = [];

      if (adiDetalles.length > 0) {
        parts.push(`Unidades: ${adiDetalles.join(', ')}`);
      }
      if (b.novedadesCount > 0 || b.outcomeCounts > 0) {
        const metricsParts: string[] = [];
        if (b.novedadesCount > 0) metricsParts.push(`${b.novedadesCount} nov.`);
        if (b.outcomeCounts > 0) metricsParts.push(`${b.outcomeCounts} cierres`);
        if (b.detenidos > 0) metricsParts.push(`${b.detenidos} det.`);
        if (b.vehiculosMotos > 0) metricsParts.push(`${b.vehiculosMotos} veh/motos`);
        if (b.armas > 0) metricsParts.push(`${b.armas} armas`);
        if (b.drogaGramos > 0) metricsParts.push(`${formatDrugWeight(b.drogaGramos)} droga`);
        if (b.asistenciasEmergencias > 0) metricsParts.push(`${b.asistenciasEmergencias} asist.`);
        parts.push(`Actuaciones (${metricsParts.join(', ')})`);
      } else if (b.comisionesCount > 0 || b.unidadesActivas > 0) {
        parts.push(
          `Despliegue preventivo activo (${b.unidadesActivas} unid., ${b.efectivosDesplegados} efect.) sin incidencias críticas`
        );
      } else {
        parts.push('Sin actuaciones registradas en el corte');
      }

      if (b.narrativeHighlights.length > 0) {
        parts.push(`Destacados: ${b.narrativeHighlights.join(' | ')}`);
      } else if (municipiosActuacion.length > 0) {
        parts.push(`Cobertura: ${municipiosActuacion.slice(0, 4).join(', ')}`);
      }

      return {
        key: b.key,
        label: b.label,
        shortLabel: b.shortLabel,
        categoryLabel: b.categoryLabel,
        meta: b.meta,
        sortOrder: b.sortOrder,
        unidadesActivas: b.unidadesActivas,
        efectivosDesplegados: b.efectivosDesplegados,
        patrullasMotos: b.patrullasMotos,
        procedimientos: b.procedimientos,
        novedadesCount: b.novedadesCount,
        comisionesCount: b.comisionesCount,
        detenidos: b.detenidos,
        vehiculosMotos: b.vehiculosMotos,
        armas: b.armas,
        municiones: b.municiones,
        drogaGramos: b.drogaGramos,
        asistenciasEmergencias: b.asistenciasEmergencias,
        adiDetalles,
        municipiosActuacion,
        resumenCualitativo: parts.join(' · '),
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || b.procedimientos - a.procedimientos);

  // Build chronological list of most relevant events
  const relevantRaw = [...incidentsInRange]
    .sort((a, b) => {
      const sevDiff = getSeverityRank(b.severidad) - getSeverityRank(a.severidad);
      if (sevDiff !== 0) return sevDiff;
      const impactA =
        (a.detenidosCount ?? 0) + (a.fallecidos ?? 0) * 5 + (a.lesionados ?? 0) * 2 + (isViolentIncidentType(a.tipo) ? 3 : 0) + (isPublicOrderIncidentType(a.tipo) ? 2 : 0);
      const impactB =
        (b.detenidosCount ?? 0) + (b.fallecidos ?? 0) * 5 + (b.lesionados ?? 0) * 2 + (isViolentIncidentType(b.tipo) ? 3 : 0) + (isPublicOrderIncidentType(b.tipo) ? 2 : 0);
      if (impactB !== impactA) return impactB - impactA;
      return getTimestampMs(b) - getTimestampMs(a);
    })
    .slice(0, 20)
    .sort((a, b) => getTimestampMs(a) - getTimestampMs(b)); // Chronological order for executive reading

  const novedadesRelevantes: SitrepCriticalEvent[] = relevantRaw.map((inc) => {
    const ms = getTimestampMs(inc);
    const oscId = resolveIncidentOscId(inc, commissionById);
    const oscMeta = getOscAgencyMeta(oscId);
    const impactoItems: string[] = [];
    if ((inc.detenidosCount ?? 0) > 0) impactoItems.push(`${inc.detenidosCount} det.`);
    if ((inc.fallecidos ?? 0) > 0) impactoItems.push(`${inc.fallecidos} fall.`);
    if ((inc.lesionados ?? 0) > 0) impactoItems.push(`${inc.lesionados} les.`);
    if (inc.armaTipo || inc.armaMarca) {
      impactoItems.push(`Arma: ${[inc.armaTipo, inc.armaMarca].filter(Boolean).join(' ')}`);
    }
    if ((inc.drogaPeso ?? 0) > 0) {
      const g = inc.drogaUnidad === 'kg' ? (inc.drogaPeso ?? 0) * 1000 : (inc.drogaPeso ?? 0);
      impactoItems.push(`Droga: ${formatDrugWeight(g)}`);
    }
    if (inc.vehiculoDetalle) impactoItems.push(`Veh.: ${inc.vehiculoDetalle}`);

    return {
      id: inc.id,
      timestampMs: ms,
      horaFechaLabel: ms ? formatSitrepShortTime(new Date(ms)) : '—',
      municipio: inc.municipio || 'Sin municipio',
      sector: inc.parroquia ? `${inc.sector} (Pq. ${inc.parroquia})` : inc.sector,
      organismoKey: oscMeta.id,
      organismoBadge: formatOscDisplayBadge(oscMeta.id, inc.adiDetalle),
      organismoMeta: oscMeta,
      tipoLabel: INCIDENT_TYPE_LABELS[inc.tipo] || inc.tipo,
      severidad: inc.severidad,
      severidadLabel: INCIDENT_SEVERITY_LABELS[inc.severidad],
      titulo: inc.titulo,
      descripcion: inc.descripcion,
      estado: inc.estado,
      impactoItems,
    };
  });

  const efectivosDesplegados = Math.max(
    scopedUnits.reduce((acc, u) => acc + (u.efectivosGuardia || 0), 0),
    activeCommissionsNow.reduce((acc, c) => acc + c.efectivos.length, 0)
  );

  const pad = (n: number) => String(n).padStart(2, '0');
  const codigoSitrep = `SITREP-SSCF-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}-${pad(now.getHours())}${pad(now.getMinutes())}`;

  const alcanceParts: string[] = [];
  if (destFilter === 'ALL') {
    alcanceParts.push('Todo el Estado Falcón (25 Municipios · 5 Ejes + Vial)');
  } else {
    alcanceParts.push(DESTACAMENTO_META[destFilter]?.nombreCompleto || getDestacamentoMeta(destFilter).shortLabel);
  }
  if (orgFilter !== 'ALL') {
    alcanceParts.push(`Organismo: ${getOscAgencyMeta(orgFilter).fullName}`);
  } else {
    alcanceParts.push('Consolidado Multi-Organismo (OSC + ZODI/ADI)');
  }

  return {
    codigoSitrep,
    institucion: 'Secretaría de Seguridad Ciudadana del Estado Falcón',
    subtitulo: 'Sala Situacional y Comando Operativo (C2) · Fusión Cívico-Militar-Policial',
    clasificacion: 'USO OFICIAL',
    alcanceLabel: alcanceParts.join(' · '),
    fechaCorte: now,
    fechaCorteLabel: `${formatSitrepDateTime(now)} VET`,
    range: params.range,
    kpis: {
      totalProcedimientos: incidentsInRange.length + finalizedCommissionsInRange.length,
      novedadesRegistradas: incidentsInRange.length,
      comisionesActivas: activeCommissionsNow.length,
      comisionesFinalizadas: finalizedCommissionsInRange.length,
      patrullajesRegistrados: patrolsInRange.length,
      verificacionesRealizadas: verifsInRange.length,
      efectivosDesplegados,
      ciudadanosDetenidos,
      vehiculosRecuperados,
      motosRecuperadas,
      totalVehiculosMotosRecuperados: vehiculosRecuperados + motosRecuperadas,
      armasIncautadas,
      municionesIncautadas,
      drogaIncautadaGramos,
      drogaIncautadaLabel: formatDrugWeight(drogaIncautadaGramos),
      drogaProcedimientos,
      serviciosAsistencialesEmergencias,
      fallecidos,
      lesionados,
    },
    organismos,
    novedadesRelevantes,
    armasDetalle,
    vehiculosDetalle,
    drogasDetalle,
  };
}

export function formatSitrepMessagingText(
  sitrep: SitrepReportData,
  style: 'whatsapp' | 'plain' = 'whatsapp'
): string {
  const b = (text: string) => (style === 'whatsapp' ? `*${text}*` : text);
  const lines: string[] = [];

  if (style === 'plain') {
    lines.push('====================================================================');
  }
  lines.push(b('PARTE SITUACIONAL AUTOMATIZADO (SITREP)'));
  lines.push(b(sitrep.institucion.toUpperCase()));
  if (style === 'plain') {
    lines.push('====================================================================');
  }
  lines.push(`• ${b('Clasificación:')} ${sitrep.clasificacion}`);
  lines.push(`• ${b('Código SITREP:')} ${sitrep.codigoSitrep}`);
  lines.push(`• ${b('Fecha / Hora de Corte:')} ${sitrep.fechaCorteLabel}`);
  lines.push(`• ${b('Período Evaluado:')} ${sitrep.range.label}`);
  lines.push(`• ${b('Ámbito:')} ${sitrep.alcanceLabel}`);

  lines.push('');
  lines.push(b('1. RESUMEN ESTADÍSTICO CONSOLIDADO (KPIs)'));
  lines.push(
    `• ${b('Total Procedimientos / Actuaciones:')} ${sitrep.kpis.totalProcedimientos} (${sitrep.kpis.novedadesRegistradas} novedades · ${sitrep.kpis.comisionesFinalizadas} cierres de comisión)`
  );
  lines.push(
    `• ${b('Despliegue Operativo Vigente:')} ${sitrep.kpis.efectivosDesplegados} efectivos · ${sitrep.kpis.comisionesActivas} comisiones activas · ${sitrep.kpis.patrullajesRegistrados} patrullajes`
  );
  lines.push(`• ${b('Ciudadanos Detenidos / Aprehendidos:')} ${sitrep.kpis.ciudadanosDetenidos}`);
  lines.push(
    `• ${b('Vehículos y Motos Recuperados/Retenidos:')} ${sitrep.kpis.totalVehiculosMotosRecuperados} (${sitrep.kpis.vehiculosRecuperados} vehículos · ${sitrep.kpis.motosRecuperadas} motos)`
  );
  lines.push(
    `• ${b('Armas y Municiones Incautadas:')} ${sitrep.kpis.armasIncautadas} armas · ${sitrep.kpis.municionesIncautadas} municiones`
  );
  lines.push(
    `• ${b('Droga Incautada:')} ${sitrep.kpis.drogaIncautadaLabel} (${sitrep.kpis.drogaProcedimientos} procedimiento${sitrep.kpis.drogaProcedimientos === 1 ? '' : 's'})`
  );
  lines.push(
    `• ${b('Servicios Asistenciales y Emergencias:')} ${sitrep.kpis.serviciosAsistencialesEmergencias} atenciones${
      sitrep.kpis.fallecidos > 0 || sitrep.kpis.lesionados > 0
        ? ` (${sitrep.kpis.fallecidos} fallecidos · ${sitrep.kpis.lesionados} lesionados)`
        : ''
    }`
  );
  lines.push(`• ${b('Verificaciones SIIPOL en Corte:')} ${sitrep.kpis.verificacionesRealizadas}`);

  lines.push('');
  lines.push(b('2. DESGLOSE OPERATIVO POR ORGANISMO ACTUANTE'));
  const activeOrgs = sitrep.organismos.filter(
    (o) =>
      o.procedimientos > 0 ||
      o.comisionesCount > 0 ||
      o.unidadesActivas > 0 ||
      o.efectivosDesplegados > 0
  );
  if (activeOrgs.length === 0) {
    lines.push('• Sin organismos activos registrados para los filtros seleccionados.');
  } else {
    activeOrgs.forEach((org) => {
      const counters = [
        `${org.unidadesActivas} unid.`,
        `${org.efectivosDesplegados} eff.`,
        `${org.procedimientos} proc.`,
      ];
      if (org.detenidos > 0) counters.push(`${org.detenidos} det.`);
      if (org.vehiculosMotos > 0) counters.push(`${org.vehiculosMotos} veh/motos`);
      if (org.armas > 0) counters.push(`${org.armas} armas`);
      if (org.drogaGramos > 0) counters.push(`${formatDrugWeight(org.drogaGramos)} droga`);
      if (org.asistenciasEmergencias > 0) counters.push(`${org.asistenciasEmergencias} asist.`);

      lines.push(`• ${b(org.shortLabel)} [${counters.join(' | ')}]:`);
      lines.push(`  ◦ ${org.resumenCualitativo}`);
    });
  }

  lines.push('');
  lines.push(b(`3. NOVEDADES DE MAYOR RELEVANCIA (CRONOLÓGICO · ${sitrep.novedadesRelevantes.length})`));
  if (sitrep.novedadesRelevantes.length === 0) {
    lines.push('• Sin novedades críticas o relevantes reportadas en el período evaluado.');
  } else {
    sitrep.novedadesRelevantes.forEach((ev, idx) => {
      const impactStr = ev.impactoItems.length > 0 ? ` — [${ev.impactoItems.join(', ')}]` : '';
      lines.push(
        `${idx + 1}. ${b(`[${ev.horaFechaLabel}] ${ev.municipio}`)} (${ev.organismoBadge} · ${ev.severidadLabel.toUpperCase()}): ${ev.titulo}${impactStr}`
      );
      if (ev.sector) {
        lines.push(`   ◦ Sector: ${ev.sector} | Estado: ${ev.estado.replace('_', ' ')}`);
      }
    });
  }

  lines.push('');
  lines.push(b('SECRETARÍA DE SEGURIDAD CIUDADANA DEL ESTADO FALCÓN — SALA SITUACIONAL C2'));

  return lines.join('\n');
}

export function downloadSitrepTextFile(sitrep: SitrepReportData): string {
  const filename = `${sitrep.codigoSitrep.toLowerCase()}.txt`;
  const text = formatSitrepMessagingText(sitrep, 'plain');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
