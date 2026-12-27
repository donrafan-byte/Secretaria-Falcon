import type { Timestamp } from 'firebase/firestore';

export type OperationMode = 'terrestre' | 'lacustre' | 'aereo_dron';
export type GangOperationMode = 'terrestre' | 'lacustre' | 'mixta';

export const OPERATION_MODE_LABELS: Record<OperationMode, string> = {
  terrestre: 'Terrestre',
  lacustre: 'Marítimo / Costero',
  aereo_dron: 'Vuelo No Tripulado (Dron)',
};

export type DestacamentoId =
  | 'SSC-FALCON'
  | 'REG-CENTRAL'
  | 'REG-PARAGUANA'
  | 'REG-COSTA'
  | 'REG-SIERRA'
  | 'REG-OCCIDENTE'
  | 'VIAL-FALCON';

export const EMERGENCY_CALL_CONTACTS = {
  ven911: {
    label: '911',
    fullLabel: 'VEN-911 Falcón Emergencias',
    phone: '911',
  },
  siipol: {
    label: 'SIIPOL',
    fullLabel: 'SIIPOL — Verificación Policial (CICPC Coro, Falcón)',
    phone: '+58 268-2512840',
  },
} as const;

export type OscCategoryId =
  | 'militar_defensa'
  | 'policial_investigacion'
  | 'gestion_riesgo'
  | 'otros_osc';

export type ZoneUnitLevel =
  | 'comando_zona'
  | 'destacamento'
  | 'compania'
  | 'puesto_pac';

export type ZoneUnitStatus = 'operativo' | 'alerta' | 'reforzado' | 'inactivo';

export interface ZoneUnit {
  id: string;
  ownerId: string;
  codigo: string;
  nombre: string;
  organismo?: string;
  organismoCategoria?: OscCategoryId;
  adiDetalle?: string;
  nivel: ZoneUnitLevel;
  destacamento: DestacamentoId;
  compania: string;
  municipio: string;
  parroquia?: string;
  sector: string;
  modalidad: GangOperationMode;
  comandanteGrado?: string;
  comandante: string;
  telefono: string;
  frecuenciaRadio: string;
  efectivosGuardia: number;
  patrullasActivas?: number;
  motosActivas?: number;
  ambulanciasActivas?: number;
  detenidosCapacidad?: number;
  detenidosResguardo?: number;
  procedimientosRealizados?: number;
  estadoOperativo: ZoneUnitStatus;
  lat: number;
  lng: number;
  notas: string;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Exact column structure for official Excel spreadsheet import/export */
export interface ZoneUnitExcelRow {
  organismo: string;
  codigoUnidad: string;
  nombreUnidad: string;
  ejeTerritorial: string;
  municipio: string;
  parroquia: string;
  lat: number;
  lng: number;
  comandanteNombre: string;
  pieFuerza: number;
  patrullas: number;
  motos: number;
  ambulancias: number;
  telefono: string;
  estatus: string;
}

export type FleetVehicleType =
  | 'radio_patrulla'
  | 'moto'
  | 'ambulancia'
  | 'incendios_rescate'
  | 'unidad_tactica';

export type FleetReadinessStatus = 'operativa' | 'mantenimiento' | 'inoperativa';

export const FLEET_VEHICLE_TYPE_LABELS: Record<FleetVehicleType, string> = {
  radio_patrulla: 'Radio-Patrulla',
  moto: 'Moto',
  ambulancia: 'Ambulancia',
  incendios_rescate: 'Supresión de Incendios / Rescate',
  unidad_tactica: 'Unidad Táctica',
};

export const FLEET_VEHICLE_TYPE_SHORT_LABELS: Record<FleetVehicleType, string> = {
  radio_patrulla: 'Radio-Patrullas',
  moto: 'Motos',
  ambulancia: 'Ambulancias',
  incendios_rescate: 'Incendios / Rescate',
  unidad_tactica: 'Unidades Tácticas',
};

export const FLEET_STATUS_LABELS: Record<FleetReadinessStatus, string> = {
  operativa: 'Operativa',
  mantenimiento: 'En Mantenimiento / Falla Leve',
  inoperativa: 'Inoperativa',
};

export const FLEET_INOPERATIVE_CAUSE_PRESETS: string[] = [
  'Cauchos desgastados / sin repuesto',
  'Batería descargada / falla de arranque',
  'Falla de motor / recalentamiento',
  'Alternador / sistema eléctrico',
  'Frenos / tren delantero',
  'Transmisión / caja de velocidades',
  'Bomba de combustible / inyectores',
  'Pendiente mantenimiento preventivo / aceite',
];

export interface FleetVehicle {
  id: string;
  ownerId: string;
  organismo: string;
  adiDetalle?: string;
  siglasPlaca: string;
  marcaModelo: string;
  tipo: FleetVehicleType;
  estatus: FleetReadinessStatus;
  observacionFalla: string;
  destacamento: DestacamentoId;
  municipio: string;
  fechaReporte: string;
  reportadoPor: string;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DestacamentoMeta {
  id: DestacamentoId;
  shortLabel: string;
  nombreCompleto: string;
  sede: string;
  municipioSede: string;
  mision: string;
  prefijoComision: string;
  lat: number;
  lng: number;
  badgeClass: string;
  borderClass: string;
  markerClass: string;
  dotClass: string;
  accentText: string;
}

export const DESTACAMENTO_META: Record<DestacamentoId, DestacamentoMeta> = {
  'SSC-FALCON': {
    id: 'SSC-FALCON',
    shortLabel: 'SSC Falcón',
    nombreCompleto: 'Secretaría de Seguridad Ciudadana del Estado Falcón (Ente Rector)',
    sede: 'Av. Independencia — Santa Ana de Coro',
    municipioSede: 'Miranda',
    mision: 'Ente rector de la seguridad ciudadana en el Estado Falcón. Dirección estratégica de Polifalcón, Cuadrantes de Paz y coordinación integral de los OSC.',
    prefijoComision: 'SSCFAL',
    lat: 11.4045,
    lng: -69.6734,
    badgeClass: 'bg-[#0F295C] text-sky-50 border border-sky-400/75',
    borderClass: 'border-sky-500/60',
    markerClass: 'bg-[#0F295C] border-amber-300 text-white',
    dotClass: 'bg-sky-400',
    accentText: 'text-sky-300',
  },
  'REG-CENTRAL': {
    id: 'REG-CENTRAL',
    shortLabel: 'Eje Central',
    nombreCompleto: 'Eje Central Polifalcón — CCP Nro. 01 Coro',
    sede: 'Av. Ramón Antonio Medina — Coro, Municipio Miranda',
    municipioSede: 'Miranda',
    mision: 'Control policial, Cuadrantes de Paz y patrullaje preventivo en Miranda (Coro), Colina (La Vela) y Zamora (Cumarebo).',
    prefijoComision: 'CPCORO',
    lat: 11.4112,
    lng: -69.6698,
    badgeClass: 'bg-emerald-950/90 text-emerald-200 border border-emerald-500/70',
    borderClass: 'border-emerald-500/60',
    markerClass: 'bg-emerald-800 border-emerald-300 text-white',
    dotClass: 'bg-emerald-500',
    accentText: 'text-emerald-300',
  },
  'REG-PARAGUANA': {
    id: 'REG-PARAGUANA',
    shortLabel: 'Eje Península',
    nombreCompleto: 'Eje Península Polifalcón — CCP Nro. 02 Punto Fijo',
    sede: 'Av. Jacinto Lara / Sector Caja de Agua — Punto Fijo',
    municipioSede: 'Carirubana',
    mision: 'Seguridad urbana, zona industrial/refinadora, vigilancia costera y Cuadrantes de Paz en Carirubana, Los Taques y Falcón.',
    prefijoComision: 'CPPFJ',
    lat: 11.6956,
    lng: -70.1996,
    badgeClass: 'bg-sky-950/90 text-sky-200 border border-sky-500/70',
    borderClass: 'border-sky-500/60',
    markerClass: 'bg-sky-700 border-sky-300 text-white',
    dotClass: 'bg-sky-400',
    accentText: 'text-sky-300',
  },
  'REG-COSTA': {
    id: 'REG-COSTA',
    shortLabel: 'Eje Oriental',
    nombreCompleto: 'Eje Oriental Polifalcón — CCP Nro. 03 Tucacas',
    sede: 'Av. Libertador — Tucacas, Municipio José Laurencio Silva',
    municipioSede: 'José Laurencio Silva',
    mision: 'Seguridad turística, marítima/costera y control territorial en Silva (Tucacas), Monseñor Iturriza (Chichiriviche), Acosta, Cacique Manaure, San Francisco y Palmasola.',
    prefijoComision: 'CPCOSTA',
    lat: 10.7905,
    lng: -68.3256,
    badgeClass: 'bg-cyan-950/90 text-cyan-200 border border-cyan-500/70',
    borderClass: 'border-cyan-500/60',
    markerClass: 'bg-cyan-700 border-cyan-200 text-white',
    dotClass: 'bg-cyan-400',
    accentText: 'text-cyan-300',
  },
  'REG-SIERRA': {
    id: 'REG-SIERRA',
    shortLabel: 'Eje La Sierra',
    nombreCompleto: 'Eje La Sierra Polifalcón — CCP Nro. 04 Churuguara',
    sede: 'Calle Bolívar — Churuguara, Municipio Federación',
    municipioSede: 'Federación',
    mision: 'Patrullaje rural, agropecuario y de montaña en Federación, Bolívar, Petit, Sucre, Unión, Jacura, Píritu y Tocópero.',
    prefijoComision: 'CPSIERRA',
    lat: 10.8165,
    lng: -69.5382,
    badgeClass: 'bg-amber-950/90 text-amber-200 border border-amber-500/70',
    borderClass: 'border-amber-500/60',
    markerClass: 'bg-amber-700 border-amber-200 text-white',
    dotClass: 'bg-amber-400',
    accentText: 'text-amber-300',
  },
  'REG-OCCIDENTE': {
    id: 'REG-OCCIDENTE',
    shortLabel: 'Eje Occidental',
    nombreCompleto: 'Eje Occidental Polifalcón — CCP Nro. 05 Dabajuro',
    sede: 'Av. Bolívar — Dabajuro, Eje Falcón–Zulia',
    municipioSede: 'Dabajuro',
    mision: 'Control territorial rural, combate al abigeato y vigilancia de la Troncal 003 en Dabajuro, Buchivacoa, Mauroa, Democracia y Urumaco.',
    prefijoComision: 'CPOCC',
    lat: 11.0235,
    lng: -70.6762,
    badgeClass: 'bg-violet-950/90 text-violet-200 border border-violet-500/70',
    borderClass: 'border-violet-500/60',
    markerClass: 'bg-violet-700 border-violet-200 text-white',
    dotClass: 'bg-violet-400',
    accentText: 'text-violet-300',
  },
  'VIAL-FALCON': {
    id: 'VIAL-FALCON',
    shortLabel: 'Vial Polifalcón',
    nombreCompleto: 'Dirección de Vigilancia y Patrullaje Vial — Polifalcón',
    sede: 'Distribuidor Los Médanos — Troncal 003 / 004, Coro',
    municipioSede: 'Miranda',
    mision: 'Seguridad vial, control de Troncal 003 (Morón–Coro–Zulia), Troncal 004 (Coro–Punto Fijo / Coro–Churuguara), prevención de siniestros y auxilio vial.',
    prefijoComision: 'CPVIAL',
    lat: 11.4310,
    lng: -69.6710,
    badgeClass: 'bg-yellow-400 text-slate-950 border border-yellow-200',
    borderClass: 'border-yellow-400/75',
    markerClass: 'bg-yellow-400 border-yellow-100 text-slate-950',
    dotClass: 'bg-yellow-400',
    accentText: 'text-yellow-300',
  },
};

export const OPERATIONAL_DESTACAMENTOS: DestacamentoId[] = [
  'REG-CENTRAL',
  'REG-PARAGUANA',
  'REG-COSTA',
  'REG-OCCIDENTE',
  'REG-SIERRA',
  'VIAL-FALCON',
];

const DESTACAMENTO_ALIASES: Record<string, DestacamentoId> = {
  'SSC-FALCON': 'SSC-FALCON',
  'SSCFALCON': 'SSC-FALCON',
  'SSC': 'SSC-FALCON',
  'SECRETARIA': 'SSC-FALCON',
  'REG-CENTRAL': 'REG-CENTRAL',
  'EJE CENTRAL': 'REG-CENTRAL',
  'CCP-01': 'REG-CENTRAL',
  'CORO': 'REG-CENTRAL',
  'REG-PARAGUANA': 'REG-PARAGUANA',
  'EJE PENINSULA': 'REG-PARAGUANA',
  'EJE PENÍNSULA': 'REG-PARAGUANA',
  'CCP-02': 'REG-PARAGUANA',
  'PARAGUANA': 'REG-PARAGUANA',
  'REG-COSTA': 'REG-COSTA',
  'EJE ORIENTAL': 'REG-COSTA',
  'CCP-03': 'REG-COSTA',
  'COSTA ORIENTAL': 'REG-COSTA',
  'REG-SIERRA': 'REG-SIERRA',
  'EJE LA SIERRA': 'REG-SIERRA',
  'EJE SIERRA': 'REG-SIERRA',
  'CCP-04': 'REG-SIERRA',
  'SIERRA': 'REG-SIERRA',
  'REG-OCCIDENTE': 'REG-OCCIDENTE',
  'EJE OCCIDENTAL': 'REG-OCCIDENTE',
  'CCP-05': 'REG-OCCIDENTE',
  'OCCIDENTE': 'REG-OCCIDENTE',
  'VIAL-FALCON': 'VIAL-FALCON',
  'VIAL': 'VIAL-FALCON',
  // Compatibilidad con registros históricos
  'CZGNB-23': 'SSC-FALCON',
  'CZGNB23': 'SSC-FALCON',
  'CZ-23': 'SSC-FALCON',
  'CZ23': 'SSC-FALCON',
  'D-231': 'REG-CENTRAL',
  'D231': 'REG-CENTRAL',
  'D 231': 'REG-CENTRAL',
  'DCR-23-1': 'REG-OCCIDENTE',
  'DCR 23-1': 'REG-OCCIDENTE',
  'DCR23-1': 'REG-OCCIDENTE',
  'DCR231': 'REG-OCCIDENTE',
  'DESUR-23': 'REG-PARAGUANA',
  'DESUR 23': 'REG-PARAGUANA',
  'DESUR23': 'REG-PARAGUANA',
  'UESV-23': 'VIAL-FALCON',
  'UESV 23': 'VIAL-FALCON',
  'UESV23': 'VIAL-FALCON',
  'UESV': 'VIAL-FALCON',
};

export function normalizeDestacamentoId(
  value: unknown,
  fallback: DestacamentoId = 'SSC-FALCON'
): DestacamentoId {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (Object.prototype.hasOwnProperty.call(DESTACAMENTO_META, trimmed)) {
    return trimmed as DestacamentoId;
  }
  const upper = trimmed.toUpperCase().replace(/\s+/g, ' ');
  return DESTACAMENTO_ALIASES[upper] ?? fallback;
}

export function getDestacamentoMeta(
  value?: string | null,
  fallback: DestacamentoId = 'SSC-FALCON'
): DestacamentoMeta {
  const id = normalizeDestacamentoId(value, fallback);
  return DESTACAMENTO_META[id] ?? DESTACAMENTO_META[fallback] ?? DESTACAMENTO_META['SSC-FALCON'];
}

export const ZONE_UNIT_LEVEL_LABELS: Record<ZoneUnitLevel, string> = {
  comando_zona: 'Secretaría de Seguridad Ciudadana (Ente Rector)',
  destacamento: 'Comando / Región / CCP / ZODI',
  compania: 'Estación / Delegación / División',
  puesto_pac: 'Puesto Operativo / PAC',
};

export const ZONE_UNIT_STATUS_LABELS: Record<ZoneUnitStatus, string> = {
  operativo: 'Operativo Normal',
  alerta: 'En Alerta / Novedad',
  reforzado: 'Reforzado',
  inactivo: 'Temporalmente Inactivo',
};

export type CommissionStatus =
  | 'activa'
  | 'en_curso'
  | 'apoyo_requerido'
  | 'finalizada';

export type CommissionOutcomeCategory =
  | 'sin_novedad'
  | 'con_detenidos'
  | 'incautacion_retencion'
  | 'apoyo_prestado'
  | 'novedad_reportada'
  | 'suspendida_reprogramada';

export type IncidentType =
  // Delitos Graves / Contra las Personas (Homicidios y Violentos)
  | 'homicidio'
  | 'femicidio'
  | 'lesiones_graves'
  | 'enfrentamiento'
  | 'secuestro'
  // Seguridad Ciudadana (Delitos más recurrentes en Venezuela)
  | 'posesion_trafico_drogas'
  | 'porte_ilicito_arma'
  | 'persona_solicitada'
  | 'robo'
  | 'hurto_generico'
  | 'hurto_vehiculo'
  | 'extorsion'
  | 'violencia_genero'
  | 'lesiones_personales'
  | 'estafa_delito_informatico'
  | 'hurto_material_estrategico'
  | 'contrabando_combustible'
  | 'abigeato'
  | 'trafico'
  | 'resistencia_autoridad'
  | 'usurpacion_invasion'
  | 'pirateria_lacustre'
  | 'sospechoso'
  // Seguridad Vial y Accidentes de Tránsito
  | 'accidente_colision'
  | 'accidente_volcamiento'
  | 'accidente_arrollamiento'
  | 'accidente_moto'
  | 'obstruccion_vial'
  | 'infraccion_vial_grave'
  // Delitos en Materia Ambiental
  | 'tala_ilegal'
  | 'incendio_forestal'
  | 'mineria_ilegal'
  | 'contaminacion_hidrica'
  | 'trafico_fauna'
  | 'desechos_toxicos'
  // Orden Público, Manifestaciones y Cierres de Vías por Servicios Públicos
  | 'manifestacion_pacifica'
  | 'manifestacion_violenta'
  | 'cierre_via_servicios'
  | 'cierre_via_gremial'
  | 'falla_servicio_critico';

export type DrugWeightUnit = 'g' | 'kg';

export type IncidentCategoryGroup =
  | 'violento'
  | 'vial'
  | 'orden_publico'
  | 'seguridad'
  | 'ambiental';

export type RoadAccessStatus =
  | 'cerrado_total'
  | 'paso_parcial'
  | 'paso_intermitente'
  | 'via_libre';

export type IncidentSeverity = 'baja' | 'media' | 'alta' | 'critica';
export type IncidentStatus = 'abierta' | 'en_atencion' | 'cerrada';

export type PatrolCondition =
  | 'sin_novedad'
  | 'control_vial'
  | 'manifestacion_cierre'
  | 'actividad_sospechosa'
  | 'presencia_irregular'
  | 'via_obstruida'
  | 'riesgo_alto';

export type TrafficFlow = 'nulo' | 'bajo' | 'moderado' | 'alto';
export type LightingCondition = 'diurno' | 'buena' | 'deficiente' | 'nula';

export type ThreatLevel = 'moderado' | 'alto' | 'critico';

export type FriendlyAgency =
  | 'SSC'
  | 'VEN911'
  | 'POLICIA_ESTADAL'
  | 'PNB'
  | 'CICPC'
  | 'POLICIA_MUNICIPAL'
  | 'SEBIN'
  | 'DGCIM'
  | 'SIPET'
  | 'CONAS'
  | 'GNB'
  | 'GUARDACOSTAS'
  | 'ZODI'
  | 'EJERCITO'
  | 'MILICIA'
  | 'PROTECCION_CIVIL'
  | 'BOMBEROS'
  | 'HOSPITAL'
  | 'CENTRO_SALUD'
  | 'GOBERNACION'
  | 'ALCALDIA';

export type FriendlyAgencyGroup =
  | 'seguridad'
  | 'fanb'
  | 'emergencias'
  | 'salud'
  | 'gobierno';

export const AGENCY_GROUP_ORDER: FriendlyAgencyGroup[] = [
  'seguridad',
  'fanb',
  'emergencias',
  'salud',
  'gobierno',
];

export const AGENCY_GROUP_LABELS: Record<FriendlyAgencyGroup, string> = {
  seguridad: 'Seguridad Ciudadana e Inteligencia',
  fanb: 'FANB / ZODI / GNB / Armada / Milicia',
  emergencias: 'Protección Civil y Bomberos',
  salud: 'Hospitales y Centros de Salud',
  gobierno: 'Gobernación y Alcaldías',
};

export const AGENCY_GROUP_SHORT_LABELS: Record<FriendlyAgencyGroup, string> = {
  seguridad: 'Seguridad',
  fanb: 'FANB / ZODI',
  emergencias: 'PC / Bomberos',
  salud: 'Salud',
  gobierno: 'Gobierno',
};

export function getFriendlyAgencyGroup(agency: FriendlyAgency): FriendlyAgencyGroup {
  switch (agency) {
    case 'ZODI':
    case 'EJERCITO':
    case 'MILICIA':
    case 'GNB':
    case 'CONAS':
    case 'GUARDACOSTAS':
    case 'DGCIM':
      return 'fanb';
    case 'PROTECCION_CIVIL':
    case 'BOMBEROS':
      return 'emergencias';
    case 'HOSPITAL':
    case 'CENTRO_SALUD':
      return 'salud';
    case 'GOBERNACION':
    case 'ALCALDIA':
      return 'gobierno';
    default:
      return 'seguridad';
  }
}

export interface PersonnelMember {
  grado: string;
  nombre: string;
  cedula: string;
  rol: string;
}

export interface WeaponAssignment {
  tipo: string;
  serial: string;
  municion: string;
  asignadoA: string;
}

export interface GpsTrailPoint {
  lat: number;
  lng: number;
  ts: number;
}

export interface LiveLocation {
  id: string;
  uid: string;
  ownerId: string;
  displayName: string;
  commissionId: string;
  commissionCodigo: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  speedKmh: number;
  enComision: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Commission {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  codigo: string;
  nombre: string;
  modalidad: OperationMode;
  estado: CommissionStatus;
  jefeGrado: string;
  jefeNombre: string;
  jefeCedula: string;
  jefeTelefono: string;
  efectivos: PersonnelMember[];
  vehiculoTipo: string;
  vehiculoPlaca: string;
  armamento: WeaponAssignment[];
  sector: string;
  cuadrantePaz?: string;
  organismo?: string;
  adiDetalle?: string;
  destacamento?: DestacamentoId;
  compania?: string;
  puesto?: string;
  lat: number;
  lng: number;
  alertaApoyo: boolean;
  motivoAlerta: string;
  notas: string;
  autorizadaPor?: string;
  resultadoCategoria?: CommissionOutcomeCategory;
  resultadoResumen?: string;
  detenidosCount?: number;
  incautacionesResumen?: string;
  finalizadaPor?: string;
  finalizadaPorUid?: string;
  finalizadaAt?: Timestamp;
  gpsTrail?: GpsTrailPoint[];
  armamentoRetornadoConforme?: boolean;
  novedadArmamentoRetorno?: string;
  vistoBuenoPor?: string;
  vistoBuenoPorUid?: string;
  vistoBuenoAt?: Timestamp;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Incident {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  titulo: string;
  tipo: IncidentType;
  severidad: IncidentSeverity;
  modalidad: OperationMode;
  sector: string;
  municipio: string;
  parroquia?: string;
  cuadrantePaz?: string;
  organismo?: string;
  adiDetalle?: string;
  destacamento?: DestacamentoId;
  compania?: string;
  puesto?: string;
  descripcion: string;
  commissionId: string;
  reportadoPor: string;
  lat: number;
  lng: number;
  estado: IncidentStatus;
  fallecidos?: number;
  lesionados?: number;
  vehiculosInvolucrados?: number;
  causaProbable?: string;
  viaAfectada?: string;
  placasInvolucradas?: string;
  servicioPublico?: string;
  personasConcentradas?: number;
  pasoHabilitado?: RoadAccessStatus;
  detenidosCount?: number;
  // Ficha Drogas
  drogaTipo?: string;
  drogaPresentacion?: string;
  drogaPeso?: number;
  drogaUnidad?: DrugWeightUnit;
  drogaCantidad?: number;
  // Ficha Arma de Fuego
  armaTipo?: string;
  armaMarca?: string;
  armaCalibre?: string;
  armaSerial?: string;
  armaConMunicion?: boolean;
  armaCantidadMunicion?: number;
  // Ficha Persona Solicitada
  solicitadoNombre?: string;
  solicitadoCedula?: string;
  solicitadoTribunal?: string;
  solicitadoCausa?: string;
  solicitadoFechaOrden?: string;
  // Ficha Vehículos / Bienes / Mercancía
  vehiculoDetalle?: string;
  bienesAfectados?: string;
  fotoDataUrl?: string;
  fotoCoordenadas?: string;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PatrolMediaKind = 'photo' | 'video';

export interface PatrolMediaItem {
  id: string;
  ownerId: string;
  pointId: string;
  kind: PatrolMediaKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  thumbnailDataUrl?: string;
  coordenadas: string;
  chunkCount: number;
  caption?: string;
  createdAt?: Timestamp;
}

export interface PatrolPoint {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  organismo?: string;
  titulo: string;
  sector: string;
  municipio: string;
  cuadrantePaz?: string;
  destacamento?: DestacamentoId;
  compania?: string;
  puesto?: string;
  modalidad: OperationMode;
  commissionId: string;
  patrulladoPor: string;
  condicionSector: PatrolCondition;
  flujoVehicular: TrafficFlow;
  iluminacion: LightingCondition;
  caracteristicasVistas: string;
  lat: number;
  lng: number;
  fotoDataUrl: string;
  fotoCoordenadas: string;
  dronModelo?: string;
  dronSerial?: string;
  dronAltitudM?: number;
  dronDuracionMin?: number;
  dronRadioCoberturaM?: number;
  mediaCount?: number;
  hasVideo?: boolean;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GangZone {
  id: string;
  ownerId: string;
  nombre: string;
  alias: string;
  nivelAmenaza: ThreatLevel;
  modalidad: GangOperationMode;
  sector: string;
  delitos: string[];
  recomendacionTactica: string;
  lat: number;
  lng: number;
  radioKm: number;
  activa: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FriendlyForce {
  id: string;
  ownerId: string;
  nombre: string;
  organismo: FriendlyAgency;
  sector: string;
  telefono: string;
  frecuenciaRadio: string;
  capacidad: string;
  lat: number;
  lng: number;
  disponible: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type VerificationEntityType = 'persona' | 'vehiculo';
export type WantedDangerLevel = 'media' | 'alta' | 'extrema';
export type WantedStatus = 'solicitado' | 'capturado_recuperado';
export type VerificationResult =
  | 'sin_novedad'
  | 'solicitado'
  | 'observacion_tactica'
  | 'retenido';

export interface WantedRecord {
  id: string;
  ownerId: string;
  tipo: VerificationEntityType;
  identificador: string;
  nombreDescripcion: string;
  aliasOSecundario: string;
  delito: string;
  expediente: string;
  organismoSolicitante: string;
  peligrosidad: WantedDangerLevel;
  estado: WantedStatus;
  notas: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VerificationLog {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  organismo?: string;
  tipo: VerificationEntityType;
  identificador: string;
  nombreDescripcion: string;
  datoSecundario: string;
  conductorAsociado: string;
  resultado: VerificationResult;
  wantedRecordId: string;
  motivoRequerimiento: string;
  commissionId: string;
  verificadoPor: string;
  sector: string;
  lat: number;
  lng: number;
  observaciones: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ShiftTurnType = '24h' | 'diurno' | 'nocturno';

export interface ShiftHandover {
  id: string;
  ownerId: string;
  destacamento: DestacamentoId;
  turno: ShiftTurnType;
  oficialSaliente: string;
  oficialSalienteCedula: string;
  oficialEntrante: string;
  oficialEntranteCedula: string;
  comisionesActivasCount: number;
  comisionesActivasResumen: string;
  efectivosEnCampo: number;
  armasEnCampo: number;
  novedadesAbiertasCount: number;
  armamentoNovedadCount: number;
  observacionesRelevo: string;
  recibidoPor?: string;
  recibidoPorUid?: string;
  recibidoAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const SHIFT_TURN_LABELS: Record<ShiftTurnType, string> = {
  '24h': 'Guardia 24 Horas',
  diurno: 'Turno Diurno',
  nocturno: 'Turno Nocturno',
};

export const PHONE_REGEX = /^\+?[0-9\-\s]{7,20}$/;

export const TRUJILLO_BOUNDS = {
  minLat: 10.25,
  maxLat: 12.3,
  minLng: -71.35,
  maxLng: -68.1,
} as const;

export const FALCON_BOUNDS = TRUJILLO_BOUNDS;

export const TRUJILLO_MUNICIPALITIES = [
  'Acosta',
  'Bolívar',
  'Buchivacoa',
  'Cacique Manaure',
  'Carirubana',
  'Colina',
  'Dabajuro',
  'Democracia',
  'Falcón',
  'Federación',
  'Jacura',
  'José Laurencio Silva',
  'Los Taques',
  'Mauroa',
  'Miranda',
  'Monseñor Iturriza',
  'Palmasola',
  'Petit',
  'Píritu',
  'San Francisco',
  'Sucre',
  'Tocópero',
  'Unión',
  'Urumaco',
  'Zamora',
];

export const FALCON_MUNICIPALITIES = TRUJILLO_MUNICIPALITIES;

export const TRUJILLO_PARROQUIAS_BY_MUNICIPIO: Record<string, string[]> = {
  'Acosta': ['San Juan de los Cayos', 'Capadare', 'La Pastora', 'Libertador'],
  'Bolívar': ['San Luis', 'Aracua', 'La Peña'],
  'Buchivacoa': ['Capatárida', 'Bariro', 'Borojó', 'Guajiro', 'Seque', 'Zazárida', 'Valle de Eroa'],
  'Cacique Manaure': ['Yaracal'],
  'Carirubana': ['Carirubana', 'Norte', 'Punta Cardón', 'Santa Ana'],
  'Colina': ['La Vela de Coro', 'Acurigua', 'Guaibacoa', 'Las Calderas', 'Macoruca'],
  'Dabajuro': ['Dabajuro'],
  'Democracia': ['Pedregal', 'Agua Clara', 'Avaria', 'Piedra Grande', 'Purureche'],
  'Falcón': ['Pueblo Nuevo', 'Adícora', 'Baraived', 'Buena Vista', 'Jadacaquiva', 'Moruy', 'Adaure', 'El Hato', 'El Vínculo'],
  'Federación': ['Churuguara', 'Agua Larga', 'El Paují', 'Independencia', 'Mapararí'],
  'Jacura': ['Jacura', 'Agua Linda', 'Araurima'],
  'José Laurencio Silva': ['Tucacas', 'Boca de Aroa'],
  'Los Taques': ['Los Taques', 'Judibana'],
  'Mauroa': ['Mene de Mauroa', 'Casigua', 'San Félix'],
  'Miranda': ['San Antonio', 'San Gabriel', 'Santa Ana', 'Guzmán Guillermo', 'Mitare', 'Río Seco', 'Sabaneta'],
  'Monseñor Iturriza': ['Chichiriviche', 'Boca de Tocuyo', 'Tocuyo de la Costa'],
  'Palmasola': ['Palmasola'],
  'Petit': ['Cabure', 'Colina', 'Curimagua'],
  'Píritu': ['Píritu', 'San José de la Costa'],
  'San Francisco': ['Mirimire'],
  'Sucre': ['Sucre (La Cruz de Taratara)', 'Pecaya'],
  'Tocópero': ['Tocópero'],
  'Unión': ['Santa Cruz de Bucaral', 'El Charal', 'Las Vegas del Tuy'],
  'Urumaco': ['Urumaco', 'Bruzual'],
  'Zamora': ['Puerto Cumarebo', 'La Ciénaga', 'La Soledad', 'Pueblo Cumarebo', 'Zazárida'],
};

export const TRUJILLO_SECTORS: Array<{
  label: string;
  municipio: string;
  lat: number;
  lng: number;
  modalidad: OperationMode;
  destacamento?: DestacamentoId;
}> = [
  { label: 'Sede Secretaría de Seguridad Ciudadana — Coro', municipio: 'Miranda', lat: 11.4045, lng: -69.6734, modalidad: 'terrestre', destacamento: 'SSC-FALCON' },
  { label: 'CCP Nro. 01 Polifalcón — Coro Centro (Miranda)', municipio: 'Miranda', lat: 11.4112, lng: -69.6698, modalidad: 'terrestre', destacamento: 'REG-CENTRAL' },
  { label: 'La Vela de Coro — Puerto / Colina', municipio: 'Colina', lat: 11.4562, lng: -69.5665, modalidad: 'terrestre', destacamento: 'REG-CENTRAL' },
  { label: 'Puerto Cumarebo — Zamora', municipio: 'Zamora', lat: 11.4895, lng: -69.3522, modalidad: 'terrestre', destacamento: 'REG-CENTRAL' },
  { label: 'Distribuidor Los Médanos — Patrullaje Vial Troncal 003/004', municipio: 'Miranda', lat: 11.4310, lng: -69.6710, modalidad: 'terrestre', destacamento: 'VIAL-FALCON' },
  { label: 'CCP Nro. 02 Polifalcón — Punto Fijo (Carirubana)', municipio: 'Carirubana', lat: 11.6956, lng: -70.1996, modalidad: 'terrestre', destacamento: 'REG-PARAGUANA' },
  { label: 'Puerto de Guaranao / Punta Cardón — Costero', municipio: 'Carirubana', lat: 11.6712, lng: -70.2195, modalidad: 'lacustre', destacamento: 'REG-PARAGUANA' },
  { label: 'Judibana / Amuay — Los Taques', municipio: 'Los Taques', lat: 11.7568, lng: -70.2035, modalidad: 'terrestre', destacamento: 'REG-PARAGUANA' },
  { label: 'Pueblo Nuevo / Adícora — Municipio Falcón', municipio: 'Falcón', lat: 11.9585, lng: -69.9182, modalidad: 'terrestre', destacamento: 'REG-PARAGUANA' },
  { label: 'Cabo San Román / Costa Norte Paraguaná', municipio: 'Falcón', lat: 12.1895, lng: -70.0040, modalidad: 'lacustre', destacamento: 'REG-PARAGUANA' },
  { label: 'CCP Nro. 03 Polifalcón — Tucacas (Silva)', municipio: 'José Laurencio Silva', lat: 10.7905, lng: -68.3256, modalidad: 'terrestre', destacamento: 'REG-COSTA' },
  { label: 'Parque Nacional Morrocoy / Embarcadero Tucacas — Costero', municipio: 'José Laurencio Silva', lat: 10.8050, lng: -68.2950, modalidad: 'lacustre', destacamento: 'REG-COSTA' },
  { label: 'Chichiriviche — Monseñor Iturriza (Costero)', municipio: 'Monseñor Iturriza', lat: 10.9285, lng: -68.2735, modalidad: 'lacustre', destacamento: 'REG-COSTA' },
  { label: 'San Juan de los Cayos — Acosta', municipio: 'Acosta', lat: 11.1748, lng: -68.4142, modalidad: 'terrestre', destacamento: 'REG-COSTA' },
  { label: 'Yaracal — Cacique Manaure / Eje Troncal 003', municipio: 'Cacique Manaure', lat: 10.9782, lng: -68.4362, modalidad: 'terrestre', destacamento: 'REG-COSTA' },
  { label: 'Mirimire — San Francisco', municipio: 'San Francisco', lat: 11.1632, lng: -68.7275, modalidad: 'terrestre', destacamento: 'REG-COSTA' },
  { label: 'Palmasola — Límite Falcón / Yaracuy', municipio: 'Palmasola', lat: 10.6052, lng: -68.5548, modalidad: 'terrestre', destacamento: 'REG-COSTA' },
  { label: 'CCP Nro. 04 Polifalcón — Churuguara (Federación)', municipio: 'Federación', lat: 10.8165, lng: -69.5382, modalidad: 'terrestre', destacamento: 'REG-SIERRA' },
  { label: 'San Luis — Sierra de Falcón (Bolívar)', municipio: 'Bolívar', lat: 11.1152, lng: -69.6962, modalidad: 'terrestre', destacamento: 'REG-SIERRA' },
  { label: 'Cabure / Curimagua — Municipio Petit', municipio: 'Petit', lat: 11.1485, lng: -69.6122, modalidad: 'terrestre', destacamento: 'REG-SIERRA' },
  { label: 'Santa Cruz de Bucaral — Municipio Unión', municipio: 'Unión', lat: 10.8225, lng: -69.2662, modalidad: 'terrestre', destacamento: 'REG-SIERRA' },
  { label: 'Jacura / Píritu / Tocópero — Eje Centro-Oriental', municipio: 'Píritu', lat: 11.3752, lng: -69.1305, modalidad: 'terrestre', destacamento: 'REG-SIERRA' },
  { label: 'CCP Nro. 05 Polifalcón — Dabajuro (Occidente)', municipio: 'Dabajuro', lat: 11.0235, lng: -70.6762, modalidad: 'terrestre', destacamento: 'REG-OCCIDENTE' },
  { label: 'Capatárida — Buchivacoa (Costa Occidental)', municipio: 'Buchivacoa', lat: 11.1755, lng: -70.6202, modalidad: 'terrestre', destacamento: 'REG-OCCIDENTE' },
  { label: 'Mene de Mauroa — Límite Falcón / Zulia', municipio: 'Mauroa', lat: 10.7275, lng: -71.0320, modalidad: 'terrestre', destacamento: 'REG-OCCIDENTE' },
  { label: 'Pedregal (Democracia) / Urumaco — Occidente', municipio: 'Democracia', lat: 11.0185, lng: -70.1152, modalidad: 'terrestre', destacamento: 'REG-OCCIDENTE' },
];

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  activa: 'Desplegada',
  en_curso: 'En Operación',
  apoyo_requerido: 'Requiere Apoyo',
  finalizada: 'Finalizada',
};

export const COMMISSION_OUTCOME_LABELS: Record<CommissionOutcomeCategory, string> = {
  sin_novedad: 'Sin Novedad (Misión Cumplida)',
  con_detenidos: 'Procedimiento con Detenidos',
  incautacion_retencion: 'Incautación / Retención',
  apoyo_prestado: 'Apoyo / Auxilio Prestado',
  novedad_reportada: 'Con Novedad Reportada',
  suspendida_reprogramada: 'Suspendida / Reprogramada',
};

export const COMMISSION_OUTCOME_STYLES: Record<CommissionOutcomeCategory, string> = {
  sin_novedad: 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40',
  con_detenidos: 'bg-red-950/80 text-red-200 border border-red-500/50',
  incautacion_retencion: 'bg-amber-950/80 text-amber-200 border border-amber-500/50',
  apoyo_prestado: 'bg-sky-950/80 text-sky-200 border border-sky-500/50',
  novedad_reportada: 'bg-orange-950/80 text-orange-200 border border-orange-500/50',
  suspendida_reprogramada: 'bg-slate-800/90 text-slate-300 border border-slate-600/50',
};

export const VIOLENT_INCIDENT_TYPES: IncidentType[] = [
  'homicidio',
  'femicidio',
  'lesiones_graves',
  'enfrentamiento',
  'secuestro',
];

export const TRAFFIC_INCIDENT_TYPES: IncidentType[] = [
  'accidente_colision',
  'accidente_volcamiento',
  'accidente_arrollamiento',
  'accidente_moto',
  'obstruccion_vial',
  'infraccion_vial_grave',
];

export const SECURITY_INCIDENT_TYPES: IncidentType[] = [
  'posesion_trafico_drogas',
  'porte_ilicito_arma',
  'persona_solicitada',
  'robo',
  'hurto_generico',
  'hurto_vehiculo',
  'extorsion',
  'violencia_genero',
  'lesiones_personales',
  'estafa_delito_informatico',
  'hurto_material_estrategico',
  'contrabando_combustible',
  'abigeato',
  'trafico',
  'resistencia_autoridad',
  'usurpacion_invasion',
  'pirateria_lacustre',
  'sospechoso',
];

export const ENVIRONMENTAL_INCIDENT_TYPES: IncidentType[] = [
  'tala_ilegal',
  'incendio_forestal',
  'mineria_ilegal',
  'contaminacion_hidrica',
  'trafico_fauna',
  'desechos_toxicos',
];

export const PUBLIC_ORDER_INCIDENT_TYPES: IncidentType[] = [
  'cierre_via_servicios',
  'manifestacion_pacifica',
  'manifestacion_violenta',
  'cierre_via_gremial',
  'falla_servicio_critico',
];

export function isEnvironmentalIncidentType(tipo: IncidentType): boolean {
  return ENVIRONMENTAL_INCIDENT_TYPES.includes(tipo);
}

export function isTrafficIncidentType(tipo: IncidentType): boolean {
  return TRAFFIC_INCIDENT_TYPES.includes(tipo);
}

export function isViolentIncidentType(tipo: IncidentType): boolean {
  return VIOLENT_INCIDENT_TYPES.includes(tipo);
}

export function isPublicOrderIncidentType(tipo: IncidentType): boolean {
  return PUBLIC_ORDER_INCIDENT_TYPES.includes(tipo);
}

export function getIncidentCategory(tipo: IncidentType): IncidentCategoryGroup {
  if (isPublicOrderIncidentType(tipo)) return 'orden_publico';
  if (isTrafficIncidentType(tipo)) return 'vial';
  if (isViolentIncidentType(tipo)) return 'violento';
  if (isEnvironmentalIncidentType(tipo)) return 'ambiental';
  return 'seguridad';
}

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  // Delitos Graves / Violentos
  homicidio: 'Homicidio / Muerte Violenta',
  femicidio: 'Femicidio / Violencia Extrema',
  lesiones_graves: 'Lesiones Graves / Herido por Arma',
  enfrentamiento: 'Enfrentamiento / Detonaciones',
  secuestro: 'Secuestro / Privación Ilegítima',
  // Seguridad Ciudadana (Delitos más recurrentes en Venezuela)
  posesion_trafico_drogas: 'Drogas: Posesión / Microtráfico / Tráfico Ilícito',
  porte_ilicito_arma: 'Arma de Fuego: Porte Ilícito / Incautación',
  persona_solicitada: 'Persona Solicitada / Orden de Aprehensión (SIIPOL)',
  robo: 'Robo Genérico / A Mano Armada',
  hurto_generico: 'Hurto Genérico (Vivienda / Comercio / Local)',
  hurto_vehiculo: 'Robo / Hurto de Vehículo o Moto',
  extorsion: 'Extorsión / Cobro de Vacuna',
  violencia_genero: 'Violencia contra la Mujer / Violencia Intrafamiliar',
  lesiones_personales: 'Lesiones Personales / Riña / Agresión Física',
  estafa_delito_informatico: 'Estafa / Fraude / Delito Informático',
  hurto_material_estrategico: 'Hurto de Material Estratégico (Cables / Transformadores)',
  contrabando_combustible: 'Contrabando / Desvío de Combustible',
  abigeato: 'Abigeato / Hurto de Ganado',
  trafico: 'Contrabando / Tráfico Ilícito de Mercancía',
  resistencia_autoridad: 'Resistencia a la Autoridad / Ultraje a Funcionario',
  usurpacion_invasion: 'Invasión / Usurpación de Propiedad o Terreno',
  pirateria_lacustre: 'Piratería Marítima / Costera',
  sospechoso: 'Sujetos o Vehículo Sospechoso',
  // Seguridad Vial y Accidentes de Tránsito
  accidente_colision: 'Tránsito: Colisión / Choque de Vehículos',
  accidente_volcamiento: 'Tránsito: Volcamiento / Desbarrancamiento',
  accidente_arrollamiento: 'Tránsito: Arrollamiento de Peatón / Ciclista',
  accidente_moto: 'Tránsito: Accidente de Motocicleta / Derrape',
  obstruccion_vial: 'Seguridad Vial: Derrumbe / Falla de Borde / Vía Cerrada',
  infraccion_vial_grave: 'Seguridad Vial: Conducción Temeraria / Ebriedad / Fuga',
  // Materia Ambiental
  tala_ilegal: 'Ambiental: Tala / Deforestación Ilegal',
  incendio_forestal: 'Ambiental: Incendio Forestal / Quema',
  mineria_ilegal: 'Ambiental: Minería / Extracción Ilegal',
  contaminacion_hidrica: 'Ambiental: Contaminación de Aguas / Costas',
  trafico_fauna: 'Ambiental: Tráfico de Fauna / Pesca Ilegal',
  desechos_toxicos: 'Ambiental: Vertido de Desechos / Tóxicos',
  // Orden Público, Manifestaciones y Cierres de Vías por Servicios Públicos
  cierre_via_servicios: 'Orden Público: Cierre de Vía por Servicios Públicos',
  manifestacion_pacifica: 'Orden Público: Manifestación / Concentración Pacífica',
  manifestacion_violenta: 'Orden Público: Manifestación Violenta / Alteración',
  cierre_via_gremial: 'Orden Público: Tranca Gremial / Transporte / Productores',
  falla_servicio_critico: 'Servicios Públicos: Falla Crítica (Agua / Luz / Gas / Combustible)',
};

export const DRUG_TYPE_PRESETS: string[] = [
  'Marihuana (Cannabis)',
  'Cocaína (Clorhidrato)',
  'Crack / Piedra',
  'Basuco / Pasta Base',
  'Crispy (Marihuana Genética)',
  'Tusi (2C-B / Cocaína Rosada)',
  'Éxtasis / Droga Sintética',
  'Heroína',
  'Psicotrópicos / Fármacos Controlados',
];

export const DRUG_PRESENTATION_PRESETS: string[] = [
  'Envoltorios tipo cebollita',
  'Panelas / Ladrillos compactados',
  'Pitillos / Papeletas',
  'Envoltorios de material sintético',
  'Dediles (intraorgánico)',
  'Bolsa plástica / A granel',
  'Pastillas / Comprimidos',
  'Frascos / Líquido',
];

export const FIREARM_TYPE_PRESETS: string[] = [
  'Pistola',
  'Revólver',
  'Escopeta',
  'Fusil / Carabina',
  'Subametralladora',
  'Arma de fabricación artesanal (Chopo)',
  'Facsímil / Arma neumática',
  'Granada / Artefacto explosivo',
];

export const FIREARM_BRAND_PRESETS: string[] = [
  'Glock',
  'Beretta / Prieto Beretta',
  'Taurus',
  'Smith & Wesson',
  'Browning',
  'Sig Sauer',
  'Colt',
  'Ruger',
  'CZ',
  'Tanfoglio',
  'Maverick / Mossberg',
  'Covavenca',
  'Sin marca visible / Artesanal',
];

export const FIREARM_CALIBER_PRESETS: string[] = [
  '9mm',
  '.38',
  '.380',
  '.40',
  '.45',
  'Cal. 12 (Escopeta)',
  'Cal. 16 (Escopeta)',
  'Cal. 20 (Escopeta)',
  '7.62x39mm',
  '7.62x51mm',
  '5.56x45mm',
  '.22',
  '.357 Magnum',
];

export const VENEZUELA_COURT_PRESETS: string[] = [
  'Tribunal 1ro de Control — Circuito Judicial Penal Falcón (Coro)',
  'Tribunal 2do de Control — Extensión Punto Fijo (Paraguaná)',
  'Tribunal 3ro de Control — Circuito Judicial Penal Falcón (Coro)',
  'Tribunal de Control — Extensión Tucacas (Costa Oriental)',
  'Tribunal de Juicio — Circuito Judicial Penal del Estado Falcón',
  'Tribunal de Ejecución — Circuito Judicial Penal del Estado Falcón',
  'Tribunal de Control con Competencia en Violencia contra la Mujer (Falcón)',
  'Tribunal de Responsabilidad Penal del Adolescente (Falcón)',
  'Juzgado Militar de Control (Región Occidental)',
  'CICPC / SIIPOL — Requerimiento Policial Activo',
];

export const SECURITY_MODUS_PRESETS: Partial<Record<IncidentType, string[]>> = {
  robo: [
    'Robo a mano armada (arma de fuego)',
    'Robo con arma blanca',
    'Arrebato en motocicleta (motochorro)',
    'Robo a transporte público / pasajeros',
    'Robo en vivienda / comercio con sometimiento',
  ],
  hurto_generico: [
    'Escalamiento / Fractura de cerradura',
    'Hurto en local comercial',
    'Hurto en residencia aprovechando ausencia',
    'Carterismo / Descuido en vía pública',
  ],
  hurto_vehiculo: [
    'Robo a mano armada / Despojo en vía',
    'Hurto de vehículo/moto estacionado',
    'Desvalijamiento / Venta de autopartes',
    'Recuperación de vehículo solicitado en procedimiento',
  ],
  extorsion: [
    'Llamada / Mensajes WhatsApp amenazantes',
    'Cobro de vacuna a comerciante o productor',
    'Amenaza con artefacto explosivo o detonaciones',
    'Entrega controlada / Aprehensión en flagrancia',
  ],
  violencia_genero: [
    'Violencia física / Agresión doméstica',
    'Violencia psicológica / Amenazas de muerte',
    'Incumplimiento de medida de protección',
    'Acoso / Hostigamiento reiterado',
  ],
  lesiones_personales: [
    'Riña con arma blanca / objeto contundente',
    'Agresión física en vía pública o local',
    'Lesiones por proyectil de arma de fuego',
  ],
  estafa_delito_informatico: [
    'Falso pago móvil / Comprobante adulterado',
    'Suplantación de identidad por WhatsApp / Redes',
    'Venta fraudulenta de divisas o vehículos',
    'Phishing / Captación indebida de datos bancarios',
  ],
  hurto_material_estrategico: [
    'Corte y hurto de cableado eléctrico / CANTV',
    'Hurto de transformador / componentes CORPOELEC',
    'Sustracción de tubería / válvulas de agua o gas',
    'Tráfico ilícito de chatarra ferrosa / cobre',
  ],
  contrabando_combustible: [
    'Almacenamiento clandestino en envases plásticos',
    'Transporte ilegal en tanque modificado / pimpinas',
    'Desvío en estación de servicio',
  ],
  abigeato: [
    'Sustracción nocturna de ganado en finca',
    'Beneficio clandestino de semovientes',
    'Transporte de carne/ganado sin guía INSAI',
  ],
  trafico: [
    'Mercancía sin documentación fiscal / SENIAT',
    'Contrabando de extracción / introducción',
    'Acopio ilegal de productos regulados',
  ],
  resistencia_autoridad: [
    'Desacato a voz de alto en punto de control (PAC)',
    'Agresión verbal o física contra comisión Polifalcón / OSC',
    'Fuga de procedimiento policial',
  ],
  usurpacion_invasion: [
    'Ocupación ilegal de vivienda o local',
    'Invasión de predio agrícola o terreno privado',
    'Toma de instalaciones públicas o privadas',
  ],
};

export const ROAD_ACCESS_STATUS_LABELS: Record<RoadAccessStatus, string> = {
  cerrado_total: 'Cierre Total de Vía',
  paso_parcial: 'Paso Parcial (Un Canal)',
  paso_intermitente: 'Paso Intermitente',
  via_libre: 'Vía Despejada / Libre',
};

export const PUBLIC_SERVICE_PRESETS: string[] = [
  'Agua Potable / Acueducto',
  'Energía Eléctrica / CORPOELEC',
  'Gas Doméstico / Cilindros',
  'Combustible / Estación de Servicio',
  'Vialidad / Asfaltado / Puente',
  'Aseo Urbano / Aguas Servidas',
  'Telecomunicaciones / Telefonía',
  'Transporte Público / Gremial',
  'Reclamo Laboral / Productores Agrícolas',
];

export const PUBLIC_ORDER_CAUSE_PRESETS: string[] = [
  'Exigencia de restitución de agua potable por tubería',
  'Protesta por fallas eléctricas prolongadas o transformador dañado',
  'Reclamo por distribución de gas doméstico o combustible',
  'Cierre con cauchos / escombros exigiendo presencia de autoridades',
  'Tranca de transportistas o productores agrícolas en troncal',
  'Concentración comunitaria en mediación con organismos de seguridad',
];

export const TRUJILLO_MAIN_ROADS: string[] = [
  'Troncal 003 — Carretera Morón–Coro (Tucacas–Yaracal–Cumarebo–La Vela–Coro)',
  'Troncal 003 — Carretera Falcón–Zulia (Coro–Urumaco–Dabajuro–Mauroa)',
  'Troncal 004 — Corredor Coro–Istmo de los Médanos–Punto Fijo',
  'Troncal 004 — Carretera Coro–San Luis–Churuguara–Límite Lara',
  'Av. Intercomunal Alí Primera (Punto Fijo – Judibana – Los Taques)',
  'Av. Independencia / Variante Sur de Santa Ana de Coro',
  'Av. Jacinto Lara / Av. Bolívar de Punto Fijo',
  'Carretera Costa Oriental (Boca de Aroa – Tucacas – Chichiriviche – San Juan de los Cayos)',
  'Vía La Sierra (Coro – Curimagua – Cabure – Santa Cruz de Bucaral)',
  'Carretera Perimetral Península de Paraguaná (Pueblo Nuevo – Adícora – Cabo San Román)',
];

export const TRAFFIC_CAUSE_PRESETS: string[] = [
  'Exceso de velocidad',
  'Falla mecánica / pérdida de frenos',
  'Ingesta alcohólica / conductor bajo efectos del alcohol',
  'Pavimento húmedo / neblina densa / arena en calzada',
  'Adelantamiento indebido / invasión de canal',
  'Falla de borde / deterioro de calzada / iluminación nula',
  'Imprudencia peatonal / semoviente en la vía',
  'Fuga del conductor responsable',
];

export const VIOLENT_CAUSE_PRESETS: string[] = [
  'Arma de fuego (en investigación CICPC)',
  'Arma blanca / objeto contundente',
  'Riña / altercado interpersonal',
  'Resistencia al robo / asalto',
  'Ajuste de cuentas / posible vínculo GEDO',
  'Violencia intrafamiliar / de género',
  'Hallazgo de cadáver (causa por determinar)',
];

export const WANTED_CRIME_SUGGESTIONS: string[] = [
  'Homicidio Calificado / Intencional',
  'Femicidio / Violencia Agravada',
  'Lesiones Personales Graves',
  'Homicidio Culposo en Accidente de Tránsito / Fuga',
  'Extorsión y Cobro de Vacuna',
  'Abigeato / Hurto de Ganado',
  'Robo Agravado de Vehículo / Motocicleta',
  'Piratería Marítima / Costera',
  'Tráfico Ilícito / Contrabando Marítimo',
  'Secuestro / Privación Ilegítima de Libertad',
  'Ambiental: Tala y Deforestación Ilegal (Ley Penal del Ambiente)',
  'Ambiental: Incendio Forestal Provocado',
  'Ambiental: Minería y Extracción Ilegal de Recursos',
  'Ambiental: Contaminación de Aguas / Costas y Manglares',
  'Ambiental: Tráfico Ilícito de Fauna Silvestre / Pesca Ilegal',
  'Ambiental: Vertido de Desechos Tóxicos o Peligrosos',
];

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
  critica: 'Crítica',
};

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  abierta: 'Abierta',
  en_atencion: 'En Atención',
  cerrada: 'Cerrada',
};

export const PATROL_CONDITION_LABELS: Record<PatrolCondition, string> = {
  sin_novedad: 'Sin Novedad / Despejado',
  control_vial: 'Punto de Control / Seguridad Vial',
  manifestacion_cierre: 'Manifestación / Cierre de Vía Activo',
  actividad_sospechosa: 'Actividad Sospechosa',
  presencia_irregular: 'Presencia Irregular / Alerta',
  via_obstruida: 'Vía Obstruida / Falla de Borde',
  riesgo_alto: 'Riesgo Alto / Refuerzo Sugerido',
};

export const TRAFFIC_FLOW_LABELS: Record<TrafficFlow, string> = {
  nulo: 'Nulo / Desolado',
  bajo: 'Bajo',
  moderado: 'Moderado',
  alto: 'Alto / Intenso',
};

export const LIGHTING_CONDITION_LABELS: Record<LightingCondition, string> = {
  diurno: 'Diurno / Luz Natural',
  buena: 'Buena Iluminación',
  deficiente: 'Iluminación Deficiente',
  nula: 'Oscuridad Total',
};

export const AGENCY_LABELS: Record<FriendlyAgency, string> = {
  SSC: 'SSC Falcón — Secretaría de Seguridad Ciudadana',
  VEN911: 'VEN-911 Falcón — Centro de Comando y Control',
  POLICIA_ESTADAL: 'Polifalcón — Policía del Estado Falcón',
  PNB: 'CPNB — Policía Nacional Bolivariana (Falcón)',
  CICPC: 'CICPC — Policía Científica (Falcón)',
  POLICIA_MUNICIPAL: 'Policía Municipal (Polimiranda / Policarirubana)',
  SEBIN: 'SEBIN — Inteligencia Bolivariana',
  DGCIM: 'DGCIM — Contrainteligencia Militar',
  SIPET: 'SIIP — Servicio de Investigación Penal Polifalcón',
  CONAS: 'CONAS — GAES-13 Falcón (Antiextorsión y Secuestro)',
  GNB: 'GNB — Comando de Zona Nro. 13 Falcón',
  GUARDACOSTAS: 'Estación Principal de Guardacostas (Marítima / Costera)',
  ZODI: 'ZODI Nro. 12 Falcón — Defensa Integral',
  EJERCITO: 'FANB / Armada / Ejército Bolivariano',
  MILICIA: 'Milicia Bolivariana (Defensa Territorial)',
  PROTECCION_CIVIL: 'Protección Civil Falcón (ZOEDAN)',
  BOMBEROS: 'Cuerpo de Bomberos del Estado Falcón',
  HOSPITAL: 'Hospital / Red Hospitalaria de Falcón',
  CENTRO_SALUD: 'Centro de Salud / CDI / Ambulatorio',
  GOBERNACION: 'Gobernación del Estado Falcón',
  ALCALDIA: 'Alcaldía Municipal',
};

export const AGENCY_SHORT_LABELS: Record<FriendlyAgency, string> = {
  SSC: 'SSC Falcón',
  VEN911: 'VEN-911',
  POLICIA_ESTADAL: 'Polifalcón',
  PNB: 'PNB',
  CICPC: 'CICPC',
  POLICIA_MUNICIPAL: 'Pol. Mun.',
  SEBIN: 'SEBIN',
  DGCIM: 'DGCIM',
  SIPET: 'SIIP',
  CONAS: 'CONAS',
  GNB: 'GNB CZ-13',
  GUARDACOSTAS: 'Guardacostas',
  ZODI: 'ZODI-12',
  EJERCITO: 'FANB',
  MILICIA: 'MILICIA',
  PROTECCION_CIVIL: 'Prot. Civil',
  BOMBEROS: 'Bomberos',
  HOSPITAL: 'Hospital',
  CENTRO_SALUD: 'CDI / Salud',
  GOBERNACION: 'Gobernación',
  ALCALDIA: 'Alcaldía',
};

export function normalizeFriendlyAgency(
  rawOrganismo: unknown,
  nombre?: string
): FriendlyAgency {
  if (typeof nombre === 'string' && /\bADI\b/i.test(nombre)) {
    return 'MILICIA';
  }
  if (typeof rawOrganismo === 'string' && rawOrganismo in AGENCY_SHORT_LABELS) {
    return rawOrganismo as FriendlyAgency;
  }
  return 'POLICIA_ESTADAL';
}

export interface AgencyColorStyle {
  colorLabel: string;
  markerBg: string;
  markerIcon: string;
  dot: string;
  badge: string;
  cardBorder: string;
  popupAccent: string;
  callButton: string;
}

export const AGENCY_STYLES: Record<FriendlyAgency, AgencyColorStyle> = {
  SSC: {
    colorLabel: 'Azul Institucional SSC',
    markerBg: 'bg-[#0B3B8C] border-amber-300 text-white',
    markerIcon: 'text-amber-200',
    dot: 'bg-[#0B3B8C] border border-amber-300',
    badge: 'bg-[#0B3B8C] text-amber-50 border border-amber-300/80',
    cardBorder: 'border-amber-400/75',
    popupAccent: 'bg-[#0B3B8C] text-white',
    callButton: 'bg-[#0B3B8C] hover:bg-[#144CA8] text-white',
  },
  VEN911: {
    colorLabel: 'Cian Emergencias 911',
    markerBg: 'bg-cyan-600 border-white text-white',
    markerIcon: 'text-white',
    dot: 'bg-cyan-500 border border-white',
    badge: 'bg-cyan-600 text-white border border-cyan-200/80',
    cardBorder: 'border-cyan-400/80',
    popupAccent: 'bg-cyan-600 text-white',
    callButton: 'bg-cyan-600 hover:bg-cyan-500 text-white',
  },
  GNB: {
    colorLabel: 'Vinotinto',
    markerBg: 'bg-[#7A142B] border-rose-300/85 text-white',
    markerIcon: 'text-rose-200',
    dot: 'bg-[#881337] border border-rose-300/75',
    badge: 'bg-[#7A142B] text-rose-50 border border-rose-400/70',
    cardBorder: 'border-[#9F1239]/80',
    popupAccent: 'bg-[#7A142B] text-white',
    callButton: 'bg-[#7A142B] hover:bg-[#941A36] text-white',
  },
  PNB: {
    colorLabel: 'Azul Oscuro',
    markerBg: 'bg-[#0F295C] border-blue-400/85 text-white',
    markerIcon: 'text-blue-200',
    dot: 'bg-[#0F295C] border border-blue-400/80',
    badge: 'bg-[#0F295C] text-blue-100 border border-blue-400/70',
    cardBorder: 'border-blue-800/90',
    popupAccent: 'bg-[#0F295C] text-white',
    callButton: 'bg-[#0F295C] hover:bg-[#173A7E] text-white',
  },
  POLICIA_ESTADAL: {
    colorLabel: 'Azul Claro',
    markerBg: 'bg-sky-400 border-white text-slate-950',
    markerIcon: 'text-slate-950',
    dot: 'bg-sky-400 border border-sky-200',
    badge: 'bg-sky-400 text-slate-950 border border-sky-200',
    cardBorder: 'border-sky-400/75',
    popupAccent: 'bg-sky-400 text-slate-950',
    callButton: 'bg-sky-700 hover:bg-sky-800 text-white',
  },
  POLICIA_MUNICIPAL: {
    colorLabel: 'Amarillo',
    markerBg: 'bg-yellow-400 border-yellow-100 text-slate-950',
    markerIcon: 'text-slate-950',
    dot: 'bg-yellow-400 border border-yellow-200',
    badge: 'bg-yellow-400 text-slate-950 border border-yellow-200',
    cardBorder: 'border-yellow-400/75',
    popupAccent: 'bg-yellow-400 text-slate-950',
    callButton: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  SEBIN: {
    colorLabel: 'Índigo Oscuro',
    markerBg: 'bg-indigo-900 border-indigo-300/90 text-white',
    markerIcon: 'text-indigo-200',
    dot: 'bg-indigo-800 border border-indigo-300/80',
    badge: 'bg-indigo-900 text-indigo-100 border border-indigo-400/70',
    cardBorder: 'border-indigo-600/80',
    popupAccent: 'bg-indigo-900 text-white',
    callButton: 'bg-indigo-800 hover:bg-indigo-700 text-white',
  },
  DGCIM: {
    colorLabel: 'Gris Pizarra',
    markerBg: 'bg-slate-800 border-slate-300/90 text-white',
    markerIcon: 'text-amber-300',
    dot: 'bg-slate-700 border border-amber-300/80',
    badge: 'bg-slate-800 text-slate-100 border border-slate-400/70',
    cardBorder: 'border-slate-500/80',
    popupAccent: 'bg-slate-800 text-white',
    callButton: 'bg-slate-800 hover:bg-slate-700 text-white',
  },
  SIPET: {
    colorLabel: 'Cian Oscuro',
    markerBg: 'bg-cyan-800 border-cyan-300/90 text-white',
    markerIcon: 'text-cyan-200',
    dot: 'bg-cyan-600 border border-cyan-200/80',
    badge: 'bg-cyan-800 text-cyan-50 border border-cyan-400/70',
    cardBorder: 'border-cyan-600/80',
    popupAccent: 'bg-cyan-800 text-white',
    callButton: 'bg-cyan-700 hover:bg-cyan-600 text-white',
  },
  CONAS: {
    colorLabel: 'Negro',
    markerBg: 'bg-[#05070A] border-slate-300 text-white',
    markerIcon: 'text-slate-200',
    dot: 'bg-black border border-slate-300',
    badge: 'bg-black text-white border border-slate-400/80',
    cardBorder: 'border-slate-500/80',
    popupAccent: 'bg-black text-white',
    callButton: 'bg-black hover:bg-slate-900 text-white border border-slate-600',
  },
  CICPC: {
    colorLabel: 'Verde',
    markerBg: 'bg-green-700 border-green-300/85 text-white',
    markerIcon: 'text-green-200',
    dot: 'bg-green-600 border border-green-300/80',
    badge: 'bg-green-700 text-white border border-green-400/70',
    cardBorder: 'border-green-600/80',
    popupAccent: 'bg-green-700 text-white',
    callButton: 'bg-green-700 hover:bg-green-600 text-white',
  },
  GUARDACOSTAS: {
    colorLabel: 'Turquesa',
    markerBg: 'bg-teal-700 border-teal-300/85 text-white',
    markerIcon: 'text-teal-200',
    dot: 'bg-teal-500 border border-teal-200/80',
    badge: 'bg-teal-700 text-white border border-teal-400/70',
    cardBorder: 'border-teal-600/80',
    popupAccent: 'bg-teal-700 text-white',
    callButton: 'bg-teal-700 hover:bg-teal-600 text-white',
  },
  ZODI: {
    colorLabel: 'Dorado Militar',
    markerBg: 'bg-amber-800 border-amber-300 text-white',
    markerIcon: 'text-amber-200',
    dot: 'bg-amber-600 border border-amber-200',
    badge: 'bg-amber-800 text-amber-50 border border-amber-400/80',
    cardBorder: 'border-amber-600/85',
    popupAccent: 'bg-amber-800 text-white',
    callButton: 'bg-amber-700 hover:bg-amber-600 text-white',
  },
  EJERCITO: {
    colorLabel: 'Verde Oliva',
    markerBg: 'bg-lime-900 border-lime-300/90 text-white',
    markerIcon: 'text-lime-200',
    dot: 'bg-lime-700 border border-lime-300/80',
    badge: 'bg-lime-900 text-lime-50 border border-lime-400/70',
    cardBorder: 'border-lime-700/85',
    popupAccent: 'bg-lime-900 text-white',
    callButton: 'bg-lime-800 hover:bg-lime-700 text-white',
  },
  MILICIA: {
    colorLabel: 'Beige',
    markerBg: 'bg-[#E6D5B8] border-[#8C6D46] text-[#291F14]',
    markerIcon: 'text-[#5C4323]',
    dot: 'bg-[#E6D5B8] border border-[#8C6D46]',
    badge: 'bg-[#E6D5B8] text-[#291F14] border border-[#A6895E]',
    cardBorder: 'border-[#C8B08A]/85',
    popupAccent: 'bg-[#E6D5B8] text-[#291F14] border border-[#A6895E]',
    callButton: 'bg-[#8C6D46] hover:bg-[#755A38] text-white',
  },
  PROTECCION_CIVIL: {
    colorLabel: 'Naranja Rescate',
    markerBg: 'bg-orange-600 border-orange-200 text-white',
    markerIcon: 'text-orange-100',
    dot: 'bg-orange-500 border border-orange-200',
    badge: 'bg-orange-600 text-white border border-orange-300/80',
    cardBorder: 'border-orange-500/80',
    popupAccent: 'bg-orange-600 text-white',
    callButton: 'bg-orange-600 hover:bg-orange-500 text-white',
  },
  BOMBEROS: {
    colorLabel: 'Rojo Bomberos',
    markerBg: 'bg-red-700 border-red-200 text-white',
    markerIcon: 'text-amber-200',
    dot: 'bg-red-600 border border-red-200',
    badge: 'bg-red-700 text-white border border-red-400/80',
    cardBorder: 'border-red-600/80',
    popupAccent: 'bg-red-700 text-white',
    callButton: 'bg-red-700 hover:bg-red-600 text-white',
  },
  HOSPITAL: {
    colorLabel: 'Blanco / Cruz Roja',
    markerBg: 'bg-rose-600 border-white text-white',
    markerIcon: 'text-white',
    dot: 'bg-rose-500 border border-white',
    badge: 'bg-rose-600 text-white border border-rose-200/90',
    cardBorder: 'border-rose-500/80',
    popupAccent: 'bg-rose-600 text-white',
    callButton: 'bg-rose-600 hover:bg-rose-500 text-white',
  },
  CENTRO_SALUD: {
    colorLabel: 'Esmeralda Salud',
    markerBg: 'bg-emerald-600 border-emerald-100 text-white',
    markerIcon: 'text-white',
    dot: 'bg-emerald-500 border border-emerald-100',
    badge: 'bg-emerald-600 text-white border border-emerald-300/80',
    cardBorder: 'border-emerald-500/80',
    popupAccent: 'bg-emerald-600 text-white',
    callButton: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  },
  GOBERNACION: {
    colorLabel: 'Púrpura Institucional',
    markerBg: 'bg-purple-800 border-purple-200 text-white',
    markerIcon: 'text-purple-200',
    dot: 'bg-purple-600 border border-purple-200',
    badge: 'bg-purple-800 text-purple-50 border border-purple-300/80',
    cardBorder: 'border-purple-600/80',
    popupAccent: 'bg-purple-800 text-white',
    callButton: 'bg-purple-700 hover:bg-purple-600 text-white',
  },
  ALCALDIA: {
    colorLabel: 'Violeta Municipal',
    markerBg: 'bg-violet-700 border-violet-200/90 text-white',
    markerIcon: 'text-violet-200',
    dot: 'bg-violet-500 border border-violet-200',
    badge: 'bg-violet-700 text-violet-50 border border-violet-300/80',
    cardBorder: 'border-violet-600/80',
    popupAccent: 'bg-violet-700 text-white',
    callButton: 'bg-violet-700 hover:bg-violet-600 text-white',
  },
};

export const DRONE_MODEL_PRESETS = [
  'DJI Matrice 30T (Térmico / Zoom Óptico)',
  'DJI Matrice 350 RTK (Largo Alcance)',
  'DJI Mavic 3 Enterprise / Thermal',
  'Autel EVO Max 4T (Reconocimiento Táctico)',
  'DJI Air 3 / Mini 4 Pro (Apoyo Visual)',
  'VANT Táctico SSC Falcón (Patrullaje Aéreo)',
];

export const VEHICLE_PRESETS: Record<OperationMode, string[]> = {
  terrestre: [
    'Radiopatrulla Polifalcón (Sedán / Pick-up 4x4)',
    'Toyota Land Cruiser 4x4 (Patrulla Rural / Sierra)',
    'Camioneta Toyota Hilux 4x4 Patrullaje Vial',
    'Unidad Motorizada Polifalcón (2 Motos)',
    'Vehículo de Orden Público / Apoyo Táctico',
  ],
  lacustre: [
    'Lancha Patrullera Costera Doble Motor 200HP',
    'Embarcación Táctica Interceptora (Peñero)',
    'Bote Semirrígido (RIB) de Patrullaje Marítimo',
    'Unidad de Resguardo Costero / Morrocoy–Paraguaná',
  ],
  aereo_dron: DRONE_MODEL_PRESETS,
};

export const WEAPON_PRESETS = [
  'Pistola Glock 17 Cal. 9mm',
  'Pistola Beretta PX4 / 92FS Cal. 9mm',
  'Pistola PGP Cal. 9mm',
  'Escopeta Policial Cal. 12',
  'Subametralladora MP5 Cal. 9mm',
  'Fusil de Asalto AK-103 Cal. 7.62x39mm',
];

export const WANTED_DANGER_LABELS: Record<WantedDangerLevel, string> = {
  media: 'Peligrosidad Media',
  alta: 'Peligrosidad Alta',
  extrema: 'Peligrosidad Extrema',
};

export const WANTED_STATUS_LABELS: Record<WantedStatus, string> = {
  solicitado: 'Solicitado Activo',
  capturado_recuperado: 'Capturado / Recuperado',
};

export const VERIFICATION_RESULT_LABELS: Record<VerificationResult, string> = {
  sin_novedad: 'Sin Novedad',
  observacion_tactica: 'Observación Táctica',
  solicitado: 'Solicitado por la Justicia',
  retenido: 'Retenido / A la Orden',
};

export type OfficerAccessStatus = 'pendiente' | 'autorizado' | 'expulsado';

export type OfficerPrivilege =
  | 'sin_asignar'
  | 'consulta'
  | 'operador'
  | 'supervisor'
  | 'administrador';

export type RbacRole =
  | 'administrador_mando'
  | 'articulacion_militar'
  | 'operador_policial'
  | 'operador_riesgo';

export interface OfficerProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  unit: string;
  destacamento?: DestacamentoId;
  compania?: string;
  puesto?: string;
  grado?: string;
  cedula?: string;
  telefono?: string;
  cargo?: string;
  perfilCompleto?: boolean;
  accessStatus?: OfficerAccessStatus;
  estado?: OfficerAccessStatus;
  privilegio?: OfficerPrivilege;
  rol?: OfficerPrivilege;
  rbacRole?: RbacRole;
  organismoAsignado?: string;
  privilegioActualizadoPor?: string;
  privilegioActualizadoAt?: Timestamp;
  authorizedBy?: string;
  authorizedCodeHash?: string;
  authorizedAt?: Timestamp;
  expulsadoMotivo?: string;
  expulsadoPor?: string;
  expulsadoAt?: Timestamp;
  solicitudNota?: string;
  lastLoginAt?: Timestamp;
  loginCount?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccessCodeRecord {
  id: string;
  codeHash: string;
  label: string;
  codeHint: string;
  active: boolean;
  maxUses: number;
  usedCount: number;
  createdByUid: string;
  createdByEmail: string;
  lastUsedByUid: string;
  lastUsedByEmail: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AuditAction =
  | 'sesion_inicio'
  | 'sesion_cierre'
  | 'perfil_registrado'
  | 'crear'
  | 'editar'
  | 'eliminar'
  | 'alerta_sos'
  | 'gps_estado'
  | 'cambio_estado'
  | 'acceso_aprobado'
  | 'acceso_expulsado'
  | 'acceso_rehabilitado'
  | 'acceso_por_codigo'
  | 'codigo_secreto_creado'
  | 'codigo_secreto_revocado'
  | 'cambio_privilegio';

export type AuditEntity =
  | 'sesion'
  | 'perfil'
  | 'commission'
  | 'incident'
  | 'patrolPoint'
  | 'gangZone'
  | 'friendlyForce'
  | 'zoneUnit'
  | 'fleetVehicle'
  | 'wantedRecord'
  | 'verificationLog'
  | 'shiftHandover'
  | 'ovsWeeklyReport'
  | 'cuadrantePaz'
  | 'pacCheckpoint'
  | 'planCandado'
  | 'osintAlert'
  | 'preventionActivity'
  | 'aeromarCapture'
  | 'acceso'
  | 'codigo_secreto';

export type AuditSeverity = 'normal' | 'sensible' | 'alerta_mal_uso';

export interface AuditLog {
  id: string;
  ownerId: string;
  actorUid: string;
  actorEmail: string;
  actorNombre: string;
  actorGrado: string;
  actorCedula: string;
  accion: AuditAction;
  entidad: AuditEntity;
  entidadId: string;
  resumen: string;
  severidad: AuditSeverity;
  dispositivo: string;
  createdAt?: Timestamp;
}

export const OFFICER_RANK_OPTIONS: string[] = [
  'Comisario General',
  'Comisario Jefe',
  'Comisario',
  'Inspector Jefe',
  'Inspector Agregado',
  'Inspector',
  'Oficial Jefe',
  'Oficial Agregado',
  'Oficial',
  'G/B',
  'Cnel.',
  'T/Cnel.',
  'May.',
  'Cap.',
  '1er Tte.',
  'Tte.',
  'Secretario / Director SSC',
  'Personal Civil / Analista',
];

export const ACCESS_STATUS_LABELS: Record<OfficerAccessStatus, string> = {
  pendiente: 'Pendiente de Aprobación',
  autorizado: 'Autorizado',
  expulsado: 'Expulsado / Restringido',
};

export const OFFICER_PRIVILEGE_LABELS: Record<OfficerPrivilege, string> = {
  sin_asignar: 'Sin Asignar (Pendiente)',
  consulta: 'Solo Consulta (Lectura)',
  operador: 'Usuario Operador',
  supervisor: 'Supervisor Operativo',
  administrador: 'Administrador',
};

export const OFFICER_PRIVILEGE_DESCRIPTIONS: Record<OfficerPrivilege, string> = {
  sin_asignar:
    'Cuenta recién registrada en espera de aprobación manual y asignación de rol por el Administrador del C2. Sin acceso a módulos operativos.',
  consulta:
    'Solo lectura del mapa, comisiones, cuadrantes, bandas (GEDO) y fuerzas amigas. No puede crear, editar ni eliminar datos. Funciones de IA / Gemini ocultas y bloqueadas.',
  operador:
    'Permisos de carga limitados (INSERT) en Reporte de Novedades, Patrullaje (incl. Dron VANT), Prevención y Verificación. Solo lectura en los demás módulos permitidos. Sin acceso a Comando C2, gestión de usuarios, comisiones ajenas ni botones de edición o borrado.',
  supervisor:
    'Operación de consulta y supervisión operativa; las acciones administrativas, edición/borrado de registros y gestión de usuarios quedan reservadas al Administrador / Mando Superior.',
  administrador:
    'Control total de comando: ve cantidad de usuarios, aprueba/expulsa accesos, cambia privilegios, edita y elimina registros, accede a Comando C2, gestiona comisiones y audita la bitácora.',
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  sesion_inicio: 'Inicio de Sesión',
  sesion_cierre: 'Cierre de Sesión',
  perfil_registrado: 'Registro / Perfil',
  crear: 'Creación de Registro',
  editar: 'Edición de Datos',
  eliminar: 'Eliminación de Registro',
  alerta_sos: 'Alerta SOS / Apoyo',
  gps_estado: 'GPS en Tiempo Real',
  cambio_estado: 'Cambio de Estado',
  acceso_aprobado: 'Acceso Aprobado',
  acceso_expulsado: 'Usuario Expulsado',
  acceso_rehabilitado: 'Acceso Rehabilitado',
  acceso_por_codigo: 'Ingreso por Código Secreto',
  codigo_secreto_creado: 'Código Secreto Generado',
  codigo_secreto_revocado: 'Código Secreto Revocado',
  cambio_privilegio: 'Cambio de Privilegio',
};

export const AUDIT_ENTITY_LABELS: Record<AuditEntity, string> = {
  sesion: 'Sesión de Acceso',
  perfil: 'Perfil de Usuario',
  commission: 'Comisión',
  incident: 'Novedad / Delito',
  patrolPoint: 'Punto Patrullado',
  gangZone: 'Zona de Amenaza',
  friendlyForce: 'OSC / Organismo',
  zoneUnit: 'Unidad / CCP OSC',
  fleetVehicle: 'Parque Automotor (Apresto)',
  wantedRecord: 'Orden de Solicitado',
  verificationLog: 'Verificación',
  shiftHandover: 'Entrega de Guardia',
  ovsWeeklyReport: 'Boletín Semanal OVS',
  cuadrantePaz: 'Cuadrante de Paz',
  pacCheckpoint: 'PAC / Control Vial',
  planCandado: 'Plan Candado Digital',
  osintAlert: 'Alerta OSINT / Medios',
  preventionActivity: 'Actividad de Prevención',
  aeromarCapture: 'Captura Radar AeroMar',
  acceso: 'Control de Acceso',
  codigo_secreto: 'Código Secreto',
};

export const AUDIT_SEVERITY_LABELS: Record<AuditSeverity, string> = {
  normal: 'Normal',
  sensible: 'Acción Sensible',
  alerta_mal_uso: 'Alerta / Posible Mal Uso',
};

// =============================================================================
// Observatorio Venezolano de Seguridad Ciudadana (OVS) — Weekly Statistics
// Partitioned strictly by year (e.g. 2026 vs 2027) and weekNumber (1..53)
// =============================================================================

export type OvsCrimeKey =
  | 'homicidio'
  | 'lesionesPersonales'
  | 'hurto'
  | 'hurtoVehiculo'
  | 'robo'
  | 'roboVehiculo'
  | 'secuestro'
  | 'violacion'
  | 'violenciaFisica'
  | 'extorsion'
  | 'delitosInformaticos';

export type OvsMetricFilterKey = 'total' | OvsCrimeKey;

export const OVS_CRIME_LABELS: Record<OvsCrimeKey, string> = {
  homicidio: 'Víctima de Homicidio',
  lesionesPersonales: 'Lesiones Personales',
  hurto: 'Hurto',
  hurtoVehiculo: 'Hurto de Vehículo',
  robo: 'Robo',
  roboVehiculo: 'Robo de Vehículo',
  secuestro: 'Secuestro',
  violacion: 'Violación',
  violenciaFisica: 'Violencia Física',
  extorsion: 'Extorsión',
  delitosInformaticos: 'Delitos Informáticos',
};

export const OVS_CRIME_ORDER: OvsCrimeKey[] = [
  'homicidio',
  'lesionesPersonales',
  'hurto',
  'hurtoVehiculo',
  'robo',
  'roboVehiculo',
  'secuestro',
  'violacion',
  'violenciaFisica',
  'extorsion',
  'delitosInformaticos',
];

export interface OvsNationalRank {
  rank: number;
  count: number;
  pct: number;
  nationalTotal: number;
}

export interface OvsMultiYearRow {
  key: OvsCrimeKey;
  label: string;
  y0: number;
  y1: number;
  y2: number;
  varY0vsY2: number;
  varY1vsY2: number;
}

export interface OvsMultiYearTotal {
  y0: number;
  y1: number;
  y2: number;
  varY0vsY2: number;
  varY1vsY2: number;
}

export interface OvsMunicipalityRow {
  municipioId: string;
  municipio: string;
  homicidio: number;
  lesionesPersonales: number;
  hurto: number;
  hurtoVehiculo: number;
  robo: number;
  roboVehiculo: number;
  secuestro: number;
  violacion: number;
  violenciaFisica: number;
  extorsion: number;
  delitosInformaticos: number;
  total: number;
}

export interface OvsWeeklyComparisonRow {
  key: OvsCrimeKey;
  label: string;
  prev: number;
  curr: number;
  varPct: number;
  diffAbs: number;
}

export interface OvsWeeklyComparisonBlock {
  prevLabel: string;
  currLabel: string;
  caption: string;
  rows: OvsWeeklyComparisonRow[];
  total: {
    prev: number;
    curr: number;
    varPct: number;
    diffAbs: number;
  };
}

export interface OvsCharacterizationGroup {
  category: string;
  title: string;
  items: Array<{ label: string; pct: number }>;
}

export interface OvsCuadranteRow {
  rank: number;
  municipio: string;
  parroquia: string;
  cuadrante: string;
  prevYear: number;
  currYear: number;
  varPct: number;
}

export interface OvsCuadranteTable {
  crimeKey: OvsMetricFilterKey;
  crimeLabel: string;
  highlight: string;
  rows: OvsCuadranteRow[];
}

export interface OvsWeeklyReport {
  id: string; // e.g., "2026_SEM_47" or "2027_SEM_01"
  ownerId: string;
  uploadedBy: string;
  year: number;
  weekNumber: number;
  weekLabel: string; // e.g., "SEM_47_2026"
  dateRange: string; // e.g., "LUN 16NOV26 AL DOM 22NOV26"
  accumulatedRange: string; // e.g., "01ENE26 HASTA 22NOV26"
  sourceFileName: string;
  nationalGeneral: OvsNationalRank;
  nationalHomicide: OvsNationalRank;
  comparisonYears: [number, number, number];
  multiYearIndicators: OvsMultiYearRow[];
  multiYearTotal: OvsMultiYearTotal;
  municipalities: OvsMunicipalityRow[];
  weeklyYoY: OvsWeeklyComparisonBlock;
  weeklyWoW: OvsWeeklyComparisonBlock;
  characterization: OvsCharacterizationGroup[];
  cuadrantePrevYear: number;
  cuadranteCurrYear: number;
  cuadranteTables: OvsCuadranteTable[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type OvsWeeklyReportPayload = Omit<OvsWeeklyReport, 'id' | 'ownerId' | 'uploadedBy' | 'createdAt' | 'updatedAt'> & {
  id: string;
};

// =============================================================================
// Control Vial, Puntos de Atención al Ciudadano (PAC) y Plan Candado Digital
// =============================================================================

export type RoadCorridorId =
  | 'troncal_003'
  | 'troncal_004_sierra'
  | 'corredor_paraguana'
  | 'eje_costa_oriental';

export type PacType = 'fijo' | 'movil';

export type RoadTrafficStatus = 'fluido' | 'restringido' | 'cerrado';

export const ROAD_TRAFFIC_STATUS_LABELS: Record<RoadTrafficStatus, string> = {
  fluido: 'Tránsito Fluido',
  restringido: 'Tránsito Restringido / Precaución',
  cerrado: 'Vía Cerrada / Emergencia',
};

export const ROAD_TRAFFIC_STATUS_SHORT_LABELS: Record<RoadTrafficStatus, string> = {
  fluido: 'Fluido',
  restringido: 'Restringido',
  cerrado: 'Cerrada',
};

export const PAC_TYPE_LABELS: Record<PacType, string> = {
  fijo: 'PAC Fijo',
  movil: 'PAC Móvil / Itinerante',
};

export const ROAD_CORRIDOR_LABELS: Record<RoadCorridorId, string> = {
  troncal_003: 'Troncal 003 Falcón–Zulia',
  troncal_004_sierra: 'Troncal 004 Coro–Churuguara–Lara',
  corredor_paraguana: 'Corredor Coro–Punto Fijo',
  eje_costa_oriental: 'Eje Costa Oriental Morón–Tucacas–Chichiriviche',
};

export interface PacCheckpoint {
  id: string;
  ownerId: string;
  codigo: string;
  nombre: string;
  tipo: PacType;
  corredor: RoadCorridorId;
  municipio: string;
  sectorKm: string;
  organismos: string[];
  pieDeFuerza: number;
  unidadesAsignadas: number;
  estatusVia: RoadTrafficStatus;
  observacionVia: string;
  comandantePunto: string;
  telefonoContacto: string;
  frecuenciaRadio: string;
  lat: number;
  lng: number;
  activo: boolean;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PlanCandadoEventType =
  | 'robo_vehiculo'
  | 'secuestro'
  | 'fuga_detenidos'
  | 'homicidio_fuga'
  | 'enfrentamiento_huida'
  | 'otro';

export const PLAN_CANDADO_EVENT_LABELS: Record<PlanCandadoEventType, string> = {
  robo_vehiculo: 'Robo / Hurto de Vehículo en Fuga',
  secuestro: 'Secuestro / Plagio en Desplazamiento',
  fuga_detenidos: 'Fuga de Detenidos / Evadidos',
  homicidio_fuga: 'Homicidio / Sicariato con Sospechoso en Huida',
  enfrentamiento_huida: 'Enfrentamiento Armado / Sujetos en Fuga',
  otro: 'Otro Evento Crítico de Cierre Perimetral',
};

export type PlanCandadoStatus = 'activo' | 'levantado';

export interface PlanCandadoAlert {
  id: string;
  ownerId: string;
  codigoEvento: string;
  tipoEvento: PlanCandadoEventType;
  vehiculoDescripcion: string;
  placaSospechosa: string;
  ultimaUbicacion: string;
  municipio: string;
  corredor: RoadCorridorId;
  sentidoDesplazamiento: string;
  radioKm: number;
  lat: number;
  lng: number;
  detallesTacticos: string;
  estado: PlanCandadoStatus;
  activadoPor: string;
  levantadoPor?: string;
  motivoLevantamiento?: string;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  levantadoAt?: Timestamp;
}

// =============================================================================
// Monitoreo de Noticias Regionales y Redes Sociales (OSINT / Medios)
// =============================================================================

export type OsintSourceCategory =
  | 'prensa_regional'
  | 'redes_sociales'
  | 'reporte_ciudadano';

export type OsintEventCategory =
  | 'sucesos_seguridad'
  | 'orden_publico'
  | 'servicios_publicos'
  | 'emergencias_clima'
  | 'rumor_desinformacion';

export type OsintVerificationStatus =
  | 'sin_verificar'
  | 'confirmado_osc'
  | 'falso_descartado';

export const OSINT_SOURCE_CATEGORY_LABELS: Record<OsintSourceCategory, string> = {
  prensa_regional: 'Prensa Regional',
  redes_sociales: 'Redes Sociales',
  reporte_ciudadano: 'Reporte Ciudadano / Vecinal',
};

export const OSINT_EVENT_CATEGORY_LABELS: Record<OsintEventCategory, string> = {
  sucesos_seguridad: 'Sucesos / Seguridad',
  orden_publico: 'Orden Público / Protestas o Cierres de Vía',
  servicios_publicos: 'Servicios Públicos (Electricidad, Agua, Telecom)',
  emergencias_clima: 'Emergencias / Clima (Vialidad, Inundaciones)',
  rumor_desinformacion: 'Rumores / Desinformación (Fake News)',
};

export const OSINT_EVENT_CATEGORY_SHORT_LABELS: Record<OsintEventCategory, string> = {
  sucesos_seguridad: 'Sucesos / Seguridad',
  orden_publico: 'Orden Público / Cierres',
  servicios_publicos: 'Servicios Públicos',
  emergencias_clima: 'Emergencias / Clima',
  rumor_desinformacion: 'Rumores / Fake News',
};

export const OSINT_VERIFICATION_LABELS: Record<OsintVerificationStatus, string> = {
  sin_verificar: 'Sin Verificar / En Proceso',
  confirmado_osc: 'Confirmado en Sitio por OSC',
  falso_descartado: 'Falso / Rumor Descartado',
};

export const OSINT_VERIFICATION_SHORT_LABELS: Record<OsintVerificationStatus, string> = {
  sin_verificar: 'Sin Verificar',
  confirmado_osc: 'Confirmado OSC',
  falso_descartado: 'Falso / Descartado',
};

export interface OsintAlert {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  organismo?: string;
  codigo: string;
  titular: string;
  resumen: string;
  urlFuente: string;
  fuenteCategoria: OsintSourceCategory;
  medioFuente: string;
  autorCuenta: string;
  categoria: OsintEventCategory;
  municipio: string;
  sector: string;
  lat: number;
  lng: number;
  verificacion: OsintVerificationStatus;
  oscAsignado: string;
  notaVerificacion: string;
  escalatedIncidentId: string;
  mencionesEstimadas: number;
  reportadoPor: string;
  verificadoPor?: string;
  creadoPor?: string;
  organismoOrigen?: string;
  fechaHoraRegistro?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// =============================================================================
// Prevención del Delito y Despliegue Preventivo — SSC Estado Falcón
// =============================================================================

export type PreventionActivityType =
  | 'despliegue'
  | 'patrullaje'
  | 'jornada_prevencion'
  | 'charla_comunitaria'
  | 'dispositivo_vial';

export const PREVENTION_ACTIVITY_TYPE_LABELS: Record<PreventionActivityType, string> = {
  despliegue: 'Despliegue Preventivo',
  patrullaje: 'Patrullaje Preventivo',
  jornada_prevencion: 'Jornada de Prevención del Delito',
  charla_comunitaria: 'Charla Comunitaria / Escolar',
  dispositivo_vial: 'Dispositivo Vial Preventivo',
};

export const PREVENTION_ACTIVITY_TYPE_SHORT_LABELS: Record<PreventionActivityType, string> = {
  despliegue: 'Despliegue',
  patrullaje: 'Patrullaje',
  jornada_prevencion: 'Jornada Prev.',
  charla_comunitaria: 'Charla Com.',
  dispositivo_vial: 'Disp. Vial',
};

export const PREVENTION_ACTIVITY_TYPE_META: Record<
  PreventionActivityType,
  { badgeClass: string; colorHex: string; dotClass: string }
> = {
  despliegue: {
    badgeClass: 'bg-teal-950/90 text-teal-200 border border-teal-500/50',
    colorHex: '#14b8a6',
    dotClass: 'bg-teal-400',
  },
  patrullaje: {
    badgeClass: 'bg-emerald-950/90 text-emerald-200 border border-emerald-500/50',
    colorHex: '#10b981',
    dotClass: 'bg-emerald-400',
  },
  jornada_prevencion: {
    badgeClass: 'bg-cyan-950/90 text-cyan-200 border border-cyan-500/50',
    colorHex: '#06b6d4',
    dotClass: 'bg-cyan-400',
  },
  charla_comunitaria: {
    badgeClass: 'bg-violet-950/90 text-violet-200 border border-violet-500/50',
    colorHex: '#8b5cf6',
    dotClass: 'bg-violet-400',
  },
  dispositivo_vial: {
    badgeClass: 'bg-amber-950/90 text-amber-200 border border-amber-500/50',
    colorHex: '#f59e0b',
    dotClass: 'bg-amber-400',
  },
};

export const PREVENTION_ORGANISM_OPTIONS: string[] = [
  'Polifalcón',
  'GNB',
  'PNB',
  'CICPC',
  'CONAS',
  'Polimiranda',
  'Policarirubana',
  'ZODI-12 Falcón',
  'SSC Falcón',
  'DPD (Prevención del Delito)',
  'Protección Civil',
  'Bomberos',
  'VEN-911',
  'Guardacostas',
  'INTT',
];

export interface PreventionActivity {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  organismo?: string;
  tipoActividad: PreventionActivityType;
  organismos: string[];
  municipio: string;
  cuadrantePaz: string;
  efectivos: number;
  unidades: number;
  motos: number;
  personasAbordadas: number;
  duracionHoras: number;
  observacion: string;
  lat: number;
  lng: number;
  fechaActividad: string; // YYYY-MM-DD
  registradoPor: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}





