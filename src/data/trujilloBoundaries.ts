import type { DestacamentoId } from '../types/operations';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface MunicipalityBoundary {
  id: string;
  nombre: string;
  capital: string;
  destacamento: DestacamentoId;
  fillColor: string;
  strokeColor: string;
  center: LatLngPoint;
  polygon: LatLngPoint[];
}

type CompactCoord = readonly [lat: number, lng: number];

function expandCoords(coords: readonly CompactCoord[]): LatLngPoint[] {
  return coords.map(([lat, lng]) => ({ lat, lng }));
}

/**
 * Perímetro geográfico oficial del Estado Falcón (incluyendo Península de Paraguaná,
 * Istmo de los Médanos, costa del Golfo de Venezuela, límites con Zulia, Lara, Yaracuy
 * y Carabobo, y litoral Caribe / Parque Nacional Morrocoy).
 */
const FALCON_STATE_COORDS: readonly CompactCoord[] = [
  // Extremo occidental límite Falcón–Zulia (Golfo de Venezuela / Mauroa)
  [11.02, -71.22],
  [11.08, -71.06],
  [11.16, -70.85],
  [11.24, -70.66],
  [11.30, -70.45],
  [11.34, -70.25],
  [11.42, -70.05],
  [11.45, -69.82],
  // Istmo de los Médanos (cara oeste) hacia Península de Paraguaná
  [11.61, -69.77],
  [11.64, -70.00],
  [11.64, -70.22],
  [11.71, -70.25],
  [11.83, -70.27],
  [11.98, -70.22],
  [12.14, -70.10],
  // Cabo San Román (extremo norte de Venezuela continental)
  [12.20, -70.00],
  [12.16, -69.85],
  [12.01, -69.78],
  [11.88, -69.77],
  [11.73, -69.74],
  // Istmo de los Médanos (cara este)
  [11.46, -69.72],
  // Costa Norte Central: La Vela, Cumarebo, Tocópero, Píritu, San Francisco
  [11.47, -69.56],
  [11.51, -69.36],
  [11.51, -69.23],
  [11.46, -69.03],
  [11.35, -68.82],
  [11.26, -68.62],
  // Costa Oriental: San Juan de los Cayos, Chichiriviche, Tucacas, Boca de Aroa
  [11.19, -68.40],
  [11.05, -68.31],
  [10.94, -68.25],
  [10.79, -68.31],
  [10.67, -68.28],
  // Límite Sur-Este (Carabobo / Yaracuy)
  [10.55, -68.42],
  [10.50, -68.64],
  [10.62, -68.79],
  [10.72, -68.92],
  [10.68, -69.12],
  // Límite Sur con Estado Lara (Sierra de Falcón — Unión, Federación, Democracia)
  [10.64, -69.32],
  [10.63, -69.55],
  [10.70, -69.78],
  [10.72, -70.02],
  [10.67, -70.25],
  [10.56, -70.50],
  [10.48, -70.75],
  // Límite Sur-Oeste con Zulia (Mauroa)
  [10.52, -71.06],
  [10.68, -71.22],
  [10.86, -71.26],
];

export const TRUJILLO_STATE_BOUNDARY: LatLngPoint[] = expandCoords(FALCON_STATE_COORDS);
export const FALCON_STATE_BOUNDARY: LatLngPoint[] = TRUJILLO_STATE_BOUNDARY;

/**
 * Límites político-administrativos de los 25 municipios del Estado Falcón
 * con vértices compartidos para evitar brechas o solapamientos visuales.
 */
const MUNICIPALITY_RAW_COORDS: Record<string, readonly CompactCoord[]> = {
  // === PENÍNSULA DE PARAGUANÁ ===
  falcon: [
    [11.61, -69.77],
    [11.64, -70.00],
    [11.78, -70.04],
    [11.88, -70.11],
    [11.98, -70.22],
    [12.14, -70.10],
    [12.20, -70.00],
    [12.16, -69.85],
    [12.01, -69.78],
    [11.88, -69.77],
    [11.73, -69.74],
    [11.61, -69.73],
  ],
  los_taques: [
    [11.75, -70.25],
    [11.83, -70.27],
    [11.98, -70.22],
    [11.88, -70.11],
    [11.78, -70.04],
    [11.74, -70.16],
  ],
  carirubana: [
    [11.64, -70.22],
    [11.71, -70.25],
    [11.75, -70.25],
    [11.74, -70.16],
    [11.78, -70.04],
    [11.64, -70.00],
  ],

  // === EJE CENTRAL ===
  miranda: [
    [11.42, -70.05],
    [11.45, -69.82],
    [11.61, -69.77],
    [11.61, -69.73],
    [11.46, -69.72],
    [11.46, -69.62],
    [11.24, -69.61],
    [11.20, -69.72],
    [11.18, -69.85],
    [11.18, -70.05],
  ],
  colina: [
    [11.46, -69.62],
    [11.47, -69.56],
    [11.49, -69.46],
    [11.25, -69.47],
    [11.24, -69.61],
  ],
  zamora: [
    [11.49, -69.46],
    [11.51, -69.36],
    [11.51, -69.29],
    [11.37, -69.29],
    [11.26, -69.31],
    [11.25, -69.47],
  ],
  tocopero: [
    [11.51, -69.29],
    [11.51, -69.23],
    [11.49, -69.18],
    [11.38, -69.20],
    [11.37, -69.29],
  ],
  piritu: [
    [11.49, -69.18],
    [11.46, -69.03],
    [11.38, -68.92],
    [11.22, -68.96],
    [11.26, -69.31],
    [11.37, -69.29],
    [11.38, -69.20],
  ],

  // === EJE OCCIDENTE ===
  urumaco: [
    [11.30, -70.45],
    [11.34, -70.25],
    [11.42, -70.05],
    [11.18, -70.05],
    [11.10, -70.25],
    [11.14, -70.42],
  ],
  buchivacoa: [
    [11.12, -70.95],
    [11.16, -70.85],
    [11.24, -70.66],
    [11.30, -70.45],
    [11.14, -70.42],
    [11.08, -70.56],
    [11.06, -70.86],
  ],
  dabajuro: [
    [11.06, -70.86],
    [11.08, -70.56],
    [11.14, -70.42],
    [10.88, -70.44],
    [10.86, -70.72],
    [10.92, -70.86],
  ],
  mauroa: [
    [11.02, -71.22],
    [11.08, -71.06],
    [11.12, -70.95],
    [11.06, -70.86],
    [10.92, -70.86],
    [10.86, -70.72],
    [10.88, -70.44],
    [10.56, -70.50],
    [10.48, -70.75],
    [10.52, -71.06],
    [10.68, -71.22],
    [10.86, -71.26],
  ],
  democracia: [
    [11.14, -70.42],
    [11.10, -70.25],
    [11.18, -70.05],
    [11.18, -69.85],
    [10.93, -69.85],
    [10.70, -69.78],
    [10.72, -70.02],
    [10.67, -70.25],
    [10.56, -70.50],
    [10.88, -70.44],
  ],

  // === EJE SIERRA ===
  sucre: [
    [11.18, -69.85],
    [11.20, -69.72],
    [10.95, -69.72],
    [10.93, -69.85],
  ],
  bolivar: [
    [11.20, -69.72],
    [11.24, -69.61],
    [10.98, -69.60],
    [10.95, -69.72],
  ],
  petit: [
    [11.24, -69.61],
    [11.25, -69.47],
    [11.26, -69.31],
    [11.02, -69.28],
    [10.98, -69.60],
  ],
  federacion: [
    [10.93, -69.85],
    [10.95, -69.72],
    [10.98, -69.60],
    [11.02, -69.28],
    [10.94, -69.28],
    [10.64, -69.32],
    [10.63, -69.55],
    [10.70, -69.78],
  ],
  union: [
    [11.02, -69.28],
    [11.00, -68.96],
    [10.72, -68.92],
    [10.68, -69.12],
    [10.64, -69.32],
    [10.94, -69.28],
  ],
  jacura: [
    [11.26, -69.31],
    [11.22, -68.96],
    [11.08, -68.78],
    [11.00, -68.62],
    [10.78, -68.68],
    [10.72, -68.92],
    [11.00, -68.96],
    [11.02, -69.28],
  ],

  // === EJE COSTA ORIENTAL ===
  san_francisco: [
    [11.38, -68.92],
    [11.35, -68.82],
    [11.26, -68.62],
    [11.08, -68.60],
    [11.08, -68.78],
    [11.22, -68.96],
  ],
  acosta: [
    [11.26, -68.62],
    [11.19, -68.40],
    [11.05, -68.31],
    [11.05, -68.60],
    [11.08, -68.60],
  ],
  cacique_manaure: [
    [11.08, -68.78],
    [11.08, -68.60],
    [11.05, -68.60],
    [11.05, -68.42],
    [10.86, -68.42],
    [10.84, -68.65],
    [11.00, -68.62],
  ],
  monsenor_iturriza: [
    [11.05, -68.42],
    [11.05, -68.31],
    [10.94, -68.25],
    [10.86, -68.28],
    [10.86, -68.42],
  ],
  jose_laurencio_silva: [
    [10.86, -68.42],
    [10.86, -68.28],
    [10.79, -68.31],
    [10.67, -68.28],
    [10.55, -68.42],
    [10.68, -68.52],
    [10.84, -68.52],
  ],
  palmasola: [
    [10.84, -68.65],
    [10.84, -68.52],
    [10.68, -68.52],
    [10.55, -68.42],
    [10.50, -68.64],
    [10.62, -68.79],
    [10.72, -68.92],
    [10.78, -68.68],
  ],
};

export const TRUJILLO_MUNICIPALITY_BOUNDARIES: MunicipalityBoundary[] = [
  // === REGIÓN PARAGUANÁ ===
  {
    id: 'falcon',
    nombre: 'Falcón',
    capital: 'Pueblo Nuevo',
    destacamento: 'REG-PARAGUANA',
    fillColor: '#0284C7',
    strokeColor: '#38BDF8',
    center: { lat: 11.96, lng: -69.92 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.falcon),
  },
  {
    id: 'los_taques',
    nombre: 'Los Taques',
    capital: 'Santa Cruz de Los Taques',
    destacamento: 'REG-PARAGUANA',
    fillColor: '#0EA5E9',
    strokeColor: '#7DD3FC',
    center: { lat: 11.82, lng: -70.18 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.los_taques),
  },
  {
    id: 'carirubana',
    nombre: 'Carirubana',
    capital: 'Punto Fijo',
    destacamento: 'REG-PARAGUANA',
    fillColor: '#2563EB',
    strokeColor: '#60A5FA',
    center: { lat: 11.695, lng: -70.15 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.carirubana),
  },

  // === REGIÓN CENTRAL ===
  {
    id: 'miranda',
    nombre: 'Miranda',
    capital: 'Santa Ana de Coro',
    destacamento: 'REG-CENTRAL',
    fillColor: '#10B981',
    strokeColor: '#34D399',
    center: { lat: 11.34, lng: -69.80 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.miranda),
  },
  {
    id: 'colina',
    nombre: 'Colina',
    capital: 'La Vela de Coro',
    destacamento: 'REG-CENTRAL',
    fillColor: '#059669',
    strokeColor: '#34D399',
    center: { lat: 11.37, lng: -69.54 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.colina),
  },
  {
    id: 'zamora',
    nombre: 'Zamora',
    capital: 'Puerto Cumarebo',
    destacamento: 'REG-CENTRAL',
    fillColor: '#16A34A',
    strokeColor: '#4ADE80',
    center: { lat: 11.39, lng: -69.38 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.zamora),
  },

  // === REGIÓN SIERRA ===
  {
    id: 'tocopero',
    nombre: 'Tocópero',
    capital: 'Tocópero',
    destacamento: 'REG-SIERRA',
    fillColor: '#84CC16',
    strokeColor: '#A3E635',
    center: { lat: 11.45, lng: -69.24 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.tocopero),
  },
  {
    id: 'piritu',
    nombre: 'Píritu',
    capital: 'Píritu',
    destacamento: 'REG-SIERRA',
    fillColor: '#65A30D',
    strokeColor: '#BEF264',
    center: { lat: 11.35, lng: -69.11 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.piritu),
  },
  {
    id: 'sucre',
    nombre: 'Sucre',
    capital: 'La Cruz de Taratara',
    destacamento: 'REG-SIERRA',
    fillColor: '#D97706',
    strokeColor: '#FBBF24',
    center: { lat: 11.06, lng: -69.78 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.sucre),
  },
  {
    id: 'bolivar',
    nombre: 'Bolívar',
    capital: 'San Luis',
    destacamento: 'REG-SIERRA',
    fillColor: '#EA580C',
    strokeColor: '#FB923C',
    center: { lat: 11.10, lng: -69.66 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.bolivar),
  },
  {
    id: 'petit',
    nombre: 'Petit',
    capital: 'Cabure',
    destacamento: 'REG-SIERRA',
    fillColor: '#F59E0B',
    strokeColor: '#FCD34D',
    center: { lat: 11.13, lng: -69.46 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.petit),
  },
  {
    id: 'federacion',
    nombre: 'Federación',
    capital: 'Churuguara',
    destacamento: 'REG-SIERRA',
    fillColor: '#B45309',
    strokeColor: '#F59E0B',
    center: { lat: 10.82, lng: -69.54 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.federacion),
  },
  {
    id: 'union',
    nombre: 'Unión',
    capital: 'Santa Cruz de Bucaral',
    destacamento: 'REG-SIERRA',
    fillColor: '#EAB308',
    strokeColor: '#FDE047',
    center: { lat: 10.84, lng: -69.14 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.union),
  },
  {
    id: 'jacura',
    nombre: 'Jacura',
    capital: 'Jacura',
    destacamento: 'REG-SIERRA',
    fillColor: '#CA8A04',
    strokeColor: '#FACC15',
    center: { lat: 11.02, lng: -68.92 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.jacura),
  },

  // === REGIÓN COSTA ORIENTAL ===
  {
    id: 'san_francisco',
    nombre: 'San Francisco',
    capital: 'Mirimire',
    destacamento: 'REG-COSTA',
    fillColor: '#0D9488',
    strokeColor: '#2DD4BF',
    center: { lat: 11.21, lng: -68.76 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.san_francisco),
  },
  {
    id: 'acosta',
    nombre: 'Acosta',
    capital: 'San Juan de los Cayos',
    destacamento: 'REG-COSTA',
    fillColor: '#0891B2',
    strokeColor: '#22D3EE',
    center: { lat: 11.14, lng: -68.47 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.acosta),
  },
  {
    id: 'cacique_manaure',
    nombre: 'Cacique Manaure',
    capital: 'Yaracal',
    destacamento: 'REG-COSTA',
    fillColor: '#14B8A6',
    strokeColor: '#5EEAD4',
    center: { lat: 10.96, lng: -68.53 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.cacique_manaure),
  },
  {
    id: 'monsenor_iturriza',
    nombre: 'Monseñor Iturriza',
    capital: 'Chichiriviche',
    destacamento: 'REG-COSTA',
    fillColor: '#06B6D4',
    strokeColor: '#67E8F9',
    center: { lat: 10.95, lng: -68.33 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.monsenor_iturriza),
  },
  {
    id: 'jose_laurencio_silva',
    nombre: 'José Laurencio Silva',
    capital: 'Tucacas',
    destacamento: 'REG-COSTA',
    fillColor: '#0369A1',
    strokeColor: '#38BDF8',
    center: { lat: 10.75, lng: -68.38 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.jose_laurencio_silva),
  },
  {
    id: 'palmasola',
    nombre: 'Palmasola',
    capital: 'Palmasola',
    destacamento: 'REG-COSTA',
    fillColor: '#0F766E',
    strokeColor: '#2DD4BF',
    center: { lat: 10.68, lng: -68.64 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.palmasola),
  },

  // === REGIÓN OCCIDENTE ===
  {
    id: 'urumaco',
    nombre: 'Urumaco',
    capital: 'Urumaco',
    destacamento: 'REG-OCCIDENTE',
    fillColor: '#8B5CF6',
    strokeColor: '#A78BFA',
    center: { lat: 11.24, lng: -70.24 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.urumaco),
  },
  {
    id: 'buchivacoa',
    nombre: 'Buchivacoa',
    capital: 'Capatárida',
    destacamento: 'REG-OCCIDENTE',
    fillColor: '#7C3AED',
    strokeColor: '#C4B5FD',
    center: { lat: 11.17, lng: -70.66 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.buchivacoa),
  },
  {
    id: 'dabajuro',
    nombre: 'Dabajuro',
    capital: 'Dabajuro',
    destacamento: 'REG-OCCIDENTE',
    fillColor: '#A855F7',
    strokeColor: '#D8B4FE',
    center: { lat: 11.00, lng: -70.65 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.dabajuro),
  },
  {
    id: 'mauroa',
    nombre: 'Mauroa',
    capital: 'Mene de Mauroa',
    destacamento: 'REG-OCCIDENTE',
    fillColor: '#9333EA',
    strokeColor: '#C084FC',
    center: { lat: 10.76, lng: -70.92 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.mauroa),
  },
  {
    id: 'democracia',
    nombre: 'Democracia',
    capital: 'Pedregal',
    destacamento: 'REG-OCCIDENTE',
    fillColor: '#6366F1',
    strokeColor: '#818CF8',
    center: { lat: 10.94, lng: -70.14 },
    polygon: expandCoords(MUNICIPALITY_RAW_COORDS.democracia),
  },
];

export const FALCON_MUNICIPALITY_BOUNDARIES = TRUJILLO_MUNICIPALITY_BOUNDARIES;
