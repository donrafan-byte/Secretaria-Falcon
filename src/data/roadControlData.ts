import { distanceKm } from '../lib/geo';
import {
  PLAN_CANDADO_EVENT_LABELS,
  ROAD_CORRIDOR_LABELS,
  type Commission,
  type PacCheckpoint,
  type PlanCandadoAlert,
  type RoadCorridorId,
  type RoadTrafficStatus,
  type ZoneUnit,
} from '../types/operations';

export interface RoadCorridorSpec {
  id: RoadCorridorId;
  codigo: string;
  nombre: string;
  nombreCorto: string;
  longitudKm: number;
  municipios: string[];
  descripcion: string;
  strokeHex: string;
  coordinates: Array<{ lat: number; lng: number; label?: string }>;
}

export const FALCON_ROAD_CORRIDORS: RoadCorridorSpec[] = [
  {
    id: 'troncal_003',
    codigo: 'T-003',
    nombre: 'Troncal 003 Falcón–Zulia',
    nombreCorto: 'Troncal 003 (Zulia–Coro–Morón)',
    longitudKm: 342,
    municipios: [
      'Mauroa',
      'Buchivacoa',
      'Dabajuro',
      'Urumaco',
      'Miranda',
      'Colina',
      'Zamora',
      'Tocópero',
      'Píritu',
      'San Francisco',
      'Acosta',
      'Silva',
    ],
    descripcion:
      'Arteria troncal oeste-este que enlaza el límite Zulia en Mene de Mauroa con Santa Ana de Coro y la Costa Oriental hacia Carabobo.',
    strokeHex: '#38bdf8',
    coordinates: [
      { lat: 10.728, lng: -71.036, label: 'Límite Zulia (Mauroa)' },
      { lat: 10.865, lng: -70.875, label: 'Capatárida Sur / El Zamuro' },
      { lat: 11.022, lng: -70.678, label: 'Dabajuro' },
      { lat: 11.158, lng: -70.486, label: 'Capatárida' },
      { lat: 11.198, lng: -70.252, label: 'Urumaco' },
      { lat: 11.334, lng: -70.008, label: 'Sabaneta / Mitare' },
      { lat: 11.402, lng: -69.674, label: 'Distribuidor Los Médanos (Coro)' },
      { lat: 11.464, lng: -69.566, label: 'La Vela de Coro' },
      { lat: 11.486, lng: -69.354, label: 'Puerto Cumarebo' },
      { lat: 11.384, lng: -69.136, label: 'Tocópero / Píritu' },
      { lat: 11.246, lng: -68.842, label: 'Mirimire' },
      { lat: 10.978, lng: -68.426, label: 'Yaracal / Empalme Costa Oriental' },
      { lat: 10.692, lng: -68.288, label: 'Boca de Aroa (Límite Carabobo)' },
    ],
  },
  {
    id: 'troncal_004_sierra',
    codigo: 'T-004',
    nombre: 'Troncal 004 Coro–Churuguara–Lara',
    nombreCorto: 'Troncal 004 (Sierra / Lara)',
    longitudKm: 138,
    municipios: ['Miranda', 'Petit', 'Bolívar', 'Federación'],
    descripcion:
      'Eje serrano de montaña que conecta Santa Ana de Coro con Cabure, La Cruz de Taratara, Churuguara y el estado Lara.',
    strokeHex: '#f59e0b',
    coordinates: [
      { lat: 11.384, lng: -69.676, label: 'Salida Sur Coro (El Recreo)' },
      { lat: 11.258, lng: -69.688, label: 'Subida Sierra de San Luis' },
      { lat: 11.152, lng: -69.698, label: 'La Chapa / San Luis' },
      { lat: 11.116, lng: -69.612, label: 'Cabure / Cruz de Taratara' },
      { lat: 11.008, lng: -69.566, label: 'Dos Bocas / Empalme Pedregal' },
      { lat: 10.816, lng: -69.538, label: 'Churuguara' },
      { lat: 10.672, lng: -69.504, label: 'Mapararí / El Tural (Límite Lara)' },
    ],
  },
  {
    id: 'corredor_paraguana',
    codigo: 'COR-PF',
    nombre: 'Corredor Coro–Punto Fijo',
    nombreCorto: 'Corredor Coro–Punto Fijo',
    longitudKm: 92,
    municipios: ['Miranda', 'Falcón', 'Carirubana', 'Los Taques'],
    descripcion:
      'Corredor estratégico istmo–peninsular que articula la capital estadal con Tacuato, CRP Amuay–Cardón y Punto Fijo.',
    strokeHex: '#a78bfa',
    coordinates: [
      { lat: 11.408, lng: -69.676, label: 'Distribuidor Los Médanos (Coro)' },
      { lat: 11.522, lng: -69.724, label: 'Istmo de Los Médanos' },
      { lat: 11.678, lng: -69.832, label: 'Alcabala Tacuato' },
      { lat: 11.748, lng: -69.992, label: 'Santa Ana / El Vínculo' },
      { lat: 11.718, lng: -70.184, label: 'Las Margaritas / Punto Fijo' },
      { lat: 11.786, lng: -70.236, label: 'Judibana / Amuay / Los Taques' },
    ],
  },
  {
    id: 'eje_costa_oriental',
    codigo: 'ECO-01',
    nombre: 'Eje Costa Oriental Morón–Tucacas–Chichiriviche',
    nombreCorto: 'Costa Oriental (Tucacas–Chichiriviche)',
    longitudKm: 78,
    municipios: ['Silva', 'Monseñor Iturriza', 'Cacique Manaure', 'Acosta'],
    descripcion:
      'Eje turístico, portuario y comercial de la Costa Oriental desde Boca de Aroa hasta Tucacas, Chichiriviche y San Juan de los Cayos.',
    strokeHex: '#2dd4bf',
    coordinates: [
      { lat: 10.658, lng: -68.278, label: 'Boca de Aroa / Acceso Morón' },
      { lat: 10.792, lng: -68.322, label: 'Tucacas (Morrocoy)' },
      { lat: 10.928, lng: -68.276, label: 'Chichiriviche / Cuare' },
      { lat: 10.996, lng: -68.396, label: 'Sanare / Tocuyo de la Costa' },
      { lat: 11.174, lng: -68.414, label: 'San Juan de los Cayos' },
    ],
  },
];

export const ROAD_CORRIDOR_MAP: Record<RoadCorridorId, RoadCorridorSpec> =
  FALCON_ROAD_CORRIDORS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<RoadCorridorId, RoadCorridorSpec>
  );

export const PAC_AGENCY_OPTIONS: string[] = [
  'GNB',
  'PNB',
  'Polifalcón',
  'Polimiranda',
  'Policarirubana',
  'ZODI',
  'ADI',
  'CONAS',
  'CICPC',
  'GOES',
  'SIPEF',
  'Bomberos',
  'Protección Civil',
];

export const INITIAL_PAC_CHECKPOINTS: PacCheckpoint[] = [
  {
    id: 'seed_pac_mauroa',
    ownerId: 'system_ref',
    codigo: 'PAC-T03-01',
    nombre: 'PAC El Zamuro / Límite Zulia (Mene de Mauroa)',
    tipo: 'fijo',
    corredor: 'troncal_003',
    municipio: 'Mauroa',
    sectorKm: 'Troncal 003 Km 214 — Límite Falcón–Zulia',
    organismos: ['GNB', 'PNB', 'Polifalcón'],
    pieDeFuerza: 18,
    unidadesAsignadas: 3,
    estatusVia: 'fluido',
    observacionVia: 'Flujo normal de carga pesada y transporte interurbano hacia Zulia.',
    comandantePunto: 'Cap. (GNB) Ender Colmenarez',
    telefonoContacto: '0268-2510911',
    frecuenciaRadio: '148.620 MHz',
    lat: 10.736,
    lng: -71.022,
    activo: true,
  },
  {
    id: 'seed_pac_dabajuro',
    ownerId: 'system_ref',
    codigo: 'PAC-T03-02',
    nombre: 'PAC Dabajuro — Entrada Occidente',
    tipo: 'fijo',
    corredor: 'troncal_003',
    municipio: 'Dabajuro',
    sectorKm: 'Troncal 003 Km 152 — Sector La Entrada',
    organismos: ['GNB', 'Polifalcón'],
    pieDeFuerza: 14,
    unidadesAsignadas: 2,
    estatusVia: 'fluido',
    observacionVia: 'Verificación SIIPOL activa en ambos sentidos.',
    comandantePunto: 'S/A (GNB) Luis Primera',
    telefonoContacto: '0268-2510912',
    frecuenciaRadio: '148.640 MHz',
    lat: 11.022,
    lng: -70.678,
    activo: true,
  },
  {
    id: 'seed_pac_urumaco',
    ownerId: 'system_ref',
    codigo: 'PAC-T03-03',
    nombre: 'PAC Móvil Urumaco–Mitare',
    tipo: 'movil',
    corredor: 'troncal_003',
    municipio: 'Urumaco',
    sectorKm: 'Troncal 003 Km 96 — Puente Urumaco',
    organismos: ['PNB', 'Polifalcón'],
    pieDeFuerza: 10,
    unidadesAsignadas: 2,
    estatusVia: 'restringido',
    observacionVia: 'Precaución por mantenimiento de hombrillo y neblina nocturna.',
    comandantePunto: 'Insp. Jefe (PNB) José Chirinos',
    telefonoContacto: '0268-2510913',
    frecuenciaRadio: '150.120 MHz',
    lat: 11.201,
    lng: -70.249,
    activo: true,
  },
  {
    id: 'seed_pac_medanos_coro',
    ownerId: 'system_ref',
    codigo: 'PAC-COR-04',
    nombre: 'PAC Distribuidor Los Médanos (Coro)',
    tipo: 'fijo',
    corredor: 'corredor_paraguana',
    municipio: 'Miranda',
    sectorKm: 'Intersección T-003 / Corredor Coro–Punto Fijo',
    organismos: ['PNB', 'Polifalcón', 'Polimiranda'],
    pieDeFuerza: 22,
    unidadesAsignadas: 4,
    estatusVia: 'fluido',
    observacionVia: 'Nodo central articulador hacia Paraguaná, Occidente y Costa.',
    comandantePunto: 'Com. (Polifalcón) Ramón Medina',
    telefonoContacto: '0268-2510914',
    frecuenciaRadio: '149.400 MHz',
    lat: 11.406,
    lng: -69.675,
    activo: true,
  },
  {
    id: 'seed_pac_tacuato',
    ownerId: 'system_ref',
    codigo: 'PAC-COR-05',
    nombre: 'PAC Alcabala Tacuato — Acceso Paraguaná',
    tipo: 'fijo',
    corredor: 'corredor_paraguana',
    municipio: 'Carirubana',
    sectorKm: 'Corredor Coro–Punto Fijo Km 38 — Cuello del Istmo',
    organismos: ['GNB', 'Polifalcón', 'CONAS'],
    pieDeFuerza: 24,
    unidadesAsignadas: 4,
    estatusVia: 'fluido',
    observacionVia: 'Único acceso terrestre hacia la Península de Paraguaná; cierre total inmediato en Plan Candado.',
    comandantePunto: 'May. (GNB) Ricardo Hurtado',
    telefonoContacto: '0269-2450915',
    frecuenciaRadio: '148.880 MHz',
    lat: 11.678,
    lng: -69.832,
    activo: true,
  },
  {
    id: 'seed_pac_punto_fijo',
    ownerId: 'system_ref',
    codigo: 'PAC-COR-06',
    nombre: 'PAC Las Margaritas / Punto Fijo–Los Taques',
    tipo: 'fijo',
    corredor: 'corredor_paraguana',
    municipio: 'Carirubana',
    sectorKm: 'Av. Intercomunal Alí Primera — Sector Las Margaritas',
    organismos: ['Policarirubana', 'PNB', 'Polifalcón'],
    pieDeFuerza: 16,
    unidadesAsignadas: 3,
    estatusVia: 'fluido',
    observacionVia: 'Despliegue preventivo en circuito comercial y perímetro CRP.',
    comandantePunto: 'Com. Jefe (Policarirubana) Carlos Zavala',
    telefonoContacto: '0269-2450916',
    frecuenciaRadio: '151.340 MHz',
    lat: 11.722,
    lng: -70.188,
    activo: true,
  },
  {
    id: 'seed_pac_la_chapa',
    ownerId: 'system_ref',
    codigo: 'PAC-T04-07',
    nombre: 'PAC La Chapa — Acceso Sierra de San Luis',
    tipo: 'fijo',
    corredor: 'troncal_004_sierra',
    municipio: 'Petit',
    sectorKm: 'Troncal 004 Km 29 — Sector La Chapa',
    organismos: ['Polifalcón', 'GNB', 'Protección Civil'],
    pieDeFuerza: 12,
    unidadesAsignadas: 2,
    estatusVia: 'restringido',
    observacionVia: 'Neblina densa y calzada húmeda en curvas de montaña; paso controlado.',
    comandantePunto: 'Of. Jefe (Polifalcón) Jesús Revilla',
    telefonoContacto: '0268-2510917',
    frecuenciaRadio: '149.760 MHz',
    lat: 11.152,
    lng: -69.698,
    activo: true,
  },
  {
    id: 'seed_pac_churuguara',
    ownerId: 'system_ref',
    codigo: 'PAC-T04-08',
    nombre: 'PAC El Tural / Churuguara (Límite Lara)',
    tipo: 'fijo',
    corredor: 'troncal_004_sierra',
    municipio: 'Federación',
    sectorKm: 'Troncal 004 Km 122 — Límite Falcón–Lara',
    organismos: ['GNB', 'Polifalcón', 'PNB'],
    pieDeFuerza: 16,
    unidadesAsignadas: 3,
    estatusVia: 'fluido',
    observacionVia: 'Control de ingreso desde el estado Lara y transporte agrícola.',
    comandantePunto: 'Cap. (GNB) Alberto Guanipa',
    telefonoContacto: '0268-2510918',
    frecuenciaRadio: '148.920 MHz',
    lat: 10.742,
    lng: -69.521,
    activo: true,
  },
  {
    id: 'seed_pac_boca_aroa',
    ownerId: 'system_ref',
    codigo: 'PAC-ECO-09',
    nombre: 'PAC Boca de Aroa — Límite Carabobo',
    tipo: 'fijo',
    corredor: 'eje_costa_oriental',
    municipio: 'Silva',
    sectorKm: 'Eje Costa Oriental Km 08 — Puente Boca de Aroa',
    organismos: ['GNB', 'PNB', 'Polifalcón'],
    pieDeFuerza: 20,
    unidadesAsignadas: 4,
    estatusVia: 'fluido',
    observacionVia: 'Puerta oriental del estado hacia Morón / Valencia; alta circulación.',
    comandantePunto: 'T/Cnel. (GNB) Douglas Briceño',
    telefonoContacto: '0259-8120919',
    frecuenciaRadio: '148.550 MHz',
    lat: 10.674,
    lng: -68.284,
    activo: true,
  },
  {
    id: 'seed_pac_tucacas_yaracal',
    ownerId: 'system_ref',
    codigo: 'PAC-ECO-10',
    nombre: 'PAC Móvil Tucacas–Chichiriviche (Morrocoy)',
    tipo: 'movil',
    corredor: 'eje_costa_oriental',
    municipio: 'Monseñor Iturriza',
    sectorKm: 'Eje Costa Oriental Km 36 — Redoma Tucacas / Lizardo',
    organismos: ['PNB', 'Polifalcón', 'Protección Civil'],
    pieDeFuerza: 14,
    unidadesAsignadas: 3,
    estatusVia: 'fluido',
    observacionVia: 'Patrullaje vial turístico y enlace rápido con Yaracal T-003.',
    comandantePunto: 'Insp. (PNB) Marisol Quintero',
    telefonoContacto: '0259-8120920',
    frecuenciaRadio: '150.450 MHz',
    lat: 10.858,
    lng: -68.302,
    activo: true,
  },
];

export const ROAD_STATUS_BADGE_STYLES: Record<
  RoadTrafficStatus,
  {
    badge: string;
    dot: string;
    hex: string;
    ring: string;
    banner: string;
  }
> = {
  fluido: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    dot: 'bg-emerald-400',
    hex: '#10b981',
    ring: 'border-emerald-500/45',
    banner: 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200',
  },
  restringido: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dot: 'bg-amber-400',
    hex: '#f59e0b',
    ring: 'border-amber-500/45',
    banner: 'bg-amber-950/35 border-amber-500/35 text-amber-200',
  },
  cerrado: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/45',
    dot: 'bg-rose-400',
    hex: '#f43f5e',
    ring: 'border-rose-500/50',
    banner: 'bg-rose-950/45 border-rose-500/45 text-rose-200',
  },
};

export interface PlanCandadoImpactedPac {
  pac: PacCheckpoint;
  distanceKm: number;
  inRadius: boolean;
  sameCorridor: boolean;
}

export interface PlanCandadoImpactedUnit {
  unit: ZoneUnit;
  distanceKm: number;
  inRadius: boolean;
  sameCorridor: boolean;
}

export interface PlanCandadoImpactedCommission {
  commission: Commission;
  distanceKm: number;
}

export interface PlanCandadoScopeResult {
  impactedPacs: PlanCandadoImpactedPac[];
  impactedPacIds: Set<string>;
  impactedUnits: PlanCandadoImpactedUnit[];
  impactedUnitIds: Set<string>;
  impactedCommissions: PlanCandadoImpactedCommission[];
  impactedCommissionIds: Set<string>;
  totalEfectivosBloqueo: number;
  totalUnidadesBloqueo: number;
}

export function evaluatePlanCandadoScope(
  alert: Pick<PlanCandadoAlert, 'lat' | 'lng' | 'radioKm' | 'corredor'>,
  pacs: PacCheckpoint[],
  zoneUnits: ZoneUnit[],
  commissions: Commission[]
): PlanCandadoScopeResult {
  const radius = Number.isFinite(alert.radioKm) && alert.radioKm > 0 ? alert.radioKm : 30;
  const origin = { lat: alert.lat, lng: alert.lng };
  const corridorSpec = ROAD_CORRIDOR_MAP[alert.corredor];
  const corridorMunicipalities = new Set(
    (corridorSpec?.municipios ?? []).map((m) => m.toLowerCase())
  );

  const impactedPacs: PlanCandadoImpactedPac[] = [];
  const impactedPacIds = new Set<string>();
  for (const pac of pacs) {
    if (!pac.activo) continue;
    const km = distanceKm(origin, { lat: pac.lat, lng: pac.lng });
    const inRadius = km <= radius;
    const sameCorridor = pac.corredor === alert.corredor;
    if (inRadius || sameCorridor) {
      impactedPacs.push({ pac, distanceKm: km, inRadius, sameCorridor });
      impactedPacIds.add(pac.id);
    }
  }
  impactedPacs.sort((a, b) => a.distanceKm - b.distanceKm);

  const impactedUnits: PlanCandadoImpactedUnit[] = [];
  const impactedUnitIds = new Set<string>();
  for (const unit of zoneUnits) {
    if (unit.estadoOperativo === 'inactivo') continue;
    const km = distanceKm(origin, { lat: unit.lat, lng: unit.lng });
    const inRadius = km <= radius;
    const sameCorridor = corridorMunicipalities.has((unit.municipio || '').toLowerCase());
    if (inRadius || sameCorridor) {
      impactedUnits.push({ unit, distanceKm: km, inRadius, sameCorridor });
      impactedUnitIds.add(unit.id);
    }
  }
  impactedUnits.sort((a, b) => a.distanceKm - b.distanceKm);

  const impactedCommissions: PlanCandadoImpactedCommission[] = [];
  const impactedCommissionIds = new Set<string>();
  for (const com of commissions) {
    if (com.estado !== 'activa') continue;
    const km = distanceKm(origin, { lat: com.lat, lng: com.lng });
    if (km <= radius) {
      impactedCommissions.push({ commission: com, distanceKm: km });
      impactedCommissionIds.add(com.id);
    }
  }
  impactedCommissions.sort((a, b) => a.distanceKm - b.distanceKm);

  const totalEfectivosBloqueo =
    impactedPacs.reduce((acc, item) => acc + (item.pac.pieDeFuerza || 0), 0) +
    impactedUnits.reduce((acc, item) => acc + (item.unit.efectivosGuardia || 0), 0) +
    impactedCommissions.reduce(
      (acc, item) => acc + (Array.isArray(item.commission.efectivos) ? item.commission.efectivos.length : 0),
      0
    );

  const totalUnidadesBloqueo =
    impactedPacs.reduce((acc, item) => acc + (item.pac.unidadesAsignadas || 0), 0) +
    impactedUnits.reduce(
      (acc, item) => acc + (item.unit.patrullasActivas || 0) + (item.unit.motosActivas || 0),
      0
    ) +
    impactedCommissions.length;

  return {
    impactedPacs,
    impactedPacIds,
    impactedUnits,
    impactedUnitIds,
    impactedCommissions,
    impactedCommissionIds,
    totalEfectivosBloqueo,
    totalUnidadesBloqueo,
  };
}

export function formatPlanCandadoBroadcastMessage(
  alert: PlanCandadoAlert,
  scope: PlanCandadoScopeResult
): string {
  const eventLabel = PLAN_CANDADO_EVENT_LABELS[alert.tipoEvento] ?? alert.tipoEvento;
  const corridorLabel = ROAD_CORRIDOR_LABELS[alert.corredor] ?? alert.corredor;
  const pacList =
    scope.impactedPacs.length > 0
      ? scope.impactedPacs
          .slice(0, 8)
          .map(
            (item) =>
              `• ${item.pac.codigo} (${item.pac.nombre} — ${item.distanceKm.toFixed(1)} km | ${item.pac.organismos.join('/')})`
          )
          .join('\n')
      : '• Todos los PAC del corredor seleccionado';

  const unitList =
    scope.impactedUnits.length > 0
      ? scope.impactedUnits
          .slice(0, 6)
          .map(
            (item) =>
              `• ${item.unit.nombre} [${item.unit.organismo ?? item.unit.destacamento}] (${item.distanceKm.toFixed(1)} km)`
          )
          .join('\n')
      : '• Unidades OSC de guardia en el radio de 30 km';

  return [
    `*🚨 ALERTA PRIORITARIA — PLAN CANDADO ACTIVO (${alert.codigoEvento}) 🚨*`,
    `*SECRETARÍA DE SEGURIDAD CIUDADANA DEL ESTADO FALCÓN*`,
    ``,
    `*TIPO DE EVENTO:* ${eventLabel}`,
    `*VEHÍCULO / SOSPECHOSO:* ${alert.vehiculoDescripcion}`,
    `*PLACA / IDENTIFICADOR:* ${alert.placaSospechosa || 'Sin placa / Por confirmar'}`,
    `*ÚLTIMA UBICACIÓN:* ${alert.ultimaUbicacion} (Mcpo. ${alert.municipio})`,
    `*EJE VIAL PRINCIPAL:* ${corridorLabel}`,
    `*SENTIDO DE DESPLAZAMIENTO:* ${alert.sentidoDesplazamiento}`,
    `*RADIO DE CIERRE PERIMETRAL:* ${alert.radioKm} km y puntos del eje vial`,
    alert.detallesTacticos ? `*INSTRUCCIÓN / DETALLES:* ${alert.detallesTacticos}` : '',
    ``,
    `*PAC INVOLUCRADOS PARA CIERRE INMEDIATO (${scope.impactedPacs.length}):*`,
    pacList,
    ``,
    `*UNIDADES OSC ARTICULADAS EN RADIO (${scope.impactedUnits.length}):*`,
    unitList,
    ``,
    `*ACTIVADO POR:* ${alert.activadoPor}`,
    `⚠️ _Comandantes de PAC y unidades en frecuencia: ejecutar dispositivos de contención, verificación SIIPOL y reportar contacto visual de inmediato al VEN-911 / Sala Situacional._`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}
