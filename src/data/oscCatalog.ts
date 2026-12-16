import type { OscCategoryId, ZoneUnit } from '../types/operations';

export type BuiltInOscAgencyId =
  | 'SSC_FALCON'
  | 'ZODI'
  | 'ADI'
  | 'GNB'
  | 'CONAS'
  | 'POLIFALCON'
  | 'PNB'
  | 'POLIMIRANDA'
  | 'POLICARIRUBANA'
  | 'CICPC'
  | 'GOES'
  | 'SIPEF'
  | 'BOMBEROS'
  | 'PROTECCION_CIVIL';

export interface OscAgencyMeta {
  id: string;
  shortLabel: string;
  fullName: string;
  category: OscCategoryId;
  isPrimaryPolice?: boolean;
  isRector?: boolean;
  isCustom?: boolean;
  /** Tailwind classes for compact pill/badge */
  badgeClass: string;
  /** Tailwind classes for tactical map marker */
  markerClass: string;
  /** Tailwind classes for accent border on cards */
  borderClass: string;
  /** Tailwind background class for legend dots & progress bars */
  dotClass: string;
  /** Hex color for charts/SVG accents */
  hexColor: string;
  /** Description of operational role */
  roleSummary: string;
}

export interface OscCategoryMeta {
  id: OscCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accentClass: string;
  activeTabClass: string;
  dotClass: string;
}

export const OSC_CATEGORIES: OscCategoryMeta[] = [
  {
    id: 'militar_defensa',
    label: 'Articulación Militar / Defensa Integral',
    shortLabel: 'Militar / Defensa',
    description: 'Fusión cívico-militar-policial: ZODI Falcón, ADI, GNB y CONAS',
    accentClass: 'text-lime-300',
    activeTabClass: 'bg-[#2F4423] border-lime-400/80 text-lime-50',
    dotClass: 'bg-lime-500',
  },
  {
    id: 'policial_investigacion',
    label: 'Cuerpos Policiales y de Investigación',
    shortLabel: 'Policial e Invest.',
    description: 'Polifalcón (brazo policial principal), PNB, municipales, CICPC, GOES y SIPEF',
    accentClass: 'text-sky-300',
    activeTabClass: 'bg-[#103D88] border-sky-400/80 text-sky-50',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'gestion_riesgo',
    label: 'Gestión de Riesgo y Emergencias',
    shortLabel: 'Gestión de Riesgo',
    description: 'Atención de emergencias, rescate y mitigación: Bomberos y Protección Civil',
    accentClass: 'text-orange-300',
    activeTabClass: 'bg-orange-800/80 border-orange-400/80 text-orange-50',
    dotClass: 'bg-orange-500',
  },
  {
    id: 'otros_osc',
    label: 'Otros OSC / Entes Articulados',
    shortLabel: 'Otros OSC',
    description: 'Órganos y unidades adicionales articuladas bajo rectoría de la SSC Falcón',
    accentClass: 'text-violet-300',
    activeTabClass: 'bg-violet-900/80 border-violet-400/80 text-violet-50',
    dotClass: 'bg-violet-400',
  },
];

export const OSC_CATEGORY_MAP: Record<OscCategoryId, OscCategoryMeta> = {
  militar_defensa: OSC_CATEGORIES[0],
  policial_investigacion: OSC_CATEGORIES[1],
  gestion_riesgo: OSC_CATEGORIES[2],
  otros_osc: OSC_CATEGORIES[3],
};

export const ADI_FALCON_PRESETS: string[] = [];

export const BUILT_IN_OSC_AGENCIES: OscAgencyMeta[] = [
  // Ente Rector (categoría policial_investigacion o rector transversal)
  {
    id: 'SSC_FALCON',
    shortLabel: 'SSC Falcón',
    fullName: 'Secretaría de Seguridad Ciudadana (Ente Rector)',
    category: 'policial_investigacion',
    isRector: true,
    badgeClass: 'bg-[#0F295C] text-amber-100 border border-amber-400/80',
    markerClass: 'bg-[#0F295C] border-amber-300 text-amber-50',
    borderClass: 'border-amber-400/70',
    dotClass: 'bg-amber-400',
    hexColor: '#F59E0B',
    roleSummary: 'Ente rector que coordina y consolida el despliegue integral de los OSC en Falcón.',
  },

  // Articulación Militar / Defensa Integral
  {
    id: 'ZODI',
    shortLabel: 'ZODI',
    fullName: 'ZODI Nro. 12 Falcón (Zona Operativa de Defensa Integral)',
    category: 'militar_defensa',
    badgeClass: 'bg-[#2F4423] text-lime-100 border border-lime-500/75',
    markerClass: 'bg-[#2F4423] border-lime-300 text-lime-50',
    borderClass: 'border-lime-500/60',
    dotClass: 'bg-lime-500',
    hexColor: '#65A30D',
    roleSummary: 'Comando conjunto de Defensa Integral y articulación cívico-militar-policial estadal.',
  },
  {
    id: 'ADI',
    shortLabel: 'ADI',
    fullName: 'ADI Falcón (Área de Defensa Integral — ZODI 12)',
    category: 'militar_defensa',
    badgeClass: 'bg-[#283B22] text-lime-100 border border-lime-400/75',
    markerClass: 'bg-[#283B22] border-lime-300 text-lime-50',
    borderClass: 'border-lime-400/60',
    dotClass: 'bg-lime-400',
    hexColor: '#84CC16',
    roleSummary: 'Áreas de Defensa Integral subordinadas a la ZODI Nro. 12 Falcón (ej. ADI-121, ADI-122).',
  },
  {
    id: 'GNB',
    shortLabel: 'GNB',
    fullName: 'Guardia Nacional Bolivariana (CZ-13 Falcón)',
    category: 'militar_defensa',
    badgeClass: 'bg-[#1F4529] text-emerald-100 border border-emerald-400/75',
    markerClass: 'bg-[#1F4529] border-emerald-300 text-emerald-50',
    borderClass: 'border-emerald-500/60',
    dotClass: 'bg-emerald-500',
    hexColor: '#10B981',
    roleSummary: 'Orden interno, resguardo nacional, puntos de atención al ciudadano y control vial/costero.',
  },
  {
    id: 'CONAS',
    shortLabel: 'CONAS',
    fullName: 'CONAS Falcón (Comando Nacional Antiextorsión y Secuestro)',
    category: 'militar_defensa',
    badgeClass: 'bg-zinc-950 text-amber-300 border border-amber-400/85',
    markerClass: 'bg-zinc-950 border-amber-400 text-amber-300',
    borderClass: 'border-amber-400/75',
    dotClass: 'bg-amber-400',
    hexColor: '#FBBF24',
    roleSummary: 'Operaciones tácticas especializadas contra extorsión, secuestro y grupos estructurados (GAES-13).',
  },

  // Cuerpos Policiales y de Investigación
  {
    id: 'POLIFALCON',
    shortLabel: 'Polifalcón',
    fullName: 'Polifalcón — Policía del Estado Falcón (Brazo Policial Principal)',
    category: 'policial_investigacion',
    isPrimaryPolice: true,
    badgeClass: 'bg-[#103D88] text-sky-50 border border-sky-400/85',
    markerClass: 'bg-[#103D88] border-sky-300 text-white',
    borderClass: 'border-sky-400/70',
    dotClass: 'bg-sky-400',
    hexColor: '#2563EB',
    roleSummary: 'Brazo ejecutor policial principal del Estado Falcón, CCP regionales, estaciones y patrullaje vial.',
  },
  {
    id: 'PNB',
    shortLabel: 'PNB',
    fullName: 'CPNB — Policía Nacional Bolivariana (Falcón)',
    category: 'policial_investigacion',
    badgeClass: 'bg-[#0C1D42] text-blue-100 border border-blue-400/75',
    markerClass: 'bg-[#0C1D42] border-blue-300 text-blue-50',
    borderClass: 'border-blue-500/65',
    dotClass: 'bg-blue-500',
    hexColor: '#1D4ED8',
    roleSummary: 'Seguridad ciudadana nacional, tránsito terrestre, Cuadrantes de Paz y divisiones especializadas.',
  },
  {
    id: 'POLIMIRANDA',
    shortLabel: 'Polimiranda',
    fullName: 'Polimiranda — Policía Municipal de Miranda (Coro)',
    category: 'policial_investigacion',
    badgeClass: 'bg-cyan-950 text-cyan-100 border border-cyan-400/75',
    markerClass: 'bg-cyan-800 border-cyan-200 text-white',
    borderClass: 'border-cyan-500/60',
    dotClass: 'bg-cyan-400',
    hexColor: '#06B6D4',
    roleSummary: 'Policía municipal preventiva, ordenanza y patrullaje de proximidad en Santa Ana de Coro.',
  },
  {
    id: 'POLICARIRUBANA',
    shortLabel: 'Policarirubana',
    fullName: 'Policarirubana — Policía Municipal de Carirubana (Punto Fijo)',
    category: 'policial_investigacion',
    badgeClass: 'bg-teal-950 text-teal-100 border border-teal-400/75',
    markerClass: 'bg-teal-800 border-teal-200 text-white',
    borderClass: 'border-teal-500/60',
    dotClass: 'bg-teal-400',
    hexColor: '#14B8A6',
    roleSummary: 'Seguridad municipal, patrullaje comercial y Cuadrantes de Paz en Punto Fijo y Carirubana.',
  },
  {
    id: 'CICPC',
    shortLabel: 'CICPC',
    fullName: 'CICPC — Cuerpo de Investigaciones Científicas, Penales y Criminalísticas',
    category: 'policial_investigacion',
    badgeClass: 'bg-slate-800 text-slate-100 border border-slate-400/80',
    markerClass: 'bg-slate-800 border-slate-300 text-white',
    borderClass: 'border-slate-500/75',
    dotClass: 'bg-slate-400',
    hexColor: '#64748B',
    roleSummary: 'Investigación penal, criminalística, verificación SIIPOL y esclarecimiento de delitos graves.',
  },
  {
    id: 'GOES',
    shortLabel: 'GOES',
    fullName: 'GOES — Grupo de Operaciones Estratégicas',
    category: 'policial_investigacion',
    badgeClass: 'bg-neutral-900 text-rose-200 border border-rose-500/80',
    markerClass: 'bg-neutral-900 border-rose-400 text-rose-100',
    borderClass: 'border-rose-500/65',
    dotClass: 'bg-rose-500',
    hexColor: '#E11D48',
    roleSummary: 'Unidad táctica de intervención estratégica y respuesta especial contra objetivos de alto riesgo.',
  },
  {
    id: 'SIPEF',
    shortLabel: 'SIPEF',
    fullName: 'SIPEF — Servicio de Investigación Penal del Estado Falcón',
    category: 'policial_investigacion',
    badgeClass: 'bg-indigo-950 text-indigo-100 border border-indigo-400/75',
    markerClass: 'bg-indigo-800 border-indigo-300 text-white',
    borderClass: 'border-indigo-400/65',
    dotClass: 'bg-indigo-400',
    hexColor: '#6366F1',
    roleSummary: 'Investigación penal estadal, inteligencia policial y soporte a procedimientos judiciales.',
  },

  // Gestión de Riesgo y Emergencias
  {
    id: 'BOMBEROS',
    shortLabel: 'Bomberos',
    fullName: 'Cuerpo de Bomberos del Estado Falcón',
    category: 'gestion_riesgo',
    badgeClass: 'bg-red-900/90 text-red-50 border border-red-400/85',
    markerClass: 'bg-red-700 border-red-200 text-white',
    borderClass: 'border-red-500/70',
    dotClass: 'bg-red-500',
    hexColor: '#EF4444',
    roleSummary: 'Combate de incendios estructurales/industriales/forestales, rescate y atención prehospitalaria.',
  },
  {
    id: 'PROTECCION_CIVIL',
    shortLabel: 'Protección Civil',
    fullName: 'Protección Civil (PC) — ZOEDAN Falcón',
    category: 'gestion_riesgo',
    badgeClass: 'bg-orange-800/90 text-orange-50 border border-orange-300/85',
    markerClass: 'bg-orange-600 border-orange-200 text-white',
    borderClass: 'border-orange-400/70',
    dotClass: 'bg-orange-500',
    hexColor: '#F97316',
    roleSummary: 'Gestión de riesgo, alertas hidrometeorológicas, rescate costero y atención ante desastres.',
  },
];

export const OSC_AGENCY_LIST = BUILT_IN_OSC_AGENCIES;

const BUILT_IN_MAP = new Map<string, OscAgencyMeta>(
  BUILT_IN_OSC_AGENCIES.map((a) => [a.id, a])
);

const AGENCY_ALIASES: Record<string, BuiltInOscAgencyId> = {
  SSC: 'SSC_FALCON',
  SSC_FALCON: 'SSC_FALCON',
  'SSC FALCON': 'SSC_FALCON',
  'SSC FALCÓN': 'SSC_FALCON',
  ZODI: 'ZODI',
  'ZODI-12': 'ZODI',
  'ZODI 12': 'ZODI',
  'ZODI FALCON': 'ZODI',
  'ZODI FALCÓN': 'ZODI',
  GNB: 'GNB',
  'GNB CZ-13': 'GNB',
  'CZ-13': 'GNB',
  CONAS: 'CONAS',
  'GAES-13': 'CONAS',
  POLIFALCON: 'POLIFALCON',
  'POLIFALCÓN': 'POLIFALCON',
  POLICIA_ESTADAL: 'POLIFALCON',
  CPEF: 'POLIFALCON',
  PNB: 'PNB',
  CPNB: 'PNB',
  POLIMIRANDA: 'POLIMIRANDA',
  POLICARIRUBANA: 'POLICARIRUBANA',
  CICPC: 'CICPC',
  GOES: 'GOES',
  SIPEF: 'SIPEF',
  SIIP: 'SIPEF',
  SIPET: 'SIPEF',
  BOMBEROS: 'BOMBEROS',
  PROTECCION_CIVIL: 'PROTECCION_CIVIL',
  'PROTECCIÓN CIVIL': 'PROTECCION_CIVIL',
  PC: 'PROTECCION_CIVIL',
  ZOEDAN: 'PROTECCION_CIVIL',
  ADI: 'ADI',
  'ADI-121': 'ADI',
  'ADI-122': 'ADI',
  'ADI-123': 'ADI',
  'ADI-124': 'ADI',
};

const CUSTOM_OSC_STORAGE_KEY = 'ssc_falcon_custom_osc_v1';

export function loadCustomOscAgencies(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_OSC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length >= 2)
      .map((item) => item.trim().slice(0, 60));
  } catch {
    return [];
  }
}

export function saveCustomOscAgencies(names: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = Array.from(
      new Set(
        names
          .map((n) => n.trim().slice(0, 60))
          .filter((n) => n.length >= 2)
      )
    );
    window.localStorage.setItem(CUSTOM_OSC_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota/storage errors
  }
}

export function normalizeOscAgencyId(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return 'POLIFALCON';
  const trimmed = raw.trim();
  if (!trimmed) return 'POLIFALCON';
  const upper = trimmed.toUpperCase();
  if (BUILT_IN_MAP.has(upper)) return upper;
  if (AGENCY_ALIASES[upper]) return AGENCY_ALIASES[upper];
  return trimmed;
}

export function isBuiltInOscAgency(id?: string | null): boolean {
  if (!id) return false;
  const norm = normalizeOscAgencyId(id);
  return BUILT_IN_MAP.has(norm);
}

export function getOscAgencyMeta(
  organismo?: string | null,
  fallbackCategory: OscCategoryId = 'otros_osc'
): OscAgencyMeta {
  const normalized = normalizeOscAgencyId(organismo);
  const builtIn = BUILT_IN_MAP.get(normalized);
  if (builtIn) return builtIn;

  const customLabel = (organismo || 'Otro OSC').trim().slice(0, 60) || 'Otro OSC';
  return {
    id: customLabel,
    shortLabel: customLabel.length > 18 ? `${customLabel.slice(0, 16)}…` : customLabel,
    fullName: `${customLabel} (OSC Articulado)`,
    category: fallbackCategory,
    isCustom: true,
    badgeClass: 'bg-violet-950/90 text-violet-100 border border-violet-400/75',
    markerClass: 'bg-violet-800 border-violet-200 text-white',
    borderClass: 'border-violet-500/65',
    dotClass: 'bg-violet-400',
    hexColor: '#8B5CF6',
    roleSummary: 'Órgano de Seguridad Ciudadana o ente articulado registrado dinámicamente.',
  };
}

/**
 * Backward-compatible resolver: legacy ZoneUnits without `organismo` map cleanly to
 * SSC_FALCON (for comando_zona / SSC-FALCON) or POLIFALCON (primary state police arm).
 */
export function resolveZoneUnitOsc(unit: Pick<ZoneUnit, 'organismo' | 'organismoCategoria' | 'nivel' | 'destacamento' | 'nombre' | 'codigo'>): OscAgencyMeta {
  if (unit.organismo && unit.organismo.trim()) {
    return getOscAgencyMeta(unit.organismo, unit.organismoCategoria ?? 'otros_osc');
  }
  if (unit.nivel === 'comando_zona' || unit.destacamento === 'SSC-FALCON') {
    return BUILT_IN_MAP.get('SSC_FALCON')!;
  }
  const haystack = `${unit.codigo} ${unit.nombre}`.toUpperCase();
  if (haystack.includes('ZODI')) return BUILT_IN_MAP.get('ZODI')!;
  if (/\bADI\b|ADI-\d/.test(haystack)) return BUILT_IN_MAP.get('ADI')!;
  if (haystack.includes('CONAS') || haystack.includes('GAES')) return BUILT_IN_MAP.get('CONAS')!;
  if (haystack.includes('GNB') || haystack.includes('CZ-13')) return BUILT_IN_MAP.get('GNB')!;
  if (haystack.includes('PNB') || haystack.includes('CPNB')) return BUILT_IN_MAP.get('PNB')!;
  if (haystack.includes('POLIMIRANDA')) return BUILT_IN_MAP.get('POLIMIRANDA')!;
  if (haystack.includes('POLICARIRUBANA')) return BUILT_IN_MAP.get('POLICARIRUBANA')!;
  if (haystack.includes('CICPC')) return BUILT_IN_MAP.get('CICPC')!;
  if (haystack.includes('GOES')) return BUILT_IN_MAP.get('GOES')!;
  if (haystack.includes('SIPEF')) return BUILT_IN_MAP.get('SIPEF')!;
  if (haystack.includes('BOMBERO')) return BUILT_IN_MAP.get('BOMBEROS')!;
  if (haystack.includes('PROTECCIÓN CIVIL') || haystack.includes('PROTECCION CIVIL') || haystack.includes('ZOEDAN')) {
    return BUILT_IN_MAP.get('PROTECCION_CIVIL')!;
  }
  return BUILT_IN_MAP.get('POLIFALCON')!;
}

/**
 * Returns true if the unit belongs to a police or military agency that holds detainees in custody.
 */
export function supportsDetaineeCustody(organismo?: string | null, category?: OscCategoryId): boolean {
  const meta = getOscAgencyMeta(organismo, category ?? 'otros_osc');
  if (meta.category === 'gestion_riesgo') return false;
  if (meta.id === 'BOMBEROS' || meta.id === 'PROTECCION_CIVIL' || meta.id === 'SSC_FALCON') {
    return false;
  }
  return true;
}

/**
 * Formats commander grade/title + name cleanly without duplicating grade if already included.
 */
export function formatUnitCommander(
  unit: Pick<ZoneUnit, 'comandanteGrado' | 'comandante'>
): string {
  const grado = (unit.comandanteGrado ?? '').trim();
  const nombre = (unit.comandante ?? '').trim();
  if (!grado && !nombre) return 'Por asignar';
  if (!grado) return nombre;
  if (!nombre) return grado;
  if (nombre.toLowerCase().startsWith(grado.toLowerCase())) return nombre;
  return `${grado} ${nombre}`;
}

/**
 * Returns agencies grouped by category for <optgroup> select inputs and multi-agency filters.
 */
export function getGroupedOscOptions(customAgencies: string[] = []): Array<{
  category: OscCategoryMeta;
  agencies: OscAgencyMeta[];
}> {
  const customMetas = Array.from(
    new Set(
      customAgencies
        .map((c) => c.trim())
        .filter((c) => c.length >= 2 && !isBuiltInOscAgency(c))
    )
  ).map((name) => getOscAgencyMeta(name, 'otros_osc'));

  return OSC_CATEGORIES.map((category) => {
    const builtIns = BUILT_IN_OSC_AGENCIES.filter((a) => a.category === category.id);
    return {
      category,
      agencies: category.id === 'otros_osc' ? customMetas : builtIns,
    };
  });
}

export function formatOscDisplayBadge(organismo?: string | null, _adiDetalle?: string | null): string {
  const meta = getOscAgencyMeta(organismo);
  return meta.shortLabel;
}
