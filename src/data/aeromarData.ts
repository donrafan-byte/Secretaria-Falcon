import type { Timestamp } from 'firebase/firestore';

export type AeroMarDomain = 'aereo' | 'maritimo';

export type AeroMarCategory =
  | 'comercial'
  | 'militar_osc'
  | 'privado'
  | 'tanquero'
  | 'carguero'
  | 'guardacostas'
  | 'pesquero_remolcador';

export type AeroMarSvgVariant =
  | 'airliner'
  | 'turboprop'
  | 'helicopter'
  | 'business_jet'
  | 'tanker'
  | 'cargo'
  | 'patrol_ship'
  | 'tug_fishing';

export interface Waypoint {
  lat: number;
  lng: number;
}

export type AeroMarSource = 'simulado' | 'opensky_live' | 'ais_live';

export interface AeroMarTrack {
  id: string;
  domain: AeroMarDomain;
  category: AeroMarCategory;
  source: AeroMarSource;
  feedLabel?: string;
  seenIso?: string;
  callsign: string;
  registration: string;
  identifier: string; // ICAO24 for aircraft, MMSI for vessels
  operator: string;
  flag: string;
  modelName: string;
  modelKey: string;
  svgVariant: AeroMarSvgVariant;
  routeLabel: string;
  origin: string;
  destination: string;
  lat: number;
  lng: number;
  headingDeg: number;
  speedKts: number;
  altitudeFt: number; // 0 for vessels
  verticalRateFpm?: number;
  draftM?: number;
  lengthM?: number;
  tonnageOrMtow?: string;
  squawk?: string;
  onGround?: boolean;
  statusLabel: string;
  trail: Waypoint[];
  waypoints?: Waypoint[];
  waypointIdx?: number;
  segmentProgress?: number;
  direction?: 1 | -1;
  geofenceIds: string[];
  lastUpdatedMs: number;
}

export interface AeroMarGeofence {
  id: string;
  name: string;
  shortName: string;
  domainScope: 'maritimo' | 'aereo' | 'mixto';
  color: string;
  fillColor: string;
  description: string;
  polygon: Array<[number, number]>; // [lat, lng]
}

export interface AeroMarCaptureRecord {
  id: string;
  ownerId: string;
  userId?: string;
  userEmail?: string;
  organismo?: string;
  trackId: string;
  domain: AeroMarDomain;
  callsign: string;
  identifier: string;
  modelName: string;
  geofenceId: string;
  geofenceName: string;
  severity: 'informativa' | 'atencion' | 'alerta';
  lat: number;
  lng: number;
  headingDeg: number;
  speedKts: number;
  altitudeFt: number;
  source: 'simulado' | 'opensky_live';
  observacion: string;
  registradoPor: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const AEROMAR_CATEGORY_LABELS: Record<AeroMarCategory, string> = {
  comercial: 'Comercial',
  militar_osc: 'Militar / OSC',
  privado: 'Aviación General',
  tanquero: 'Tanquero / Crudo',
  carguero: 'Carguero / Contenedores',
  guardacostas: 'Guardacostas / Patrulla',
  pesquero_remolcador: 'Remolcador / Pesquero',
};

/**
 * Tactical Geofences:
 * 1. Lago de Maracaibo y Canal de Navegación (incluye Puerto de La Ceiba y El Tablazo)
 * 2. FIR Maiquetía (SVZM · Sector Occidental / Falcón y Mar Caribe Sur)
 * 3. Corredor Marítimo-Aéreo Estratégico CRP Paraguaná (Amuay / Cardón)
 */
export const AEROMAR_GEOFENCES: AeroMarGeofence[] = [
  {
    id: 'lago_maracaibo',
    name: 'Geocerca Lago de Maracaibo y Puerto de La Ceiba',
    shortName: 'Lago de Maracaibo',
    domainScope: 'maritimo',
    color: '#38bdf8',
    fillColor: '#0284c7',
    description:
      'Control de tráfico lacustre, canal de navegación, Bahía El Tablazo y muelle estratégico de Puerto de La Ceiba.',
    polygon: [
      [11.04, -71.72],
      [11.05, -71.36],
      [10.68, -71.22],
      [10.12, -71.02],
      [9.42, -70.98],
      [9.12, -71.38],
      [9.25, -71.92],
      [9.95, -72.06],
      [10.62, -71.88],
    ],
  },
  {
    id: 'fir_maiquetia',
    name: 'FIR Maiquetía (SVZM · Sector Falcón y Caribe Sur)',
    shortName: 'FIR Maiquetía',
    domainScope: 'aereo',
    color: '#f59e0b',
    fillColor: '#d97706',
    description:
      'Región de Información de Vuelo Maiquetía (SVZM): corredor aéreo de aproximación Falcón, Golfo de Venezuela y litoral central.',
    polygon: [
      [12.65, -71.65],
      [12.65, -66.55],
      [10.15, -66.55],
      [9.85, -69.25],
      [10.15, -71.65],
    ],
  },
  {
    id: 'corredor_crp',
    name: 'Zona de Seguridad CRP Paraguaná (Amuay / Cardón)',
    shortName: 'Seguridad CRP',
    domainScope: 'mixto',
    color: '#f43f5e',
    fillColor: '#e11d48',
    description:
      'Perímetro táctico marítimo-aéreo de protección de terminales petroleros de Amuay y Punta Cardón.',
    polygon: [
      [11.88, -70.45],
      [11.88, -70.08],
      [11.52, -70.08],
      [11.52, -70.45],
    ],
  },
];

/**
 * Water-only maritime tracks (verified strictly over Lake Maracaibo, Canal de Navegación,
 * Gulf of Venezuela, Paraguaná terminals, and Caribbean Sea — zero land crossings).
 */
export const INITIAL_SIMULATED_SHIPS: AeroMarTrack[] = [
  {
    id: 'ship_paraguana_1',
    domain: 'maritimo',
    category: 'tanquero',
    source: 'simulado',
    callsign: 'B/T PARAGUANÁ I',
    registration: 'YV-TNK-104',
    identifier: '775001420',
    operator: 'PDV Marina',
    flag: 'Venezuela',
    modelName: 'Tanquero Aframax 105K DWT',
    modelKey: 'aframax_tanker',
    svgVariant: 'tanker',
    routeLabel: 'Amuay (CRP) ⇄ Golfo de Venezuela ⇄ Canal de Maracaibo',
    origin: 'Terminal Amuay (CRP)',
    destination: 'Bajo Grande / Lago de Maracaibo',
    lat: 11.42,
    lng: -70.92,
    headingDeg: 242,
    speedKts: 13,
    altitudeFt: 0,
    draftM: 12.4,
    lengthM: 244,
    tonnageOrMtow: '105,400 DWT',
    statusLabel: 'Navegando · Carga Crudo',
    trail: [
      { lat: 11.71, lng: -70.31 },
      { lat: 11.58, lng: -70.64 },
      { lat: 11.42, lng: -70.92 },
    ],
    waypoints: [
      { lat: 11.73, lng: -70.28 }, // Bahía de Amuay (agua)
      { lat: 11.62, lng: -70.56 }, // Golfo de Venezuela Este
      { lat: 11.38, lng: -71.02 }, // Golfo de Venezuela Centro
      { lat: 11.12, lng: -71.46 }, // Aproximación Barra de Maracaibo
      { lat: 10.97, lng: -71.56 }, // Barra / El Tablazo (agua)
      { lat: 10.74, lng: -71.58 }, // Canal de Navegación
      { lat: 10.48, lng: -71.57 }, // Estrecho del Lago
      { lat: 10.12, lng: -71.46 }, // Lago de Maracaibo Norte
      { lat: 9.72, lng: -71.32 },  // Lago de Maracaibo Centro
      { lat: 9.48, lng: -71.09 },  // Aproximación Puerto de La Ceiba (agua)
    ],
    waypointIdx: 2,
    segmentProgress: 0.25,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_laceiba_exp',
    domain: 'maritimo',
    category: 'carguero',
    source: 'simulado',
    callsign: 'M/V LA CEIBA EXPRESS',
    registration: 'YV-CRG-219',
    identifier: '775004812',
    operator: 'Naviera Bolivariana',
    flag: 'Venezuela',
    modelName: 'Carguero Multipropósito 14K DWT',
    modelKey: 'general_cargo',
    svgVariant: 'cargo',
    routeLabel: 'Puerto de La Ceiba ⇄ Lago de Maracaibo ⇄ Golfo',
    origin: 'Puerto de La Ceiba (Trujillo)',
    destination: 'Puerto Guaranao (Falcón)',
    lat: 9.86,
    lng: -71.36,
    headingDeg: 342,
    speedKts: 11,
    altitudeFt: 0,
    draftM: 7.8,
    lengthM: 138,
    tonnageOrMtow: '14,200 DWT',
    statusLabel: 'En Tránsito Lacustre',
    trail: [
      { lat: 9.49, lng: -71.09 },
      { lat: 9.68, lng: -71.26 },
      { lat: 9.86, lng: -71.36 },
    ],
    waypoints: [
      { lat: 9.48, lng: -71.09 },  // Puerto de La Ceiba (agua)
      { lat: 9.78, lng: -71.32 },  // Lago Centro-Sur
      { lat: 10.18, lng: -71.48 }, // Lago Norte
      { lat: 10.56, lng: -71.58 }, // Puente sobre el Lago (canal)
      { lat: 10.88, lng: -71.57 }, // Bahía El Tablazo
      { lat: 11.15, lng: -71.42 }, // Salida al Golfo de Venezuela
      { lat: 11.45, lng: -70.85 }, // Golfo de Venezuela
      { lat: 11.67, lng: -70.28 }, // Aproximación Guaranao
    ],
    waypointIdx: 1,
    segmentProgress: 0.25,
    geofenceIds: ['lago_maracaibo'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_cardon_5',
    domain: 'maritimo',
    category: 'tanquero',
    source: 'simulado',
    callsign: 'B/T CARDÓN V',
    registration: 'PA-VLCC-882',
    identifier: '352890114',
    operator: 'Caribe Energy Tankers',
    flag: 'Panamá',
    modelName: 'Tanquero Suezmax 150K DWT',
    modelKey: 'suezmax_tanker',
    svgVariant: 'tanker',
    routeLabel: 'Punta Cardón ⇄ Cabo San Román ⇄ Mar Caribe',
    origin: 'Refinería Cardón (CRP)',
    destination: 'Terminal Bullenbaai / Caribe',
    lat: 11.98,
    lng: -70.34,
    headingDeg: 18,
    speedKts: 14,
    altitudeFt: 0,
    draftM: 14.2,
    lengthM: 274,
    tonnageOrMtow: '152,000 DWT',
    statusLabel: 'Navegando · Mar Caribe',
    trail: [
      { lat: 11.63, lng: -70.29 },
      { lat: 11.81, lng: -70.36 },
      { lat: 11.98, lng: -70.34 },
    ],
    waypoints: [
      { lat: 11.63, lng: -70.29 }, // Punta Cardón (agua)
      { lat: 11.84, lng: -70.38 }, // Oeste de Paraguaná (agua)
      { lat: 12.18, lng: -70.26 }, // Noroeste Cabo San Román (agua)
      { lat: 12.34, lng: -69.92 }, // Norte Cabo San Román (agua)
      { lat: 12.38, lng: -69.42 }, // Canal de Aruba-Curaçao (agua)
      { lat: 12.22, lng: -68.92 }, // Mar Caribe Sur
    ],
    waypointIdx: 1,
    segmentProgress: 0.45,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_guaiqueri_po11',
    domain: 'maritimo',
    category: 'guardacostas',
    source: 'simulado',
    callsign: 'AB GUAIQUERÍ (PO-11)',
    registration: 'ARBV-PO11',
    identifier: '775000011',
    operator: 'Armada / Guardacostas ZODI Marítima',
    flag: 'Venezuela',
    modelName: 'Patrullero Oceánico Clase Avante 2200',
    modelKey: 'avante_patrol',
    svgVariant: 'patrol_ship',
    routeLabel: 'Patrullaje Soberanía · Golfo de Venezuela y Paraguaná',
    origin: 'Estación Principal Guardacostas Punto Fijo',
    destination: 'Patrullaje Golfo / Adícora',
    lat: 11.76,
    lng: -70.39,
    headingDeg: 295,
    speedKts: 19,
    altitudeFt: 0,
    draftM: 3.9,
    lengthM: 98.9,
    tonnageOrMtow: '2,450 t disp.',
    statusLabel: 'Patrullaje Activo · Vigilancia',
    trail: [
      { lat: 11.68, lng: -70.31 },
      { lat: 11.72, lng: -70.35 },
      { lat: 11.76, lng: -70.39 },
    ],
    waypoints: [
      { lat: 11.68, lng: -70.31 },
      { lat: 11.88, lng: -70.48 },
      { lat: 12.16, lng: -70.35 },
      { lat: 12.28, lng: -69.92 },
      { lat: 12.06, lng: -69.62 },
      { lat: 11.82, lng: -69.56 },
      { lat: 11.66, lng: -69.52 },
      { lat: 11.96, lng: -69.68 },
      { lat: 12.24, lng: -70.05 },
      { lat: 11.94, lng: -70.42 },
    ],
    waypointIdx: 0,
    segmentProgress: 0.4,
    geofenceIds: ['fir_maiquetia', 'corredor_crp'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_pg407_falcon',
    domain: 'maritimo',
    category: 'guardacostas',
    source: 'simulado',
    callsign: 'PG-407 FALCÓN',
    registration: 'GC-PG407',
    identifier: '775000407',
    operator: 'Guardacostas · Estación La Vela',
    flag: 'Venezuela',
    modelName: 'Patrullero Guardacostas Damen Stan 4207',
    modelKey: 'damen_patrol',
    svgVariant: 'patrol_ship',
    routeLabel: 'Litoral Oriental · La Vela ⇄ Cumarebo ⇄ Morrocoy',
    origin: 'Muelle La Vela de Coro',
    destination: 'Cayos de Morrocoy / Tucacas',
    lat: 11.58,
    lng: -69.22,
    headingDeg: 108,
    speedKts: 21,
    altitudeFt: 0,
    draftM: 2.5,
    lengthM: 42.8,
    tonnageOrMtow: '245 t disp.',
    statusLabel: 'Patrullaje Costero Falcón',
    trail: [
      { lat: 11.55, lng: -69.51 },
      { lat: 11.59, lng: -69.36 },
      { lat: 11.58, lng: -69.22 },
    ],
    waypoints: [
      { lat: 11.55, lng: -69.51 }, // Frente a La Vela (agua)
      { lat: 11.61, lng: -69.25 }, // Frente a Cumarebo (agua)
      { lat: 11.52, lng: -68.85 }, // Frente a Píritu / San Juan (agua)
      { lat: 11.24, lng: -68.42 }, // Frente a Chichiriviche (agua)
      { lat: 10.92, lng: -68.18 }, // Frente a Tucacas / Morrocoy (agua)
      { lat: 10.74, lng: -68.02 }, // Golfo Triste (agua)
    ],
    waypointIdx: 1,
    segmentProgress: 0.15,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_caribe_trader',
    domain: 'maritimo',
    category: 'carguero',
    source: 'simulado',
    callsign: 'M/V CARIBE TRADER',
    registration: 'AG-CNT-731',
    identifier: '305612900',
    operator: 'Antilles Container Line',
    flag: 'Antigua y Barbuda',
    modelName: 'Portacontenedores Feeder 1,700 TEU',
    modelKey: 'container_feeder',
    svgVariant: 'cargo',
    routeLabel: 'Mar Caribe ⇄ Costa Oriental Falcón ⇄ Puerto Cabello',
    origin: 'Willemstad (Curaçao)',
    destination: 'Puerto Cabello',
    lat: 11.46,
    lng: -68.46,
    headingDeg: 162,
    speedKts: 16,
    altitudeFt: 0,
    draftM: 9.2,
    lengthM: 172,
    tonnageOrMtow: '21,800 DWT',
    statusLabel: 'Tránsito Mercante · AIS Activo',
    trail: [
      { lat: 11.96, lng: -68.78 },
      { lat: 11.71, lng: -68.61 },
      { lat: 11.46, lng: -68.46 },
    ],
    waypoints: [
      { lat: 12.06, lng: -68.92 }, // Sur de Curaçao (agua)
      { lat: 11.65, lng: -68.58 }, // Mar Caribe Norte de Falcón
      { lat: 11.22, lng: -68.22 }, // Este de Chichiriviche (agua)
      { lat: 10.82, lng: -68.04 }, // Golfo Triste
      { lat: 10.56, lng: -67.98 }, // Aproximación Puerto Cabello (agua)
    ],
    waypointIdx: 1,
    segmentProgress: 0.45,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_remolcador_amuay',
    domain: 'maritimo',
    category: 'pesquero_remolcador',
    source: 'simulado',
    callsign: 'REM. AMUAY II',
    registration: 'YV-TUG-052',
    identifier: '775009120',
    operator: 'Servicios Portuarios Paraguaná',
    flag: 'Venezuela',
    modelName: 'Remolcador Azimutal ASD 3212',
    modelKey: 'asd_tugboat',
    svgVariant: 'tug_fishing',
    routeLabel: 'Maniobras CRP · Bahía de Amuay ⇄ Punta Cardón',
    origin: 'Bahía de Amuay',
    destination: 'Terminal Cardón',
    lat: 11.69,
    lng: -70.27,
    headingDeg: 192,
    speedKts: 9,
    altitudeFt: 0,
    draftM: 4.6,
    lengthM: 32,
    tonnageOrMtow: '80 t tiro bolardo',
    statusLabel: 'Asistencia Portuaria CRP',
    trail: [
      { lat: 11.75, lng: -70.26 },
      { lat: 11.72, lng: -70.27 },
      { lat: 11.69, lng: -70.27 },
    ],
    waypoints: [
      { lat: 11.75, lng: -70.26 },
      { lat: 11.69, lng: -70.28 },
      { lat: 11.62, lng: -70.27 },
      { lat: 11.65, lng: -70.33 },
      { lat: 11.73, lng: -70.32 },
    ],
    waypointIdx: 1,
    segmentProgress: 0.1,
    geofenceIds: ['fir_maiquetia', 'corredor_crp'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'ship_lago_sur_patrol',
    domain: 'maritimo',
    category: 'guardacostas',
    source: 'simulado',
    callsign: 'L/P LA CEIBA 02',
    registration: 'DVC-LC02',
    identifier: '775007702',
    operator: 'Vigilancia Costera · GNB Lacustre',
    flag: 'Venezuela',
    modelName: 'Lancha Patrullera Interceptor 1100',
    modelKey: 'interceptor_boat',
    svgVariant: 'patrol_ship',
    routeLabel: 'Patrullaje Lacustre · Puerto de La Ceiba ⇄ Bobures',
    origin: 'Puerto de La Ceiba',
    destination: 'Costa Oriental del Lago',
    lat: 9.52,
    lng: -71.18,
    headingDeg: 255,
    speedKts: 24,
    altitudeFt: 0,
    draftM: 1.2,
    lengthM: 14.5,
    tonnageOrMtow: '14 t disp.',
    statusLabel: 'Patrullaje Lacustre Activo',
    trail: [
      { lat: 9.48, lng: -71.10 },
      { lat: 9.50, lng: -71.14 },
      { lat: 9.52, lng: -71.18 },
    ],
    waypoints: [
      { lat: 9.48, lng: -71.09 },
      { lat: 9.56, lng: -71.24 },
      { lat: 9.76, lng: -71.36 },
      { lat: 9.64, lng: -71.48 },
      { lat: 9.36, lng: -71.38 },
      { lat: 9.38, lng: -71.18 },
    ],
    waypointIdx: 0,
    segmentProgress: 0.55,
    geofenceIds: ['lago_maracaibo'],
    lastUpdatedMs: Date.now(),
  },
];

export const INITIAL_SIMULATED_AIRCRAFT: AeroMarTrack[] = [
  {
    id: 'air_vcv304',
    domain: 'aereo',
    category: 'comercial',
    source: 'simulado',
    callsign: 'VCV304',
    registration: 'YV-2911',
    identifier: '0d8204',
    operator: 'Conviasa',
    flag: 'Venezuela',
    modelName: 'Embraer E190AR',
    modelKey: 'embraer_e190',
    svgVariant: 'airliner',
    routeLabel: 'SVMI (Maiquetía) → SVJC (Las Piedras / Punto Fijo)',
    origin: 'SVMI · Maiquetía',
    destination: 'SVJC · Las Piedras',
    lat: 11.24,
    lng: -68.92,
    headingDeg: 294,
    speedKts: 412,
    altitudeFt: 24000,
    verticalRateFpm: -600,
    lengthM: 36.2,
    tonnageOrMtow: '51,800 kg MTOW',
    squawk: '2412',
    statusLabel: 'En Descenso hacia Paraguaná',
    trail: [
      { lat: 10.88, lng: -67.85 },
      { lat: 11.06, lng: -68.42 },
      { lat: 11.24, lng: -68.92 },
    ],
    waypoints: [
      { lat: 10.60, lng: -66.99 }, // SVMI
      { lat: 10.95, lng: -68.05 },
      { lat: 11.38, lng: -69.25 },
      { lat: 11.78, lng: -70.15 }, // SVJC
    ],
    waypointIdx: 1,
    segmentProgress: 0.72,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_lrc218',
    domain: 'aereo',
    category: 'comercial',
    source: 'simulado',
    callsign: 'LRC218',
    registration: 'YV-2945',
    identifier: '0d8418',
    operator: 'Laser Airlines',
    flag: 'Venezuela',
    modelName: 'McDonnell Douglas MD-82',
    modelKey: 'md82',
    svgVariant: 'airliner',
    routeLabel: 'SVMC (Maracaibo) → SVMI (Maiquetía)',
    origin: 'SVMC · La Chinita',
    destination: 'SVMI · Maiquetía',
    lat: 10.82,
    lng: -70.48,
    headingDeg: 95,
    speedKts: 438,
    altitudeFt: 29000,
    verticalRateFpm: 0,
    lengthM: 45.1,
    tonnageOrMtow: '67,800 kg MTOW',
    squawk: '3104',
    statusLabel: 'Crucero FL290 · FIR Maiquetía',
    trail: [
      { lat: 10.65, lng: -71.42 },
      { lat: 10.74, lng: -70.95 },
      { lat: 10.82, lng: -70.48 },
    ],
    waypoints: [
      { lat: 10.56, lng: -71.72 }, // SVMC
      { lat: 10.86, lng: -70.10 }, // Sobre Falcón Occidental
      { lat: 10.82, lng: -68.60 }, // Sobre Falcón Oriental
      { lat: 10.60, lng: -66.99 }, // SVMI
    ],
    waypointIdx: 0,
    segmentProgress: 0.76,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_rut412',
    domain: 'aereo',
    category: 'comercial',
    source: 'simulado',
    callsign: 'RUT412',
    registration: 'YV-3063',
    identifier: '0d8712',
    operator: 'Rutaca Airlines',
    flag: 'Venezuela',
    modelName: 'Boeing 737-300',
    modelKey: 'boeing_737',
    svgVariant: 'airliner',
    routeLabel: 'SVCR (Coro) → SVMI (Maiquetía)',
    origin: 'SVCR · José L. Chirino',
    destination: 'SVMI · Maiquetía',
    lat: 11.28,
    lng: -69.25,
    headingDeg: 112,
    speedKts: 385,
    altitudeFt: 19500,
    verticalRateFpm: 1400,
    lengthM: 33.4,
    tonnageOrMtow: '62,820 kg MTOW',
    squawk: '1422',
    statusLabel: 'Ascenso FL195 · Salida Coro',
    trail: [
      { lat: 11.41, lng: -69.68 },
      { lat: 11.35, lng: -69.46 },
      { lat: 11.28, lng: -69.25 },
    ],
    waypoints: [
      { lat: 11.41, lng: -69.68 }, // SVCR Coro
      { lat: 11.15, lng: -68.65 },
      { lat: 10.85, lng: -67.75 },
      { lat: 10.60, lng: -66.99 }, // SVMI
    ],
    waypointIdx: 0,
    segmentProgress: 0.42,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_fanb014',
    domain: 'aereo',
    category: 'militar_osc',
    source: 'simulado',
    callsign: 'FANB-014',
    registration: 'AMB-0142',
    identifier: '0d9014',
    operator: 'Aviación Militar / Vigilancia Costera',
    flag: 'Venezuela',
    modelName: 'Beechcraft King Air 350 MPA',
    modelKey: 'king_air_350',
    svgVariant: 'turboprop',
    routeLabel: 'Reconocimiento Marítimo · Paraguaná ⇄ Golfo de Venezuela',
    origin: 'Base Aérea / SVJC',
    destination: 'Patrullaje Golfo / CRP',
    lat: 11.84,
    lng: -70.18,
    headingDeg: 325,
    speedKts: 245,
    altitudeFt: 8500,
    verticalRateFpm: 0,
    lengthM: 14.2,
    tonnageOrMtow: '6,804 kg MTOW',
    squawk: '4401',
    statusLabel: 'Vigilancia Aérea Costera',
    trail: [
      { lat: 11.55, lng: -69.88 },
      { lat: 11.70, lng: -70.03 },
      { lat: 11.84, lng: -70.18 },
    ],
    waypoints: [
      { lat: 11.42, lng: -69.68 },
      { lat: 11.78, lng: -70.15 },
      { lat: 12.12, lng: -70.25 },
      { lat: 11.85, lng: -70.75 },
      { lat: 11.32, lng: -70.95 },
      { lat: 11.20, lng: -70.25 },
    ],
    waypointIdx: 1,
    segmentProgress: 0.22,
    geofenceIds: ['fir_maiquetia', 'corredor_crp'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_gnb921',
    domain: 'aereo',
    category: 'militar_osc',
    source: 'simulado',
    callsign: 'GNB-921',
    registration: 'GNB-9921',
    identifier: '0d9921',
    operator: 'Comando Aéreo GNB · Apoyo SSC Falcón',
    flag: 'Venezuela',
    modelName: 'Bell 412EP Twin Huey',
    modelKey: 'bell_412',
    svgVariant: 'helicopter',
    routeLabel: 'Coro ⇄ Sierra de San Luis ⇄ Tucacas',
    origin: 'Helipuerto Coro',
    destination: 'Eje La Sierra / Costa Oriental',
    lat: 11.12,
    lng: -69.62,
    headingDeg: 158,
    speedKts: 118,
    altitudeFt: 3200,
    verticalRateFpm: 150,
    lengthM: 17.1,
    tonnageOrMtow: '5,398 kg MTOW',
    squawk: '1200',
    statusLabel: 'Patrullaje Helicóptero · Baja Cota',
    trail: [
      { lat: 11.38, lng: -69.68 },
      { lat: 11.25, lng: -69.65 },
      { lat: 11.12, lng: -69.62 },
    ],
    waypoints: [
      { lat: 11.40, lng: -69.67 },
      { lat: 11.08, lng: -69.62 },
      { lat: 10.84, lng: -69.42 },
      { lat: 10.82, lng: -68.42 },
      { lat: 11.22, lng: -68.85 },
      { lat: 11.45, lng: -69.32 },
    ],
    waypointIdx: 0,
    segmentProgress: 0.85,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_cmp712',
    domain: 'aereo',
    category: 'comercial',
    source: 'simulado',
    callsign: 'CMP712',
    registration: 'HP-1849CMP',
    identifier: '0c2072',
    operator: 'Copa Airlines',
    flag: 'Panamá',
    modelName: 'Boeing 737-800 NG',
    modelKey: 'boeing_737',
    svgVariant: 'airliner',
    routeLabel: 'MPTO (Panamá) → SVMI (Maiquetía)',
    origin: 'MPTO · Tocumen',
    destination: 'SVMI · Maiquetía',
    lat: 11.95,
    lng: -71.15,
    headingDeg: 108,
    speedKts: 458,
    altitudeFt: 35000,
    verticalRateFpm: 0,
    lengthM: 39.5,
    tonnageOrMtow: '79,010 kg MTOW',
    squawk: '5211',
    statusLabel: 'Sobrevolando FIR Maiquetía FL350',
    trail: [
      { lat: 12.18, lng: -71.85 },
      { lat: 12.06, lng: -71.50 },
      { lat: 11.95, lng: -71.15 },
    ],
    waypoints: [
      { lat: 12.25, lng: -72.10 },
      { lat: 11.75, lng: -70.35 },
      { lat: 11.20, lng: -68.60 },
      { lat: 10.60, lng: -66.99 },
    ],
    waypointIdx: 0,
    segmentProgress: 0.55,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
  {
    id: 'air_yv3188',
    domain: 'aereo',
    category: 'privado',
    source: 'simulado',
    callsign: 'YV3188',
    registration: 'YV-3188',
    identifier: '0d7388',
    operator: 'Aviación Ejecutiva Privada',
    flag: 'Venezuela',
    modelName: 'Cessna Citation CJ2+',
    modelKey: 'citation_jet',
    svgVariant: 'business_jet',
    routeLabel: 'SVJC (Las Piedras) → SVMC (Maracaibo)',
    origin: 'SVJC · Punto Fijo',
    destination: 'SVMC · Maracaibo',
    lat: 11.18,
    lng: -70.92,
    headingDeg: 232,
    speedKts: 342,
    altitudeFt: 22000,
    verticalRateFpm: -800,
    lengthM: 14.5,
    tonnageOrMtow: '5,670 kg MTOW',
    squawk: '2140',
    statusLabel: 'Aproximación a Maracaibo',
    trail: [
      { lat: 11.68, lng: -70.25 },
      { lat: 11.42, lng: -70.58 },
      { lat: 11.18, lng: -70.92 },
    ],
    waypoints: [
      { lat: 11.78, lng: -70.15 },
      { lat: 11.25, lng: -70.82 },
      { lat: 10.56, lng: -71.72 },
    ],
    waypointIdx: 1,
    segmentProgress: 0.12,
    geofenceIds: ['fir_maiquetia'],
    lastUpdatedMs: Date.now(),
  },
];

/**
 * Ray-casting point-in-polygon test for real-time geofence detection.
 */
export function isPointInPolygon(
  lat: number,
  lng: number,
  polygon: Array<[number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect =
      yi > lng !== yj > lng &&
      lat < ((xj - xi) * (lng - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function detectGeofencesForPoint(
  lat: number,
  lng: number,
  domain: AeroMarDomain
): string[] {
  const matched: string[] = [];
  for (const gf of AEROMAR_GEOFENCES) {
    if (gf.domainScope !== 'mixto' && gf.domainScope !== domain) {
      // Allow ships in FIR Maiquetía maritime boundary to still report if needed,
      // but keep Lago de Maracaibo strictly maritime and FIR Maiquetía for air/mixto
      if (gf.id === 'lago_maracaibo' && domain === 'aereo') continue;
    }
    if (isPointInPolygon(lat, lng, gf.polygon)) {
      matched.push(gf.id);
    }
  }
  return matched;
}

export function computeBearingDeg(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}

export function haversineNm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R_NM = 3440.065;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R_NM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Advances a simulated track smoothly at realistic speed along its waypoints.
 * - Closed patrol loops (patrol ships/helicopters) continue smoothly around their water/air circuit.
 * - Point-to-point flights/voyages travel steadily one-way from origin to destination and restart
 *   a new leg cleanly at origin (with a fresh trail) instead of making unnatural mid-air U-turns.
 */
export function advanceSimulatedTrack(
  track: AeroMarTrack,
  dtSec: number,
  speedMultiplier: 1 | 5 | 10
): AeroMarTrack {
  if (track.source !== 'simulado' || !track.waypoints || track.waypoints.length < 2) {
    return track;
  }

  const wps = track.waypoints;
  const isClosedCircuit =
    track.id === 'ship_guaiqueri_po11' ||
    track.id === 'ship_remolcador_amuay' ||
    track.id === 'ship_lago_sur_patrol' ||
    track.id === 'air_fanb014' ||
    track.id === 'air_gnb921';

  let wpIdx = Math.max(0, Math.min(wps.length - 1, track.waypointIdx ?? 0));
  let progress = Math.max(0, Math.min(1, track.segmentProgress ?? 0));
  let restartedLeg = false;

  // Realistic pace at 1x (1x = real airspeed, gentle 4x headway for ships), scaling smoothly with 5x/10x
  const visualBoost = track.domain === 'maritimo' ? 4 : 1.2;
  const distanceStepNm = (Math.max(8, track.speedKts) / 3600) * dtSec * speedMultiplier * visualBoost;

  let remainingNm = distanceStepNm;
  let guard = 0;

  while (remainingNm > 0 && guard < 8) {
    guard++;
    const nextIdx = isClosedCircuit ? (wpIdx + 1) % wps.length : wpIdx + 1;
    if (!isClosedCircuit && nextIdx >= wps.length) {
      // Completed point-to-point flight/voyage: begin next scheduled leg from origin cleanly
      wpIdx = 0;
      progress = 0;
      restartedLeg = true;
      break;
    }

    const fromWp = wps[wpIdx];
    const toWp = wps[nextIdx];
    const segDistNm = Math.max(0.2, haversineNm(fromWp.lat, fromWp.lng, toWp.lat, toWp.lng));
    const leftInSegNm = segDistNm * (1 - progress);

    if (remainingNm >= leftInSegNm) {
      remainingNm -= leftInSegNm;
      wpIdx = nextIdx;
      progress = 0;
    } else {
      progress += remainingNm / segDistNm;
      remainingNm = 0;
    }
  }

  if (!isClosedCircuit && wpIdx >= wps.length - 1) {
    wpIdx = 0;
    progress = 0;
    restartedLeg = true;
  }

  const fromWp = wps[wpIdx];
  const toWp = wps[isClosedCircuit ? (wpIdx + 1) % wps.length : Math.min(wps.length - 1, wpIdx + 1)];
  const nextLat = Number((fromWp.lat + (toWp.lat - fromWp.lat) * progress).toFixed(5));
  const nextLng = Number((fromWp.lng + (toWp.lng - fromWp.lng) * progress).toFixed(5));
  const nextHeading = computeBearingDeg(fromWp.lat, fromWp.lng, toWp.lat, toWp.lng);

  let nextTrail: Waypoint[];
  if (restartedLeg) {
    nextTrail = [{ lat: nextLat, lng: nextLng }];
  } else {
    const prevTrail = track.trail;
    const lastTrail = prevTrail[prevTrail.length - 1];
    const movedEnough =
      !lastTrail || Math.abs(lastTrail.lat - nextLat) + Math.abs(lastTrail.lng - nextLng) > 0.012;
    nextTrail = movedEnough
      ? [...prevTrail.slice(-26), { lat: nextLat, lng: nextLng }]
      : prevTrail;
  }

  const geofenceIds = detectGeofencesForPoint(nextLat, nextLng, track.domain);

  return {
    ...track,
    lat: nextLat,
    lng: nextLng,
    headingDeg: nextHeading,
    waypointIdx: wpIdx,
    segmentProgress: progress,
    trail: nextTrail,
    geofenceIds,
    lastUpdatedMs: Date.now(),
  };
}

/**
 * Real-time geodesic dead-reckoning for live ADS-B aircraft & moving AIS vessels between API polls
 * so airborne aircraft and underway ships glide continuously along their real heading and speed.
 */
export function extrapolateLiveTrack(track: AeroMarTrack, dtSec: number): AeroMarTrack {
  if (track.source === 'simulado') return track;
  if (track.domain === 'aereo' && (track.onGround || track.speedKts < 20)) {
    return track;
  }
  if (track.domain === 'maritimo' && track.speedKts < 2) {
    return track;
  }

  // Real physical displacement in nautical miles (1 deg lat ≈ 60 NM)
  const distNm = (track.speedKts / 3600) * dtSec;
  const hdgRad = (track.headingDeg * Math.PI) / 180;
  const latRad = (track.lat * Math.PI) / 180;

  const dLat = (distNm * Math.cos(hdgRad)) / 60;
  const cosLat = Math.max(0.2, Math.cos(latRad));
  const dLng = (distNm * Math.sin(hdgRad)) / (60 * cosLat);

  const nextLat = Number(Math.max(-85, Math.min(85, track.lat + dLat)).toFixed(5));
  const nextLng = Number(Math.max(-180, Math.min(180, track.lng + dLng)).toFixed(5));

  const prevTrail = track.trail;
  const lastTrail = prevTrail[prevTrail.length - 1];
  const movedEnough =
    !lastTrail || Math.abs(lastTrail.lat - nextLat) + Math.abs(lastTrail.lng - nextLng) > 0.015;
  const nextTrail = movedEnough
    ? [...prevTrail.slice(-29), { lat: nextLat, lng: nextLng }]
    : prevTrail;

  return {
    ...track,
    lat: nextLat,
    lng: nextLng,
    trail: nextTrail,
    geofenceIds: detectGeofencesForPoint(nextLat, nextLng, track.domain),
    lastUpdatedMs: Date.now(),
  };
}

/**
 * Merges freshly polled OpenSky ADS-B tracks with existing live tracks so flight trails
 * accumulate smoothly across refreshes instead of resetting on each poll.
 */
export function mergeLiveOpenSkyTracks(
  prevTracks: AeroMarTrack[],
  incomingTracks: AeroMarTrack[]
): AeroMarTrack[] {
  const prevById = new Map(prevTracks.map((t) => [t.id, t]));
  return incomingTracks.map((next) => {
    const prev = prevById.get(next.id);
    if (!prev) return next;
    const prevTrail = prev.trail;
    const last = prevTrail[prevTrail.length - 1];
    const moved =
      !last || Math.abs(last.lat - next.lat) + Math.abs(last.lng - next.lng) > 0.004;
    const mergedTrail = moved
      ? [...prevTrail.slice(-29), { lat: next.lat, lng: next.lng }]
      : prevTrail;
    return {
      ...next,
      trail: mergedTrail,
    };
  });
}
