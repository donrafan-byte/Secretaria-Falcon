import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Filter,
  MapPin,
  Shield,
  Skull,
  X,
} from 'lucide-react';
import {
  AGENCY_SHORT_LABELS,
  getDestacamentoMeta,
  type DestacamentoId,
  type FriendlyAgency,
  type FriendlyForce,
  type GangZone,
} from '../types/operations';
import {
  TRUJILLO_MUNICIPALITY_BOUNDARIES,
  type LatLngPoint,
  type MunicipalityBoundary,
} from '../data/trujilloBoundaries';

const AGENCY_CHART_HEX: Record<FriendlyAgency, string> = {
  SSC: '#0284C7',
  VEN911: '#E11D48',
  GNB: '#9F1239',
  PNB: '#2563EB',
  POLICIA_ESTADAL: '#38BDF8',
  POLICIA_MUNICIPAL: '#FACC15',
  SEBIN: '#4338CA',
  DGCIM: '#475569',
  SIPET: '#0891B2',
  CONAS: '#64748B',
  CICPC: '#22C55E',
  GUARDACOSTAS: '#14B8A6',
  ZODI: '#D97706',
  EJERCITO: '#65A30D',
  MILICIA: '#E6D5B8',
  PROTECCION_CIVIL: '#F97316',
  BOMBEROS: '#DC2626',
  HOSPITAL: '#E11D48',
  CENTRO_SALUD: '#10B981',
  GOBERNACION: '#9333EA',
  ALCALDIA: '#7C3AED',
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isPointInPolygon(point: LatLngPoint, polygon: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const MUNICIPALITY_ALIASES: Record<string, string[]> = {
  falcon: ['pueblo nuevo', 'adicora', 'buena vista', 'jadacaquiva', 'moruy', 'baraived', 'cabo san roman', 'el vinculo'],
  los_taques: ['los taques', 'judibana', 'amuay', 'villa marina', 'el pico'],
  carirubana: ['carirubana', 'punto fijo', 'punta cardon', 'santa ana', 'las piedras', 'caja de agua', 'guaranao'],
  miranda: ['miranda', 'coro', 'santa ana de coro', 'san antonio', 'san gabriel', 'mitare', 'sabaneta', 'guzman guillermo', 'rio seco', 'medanos'],
  colina: ['colina', 'la vela', 'la vela de coro', 'guaybacoa', 'acurigua', 'las calderas', 'macoruca'],
  zamora: ['zamora', 'cumarebo', 'puerto cumarebo', 'la cienaga', 'la soledad', 'pueblo cumarebo', 'zazarida'],
  tocopero: ['tocopero', 'santa rosa'],
  piritu: ['piritu', 'san jose de la costa', 'campechano'],
  sucre: ['sucre', 'la cruz de taratara', 'pecaya'],
  bolivar: ['bolivar', 'san luis', 'aracua', 'pena blanca'],
  petit: ['petit', 'cabure', 'colina', 'curimagua'],
  federacion: ['federacion', 'churuguara', 'maparari', 'el pauji', 'agua larga', 'independencia'],
  union: ['union', 'santa cruz de bucaral', 'el charal', 'las vegas del tuy'],
  jacura: ['jacura', 'araurima', 'agua linda'],
  san_francisco: ['san francisco', 'mirimire', 'san lorenzo'],
  acosta: ['acosta', 'san juan de los cayos', 'capadare', 'la pastora', 'libertador'],
  cacique_manaure: ['cacique manaure', 'yaracal'],
  monsenor_iturriza: ['monsenor iturriza', 'chichiriviche', 'boca de tocuyo', 'tocuyo de la costa'],
  jose_laurencio_silva: ['jose laurencio silva', 'silva', 'tucacas', 'boca de aroa', 'morrocoy'],
  palmasola: ['palmasola'],
  urumaco: ['urumaco', 'bruzual'],
  buchivacoa: ['buchivacoa', 'capatarida', 'bariro', 'borojó', 'borojo', 'guajiro', 'seque', 'zazarida'],
  dabajuro: ['dabajuro'],
  mauroa: ['mauroa', 'mene de mauroa', 'casigua', 'san felix'],
  democracia: ['democracia', 'pedregal', 'agua clara', 'avaria', 'piedra grande', 'purureche'],
};

/**
 * Resolves any GangZone or FriendlyForce record to its Trujillo Municipality
 * using exact point-in-polygon geometry first, then sector text matching
 * (useful for lacustre zones over Lake Maracaibo), then nearest municipality centroid.
 */
export function resolveTrujilloMunicipality(
  sector: string,
  lat: number,
  lng: number
): MunicipalityBoundary {
  const hasValidCoords =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) > 0.1 &&
    Math.abs(lng) > 0.1;

  if (hasValidCoords) {
    for (const muni of TRUJILLO_MUNICIPALITY_BOUNDARIES) {
      const rings = muni.polygons ?? [muni.polygon];
      if (rings.some((ring) => isPointInPolygon({ lat, lng }, ring))) {
        return muni;
      }
    }
  }

  const normalizedSector = normalizeText(sector || '');
  if (normalizedSector) {
    for (const muni of TRUJILLO_MUNICIPALITY_BOUNDARIES) {
      const aliases = MUNICIPALITY_ALIASES[muni.id] ?? [];
      const candidates = [
        normalizeText(muni.nombre),
        normalizeText(muni.capital),
        ...aliases.map(normalizeText),
      ];
      if (candidates.some((term) => term.length >= 4 && normalizedSector.includes(term))) {
        return muni;
      }
    }
  }

  let closest = TRUJILLO_MUNICIPALITY_BOUNDARIES[0];
  let bestDistSq = Number.POSITIVE_INFINITY;
  if (hasValidCoords) {
    for (const muni of TRUJILLO_MUNICIPALITY_BOUNDARIES) {
      const dLat = lat - muni.center.lat;
      const dLng = lng - muni.center.lng;
      const distSq = dLat * dLat + dLng * dLng;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        closest = muni;
      }
    }
  }
  return closest;
}

interface MunicipalityIntelDatum {
  municipalityId: string;
  nombre: string;
  shortName: string;
  capital: string;
  destacamento: DestacamentoId;
  gedos: number;
  gedosActivas: number;
  gedosCriticas: number;
  aliadas: number;
  aliadasDisponibles: number;
  total: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: MunicipalityIntelDatum;
  }>;
}

const MunicipalityTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  const destLabel = getDestacamentoMeta(datum.destacamento).shortLabel;

  return (
    <div className="bg-[#0B1117]/95 border border-slate-700 rounded-md px-3 py-2.5 shadow-xl text-xs space-y-1.5 min-w-[210px]">
      <div className="border-b border-slate-800 pb-1.5">
        <div className="font-display text-sm font-bold text-white leading-tight">
          Municipio {datum.nombre}
        </div>
        <div className="text-[11px] text-slate-400">
          Capital: {datum.capital} · {destLabel}
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
            Bandas (GEDOs)
          </span>
          <span className="font-mono-tabular font-bold text-white">
            {datum.gedos}
            {datum.gedos > 0 && (
              <span className="text-[10px] font-normal text-slate-400 ml-1">
                ({datum.gedosActivas} act.
                {datum.gedosCriticas > 0 ? ` · ${datum.gedosCriticas} crít.` : ''})
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-sky-300 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 inline-block" />
            Fuerzas Aliadas
          </span>
          <span className="font-mono-tabular font-bold text-white">
            {datum.aliadas}
            {datum.aliadas > 0 && (
              <span className="text-[10px] font-normal text-slate-400 ml-1">
                ({datum.aliadasDisponibles} disp.)
              </span>
            )}
          </span>
        </div>
      </div>

      <div className="pt-1 border-t border-slate-800/80 text-[10px] text-slate-400">
        {datum.gedos > 0 && datum.aliadas === 0 ? (
          <span className="text-red-400 font-semibold">
            Alerta: Presencia GEDO sin puesto aliado registrado
          </span>
        ) : datum.gedos > datum.aliadas ? (
          <span className="text-amber-300 font-semibold">
            Atención: Más zonas GEDO que puestos aliados
          </span>
        ) : datum.total > 0 ? (
          <span className="text-emerald-400 font-semibold">
            Cobertura aliada presente en el municipio
          </span>
        ) : (
          <span>Sin registros de inteligencia en este municipio</span>
        )}
      </div>
    </div>
  );
};

interface AgencyTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      agency: FriendlyAgency;
      label: string;
      total: number;
      disponibles: number;
      color: string;
    };
  }>;
}

const AgencyTooltip: React.FC<AgencyTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-[#0B1117]/95 border border-slate-700 rounded-md px-3 py-2 shadow-xl text-xs space-y-1">
      <div className="font-semibold text-white">{item.label}</div>
      <div className="font-mono-tabular text-slate-300">
        Total: <strong className="text-white">{item.total}</strong> · Disponibles:{' '}
        <strong className="text-emerald-400">{item.disponibles}</strong>
      </div>
    </div>
  );
};

function shortenMunicipalityName(nombre: string): string {
  if (nombre === 'José Laurencio Silva') return 'J. L. Silva';
  if (nombre === 'Monseñor Iturriza') return 'M. Iturriza';
  if (nombre === 'Cacique Manaure') return 'C. Manaure';
  if (nombre === 'San Francisco') return 'S. Francisco';
  return nombre;
}

interface IntelligenceStatsPanelProps {
  gangZones: GangZone[];
  friendlyForces: FriendlyForce[];
  selectedMunicipalityId: string | null;
  onSelectMunicipality: (municipalityId: string | null) => void;
}

export const IntelligenceStatsPanel: React.FC<IntelligenceStatsPanelProps> = ({
  gangZones,
  friendlyForces,
  selectedMunicipalityId,
  onSelectMunicipality,
}) => {
  const [showAllMunicipalities, setShowAllMunicipalities] = useState(false);
  const [onlyActiveMode, setOnlyActiveMode] = useState(false);
  const [destacamentoFilter, setDestacamentoFilter] = useState<'ALL' | DestacamentoId>('ALL');
  const [collapsed, setCollapsed] = useState(false);

  const effectiveGangs = useMemo(
    () => (onlyActiveMode ? gangZones.filter((g) => g.activa) : gangZones),
    [gangZones, onlyActiveMode]
  );

  const effectiveForces = useMemo(
    () => (onlyActiveMode ? friendlyForces.filter((f) => f.disponible) : friendlyForces),
    [friendlyForces, onlyActiveMode]
  );

  const municipalityStats = useMemo<MunicipalityIntelDatum[]>(() => {
    const map = new Map<string, MunicipalityIntelDatum>();
    for (const m of TRUJILLO_MUNICIPALITY_BOUNDARIES) {
      map.set(m.id, {
        municipalityId: m.id,
        nombre: m.nombre,
        shortName: shortenMunicipalityName(m.nombre),
        capital: m.capital,
        destacamento: m.destacamento,
        gedos: 0,
        gedosActivas: 0,
        gedosCriticas: 0,
        aliadas: 0,
        aliadasDisponibles: 0,
        total: 0,
      });
    }

    for (const zone of effectiveGangs) {
      const muni = resolveTrujilloMunicipality(zone.sector, zone.lat, zone.lng);
      const entry = map.get(muni.id);
      if (entry) {
        entry.gedos += 1;
        if (zone.activa) entry.gedosActivas += 1;
        if (zone.nivelAmenaza === 'critico') entry.gedosCriticas += 1;
        entry.total += 1;
      }
    }

    for (const force of effectiveForces) {
      const muni = resolveTrujilloMunicipality(force.sector, force.lat, force.lng);
      const entry = map.get(muni.id);
      if (entry) {
        entry.aliadas += 1;
        if (force.disponible) entry.aliadasDisponibles += 1;
        entry.total += 1;
      }
    }

    return Array.from(map.values());
  }, [effectiveGangs, effectiveForces]);

  const chartData = useMemo(() => {
    let rows = municipalityStats;
    if (destacamentoFilter !== 'ALL') {
      rows = rows.filter((r) => r.destacamento === destacamentoFilter);
    }
    if (!showAllMunicipalities) {
      const withRecords = rows.filter((r) => r.total > 0);
      if (withRecords.length > 0) {
        rows = withRecords;
      }
    }
    return [...rows].sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.gedos !== a.gedos) return b.gedos - a.gedos;
      return a.nombre.localeCompare(b.nombre, 'es');
    });
  }, [municipalityStats, destacamentoFilter, showAllMunicipalities]);

  const agencyChartData = useMemo(() => {
    const counts = new Map<FriendlyAgency, { total: number; disponibles: number }>();
    const agencies = Object.keys(AGENCY_SHORT_LABELS) as FriendlyAgency[];
    for (const ag of agencies) {
      counts.set(ag, { total: 0, disponibles: 0 });
    }
    for (const force of effectiveForces) {
      if (selectedMunicipalityId) {
        const muni = resolveTrujilloMunicipality(force.sector, force.lat, force.lng);
        if (muni.id !== selectedMunicipalityId) continue;
      } else if (destacamentoFilter !== 'ALL') {
        const muni = resolveTrujilloMunicipality(force.sector, force.lat, force.lng);
        if (muni.destacamento !== destacamentoFilter) continue;
      }
      const curr = counts.get(force.organismo);
      if (curr) {
        curr.total += 1;
        if (force.disponible) curr.disponibles += 1;
      }
    }
    return agencies
      .map((agency) => ({
        agency,
        label: AGENCY_SHORT_LABELS[agency],
        total: counts.get(agency)?.total ?? 0,
        disponibles: counts.get(agency)?.disponibles ?? 0,
        color: AGENCY_CHART_HEX[agency],
      }))
      .sort((a, b) => b.total - a.total);
  }, [effectiveForces, selectedMunicipalityId, destacamentoFilter]);

  const summary = useMemo(() => {
    const activeGangs = gangZones.filter((g) => g.activa).length;
    const criticalGangs = gangZones.filter((g) => g.activa && g.nivelAmenaza === 'critico').length;
    const highGangs = gangZones.filter((g) => g.activa && g.nivelAmenaza === 'alto').length;
    const moderateGangs = gangZones.filter((g) => g.activa && g.nivelAmenaza === 'moderado').length;
    const availableForces = friendlyForces.filter((f) => f.disponible).length;
    const municipalitiesWithData = municipalityStats.filter((m) => m.total > 0).length;
    const municipalitiesWithGangs = municipalityStats.filter((m) => m.gedos > 0).length;
    const topGedoMuni = [...municipalityStats]
      .filter((m) => m.gedos > 0)
      .sort((a, b) => b.gedos - a.gedos || b.gedosCriticas - a.gedosCriticas)[0] ?? null;

    return {
      activeGangs,
      criticalGangs,
      highGangs,
      moderateGangs,
      availableForces,
      municipalitiesWithData,
      municipalitiesWithGangs,
      topGedoMuni,
    };
  }, [gangZones, friendlyForces, municipalityStats]);

  const selectedMuniObj = useMemo(
    () =>
      selectedMunicipalityId
        ? TRUJILLO_MUNICIPALITY_BOUNDARIES.find((m) => m.id === selectedMunicipalityId) ?? null
        : null,
    [selectedMunicipalityId]
  );

  const handleBarClick = (entry: { municipalityId?: string; payload?: MunicipalityIntelDatum }) => {
    const clickedId = entry?.municipalityId ?? entry?.payload?.municipalityId;
    if (!clickedId) return;
    onSelectMunicipality(selectedMunicipalityId === clickedId ? null : clickedId);
  };

  return (
    <section className="bg-[#111822] border border-slate-800 rounded-lg overflow-hidden">
      {/* Panel Header */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#0E151E] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-tight">
              Resumen Estadístico de Inteligencia por Municipio
            </h2>
            <p className="text-xs text-slate-400">
              Comparativa en tiempo real de zonas de bandas (GEDOs) y despliegue de Órganos de Seguridad Ciudadana (OSC) en los 25 municipios del Estado Falcón.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedMuniObj && (
            <button
              type="button"
              onClick={() => onSelectMunicipality(null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-900/60 border border-emerald-500/60 text-emerald-200 hover:bg-emerald-800/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Filter className="w-3 h-3" />
              Municipio: {selectedMuniObj.nombre}
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#192332] hover:bg-[#233247] border border-slate-700/80 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Mostrar Gráficos
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Ocultar Gráficos
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Strip (Always visible) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-800/80 border-b border-slate-800 bg-[#0D141D]">
        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
            <Skull className="w-3.5 h-3.5" />
            Zonas de Bandas (GEDOs)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
              {gangZones.length}
            </span>
            <span className="text-[11px] text-slate-400">
              {summary.activeGangs} activas
              {summary.criticalGangs > 0 && (
                <span className="text-red-400 font-semibold"> · {summary.criticalGangs} críticas</span>
              )}
            </span>
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300/90">
            <Shield className="w-3.5 h-3.5" />
            Fuerzas Aliadas
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
              {friendlyForces.length}
            </span>
            <span className="text-[11px] text-slate-400">
              <span className="text-emerald-400 font-semibold">{summary.availableForces}</span> disponibles
            </span>
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
            <MapPin className="w-3.5 h-3.5" />
            Cobertura Municipal
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
              {summary.municipalitiesWithData}
              <span className="text-base text-slate-500 font-normal"> / 25</span>
            </span>
            <span className="text-[11px] text-slate-400">
              {summary.municipalitiesWithGangs} con GEDOs
            </span>
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-300/90">
            <AlertTriangle className="w-3.5 h-3.5" />
            Mayor Concentración GEDO
          </div>
          <div className="mt-1 flex items-baseline gap-2 min-w-0">
            {summary.topGedoMuni ? (
              <>
                <span className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                  {summary.topGedoMuni.nombre}
                </span>
                <span className="text-[11px] font-mono-tabular text-amber-300 shrink-0">
                  {summary.topGedoMuni.gedos} GEDO{summary.topGedoMuni.gedos === 1 ? '' : 's'}
                </span>
              </>
            ) : (
              <span className="text-sm text-slate-400">Sin GEDOs registrados</span>
            )}
          </div>
        </div>
      </div>

      {/* Charts Body */}
      {!collapsed && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
                {(
                  [
                    { id: 'ALL', label: 'Todo Falcón' },
                    { id: 'REG-CENTRAL', label: 'Central' },
                    { id: 'REG-PARAGUANA', label: 'Paraguaná' },
                    { id: 'REG-COSTA', label: 'Costa' },
                    { id: 'REG-SIERRA', label: 'Sierra' },
                    { id: 'REG-OCCIDENTE', label: 'Occidente' },
                    { id: 'VIAL-FALCON', label: 'Vial' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDestacamentoFilter(item.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      destacamentoFilter === item.id
                        ? 'bg-[#1F2D40] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => setShowAllMunicipalities(false)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    !showAllMunicipalities
                      ? 'bg-[#1F2D40] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Solo con registros
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllMunicipalities(true)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    showAllMunicipalities
                      ? 'bg-[#1F2D40] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Los 25 municipios
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOnlyActiveMode((v) => !v)}
              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                onlyActiveMode
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200'
                  : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {onlyActiveMode ? 'Mostrando solo Activas / Disponibles' : 'Todos los estados (Activos e Inactivos)'}
            </button>
          </div>

          {/* Two-Chart Responsive Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Primary Grouped Bar Chart: GEDOs vs Fuerzas Aliadas por Municipio */}
            <div className="xl:col-span-8 bg-[#0B1117] border border-slate-800/90 rounded-md p-3.5 sm:p-4 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Zonas de Bandas (GEDOs) vs. Fuerzas Aliadas por Municipio
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Haz clic en cualquier barra para filtrar las tarjetas de inteligencia de ese municipio.
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {chartData.length} {chartData.length === 1 ? 'municipio' : 'municipios'}
                </span>
              </div>

              <div className="w-full h-[300px] sm:h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: -16, bottom: showAllMunicipalities || chartData.length > 8 ? 48 : 22 }}
                    barGap={4}
                  >
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: '#334155' }}
                      tickLine={false}
                      interval={0}
                      angle={showAllMunicipalities || chartData.length > 8 ? -35 : 0}
                      textAnchor={showAllMunicipalities || chartData.length > 8 ? 'end' : 'middle'}
                      height={showAllMunicipalities || chartData.length > 8 ? 60 : 30}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<MunicipalityTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      height={28}
                      wrapperStyle={{ fontSize: '12px', color: '#CBD5E1' }}
                    />
                    <Bar
                      dataKey="gedos"
                      name="Bandas (GEDOs)"
                      fill="#F59E0B"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      cursor="pointer"
                      onClick={(data) => handleBarClick(data as unknown as { municipalityId?: string; payload?: MunicipalityIntelDatum })}
                    >
                      {chartData.map((entry) => (
                        <Cell
                          key={`gedo-${entry.municipalityId}`}
                          fill={
                            selectedMunicipalityId && selectedMunicipalityId !== entry.municipalityId
                              ? 'rgba(245, 158, 11, 0.35)'
                              : '#F59E0B'
                          }
                        />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="aliadas"
                      name="Fuerzas Aliadas"
                      fill="#38BDF8"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      cursor="pointer"
                      onClick={(data) => handleBarClick(data as unknown as { municipalityId?: string; payload?: MunicipalityIntelDatum })}
                    >
                      {chartData.map((entry) => (
                        <Cell
                          key={`aliada-${entry.municipalityId}`}
                          fill={
                            selectedMunicipalityId && selectedMunicipalityId !== entry.municipalityId
                              ? 'rgba(56, 189, 248, 0.35)'
                              : '#38BDF8'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Secondary Chart: Fuerzas Aliadas por Organismo + Amenaza GEDO */}
            <div className="xl:col-span-4 bg-[#0B1117] border border-slate-800/90 rounded-md p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Fuerzas Aliadas por Organismo
                </h3>
                <p className="text-[11px] text-slate-400">
                  {selectedMuniObj
                    ? `Despliegue aliado en Municipio ${selectedMuniObj.nombre}`
                    : destacamentoFilter !== 'ALL'
                      ? `Jurisdicción ${getDestacamentoMeta(destacamentoFilter).shortLabel}`
                      : 'Distribución por cuerpo de seguridad en todo el Estado'}
                </p>
              </div>

              <div className="w-full h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={agencyChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: '#334155' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={82}
                      tick={{ fill: '#CBD5E1', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<AgencyTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    />
                    <Bar dataKey="total" name="Puestos Aliados" radius={[0, 4, 4, 0]} maxBarSize={18}>
                      {agencyChartData.map((entry) => (
                        <Cell key={entry.agency} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Compact GEDO Threat Breakdown */}
              <div className="pt-2.5 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
                <div className="bg-red-950/35 border border-red-500/35 rounded px-2 py-1.5">
                  <div className="text-[10px] font-semibold uppercase text-red-300">Críticas</div>
                  <div className="font-mono-tabular text-base font-bold text-white">
                    {summary.criticalGangs}
                  </div>
                </div>
                <div className="bg-amber-950/35 border border-amber-500/35 rounded px-2 py-1.5">
                  <div className="text-[10px] font-semibold uppercase text-amber-300">Altas</div>
                  <div className="font-mono-tabular text-base font-bold text-white">
                    {summary.highGangs}
                  </div>
                </div>
                <div className="bg-sky-950/35 border border-sky-500/35 rounded px-2 py-1.5">
                  <div className="text-[10px] font-semibold uppercase text-sky-300">Moderadas</div>
                  <div className="font-mono-tabular text-base font-bold text-white">
                    {summary.moderateGangs}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
