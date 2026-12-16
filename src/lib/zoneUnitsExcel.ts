import * as XLSX from 'xlsx';
import {
  TRUJILLO_BOUNDS,
  type DestacamentoId,
  type GangOperationMode,
  type ZoneUnit,
  type ZoneUnitExcelRow,
  type ZoneUnitLevel,
  type ZoneUnitStatus,
} from '../types/operations';
import {
  formatUnitCommander,
  getOscAgencyMeta,
  normalizeOscAgencyId,
  resolveZoneUnitOsc,
} from '../data/oscCatalog';
import type { ZoneUnitFormValues } from '../components/ZoneUnitFormModal';

function isWithinFalconBounds(lat: number, lng: number): boolean {
  return (
    lat >= TRUJILLO_BOUNDS.minLat &&
    lat <= TRUJILLO_BOUNDS.maxLat &&
    lng >= TRUJILLO_BOUNDS.minLng &&
    lng <= TRUJILLO_BOUNDS.maxLng
  );
}

/**
 * Exact column names matching the official Secretaría de Seguridad Ciudadana Falcón Excel template.
 */
export const ZONE_UNIT_EXCEL_COLUMNS: Array<keyof ZoneUnitExcelRow> = [
  'organismo',
  'codigoUnidad',
  'nombreUnidad',
  'ejeTerritorial',
  'municipio',
  'parroquia',
  'lat',
  'lng',
  'comandanteNombre',
  'pieFuerza',
  'patrullas',
  'motos',
  'ambulancias',
  'telefono',
  'estatus',
];

const EXTRA_OPTIONAL_COLUMNS = [
  'comandanteGrado',
  'frecuenciaRadio',
  'detenidosResguardo',
  'detenidosCapacidad',
  'nivel',
  'sector',
  'notas',
] as const;

export interface ParsedExcelZoneUnitRow {
  rowNumber: number;
  raw: ZoneUnitExcelRow;
  values: ZoneUnitFormValues;
  warnings: string[];
}

export interface ExcelImportParseResult {
  validRows: ParsedExcelZoneUnitRow[];
  errors: Array<{ rowNumber: number; codigoUnidad: string; reason: string }>;
  totalRows: number;
}

const VALID_EJE_IDS: DestacamentoId[] = [
  'SSC-FALCON',
  'REG-CENTRAL',
  'REG-PARAGUANA',
  'REG-COSTA',
  'REG-SIERRA',
  'REG-OCCIDENTE',
  'VIAL-FALCON',
];

function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s_-]+/g, '');
}

function normalizeEjeTerritorial(raw: string, municipio: string): DestacamentoId {
  const clean = raw.trim().toUpperCase();
  if ((VALID_EJE_IDS as string[]).includes(clean)) {
    return clean as DestacamentoId;
  }
  const haystack = `${clean} ${municipio.toUpperCase()}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (haystack.includes('PARAGUANA') || haystack.includes('CARIRUBANA') || haystack.includes('LOS TAQUES') || haystack.includes('FALCON')) {
    return 'REG-PARAGUANA';
  }
  if (
    haystack.includes('COSTA') ||
    haystack.includes('SILVA') ||
    haystack.includes('TUCACAS') ||
    haystack.includes('CHICHIRIVICHE') ||
    haystack.includes('ITURRIZA') ||
    haystack.includes('ACOSTA') ||
    haystack.includes('ZAMORA') ||
    haystack.includes('TOCUPERO') ||
    haystack.includes('PIRITU') ||
    haystack.includes('SAN FRANCISCO') ||
    haystack.includes('PALMASOLA') ||
    haystack.includes('CACIQUE MANAURE')
  ) {
    return 'REG-COSTA';
  }
  if (
    haystack.includes('SIERRA') ||
    haystack.includes('PETIT') ||
    haystack.includes('FEDERACION') ||
    haystack.includes('CHURUGUARA') ||
    haystack.includes('BOLIVAR') ||
    haystack.includes('SUCRE') ||
    haystack.includes('UNION')
  ) {
    return 'REG-SIERRA';
  }
  if (
    haystack.includes('OCCIDENTE') ||
    haystack.includes('BUCHIVACOA') ||
    haystack.includes('DABAJURO') ||
    haystack.includes('MAUROA') ||
    haystack.includes('DEMOCRACIA') ||
    haystack.includes('URUMACO')
  ) {
    return 'REG-OCCIDENTE';
  }
  if (haystack.includes('VIAL') || haystack.includes('TRONCAL') || haystack.includes('PEAJE')) {
    return 'VIAL-FALCON';
  }
  if (haystack.includes('SSC') || haystack.includes('RECTOR')) {
    return 'SSC-FALCON';
  }
  return 'REG-CENTRAL';
}

function normalizeStatus(raw: string): ZoneUnitStatus {
  const s = normalizeKey(raw);
  if (s === 'alerta' || s === 'enalert' || s === 'emergencia') return 'alerta';
  if (s === 'reforzado' || s === 'refuerzo') return 'reforzado';
  if (s === 'inactivo' || s === 'inoperativo' || s === 'cerrado') return 'inactivo';
  return 'operativo';
}

function inferUnitLevel(codigo: string, nombre: string, explicitNivel?: string): ZoneUnitLevel {
  const n = normalizeKey(explicitNivel ?? '');
  if (n === 'comandozona' || n === 'sedeestadal') return 'comando_zona';
  if (n === 'destacamento' || n === 'ccp' || n === 'eje') return 'destacamento';
  if (n === 'compania' || n === 'estacion') return 'compania';
  if (n === 'puestopac' || n === 'pac' || n === 'puesto') return 'puesto_pac';

  const text = `${codigo} ${nombre}`.toUpperCase();
  if (text.includes('PAC') || text.includes('PEAJE') || text.includes('PUESTO')) {
    return 'puesto_pac';
  }
  if (text.includes('CCP') || text.includes('DESTACAMENTO') || /^D-\d+/.test(codigo.trim().toUpperCase()) || /^ADI-\d+/.test(codigo.trim().toUpperCase())) {
    return 'destacamento';
  }
  return 'compania';
}

function inferModalidad(eje: DestacamentoId, nombre: string): GangOperationMode {
  const up = nombre.toUpperCase();
  if (up.includes('MARITIM') || up.includes('COSTER') || up.includes('GUARDACOST')) {
    return 'lacustre';
  }
  if (eje === 'REG-COSTA' || eje === 'REG-PARAGUANA') {
    return 'mixta';
  }
  return 'terrestre';
}

function parseInteger(val: unknown, max: number): number {
  const num = typeof val === 'number' ? val : Number(String(val ?? '').replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(max, Math.round(num));
}

function parseCoordinate(val: unknown): number {
  if (typeof val === 'number') return val;
  const cleaned = String(val ?? '')
    .trim()
    .replace(',', '.');
  return Number(cleaned);
}

const KNOWN_GRADE_PREFIXES = [
  'G/D',
  'G/B',
  'C/A',
  'V/A',
  'CNEL.',
  'CNEL',
  'TCNEL.',
  'TCNEL',
  'MAY.',
  'MAY',
  'CAP.',
  'CAP',
  '1TTE.',
  '1TTE',
  'TTE.',
  'TTE',
  'C/J',
  'C/A',
  'C/G',
  'COM.',
  'COMISARIO JEFE',
  'COMISARIO AGREGADO',
  'COMISARIO',
  'SUP. JEFE',
  'SUP. AGREGADO',
  'SUP.',
  'INSP. JEFE',
  'INSP.',
  'OF. JEFE',
  'OF.',
  'S/M',
  'S/A',
  'LCDO.',
  'LCDA.',
  'ING.',
  'ABG.',
  'DR.',
  'DRA.',
];

function splitCommanderGradeAndName(
  fullText: string,
  explicitGrado?: string
): { grado: string; nombre: string } {
  const cleanFull = fullText.trim();
  const cleanExplicit = (explicitGrado ?? '').trim();
  if (cleanExplicit) {
    return {
      grado: cleanExplicit.slice(0, 40),
      nombre: cleanFull.slice(0, 100),
    };
  }
  if (!cleanFull) return { grado: '', nombre: '' };

  const upper = cleanFull.toUpperCase();
  for (const prefix of KNOWN_GRADE_PREFIXES) {
    if (upper.startsWith(`${prefix} `)) {
      return {
        grado: cleanFull.slice(0, prefix.length).trim().slice(0, 40),
        nombre: cleanFull.slice(prefix.length).trim().slice(0, 100),
      };
    }
  }
  return { grado: '', nombre: cleanFull.slice(0, 100) };
}

function getField(record: Record<string, unknown>, candidates: string[]): string {
  const normalizedEntries = new Map<string, unknown>();
  for (const [k, v] of Object.entries(record)) {
    normalizedEntries.set(normalizeKey(k), v);
  }
  for (const cand of candidates) {
    const val = normalizedEntries.get(normalizeKey(cand));
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function sanitizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[^0-9+\-\s()]/g, '').slice(0, 24);
  if (cleaned.length < 7) return '';
  return cleaned;
}

/**
 * Converts an existing ZoneUnit to the exact Excel column row structure.
 */
export function zoneUnitToExcelRow(unit: ZoneUnit): ZoneUnitExcelRow & {
  comandanteGrado: string;
  frecuenciaRadio: string;
  detenidosResguardo: number;
  detenidosCapacidad: number;
} {
  const osc = resolveZoneUnitOsc(unit);
  return {
    organismo: osc.id,
    codigoUnidad: unit.codigo,
    nombreUnidad: unit.nombre,
    ejeTerritorial: unit.destacamento,
    municipio: unit.municipio,
    parroquia: unit.parroquia ?? '',
    lat: unit.lat,
    lng: unit.lng,
    comandanteNombre: formatUnitCommander(unit) === 'Por asignar' ? '' : formatUnitCommander(unit),
    pieFuerza: unit.efectivosGuardia ?? 0,
    patrullas: unit.patrullasActivas ?? 0,
    motos: unit.motosActivas ?? 0,
    ambulancias: unit.ambulanciasActivas ?? 0,
    telefono: unit.telefono ?? '',
    estatus: unit.estadoOperativo ?? 'operativo',
    comandanteGrado: unit.comandanteGrado ?? '',
    frecuenciaRadio: unit.frecuenciaRadio ?? '',
    detenidosResguardo: unit.detenidosResguardo ?? 0,
    detenidosCapacidad: unit.detenidosCapacidad ?? 0,
  };
}

/**
 * Downloads an official .xlsx Excel template (optionally pre-filled with existing units)
 * matching exact required column headers.
 */
export function downloadZoneUnitsExcelTemplate(existingUnits: ZoneUnit[] = []): void {
  const headers = [
    ...ZONE_UNIT_EXCEL_COLUMNS,
    'frecuenciaRadio',
    'detenidosResguardo',
    'detenidosCapacidad',
  ];

  const rows =
    existingUnits.length > 0
      ? existingUnits.map((u) => {
          const r = zoneUnitToExcelRow(u);
          return {
            organismo: r.organismo,
            codigoUnidad: r.codigoUnidad,
            nombreUnidad: r.nombreUnidad,
            ejeTerritorial: r.ejeTerritorial,
            municipio: r.municipio,
            parroquia: r.parroquia,
            lat: r.lat,
            lng: r.lng,
            comandanteNombre: r.comandanteNombre,
            pieFuerza: r.pieFuerza,
            patrullas: r.patrullas,
            motos: r.motos,
            ambulancias: r.ambulancias,
            telefono: r.telefono,
            estatus: r.estatus,
            frecuenciaRadio: r.frecuenciaRadio,
            detenidosResguardo: r.detenidosResguardo,
            detenidosCapacidad: r.detenidosCapacidad,
          };
        })
      : [
          {
            organismo: 'POLIFALCON',
            codigoUnidad: 'CCP-01',
            nombreUnidad: 'Centro de Coordinación Policial Nro. 01 Miranda',
            ejeTerritorial: 'REG-CENTRAL',
            municipio: 'Miranda',
            parroquia: 'San Antonio',
            lat: 11.4045,
            lng: -69.6734,
            comandanteNombre: 'C/J (Ejemplo) Nombre Apellido',
            pieFuerza: 0,
            patrullas: 0,
            motos: 0,
            ambulancias: 0,
            telefono: '0268-2510000',
            estatus: 'operativo',
            frecuenciaRadio: 'VHF-CH1',
            detenidosResguardo: 0,
            detenidosCapacidad: 0,
          },
          {
            organismo: 'GNB',
            codigoUnidad: 'D-131',
            nombreUnidad: 'Destacamento 131 GNB Punto Fijo',
            ejeTerritorial: 'REG-PARAGUANA',
            municipio: 'Carirubana',
            parroquia: 'Carirubana',
            lat: 11.6912,
            lng: -70.1995,
            comandanteNombre: 'Tcnel. (Ejemplo) Nombre Apellido',
            pieFuerza: 0,
            patrullas: 0,
            motos: 0,
            ambulancias: 0,
            telefono: '0269-2450000',
            estatus: 'operativo',
            frecuenciaRadio: 'UHF-131',
            detenidosResguardo: 0,
            detenidosCapacidad: 0,
          },
          {
            organismo: 'ADI',
            codigoUnidad: 'ADI-121',
            nombreUnidad: 'Área de Defensa Integral 121 Manaure',
            ejeTerritorial: 'REG-CENTRAL',
            municipio: 'Miranda',
            parroquia: 'Santa Ana',
            lat: 11.411,
            lng: -69.669,
            comandanteNombre: 'Cnel. (Ejemplo) Nombre Apellido',
            pieFuerza: 0,
            patrullas: 0,
            motos: 0,
            ambulancias: 0,
            telefono: '',
            estatus: 'operativo',
            frecuenciaRadio: 'ZODI-12',
            detenidosResguardo: 0,
            detenidosCapacidad: 0,
          },
          {
            organismo: 'PROTECCION_CIVIL',
            codigoUnidad: 'PC-SILVA',
            nombreUnidad: 'Protección Civil Costa Oriental (Tucacas)',
            ejeTerritorial: 'REG-COSTA',
            municipio: 'Silva',
            parroquia: 'Tucacas',
            lat: 10.7905,
            lng: -68.3256,
            comandanteNombre: 'Lcdo. (Ejemplo) Nombre Apellido',
            pieFuerza: 0,
            patrullas: 0,
            motos: 0,
            ambulancias: 0,
            telefono: '',
            estatus: 'operativo',
            frecuenciaRadio: 'PC-COSTA',
            detenidosResguardo: 0,
            detenidosCapacidad: 0,
          },
        ];

  const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
  ws['!cols'] = headers.map((col) => ({
    wch: col === 'nombreUnidad' || col === 'comandanteNombre' ? 32 : 18,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Unidades_OSC_Falcon');

  const today = new Date().toISOString().slice(0, 10);
  const filename =
    existingUnits.length > 0
      ? `SSC_Falcon_CadenaMando_${today}.xlsx`
      : `SSC_Falcon_Plantilla_Unidades.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * Parses an uploaded Excel (.xlsx / .xls) or CSV file into validated ZoneUnitFormValues.
 */
export async function parseZoneUnitsExcelFile(file: File): Promise<ExcelImportParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      validRows: [],
      errors: [{ rowNumber: 0, codigoUnidad: '-', reason: 'El archivo Excel no contiene hojas.' }],
      totalRows: 0,
    };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRecords = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const validRows: ParsedExcelZoneUnitRow[] = [];
  const errors: Array<{ rowNumber: number; codigoUnidad: string; reason: string }> = [];

  rawRecords.forEach((record, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row

    const organismoRaw = getField(record, ['organismo', 'osc', 'cuerpo', 'institucion']);
    const codigoUnidad = getField(record, ['codigoUnidad', 'codigo', 'siglas', 'unidadCodigo']).slice(0, 32);
    const nombreUnidad = getField(record, ['nombreUnidad', 'nombre', 'sede', 'unidad']).slice(0, 120);
    const ejeRaw = getField(record, ['ejeTerritorial', 'eje', 'destacamento', 'region']);
    const municipio = getField(record, ['municipio', 'mun']).slice(0, 80);
    const parroquia = getField(record, ['parroquia', 'parr']).slice(0, 80);
    const latRaw = getField(record, ['lat', 'latitud', 'latitude']);
    const lngRaw = getField(record, ['lng', 'lon', 'longitud', 'longitude']);
    const comandanteRaw = getField(record, ['comandanteNombre', 'comandante', 'jefe', 'jefeUnidad']);
    const comandanteGradoRaw = getField(record, ['comandanteGrado', 'grado', 'rango', 'titulo']);
    const pieFuerzaRaw = getField(record, ['pieFuerza', 'efectivosGuardia', 'efectivos', 'personal']);
    const patrullasRaw = getField(record, ['patrullas', 'patrullasActivas', 'radiopatrullas']);
    const motosRaw = getField(record, ['motos', 'motosActivas', 'motocicletas']);
    const ambulanciasRaw = getField(record, ['ambulancias', 'ambulanciasActivas']);
    const telefonoRaw = getField(record, ['telefono', 'tel', 'contacto', 'enlace']);
    const estatusRaw = getField(record, ['estatus', 'estadoOperativo', 'estado']);
    const frecuenciaRadio = getField(record, ['frecuenciaRadio', 'frecuencia', 'radio']).slice(0, 40);
    const detenidosResguardoRaw = getField(record, ['detenidosResguardo', 'detenidos']);
    const detenidosCapacidadRaw = getField(record, ['detenidosCapacidad', 'capacidadDetenidos', 'capacidad']);
    const nivelRaw = getField(record, ['nivel', 'tipoUnidad']);
    const sectorRaw = getField(record, ['sector', 'direccion']);
    const notasRaw = getField(record, ['notas', 'observaciones']);

    // Skip completely blank trailing rows
    if (!codigoUnidad && !nombreUnidad && !organismoRaw && !municipio) {
      return;
    }

    if (codigoUnidad.length < 2) {
      errors.push({
        rowNumber,
        codigoUnidad: codigoUnidad || '(vacío)',
        reason: 'Falta codigoUnidad válido (mínimo 2 caracteres).',
      });
      return;
    }
    if (nombreUnidad.length < 2) {
      errors.push({
        rowNumber,
        codigoUnidad,
        reason: 'Falta nombreUnidad válido (mínimo 2 caracteres).',
      });
      return;
    }
    if (municipio.length < 2) {
      errors.push({
        rowNumber,
        codigoUnidad,
        reason: 'Falta municipio válido.',
      });
      return;
    }

    const lat = parseCoordinate(latRaw);
    const lng = parseCoordinate(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isWithinFalconBounds(lat, lng)) {
      errors.push({
        rowNumber,
        codigoUnidad,
        reason: `Coordenadas fuera del Estado Falcón (lat: ${latRaw || 'vacío'}, lng: ${lngRaw || 'vacío'}).`,
      });
      return;
    }

    const organismo = normalizeOscAgencyId(organismoRaw || 'POLIFALCON');
    const oscMeta = getOscAgencyMeta(organismo);
    const destacamento = normalizeEjeTerritorial(ejeRaw, municipio);
    const estadoOperativo = normalizeStatus(estatusRaw);
    const nivel = inferUnitLevel(codigoUnidad, nombreUnidad, nivelRaw);
    const modalidad = inferModalidad(destacamento, nombreUnidad);
    const { grado, nombre: comandante } = splitCommanderGradeAndName(
      comandanteRaw,
      comandanteGradoRaw
    );

    const pieFuerza = parseInteger(pieFuerzaRaw, 500);
    const patrullas = parseInteger(patrullasRaw, 200);
    const motos = parseInteger(motosRaw, 300);
    const ambulancias = parseInteger(ambulanciasRaw, 100);
    const detenidosResguardo = parseInteger(detenidosResguardoRaw, 2000);
    const detenidosCapacidad = parseInteger(detenidosCapacidadRaw, 2000);
    const telefono = sanitizePhone(telefonoRaw);
    const sector = (sectorRaw || parroquia || municipio).slice(0, 100);

    const warnings: string[] = [];
    if (telefonoRaw && !telefono) {
      warnings.push('Teléfono descartado por formato inválido');
    }
    if (!comandante) {
      warnings.push('Sin comandante asignado');
    }

    const rawRow: ZoneUnitExcelRow = {
      organismo: oscMeta.id,
      codigoUnidad,
      nombreUnidad,
      ejeTerritorial: destacamento,
      municipio,
      parroquia,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      comandanteNombre: comandanteRaw,
      pieFuerza,
      patrullas,
      motos,
      ambulancias,
      telefono,
      estatus: estadoOperativo,
    };

    validRows.push({
      rowNumber,
      raw: rawRow,
      warnings,
      values: {
        codigo: codigoUnidad,
        nombre: nombreUnidad,
        organismo: oscMeta.id,
        organismoCategoria: oscMeta.category,
        adiDetalle: '',
        nivel,
        destacamento,
        compania: '',
        municipio,
        parroquia,
        sector: sector.length >= 2 ? sector : municipio,
        modalidad,
        comandanteGrado: grado,
        comandante,
        telefono,
        frecuenciaRadio,
        efectivosGuardia: pieFuerza,
        patrullasActivas: patrullas,
        motosActivas: motos,
        ambulanciasActivas: ambulancias,
        detenidosCapacidad,
        detenidosResguardo,
        estadoOperativo,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        notas: notasRaw.slice(0, 400),
      },
    });
  });

  return {
    validRows,
    errors,
    totalRows: rawRecords.length,
  };
}

export { EXTRA_OPTIONAL_COLUMNS };
