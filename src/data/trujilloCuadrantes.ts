import type { OperationMode, ZoneUnit } from '../types/operations';

export type CuadranteType = 'rural' | 'urbano' | 'vial' | 'lacustre';

export interface CuadrantePaz {
  id?: string;
  ownerId?: string;
  codigo: string;
  nombre: string;
  tipo: CuadranteType;
  municipio: string;
  sectores: string;
  organismo: string;
  telefonoVen911: string;
  modalidad: OperationMode;
  lat: number;
  lng: number;
  radioKm: number;
  activa?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CuadrantePazFormPayload = Omit<
  CuadrantePaz,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

export const CUADRANTE_TYPE_LABELS: Record<CuadranteType, string> = {
  rural: 'Rural',
  urbano: 'Urbano',
  vial: 'Seguridad Vial',
  lacustre: 'Marítimo / Costero',
};

export const CUADRANTE_TYPE_STYLES: Record<
  CuadranteType,
  {
    stroke: string;
    fill: string;
    markerBg: string;
    badge: string;
    text: string;
  }
> = {
  rural: {
    stroke: '#14B8A6',
    fill: '#0D9488',
    markerBg: 'bg-teal-950/90 border-teal-400/80 text-teal-100',
    badge: 'bg-teal-950/90 border-teal-500/60 text-teal-200',
    text: 'text-teal-300',
  },
  urbano: {
    stroke: '#818CF8',
    fill: '#6366F1',
    markerBg: 'bg-indigo-950/90 border-indigo-400/80 text-indigo-100',
    badge: 'bg-indigo-950/90 border-indigo-500/60 text-indigo-200',
    text: 'text-indigo-300',
  },
  vial: {
    stroke: '#38BDF8',
    fill: '#0284C7',
    markerBg: 'bg-sky-950/90 border-sky-400/85 text-sky-100',
    badge: 'bg-sky-950/90 border-sky-500/60 text-sky-200',
    text: 'text-sky-300',
  },
  lacustre: {
    stroke: '#22D3EE',
    fill: '#0891B2',
    markerBg: 'bg-cyan-950/90 border-cyan-300/85 text-cyan-100',
    badge: 'bg-cyan-950/90 border-cyan-500/60 text-cyan-200',
    text: 'text-cyan-300',
  },
};

/**
 * Red operativa de Cuadrantes de Paz del Estado Falcón (GMCP / SSC Falcón / VEN-911),
 * cubriendo los 25 municipios, corredores viales Troncal 003 y Troncal 004, y cuadrantes
 * marítimos/costeros de Paraguaná, La Vela y Parque Nacional Morrocoy.
 */
export const TRUJILLO_CUADRANTES_PAZ: CuadrantePaz[] = [
  // === EJE CENTRAL: MIRANDA (CORO), COLINA (LA VELA), ZAMORA (CUMAREBO) ===
  {
    codigo: 'CUPAZ-MIR-01',
    nombre: 'Cuadrante Urbano 01 — Coro Centro / Casco Histórico',
    tipo: 'urbano',
    municipio: 'Miranda',
    sectores: 'San Gabriel, Zona Colonial, Av. Manaure, Plaza Bolívar, Mercado Municipal',
    organismo: 'Polifalcón CCP-01 / Polimiranda',
    telefonoVen911: '+58 416-6681001',
    modalidad: 'terrestre',
    lat: 11.4045,
    lng: -69.6734,
    radioKm: 4.5,
  },
  {
    codigo: 'CUPAZ-MIR-02',
    nombre: 'Cuadrante Urbano 02 — Coro Oeste / Cruz Verde / Las Velitas',
    tipo: 'urbano',
    municipio: 'Miranda',
    sectores: 'San Antonio, Urb. Cruz Verde, Las Velitas, Independencia, Aeropuerto Coro',
    organismo: 'Polifalcón CCP-01 / PNB',
    telefonoVen911: '+58 416-6681002',
    modalidad: 'terrestre',
    lat: 11.3945,
    lng: -69.6985,
    radioKm: 5,
  },
  {
    codigo: 'CUPAZ-MIR-03',
    nombre: 'Cuadrante Urbano 03 — Coro Este / Los Médanos / Santa Ana',
    tipo: 'urbano',
    municipio: 'Miranda',
    sectores: 'Santa Ana, Urb. Los Médanos, Bobare, Av. Independencia, Terminal Coro',
    organismo: 'Polifalcón CCP-01 / GNB CZ-13',
    telefonoVen911: '+58 416-6681003',
    modalidad: 'terrestre',
    lat: 11.4215,
    lng: -69.6540,
    radioKm: 5,
  },
  {
    codigo: 'CUPAZ-MIR-04',
    nombre: 'Cuadrante Rural 04 — Sabaneta / Mitare / Río Seco',
    tipo: 'rural',
    municipio: 'Miranda',
    sectores: 'Sabaneta, Mitare, Río Seco, Guzmán Guillermo, Corredor Oeste Miranda',
    organismo: 'Polifalcón Rural / GNB',
    telefonoVen911: '+58 416-6681004',
    modalidad: 'terrestre',
    lat: 11.3480,
    lng: -69.9650,
    radioKm: 10,
  },
  {
    codigo: 'CUPAZ-COL-01',
    nombre: 'Cuadrante 01 — La Vela de Coro / Muaco / Taratara',
    tipo: 'urbano',
    municipio: 'Colina',
    sectores: 'La Vela de Coro, Puerto Muaco, Las Calderas, Guaibacoa, Acurigua',
    organismo: 'Polifalcón Colina / PNB',
    telefonoVen911: '+58 416-6681010',
    modalidad: 'terrestre',
    lat: 11.4562,
    lng: -69.5665,
    radioKm: 6,
  },
  {
    codigo: 'CUPAZ-ZAM-01',
    nombre: 'Cuadrante 01 — Puerto Cumarebo / La Ciénaga',
    tipo: 'urbano',
    municipio: 'Zamora',
    sectores: 'Puerto Cumarebo, Pueblo Cumarebo, La Ciénaga, La Soledad, Playa Cumarebo',
    organismo: 'Polifalcón Zamora / GNB',
    telefonoVen911: '+58 416-6681015',
    modalidad: 'terrestre',
    lat: 11.4895,
    lng: -69.3522,
    radioKm: 6.5,
  },

  // === REGIÓN PARAGUANÁ: CARIRUBANA, LOS TAQUES, FALCÓN ===
  {
    codigo: 'CUPAZ-CAR-01',
    nombre: 'Cuadrante Urbano 01 — Punto Fijo Centro / Caja de Agua',
    tipo: 'urbano',
    municipio: 'Carirubana',
    sectores: 'Casco Central Punto Fijo, Av. Bolívar, Caja de Agua, Banco Obrero, Terminal',
    organismo: 'Polifalcón CCP-02 / Policarirubana',
    telefonoVen911: '+58 416-6692001',
    modalidad: 'terrestre',
    lat: 11.6956,
    lng: -70.1996,
    radioKm: 4.5,
  },
  {
    codigo: 'CUPAZ-CAR-02',
    nombre: 'Cuadrante Urbano 02 — Punta Cardón / Comunidad Cardón / Zarabón',
    tipo: 'urbano',
    municipio: 'Carirubana',
    sectores: 'Punta Cardón, Comunidad Cardón, Maraven, Zarabón, Puerta Maraven',
    organismo: 'Polifalcón CCP-02 / PNB',
    telefonoVen911: '+58 416-6692002',
    modalidad: 'terrestre',
    lat: 11.6588,
    lng: -70.2140,
    radioKm: 5.5,
  },
  {
    codigo: 'CUPAZ-CAR-03',
    nombre: 'Cuadrante Urbano 03 — Las Piedras / Carirubana / Antiguo Aeropuerto',
    tipo: 'urbano',
    municipio: 'Carirubana',
    sectores: 'Carirubana, Las Piedras, Antiguo Aeropuerto, Bicentenario, Zona Franca',
    organismo: 'Policarirubana / Polifalcón',
    telefonoVen911: '+58 416-6692003',
    modalidad: 'terrestre',
    lat: 11.7165,
    lng: -70.2125,
    radioKm: 5,
  },
  {
    codigo: 'CUPAZ-MAR-01',
    nombre: 'Cuadrante Marítimo 01 — Guaranao / Bahía de Amuay / Las Piedras',
    tipo: 'lacustre',
    municipio: 'Carirubana',
    sectores: 'Puerto Internacional de Guaranao, Muelle Pesquero Las Piedras, Bahía de Amuay',
    organismo: 'Guardacostas Punto Fijo / Polifalcón',
    telefonoVen911: '+58 416-6692009',
    modalidad: 'lacustre',
    lat: 11.6712,
    lng: -70.2280,
    radioKm: 9,
  },
  {
    codigo: 'CUPAZ-TAQ-01',
    nombre: 'Cuadrante 01 — Judibana / Santa Cruz de Los Taques / Villa Marina',
    tipo: 'urbano',
    municipio: 'Los Taques',
    sectores: 'Judibana, Los Taques, Villa Marina, El Oasis, Complejo Refinador Amuay',
    organismo: 'Polifalcón Los Taques / PNB',
    telefonoVen911: '+58 416-6692012',
    modalidad: 'terrestre',
    lat: 11.7785,
    lng: -70.2180,
    radioKm: 7,
  },
  {
    codigo: 'CUPAZ-FAL-01',
    nombre: 'Cuadrante 01 — Pueblo Nuevo / Moruy / Jadacaquiva',
    tipo: 'rural',
    municipio: 'Falcón',
    sectores: 'Pueblo Nuevo, Moruy, Jadacaquiva, Buena Vista, Baraived, Cerro Santa Ana',
    organismo: 'Polifalcón Falcón / GNB',
    telefonoVen911: '+58 416-6692018',
    modalidad: 'terrestre',
    lat: 11.9585,
    lng: -69.9182,
    radioKm: 9,
  },
  {
    codigo: 'CUPAZ-MAR-02',
    nombre: 'Cuadrante Marítimo 02 — Adícora / El Supí / Cabo San Román',
    tipo: 'lacustre',
    municipio: 'Falcón',
    sectores: 'Playa Adícora, Buchuaco, El Supí, Tiraya, Cabo San Román (Costa Norte)',
    organismo: 'Guardacostas / Polifalcón Falcón',
    telefonoVen911: '+58 416-6692020',
    modalidad: 'lacustre',
    lat: 11.9850,
    lng: -69.8120,
    radioKm: 11,
  },

  // === CORREDORES VIALES ESTRATÉGICOS (TRONCAL 003 Y TRONCAL 004) ===
  {
    codigo: 'CUPAZ-VIAL-01',
    nombre: 'Cuadrante Vial 01 — Istmo de los Médanos (Coro – Tacuato – Punto Fijo)',
    tipo: 'vial',
    municipio: 'Miranda',
    sectores: 'Troncal 004 Coro–Punto Fijo, Istmo de los Médanos, Tacuato, Peaje Los Médanos',
    organismo: 'Patrullaje Vial Polifalcón / PNB Tránsito',
    telefonoVen911: '+58 416-6689001',
    modalidad: 'terrestre',
    lat: 11.5720,
    lng: -69.7540,
    radioKm: 10,
  },
  {
    codigo: 'CUPAZ-VIAL-02',
    nombre: 'Cuadrante Vial 02 — Troncal 003 Morón–Coro (Yaracal – Mirimire – Píritu)',
    tipo: 'vial',
    municipio: 'Píritu',
    sectores: 'Carretera Morón–Coro tramo Yaracal–Mirimire–Píritu–Tocópero',
    organismo: 'Patrullaje Vial Polifalcón / GNB Vial',
    telefonoVen911: '+58 416-6689002',
    modalidad: 'terrestre',
    lat: 11.2450,
    lng: -68.8420,
    radioKm: 12,
  },
  {
    codigo: 'CUPAZ-VIAL-03',
    nombre: 'Cuadrante Vial 03 — Troncal 003 Falcón–Zulia (Urumaco – Dabajuro – Mauroa)',
    tipo: 'vial',
    municipio: 'Dabajuro',
    sectores: 'Carretera Falcón–Zulia tramo Urumaco–Capatárida–Dabajuro–Mene de Mauroa',
    organismo: 'Patrullaje Vial Polifalcón / PNB Tránsito',
    telefonoVen911: '+58 416-6689003',
    modalidad: 'terrestre',
    lat: 11.0235,
    lng: -70.6762,
    radioKm: 12,
  },
  {
    codigo: 'CUPAZ-VIAL-04',
    nombre: 'Cuadrante Vial 04 — Troncal 004 Coro–Churuguara (Sierra de Falcón)',
    tipo: 'vial',
    municipio: 'Bolívar',
    sectores: 'Carretera Coro–San Luis–Churuguara–Límite Estado Lara',
    organismo: 'Patrullaje Vial Polifalcón / Protección Civil',
    telefonoVen911: '+58 416-6689004',
    modalidad: 'terrestre',
    lat: 10.9750,
    lng: -69.6220,
    radioKm: 11,
  },

  // === REGIÓN COSTA ORIENTAL: SILVA, ITURRIZA, ACOSTA, MANAURE, SAN FRANCISCO, PALMASOLA ===
  {
    codigo: 'CUPAZ-SIL-01',
    nombre: 'Cuadrante Urbano 01 — Tucacas / Boca de Aroa',
    tipo: 'urbano',
    municipio: 'José Laurencio Silva',
    sectores: 'Casco Central Tucacas, Av. Libertador, Boca de Aroa, Sector El Tuque',
    organismo: 'Polifalcón CCP-03 / PNB Silva',
    telefonoVen911: '+58 416-6593001',
    modalidad: 'terrestre',
    lat: 10.7905,
    lng: -68.3256,
    radioKm: 6,
  },
  {
    codigo: 'CUPAZ-MAR-03',
    nombre: 'Cuadrante Marítimo 03 — Parque Nacional Morrocoy / Cayos Tucacas–Chichiriviche',
    tipo: 'lacustre',
    municipio: 'Monseñor Iturriza',
    sectores: 'Chichiriviche, Cayo Sombrero, Cayo Sal, Punta Brava, Embarcaderos Morrocoy',
    organismo: 'Guardacostas / Polifalcón Turística',
    telefonoVen911: '+58 416-6593005',
    modalidad: 'lacustre',
    lat: 10.8920,
    lng: -68.2680,
    radioKm: 10,
  },
  {
    codigo: 'CUPAZ-ITU-01',
    nombre: 'Cuadrante 01 — Chichiriviche / Tocuyo de la Costa',
    tipo: 'urbano',
    municipio: 'Monseñor Iturriza',
    sectores: 'Chichiriviche, Boca de Tocuyo, Tocuyo de la Costa, Cuare',
    organismo: 'Polifalcón Iturriza / PNB',
    telefonoVen911: '+58 416-6593008',
    modalidad: 'terrestre',
    lat: 10.9450,
    lng: -68.3180,
    radioKm: 6.5,
  },
  {
    codigo: 'CUPAZ-ACO-01',
    nombre: 'Cuadrante 01 — San Juan de los Cayos / Capadare',
    tipo: 'rural',
    municipio: 'Acosta',
    sectores: 'San Juan de los Cayos, Capadare, La Pastora, Boca del Mangle',
    organismo: 'Polifalcón Acosta / GNB',
    telefonoVen911: '+58 416-6593012',
    modalidad: 'terrestre',
    lat: 11.1748,
    lng: -68.4142,
    radioKm: 8,
  },
  {
    codigo: 'CUPAZ-CMN-01',
    nombre: 'Cuadrante Rural 01 — Yaracal (Cacique Manaure)',
    tipo: 'rural',
    municipio: 'Cacique Manaure',
    sectores: 'Yaracal, Araurima Este, Sector Ganadero Cacique Manaure',
    organismo: 'Polifalcón Costa Oriental / GNB Rural',
    telefonoVen911: '+58 416-6593015',
    modalidad: 'terrestre',
    lat: 10.9782,
    lng: -68.4362,
    radioKm: 7.5,
  },
  {
    codigo: 'CUPAZ-SFR-01',
    nombre: 'Cuadrante Rural 01 — Mirimire (San Francisco)',
    tipo: 'rural',
    municipio: 'San Francisco',
    sectores: 'Mirimire, San Lorenzo, El Cruce de Mirimire, Zona Agropecuaria',
    organismo: 'Polifalcón Costa Oriental',
    telefonoVen911: '+58 416-6593018',
    modalidad: 'terrestre',
    lat: 11.1632,
    lng: -68.7275,
    radioKm: 8,
  },
  {
    codigo: 'CUPAZ-PAL-01',
    nombre: 'Cuadrante Rural 01 — Palmasola (Eje Sur-Oriental)',
    tipo: 'rural',
    municipio: 'Palmasola',
    sectores: 'Palmasola, Km 26, Eje Ganadero Límite con Yaracuy',
    organismo: 'Polifalcón / GNB Rural',
    telefonoVen911: '+58 416-6593022',
    modalidad: 'terrestre',
    lat: 10.6052,
    lng: -68.5548,
    radioKm: 8.5,
  },

  // === REGIÓN SIERRA: FEDERACIÓN, BOLÍVAR, PETIT, SUCRE, UNIÓN, JACURA, PÍRITU, TOCÓPERO ===
  {
    codigo: 'CUPAZ-FED-01',
    nombre: 'Cuadrante 01 — Churuguara / Mapararí (Federación)',
    tipo: 'urbano',
    municipio: 'Federación',
    sectores: 'Churuguara, Mapararí, Agua Larga, El Paují, Independencia',
    organismo: 'Polifalcón CCP-04 / CICPC Churuguara',
    telefonoVen911: '+58 416-6684001',
    modalidad: 'terrestre',
    lat: 10.8165,
    lng: -69.5382,
    radioKm: 8.5,
  },
  {
    codigo: 'CUPAZ-BOL-01',
    nombre: 'Cuadrante Rural 01 — San Luis / Aracua (Bolívar)',
    tipo: 'rural',
    municipio: 'Bolívar',
    sectores: 'San Luis, Aracua, La Peña, Sierra de San Luis',
    organismo: 'Polifalcón Sierra',
    telefonoVen911: '+58 416-6684005',
    modalidad: 'terrestre',
    lat: 11.1152,
    lng: -69.6962,
    radioKm: 7,
  },
  {
    codigo: 'CUPAZ-PET-01',
    nombre: 'Cuadrante Rural 01 — Cabure / Curimagua (Petit)',
    tipo: 'rural',
    municipio: 'Petit',
    sectores: 'Cabure, Curimagua, Pueblo Nuevo de la Sierra, Parque Nacional Juan Crisóstomo Falcón',
    organismo: 'Polifalcón Sierra / Inparques',
    telefonoVen911: '+58 416-6684008',
    modalidad: 'terrestre',
    lat: 11.1485,
    lng: -69.6122,
    radioKm: 7.5,
  },
  {
    codigo: 'CUPAZ-SUC-01',
    nombre: 'Cuadrante Rural 01 — La Cruz de Taratara / Pecaya (Sucre)',
    tipo: 'rural',
    municipio: 'Sucre',
    sectores: 'La Cruz de Taratara, Pecaya, Corredor Agrícola Sucre',
    organismo: 'Polifalcón Sierra',
    telefonoVen911: '+58 416-6684011',
    modalidad: 'terrestre',
    lat: 11.0642,
    lng: -69.7565,
    radioKm: 7.5,
  },
  {
    codigo: 'CUPAZ-UNI-01',
    nombre: 'Cuadrante Rural 01 — Santa Cruz de Bucaral / El Charal (Unión)',
    tipo: 'rural',
    municipio: 'Unión',
    sectores: 'Santa Cruz de Bucaral, El Charal, Las Vegas del Tuy',
    organismo: 'Polifalcón Sierra / GNB Rural',
    telefonoVen911: '+58 416-6684014',
    modalidad: 'terrestre',
    lat: 10.8225,
    lng: -69.2662,
    radioKm: 8.5,
  },
  {
    codigo: 'CUPAZ-JAC-01',
    nombre: 'Cuadrante Rural 01 — Jacura / Araurima',
    tipo: 'rural',
    municipio: 'Jacura',
    sectores: 'Jacura, Agua Linda, Araurima, Fincas Ganaderas de Jacura',
    organismo: 'Polifalcón Sierra',
    telefonoVen911: '+58 416-6684018',
    modalidad: 'terrestre',
    lat: 11.0802,
    lng: -68.8420,
    radioKm: 8.5,
  },
  {
    codigo: 'CUPAZ-PIR-01',
    nombre: 'Cuadrante Rural 01 — Píritu / Tocópero / San José de la Costa',
    tipo: 'rural',
    municipio: 'Píritu',
    sectores: 'Píritu, Tocópero, Sabanas Altas, San José de la Costa',
    organismo: 'Polifalcón Centro-Oriental',
    telefonoVen911: '+58 416-6684022',
    modalidad: 'terrestre',
    lat: 11.4150,
    lng: -69.1850,
    radioKm: 8.5,
  },

  // === REGIÓN OCCIDENTE: DABAJURO, BUCHIVACOA, MAUROA, DEMOCRACIA, URUMACO ===
  {
    codigo: 'CUPAZ-DAB-01',
    nombre: 'Cuadrante 01 — Dabajuro Centro / Eje Falcón–Zulia',
    tipo: 'urbano',
    municipio: 'Dabajuro',
    sectores: 'Casco Central Dabajuro, Av. Bolívar, Terminal, Zona Ganadera Sur',
    organismo: 'Polifalcón CCP-05 / CICPC Dabajuro',
    telefonoVen911: '+58 416-6795001',
    modalidad: 'terrestre',
    lat: 11.0235,
    lng: -70.6762,
    radioKm: 7,
  },
  {
    codigo: 'CUPAZ-BUC-01',
    nombre: 'Cuadrante Rural 01 — Capatárida / Zazárida / Borojó (Buchivacoa)',
    tipo: 'rural',
    municipio: 'Buchivacoa',
    sectores: 'Capatárida, Puerto Zazárida, Borojó, Bariro, Guajiro',
    organismo: 'Polifalcón Occidente / Guardacostas',
    telefonoVen911: '+58 416-6795005',
    modalidad: 'terrestre',
    lat: 11.1755,
    lng: -70.6202,
    radioKm: 9.5,
  },
  {
    codigo: 'CUPAZ-MAU-01',
    nombre: 'Cuadrante 01 — Mene de Mauroa / Casigua / San Félix',
    tipo: 'rural',
    municipio: 'Mauroa',
    sectores: 'Mene de Mauroa, Casigua, San Félix, Corredor Fronterizo Zulia',
    organismo: 'Polifalcón Mauroa / GNB D-133',
    telefonoVen911: '+58 416-6795009',
    modalidad: 'terrestre',
    lat: 10.7275,
    lng: -71.0320,
    radioKm: 10,
  },
  {
    codigo: 'CUPAZ-DEM-01',
    nombre: 'Cuadrante Rural 01 — Pedregal / Agua Clara (Democracia)',
    tipo: 'rural',
    municipio: 'Democracia',
    sectores: 'Pedregal, Agua Clara, Avaria, Piedra Grande, Purureche',
    organismo: 'Polifalcón Occidente',
    telefonoVen911: '+58 416-6795012',
    modalidad: 'terrestre',
    lat: 11.0185,
    lng: -70.1152,
    radioKm: 10,
  },
  {
    codigo: 'CUPAZ-URU-01',
    nombre: 'Cuadrante Rural 01 — Urumaco / Bruzual',
    tipo: 'rural',
    municipio: 'Urumaco',
    sectores: 'Urumaco, Bruzual, Troncal 003 Tramo Urumaco–Mitare',
    organismo: 'Polifalcón Occidente',
    telefonoVen911: '+58 416-6795015',
    modalidad: 'terrestre',
    lat: 11.2015,
    lng: -70.2550,
    radioKm: 8.5,
  },
];

export const FALCON_CUADRANTES_PAZ = TRUJILLO_CUADRANTES_PAZ;

export function getCuadranteByCode(
  codigo?: string | null,
  cuadrantesList: CuadrantePaz[] = TRUJILLO_CUADRANTES_PAZ
): CuadrantePaz | undefined {
  if (!codigo) return undefined;
  const clean = codigo.trim().toUpperCase();
  return cuadrantesList.find((c) => c.codigo.trim().toUpperCase() === clean);
}

function quickDistKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function findNearestCuadrante(
  lat: number,
  lng: number,
  cuadrantesList: CuadrantePaz[] = TRUJILLO_CUADRANTES_PAZ
): { cuadrante: CuadrantePaz; distanceKm: number } {
  const source = cuadrantesList.length > 0 ? cuadrantesList : TRUJILLO_CUADRANTES_PAZ;
  let best = source[0];
  let bestDist = Infinity;
  for (const q of source) {
    const d = quickDistKm({ lat, lng }, { lat: q.lat, lng: q.lng });
    if (d < bestDist) {
      bestDist = d;
      best = q;
    }
  }
  return { cuadrante: best, distanceKm: bestDist };
}

/**
 * Formats a concise tactical display code for a Cuadrante de Paz (e.g. P-01, C-01, V-01, M-01)
 * while preserving the original full code.
 */
export function getCuadranteShortCode(cuadrante: Pick<CuadrantePaz, 'codigo' | 'tipo'>): string {
  const code = cuadrante.codigo.trim().toUpperCase();
  if (/^[PCVMR]-\d+/.test(code)) return code;
  const numMatch = code.match(/(\d{1,3})$/);
  const num = numMatch ? numMatch[1].padStart(2, '0') : '01';
  if (cuadrante.tipo === 'vial') return `V-${num}`;
  if (cuadrante.tipo === 'lacustre') return `M-${num}`;
  if (cuadrante.tipo === 'rural') return `R-${num}`;
  return `P-${num}`;
}

function normalizeAgencyHint(text: string): string {
  const up = text
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (up.includes('POLICARIRUBANA')) return 'POLICARIRUBANA';
  if (up.includes('POLIMIRANDA')) return 'POLIMIRANDA';
  if (up.includes('POLIFALCON') || up.includes('CPEF')) return 'POLIFALCON';
  if (up.includes('PNB') || up.includes('CPNB')) return 'PNB';
  if (up.includes('GNB') || up.includes('GUARDIA NACIONAL') || up.includes('D-13') || up.includes('CZ-13')) return 'GNB';
  if (up.includes('CONAS') || up.includes('GAES')) return 'CONAS';
  if (up.includes('CICPC')) return 'CICPC';
  if (up.includes('ZODI')) return 'ZODI';
  if (up.includes('ADI')) return 'ADI';
  if (up.includes('BOMBERO')) return 'BOMBEROS';
  if (up.includes('PROTECCION CIVIL') || up.includes('PC ')) return 'PROTECCION_CIVIL';
  return '';
}

/**
 * Resolves the responsible base command / CCP / Destacamento for a given Cuadrante de Paz
 * by prioritizing matching organism + municipality, then municipality, then closest unit.
 */
export function findResponsibleUnitForCuadrante(
  cuadrante: Pick<CuadrantePaz, 'municipio' | 'organismo' | 'lat' | 'lng'>,
  zoneUnits: ZoneUnit[]
): ZoneUnit | null {
  if (!zoneUnits || zoneUnits.length === 0) return null;

  const targetOrg = normalizeAgencyHint(cuadrante.organismo);
  const targetMun = cuadrante.municipio
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let bestUnit: ZoneUnit | null = null;
  let bestScore = -Infinity;

  for (const unit of zoneUnits) {
    if (unit.estadoOperativo === 'inactivo') continue;
    const unitOrg = normalizeAgencyHint(`${unit.organismo ?? ''} ${unit.codigo} ${unit.nombre}`);
    const unitMun = unit.municipio
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const dist = quickDistKm({ lat: cuadrante.lat, lng: cuadrante.lng }, { lat: unit.lat, lng: unit.lng });

    let score = 0;
    if (targetOrg && unitOrg === targetOrg) score += 120;
    if (targetMun && unitMun === targetMun) score += 80;
    if (unit.nivel === 'destacamento' || unit.nivel === 'compania') score += 15;
    if ((unit.comandante ?? '').trim().length > 0) score += 10;
    score -= Math.min(dist, 120) * 1.2;

    if (score > bestScore) {
      bestScore = score;
      bestUnit = unit;
    }
  }

  return bestUnit;
}
