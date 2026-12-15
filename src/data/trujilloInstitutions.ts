import type { FriendlyAgency } from '../types/operations';

export interface TrujilloInstitutionSeed {
  id: string;
  nombre: string;
  organismo: FriendlyAgency;
  sector: string;
  telefono: string;
  frecuenciaRadio: string;
  capacidad: string;
  lat: number;
  lng: number;
  disponible: boolean;
}

/**
 * Red georreferenciada de Infraestructura Cívica, Salud y Enlace del Estado Falcón:
 * Ente Rector, VEN-911, Base Naval, Hospitales de Referencia, CDIs, Gobernación y Alcaldías.
 * (Las unidades operativas policiales y puestos de control se gestionan en INITIAL_ZONE_UNITS
 * para evitar duplicación y conflicto de capas en el mapa).
 */
export const INITIAL_TRUJILLO_INSTITUTIONS: TrujilloInstitutionSeed[] = [
  // =========================================================================
  // 1. ENTE RECTOR Y CENTRO DE DESPACHO VEN-911 FALCÓN
  // =========================================================================
  {
    id: 'inst_falcon_01',
    nombre: 'Secretaría de Seguridad Ciudadana del Estado Falcón (Ente Rector)',
    organismo: 'SSC',
    sector: 'Coro — Av. Independencia / Sede Estadal SSC',
    telefono: '+58 268-2511911',
    frecuenciaRadio: 'SSC-FALCON / VHF 154.900',
    capacidad: 'Ente Rector de Seguridad Ciudadana — Dirección Estratégica y Sala Situacional C2',
    lat: 11.4045,
    lng: -69.6734,
    disponible: true,
  },
  {
    id: 'inst_falcon_02',
    nombre: 'VEN-911 Falcón — Centro de Comando, Control y Telecomunicaciones (Coro)',
    organismo: 'VEN911',
    sector: 'Coro — Av. Independencia / Eje Central',
    telefono: '+58 268-2510911',
    frecuenciaRadio: 'VEN911-CORO / TETRA Nacional',
    capacidad: 'Despacho de Emergencias 24/7, Videovigilancia Urbana y Articulación de Cuadrantes de Paz',
    lat: 11.4086,
    lng: -69.6662,
    disponible: true,
  },
  {
    id: 'inst_falcon_03',
    nombre: 'VEN-911 Falcón — Sub-Centro Operativo Paraguaná (Punto Fijo)',
    organismo: 'VEN911',
    sector: 'Punto Fijo — Av. Ollarvides / Carirubana',
    telefono: '+58 269-2450911',
    frecuenciaRadio: 'VEN911-PFJ / TETRA Paraguaná',
    capacidad: 'Monitoreo de Cámaras y Despacho de Emergencias Península de Paraguaná',
    lat: 11.7012,
    lng: -70.1945,
    disponible: true,
  },

  // =========================================================================
  // 2. BASE NAVAL Y DEFENSA COSTERA
  // =========================================================================
  {
    id: 'inst_falcon_bnfa',
    nombre: 'Base Naval "Mariscal Juan Crisóstomo Falcón" (BNFA)',
    organismo: 'EJERCITO',
    sector: 'Punto Fijo — Sector Carirubana / Guaranao',
    telefono: '+58 269-2462100',
    frecuenciaRadio: 'BNFA-ARBV / VHF 148.920',
    capacidad: 'Armada Bolivariana — Comando Naval de Occidente y Resguardo Marítimo Costero',
    lat: 11.6762,
    lng: -70.2210,
    disponible: true,
  },

  // =========================================================================
  // 3. RED HOSPITALARIA DE REFERENCIA ESTADAL (SALUD Y TRAUMA)
  // =========================================================================
  {
    id: 'inst_falcon_hosp_01',
    nombre: 'Hospital Universitario de Coro "Dr. Alfredo Van Grieken" (HUGC)',
    organismo: 'HOSPITAL',
    sector: 'Coro — Av. Ramón Antonio Medina / Miranda',
    telefono: '+58 268-2513211',
    frecuenciaRadio: 'SALUD-HUGC / VEN-911',
    capacidad: 'Hospital Tipo IV (Referencia Estadal) — Emergencia 24h, Trauma Shock, UCI y Cirugía',
    lat: 11.4095,
    lng: -69.6762,
    disponible: true,
  },
  {
    id: 'inst_falcon_hosp_02',
    nombre: 'Hospital "Dr. Rafael Calles Sierra" (IVSS Punto Fijo)',
    organismo: 'HOSPITAL',
    sector: 'Punto Fijo — Av. Intercomunal / Sector Caja de Agua',
    telefono: '+58 269-2453211',
    frecuenciaRadio: 'SALUD-RCS / VEN-911',
    capacidad: 'Hospital Tipo III — Referencia Paraguaná, Emergencia 24h, Traumatología y UCI',
    lat: 11.6995,
    lng: -70.2015,
    disponible: true,
  },
  {
    id: 'inst_falcon_hosp_03',
    nombre: 'Hospital "Dr. Lino Arévalo" de Tucacas',
    organismo: 'HOSPITAL',
    sector: 'Tucacas — Av. Libertador / Municipio Silva',
    telefono: '+58 259-8123211',
    frecuenciaRadio: 'SALUD-TUC / VEN-911',
    capacidad: 'Hospital de Referencia Costa Oriental — Emergencia 24h y Estabilización Trauma',
    lat: 10.7892,
    lng: -68.3230,
    disponible: true,
  },
  {
    id: 'inst_falcon_hosp_04',
    nombre: 'Hospital "Dr. Emigdio Ríos" de Churuguara',
    organismo: 'HOSPITAL',
    sector: 'Churuguara — Municipio Federación',
    telefono: '+58 268-9913211',
    frecuenciaRadio: 'SALUD-CHU / VEN-911',
    capacidad: 'Hospital de Referencia Sierra de Falcón — Emergencia 24h y Maternidad',
    lat: 10.8180,
    lng: -69.5365,
    disponible: true,
  },
  {
    id: 'inst_falcon_hosp_05',
    nombre: 'Hospital "Dr. José Enrique Zavala" de Dabajuro',
    organismo: 'HOSPITAL',
    sector: 'Dabajuro — Eje Occidental Falcón',
    telefono: '+58 279-8823211',
    frecuenciaRadio: 'SALUD-DAB / VEN-911',
    capacidad: 'Hospital de Referencia Occidente — Emergencia 24h y Atención Vial Troncal 003',
    lat: 11.0248,
    lng: -70.6745,
    disponible: true,
  },
  {
    id: 'inst_falcon_hosp_06',
    nombre: 'Hospital "Francisco Bustamante" de Puerto Cumarebo',
    organismo: 'HOSPITAL',
    sector: 'Puerto Cumarebo — Municipio Zamora',
    telefono: '+58 268-7473211',
    frecuenciaRadio: 'SALUD-CUM / VEN-911',
    capacidad: 'Hospital Tipo I — Emergencia 24h Eje Zamora–Tocópero–Píritu',
    lat: 11.4872,
    lng: -69.3545,
    disponible: true,
  },

  // =========================================================================
  // 4. CENTROS DE SALUD DE ATENCIÓN PRIMARIA Y CDIs
  // =========================================================================
  {
    id: 'inst_falcon_cdi_01',
    nombre: 'CDI Dr. José María Espinoza — Coro (Las Velitas)',
    organismo: 'CENTRO_SALUD',
    sector: 'Coro — Sector Las Velitas / Miranda',
    telefono: '+58 268-2528500',
    frecuenciaRadio: 'CDI-CORO / VEN-911',
    capacidad: 'Emergencia 24h, Rayos X, Laboratorio Clínico y Observación',
    lat: 11.3925,
    lng: -69.6960,
    disponible: true,
  },
  {
    id: 'inst_falcon_cdi_02',
    nombre: 'CDI Pedro Manuel Iturbe — Punta Cardón / Punto Fijo',
    organismo: 'CENTRO_SALUD',
    sector: 'Punta Cardón — Municipio Carirubana',
    telefono: '+58 269-2468500',
    frecuenciaRadio: 'CDI-CARDON / VEN-911',
    capacidad: 'Urgencias Médicas 24h y Apoyo Prehospitalario Zona Sur Paraguaná',
    lat: 11.6620,
    lng: -70.2125,
    disponible: true,
  },
  {
    id: 'inst_falcon_cdi_03',
    nombre: 'CDI Chichiriviche — Monseñor Iturriza',
    organismo: 'CENTRO_SALUD',
    sector: 'Chichiriviche — Av. Principal',
    telefono: '+58 259-8158500',
    frecuenciaRadio: 'CDI-CHICHI / VEN-911',
    capacidad: 'Emergencias Turísticas y Atención Médica 24h Costa Oriental',
    lat: 10.9272,
    lng: -68.2762,
    disponible: true,
  },
  {
    id: 'inst_falcon_cdi_04',
    nombre: 'CDI Pueblo Nuevo — Municipio Falcón (Paraguaná)',
    organismo: 'CENTRO_SALUD',
    sector: 'Pueblo Nuevo — Casco Central',
    telefono: '+58 269-5118500',
    frecuenciaRadio: 'CDI-PNV / VEN-911',
    capacidad: 'Urgencias 24h y Atención Médica Zona Norte de Paraguaná',
    lat: 11.9565,
    lng: -69.9205,
    disponible: true,
  },

  // =========================================================================
  // 5. GOBERNACIÓN DEL ESTADO FALCÓN Y ALCALDÍAS MUNICIPALES
  // =========================================================================
  {
    id: 'inst_falcon_gov_01',
    nombre: 'Gobernación del Estado Falcón — Palacio de Gobierno',
    organismo: 'GOBERNACION',
    sector: 'Coro — Calle Ampíes / Zona Histórica',
    telefono: '+58 268-2511001',
    frecuenciaRadio: 'GOB-FALCON / Institucional',
    capacidad: 'Sede del Ejecutivo Regional del Estado Falcón — Coordinación Interinstitucional',
    lat: 11.4062,
    lng: -69.6712,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_01',
    nombre: 'Alcaldía del Municipio Miranda (Coro)',
    organismo: 'ALCALDIA',
    sector: 'Coro — Av. Manaure frente a Plaza Bolívar',
    telefono: '+58 268-2511010',
    frecuenciaRadio: 'ALC-MIRANDA / Institucional',
    capacidad: 'Gobierno Municipal de Miranda — Gestión Urbana y Servicios Públicos',
    lat: 11.4038,
    lng: -69.6758,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_02',
    nombre: 'Alcaldía del Municipio Carirubana (Punto Fijo)',
    organismo: 'ALCALDIA',
    sector: 'Punto Fijo — Av. Bolívar / Edificio Municipal',
    telefono: '+58 269-2451010',
    frecuenciaRadio: 'ALC-CARIRUBANA / Institucional',
    capacidad: 'Gobierno Municipal de Carirubana — Coordinación Civil Paraguaná',
    lat: 11.6942,
    lng: -70.2018,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_03',
    nombre: 'Alcaldía del Municipio Los Taques',
    organismo: 'ALCALDIA',
    sector: 'Santa Cruz de Los Taques — Casco Central',
    telefono: '+58 269-2471010',
    frecuenciaRadio: 'ALC-TAQUES / Institucional',
    capacidad: 'Gobierno Municipal Los Taques — Judibana, Amuay y Costa Oeste Paraguaná',
    lat: 11.8215,
    lng: -70.2512,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_04',
    nombre: 'Alcaldía del Municipio Falcón (Pueblo Nuevo)',
    organismo: 'ALCALDIA',
    sector: 'Pueblo Nuevo — Plaza Bolívar',
    telefono: '+58 269-5111010',
    frecuenciaRadio: 'ALC-FALCON / Institucional',
    capacidad: 'Gobierno Municipal de Falcón — Pueblo Nuevo, Adícora y Norte de Paraguaná',
    lat: 11.9598,
    lng: -69.9168,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_05',
    nombre: 'Alcaldía del Municipio Colina (La Vela de Coro)',
    organismo: 'ALCALDIA',
    sector: 'La Vela de Coro — Plaza Bolívar',
    telefono: '+58 268-2771010',
    frecuenciaRadio: 'ALC-COLINA / Institucional',
    capacidad: 'Gobierno Municipal de Colina — Puerto de La Vela y Eje Costero Central',
    lat: 11.4575,
    lng: -69.5648,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_06',
    nombre: 'Alcaldía del Municipio Zamora (Puerto Cumarebo)',
    organismo: 'ALCALDIA',
    sector: 'Puerto Cumarebo — Casco Central',
    telefono: '+58 268-7471010',
    frecuenciaRadio: 'ALC-ZAMORA / Institucional',
    capacidad: 'Gobierno Municipal de Zamora — Eje Costero y Troncal 003',
    lat: 11.4910,
    lng: -69.3508,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_07',
    nombre: 'Alcaldía del Municipio José Laurencio Silva (Tucacas)',
    organismo: 'ALCALDIA',
    sector: 'Tucacas — Av. Libertador',
    telefono: '+58 259-8121010',
    frecuenciaRadio: 'ALC-SILVA / Institucional',
    capacidad: 'Gobierno Municipal de Silva — Tucacas, Boca de Aroa y Morrocoy',
    lat: 10.7915,
    lng: -68.3272,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_08',
    nombre: 'Alcaldía del Municipio Dabajuro',
    organismo: 'ALCALDIA',
    sector: 'Dabajuro — Av. Bolívar',
    telefono: '+58 279-8821010',
    frecuenciaRadio: 'ALC-DABAJURO / Institucional',
    capacidad: 'Gobierno Municipal de Dabajuro — Eje Occidental de Falcón',
    lat: 11.0222,
    lng: -70.6780,
    disponible: true,
  },
  {
    id: 'inst_falcon_alc_09',
    nombre: 'Alcaldía del Municipio Federación (Churuguara)',
    organismo: 'ALCALDIA',
    sector: 'Churuguara — Plaza Bolívar',
    telefono: '+58 268-9911010',
    frecuenciaRadio: 'ALC-FEDERACION / Institucional',
    capacidad: 'Gobierno Municipal de Federación — Sierra de Falcón',
    lat: 10.8152,
    lng: -69.5398,
    disponible: true,
  },
];

export const INITIAL_FALCON_INSTITUTIONS = INITIAL_TRUJILLO_INSTITUTIONS;
