import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  BarChart3,
  Clock,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getDestacamentoMeta,
  getIncidentCategory,
  type DestacamentoId,
  type Incident,
  type IncidentCategoryGroup,
} from '../types/operations';

interface SectorResponseAnalyticsProps {
  incidents: Incident[];
  selectedDestacamento: DestacamentoId | 'ALL';
  presentationMode?: boolean;
  onSelectAllDestacamentos?: () => void;
  onLocateCoords?: (lat: number, lng: number, zoom?: number) => void;
}

interface SectorCategoryCounts {
  violento: number;
  seguridad: number;
  orden_publico: number;
  vial: number;
  ambiental: number;
}

interface SectorMetricRow extends SectorCategoryCounts {
  sectorKey: string;
  sector: string;
  shortLabel: string;
  municipio: string;
  destacamentoPredominante: DestacamentoId;
  volumenTotal: number;
  normalMediaCount: number;
  altaCriticaCount: number;
  abiertasCount: number;
  atendidasCount: number;
  cerradasCount: number;
  /** Average response time in minutes (rounded to 1 decimal), or null if no eligible records */
  tiempoRespuestaMin: number | null;
  /** Number of incidents used to compute tiempoRespuestaMin */
  muestrasTiempo: number;
  /** Dominant incident category in this sector */
  categoriaDominante: IncidentCategoryGroup;
  categoriaDominantePct: number;
  /** Percentage breakdown for normalized 100% chart mode */
  pctViolento: number;
  pctSeguridad: number;
  pctOrdenPublico: number;
  pctVial: number;
  pctAmbiental: number;
  /** Centroid coordinates for map focus */
  lat: number;
  lng: number;
  prioridad: 'critica' | 'reforzar' | 'estable' | 'sin_cierre';
}

type SortCriterion = 'volumen' | 'tiempo';
type SeverityScope = 'all' | 'high_critical';
type ResponseBasis = 'attended_only' | 'include_open';
type CategoryChartMode = 'count' | 'percent';

const THIRTY_DAYS_MS = 30 * 86_400_000;

interface CategoryMeta {
  key: IncidentCategoryGroup;
  pctKey:
    | 'pctViolento'
    | 'pctSeguridad'
    | 'pctOrdenPublico'
    | 'pctVial'
    | 'pctAmbiental';
  label: string;
  shortLabel: string;
  color: string;
  textClass: string;
}

const INCIDENT_CATEGORIES: CategoryMeta[] = [
  {
    key: 'violento',
    pctKey: 'pctViolento',
    label: 'Delitos Violentos',
    shortLabel: 'Violentos',
    color: '#EF4444',
    textClass: 'text-red-400',
  },
  {
    key: 'seguridad',
    pctKey: 'pctSeguridad',
    label: 'Delitos / Seg. Ciudadana',
    shortLabel: 'Delitos',
    color: '#F59E0B',
    textClass: 'text-amber-300',
  },
  {
    key: 'orden_publico',
    pctKey: 'pctOrdenPublico',
    label: 'Orden Público',
    shortLabel: 'Orden Público',
    color: '#A78BFA',
    textClass: 'text-violet-300',
  },
  {
    key: 'vial',
    pctKey: 'pctVial',
    label: 'Tránsito / Vial',
    shortLabel: 'Tránsito',
    color: '#38BDF8',
    textClass: 'text-sky-300',
  },
  {
    key: 'ambiental',
    pctKey: 'pctAmbiental',
    label: 'Ambiental',
    shortLabel: 'Ambiental',
    color: '#10B981',
    textClass: 'text-emerald-400',
  },
];

const CATEGORY_META_MAP: Record<IncidentCategoryGroup, CategoryMeta> = {
  violento: INCIDENT_CATEGORIES[0],
  seguridad: INCIDENT_CATEGORIES[1],
  orden_publico: INCIDENT_CATEGORIES[2],
  vial: INCIDENT_CATEGORIES[3],
  ambiental: INCIDENT_CATEGORIES[4],
};

function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return 'Sin cierre';
  if (minutes < 60) {
    return `${Math.round(minutes)} min`;
  }
  const totalMins = Math.round(minutes);
  const hours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function truncateAxisLabel(label: string, maxLen = 15): string {
  const clean = label.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

interface CustomTooltipPayloadItem {
  payload?: SectorMetricRow;
}

interface SectorTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  globalAvgMin: number | null;
  responseBasis: ResponseBasis;
}

const SectorAnalyticsTooltip: React.FC<SectorTooltipProps> = ({
  active,
  payload,
  globalAvgMin,
  responseBasis,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const deltaVsAvg =
    row.tiempoRespuestaMin !== null && globalAvgMin !== null
      ? Math.round(row.tiempoRespuestaMin - globalAvgMin)
      : null;

  return (
    <div className="bg-[#0B1117] border border-slate-700 rounded-md px-3.5 py-2.5 shadow-xl text-xs space-y-2 max-w-[280px]">
      <div className="border-b border-slate-800 pb-1.5">
        <div className="font-semibold text-white leading-snug">{row.sector}</div>
        <div className="text-[11px] text-slate-400">
          {row.municipio} ·{' '}
          {getDestacamentoMeta(row.destacamentoPredominante).shortLabel}
        </div>
      </div>

      <div className="space-y-1 font-mono-tabular">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Volumen (30d):</span>
          <span className="font-bold text-sky-300">{row.volumenTotal} incidencias</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Alta / Crítica:</span>
          <span className="font-semibold text-red-300">{row.altaCriticaCount}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Atendidas / Cerradas:</span>
          <span className="text-emerald-300">
            {row.atendidasCount + row.cerradasCount} / {row.volumenTotal}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800/80">
          <span className="text-slate-300">Prom. Respuesta:</span>
          <span className="font-bold text-amber-300">
            {formatDurationMinutes(row.tiempoRespuestaMin)}
          </span>
        </div>
        {deltaVsAvg !== null && (
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className="text-slate-500">Vs. promedio zona:</span>
            <span
              className={
                deltaVsAvg > 0
                  ? 'text-red-300 font-semibold'
                  : deltaVsAvg < 0
                    ? 'text-emerald-300 font-semibold'
                    : 'text-slate-300'
              }
            >
              {deltaVsAvg > 0 ? `+${deltaVsAvg} min` : `${deltaVsAvg} min`}
            </span>
          </div>
        )}
      </div>

      <div className="text-[10px] text-slate-500 leading-relaxed pt-1 border-t border-slate-800/70">
        {responseBasis === 'attended_only'
          ? `Calculado sobre ${row.muestrasTiempo} evento(s) con atención o cierre registrado.`
          : `Incluye eventos atendidos y tiempo transcurrido en ${row.abiertasCount} abierta(s).`}
      </div>
    </div>
  );
};

interface CategoryTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}

const CategoryBreakdownTooltip: React.FC<CategoryTooltipProps> = ({
  active,
  payload,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const dominantMeta = CATEGORY_META_MAP[row.categoriaDominante] ?? INCIDENT_CATEGORIES[1];

  return (
    <div className="bg-[#0B1117] border border-slate-700 rounded-md px-3.5 py-2.5 shadow-xl text-xs space-y-2 min-w-[235px]">
      <div className="border-b border-slate-800 pb-1.5">
        <div className="font-semibold text-white leading-snug">{row.sector}</div>
        <div className="text-[11px] text-slate-400">
          {row.municipio} · {row.volumenTotal} incidencia{row.volumenTotal === 1 ? '' : 's'} (30d)
        </div>
      </div>

      <div className="space-y-1 font-mono-tabular">
        {INCIDENT_CATEGORIES.map((cat) => {
          const count = row[cat.key];
          const pct = row.volumenTotal > 0 ? Math.round((count / row.volumenTotal) * 100) : 0;
          return (
            <div key={cat.key} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                {cat.label}
              </span>
              <span className={count > 0 ? 'font-semibold text-white' : 'text-slate-600'}>
                {count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-400">Predomina:</span>
        <span className={`font-semibold ${dominantMeta.textClass}`}>
          {dominantMeta.shortLabel} ({row.categoriaDominantePct}%)
        </span>
      </div>
    </div>
  );
};

export const SectorResponseAnalytics: React.FC<SectorResponseAnalyticsProps> = ({
  incidents,
  selectedDestacamento,
  presentationMode = false,
  onSelectAllDestacamentos,
  onLocateCoords,
}) => {
  const [sortBy, setSortBy] = useState<SortCriterion>('volumen');
  const [severityScope, setSeverityScope] = useState<SeverityScope>('all');
  const [responseBasis, setResponseBasis] = useState<ResponseBasis>('attended_only');
  const [categoryChartMode, setCategoryChartMode] = useState<CategoryChartMode>('count');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<
    IncidentCategoryGroup | 'ALL'
  >('ALL');

  const analytics = useMemo(() => {
    const nowMs = Date.now();
    const cutoffMs = nowMs - THIRTY_DAYS_MS;

    const last30dIncidents = incidents.filter((inc) => {
      const createdMs = inc.createdAt?.toMillis ? inc.createdAt.toMillis() : 0;
      if (createdMs === 0 || createdMs < cutoffMs) return false;
      if (
        severityScope === 'high_critical' &&
        inc.severidad !== 'alta' &&
        inc.severidad !== 'critica'
      ) {
        return false;
      }
      return true;
    });

    interface Accumulator extends SectorCategoryCounts {
      sector: string;
      municipio: string;
      destCounts: Map<DestacamentoId, number>;
      volumenTotal: number;
      normalMediaCount: number;
      altaCriticaCount: number;
      abiertasCount: number;
      atendidasCount: number;
      cerradasCount: number;
      attendedMinutesSum: number;
      attendedSamples: number;
      allElapsedMinutesSum: number;
      allElapsedSamples: number;
      latSum: number;
      lngSum: number;
      coordCount: number;
    }

    const bySector = new Map<string, Accumulator>();
    const globalCategoryTotals: SectorCategoryCounts = {
      violento: 0,
      seguridad: 0,
      orden_publico: 0,
      vial: 0,
      ambiental: 0,
    };

    for (const inc of last30dIncidents) {
      const rawSector = (inc.sector || inc.municipio || 'Sector no especificado').trim();
      const normalizedKey = rawSector.toLocaleLowerCase('es-VE');
      const municipio = (inc.municipio || 'Miranda').trim();
      const dest: DestacamentoId = inc.destacamento || 'REG-CENTRAL';
      const category = getIncidentCategory(inc.tipo);

      globalCategoryTotals[category] += 1;

      let acc = bySector.get(normalizedKey);
      if (!acc) {
        acc = {
          sector: rawSector,
          municipio,
          destCounts: new Map(),
          volumenTotal: 0,
          normalMediaCount: 0,
          altaCriticaCount: 0,
          abiertasCount: 0,
          atendidasCount: 0,
          cerradasCount: 0,
          violento: 0,
          seguridad: 0,
          orden_publico: 0,
          vial: 0,
          ambiental: 0,
          attendedMinutesSum: 0,
          attendedSamples: 0,
          allElapsedMinutesSum: 0,
          allElapsedSamples: 0,
          latSum: 0,
          lngSum: 0,
          coordCount: 0,
        };
        bySector.set(normalizedKey, acc);
      }

      acc.volumenTotal += 1;
      acc[category] += 1;
      acc.destCounts.set(dest, (acc.destCounts.get(dest) ?? 0) + 1);

      if (inc.severidad === 'alta' || inc.severidad === 'critica') {
        acc.altaCriticaCount += 1;
      } else {
        acc.normalMediaCount += 1;
      }

      if (inc.estado === 'abierta') acc.abiertasCount += 1;
      else if (inc.estado === 'en_atencion') acc.atendidasCount += 1;
      else if (inc.estado === 'cerrada') acc.cerradasCount += 1;

      if (Number.isFinite(inc.lat) && Number.isFinite(inc.lng)) {
        acc.latSum += inc.lat;
        acc.lngSum += inc.lng;
        acc.coordCount += 1;
      }

      const createdMs = inc.createdAt?.toMillis ? inc.createdAt.toMillis() : 0;
      const updatedMs = inc.updatedAt?.toMillis ? inc.updatedAt.toMillis() : 0;

      if (createdMs > 0) {
        if (inc.estado !== 'abierta' && updatedMs >= createdMs) {
          const mins = Math.max(1, (updatedMs - createdMs) / 60_000);
          acc.attendedMinutesSum += mins;
          acc.attendedSamples += 1;
          acc.allElapsedMinutesSum += mins;
          acc.allElapsedSamples += 1;
        } else {
          const openMins = Math.max(1, (nowMs - createdMs) / 60_000);
          acc.allElapsedMinutesSum += openMins;
          acc.allElapsedSamples += 1;
        }
      }
    }

    let globalSum = 0;
    let globalSamples = 0;
    let totalAttendedOrClosed = 0;

    const rawRows = Array.from(bySector.entries()).map(([sectorKey, acc]) => {
      totalAttendedOrClosed += acc.atendidasCount + acc.cerradasCount;

      const useSamples =
        responseBasis === 'attended_only' ? acc.attendedSamples : acc.allElapsedSamples;
      const useSum =
        responseBasis === 'attended_only' ? acc.attendedMinutesSum : acc.allElapsedMinutesSum;

      if (useSamples > 0) {
        globalSum += useSum;
        globalSamples += useSamples;
      }

      const avgMin =
        useSamples > 0 ? Math.round((useSum / useSamples) * 10) / 10 : null;

      let topDest: DestacamentoId = 'REG-CENTRAL';
      let topDestCount = -1;
      acc.destCounts.forEach((count, destId) => {
        if (count > topDestCount) {
          topDest = destId;
          topDestCount = count;
        }
      });

      // Dominant incident category for this sector
      let dominantCat: IncidentCategoryGroup = 'seguridad';
      let dominantCount = -1;
      for (const meta of INCIDENT_CATEGORIES) {
        if (acc[meta.key] > dominantCount) {
          dominantCount = acc[meta.key];
          dominantCat = meta.key;
        }
      }

      const total = Math.max(1, acc.volumenTotal);
      const pctViolento = Math.round((acc.violento / total) * 1000) / 10;
      const pctSeguridad = Math.round((acc.seguridad / total) * 1000) / 10;
      const pctOrdenPublico = Math.round((acc.orden_publico / total) * 1000) / 10;
      const pctVial = Math.round((acc.vial / total) * 1000) / 10;
      const pctAmbiental = Math.round((acc.ambiental / total) * 1000) / 10;

      return {
        sectorKey,
        sector: acc.sector,
        shortLabel: truncateAxisLabel(acc.sector, 14),
        municipio: acc.municipio,
        destacamentoPredominante: topDest,
        volumenTotal: acc.volumenTotal,
        normalMediaCount: acc.normalMediaCount,
        altaCriticaCount: acc.altaCriticaCount,
        abiertasCount: acc.abiertasCount,
        atendidasCount: acc.atendidasCount,
        cerradasCount: acc.cerradasCount,
        violento: acc.violento,
        seguridad: acc.seguridad,
        orden_publico: acc.orden_publico,
        vial: acc.vial,
        ambiental: acc.ambiental,
        categoriaDominante: dominantCat,
        categoriaDominantePct: Math.round((dominantCount / total) * 100),
        pctViolento,
        pctSeguridad,
        pctOrdenPublico,
        pctVial,
        pctAmbiental,
        tiempoRespuestaMin: avgMin,
        muestrasTiempo: useSamples,
        lat: acc.coordCount > 0 ? acc.latSum / acc.coordCount : 11.4045,
        lng: acc.coordCount > 0 ? acc.lngSum / acc.coordCount : -69.6734,
      };
    });

    const globalAvgMin =
      globalSamples > 0 ? Math.round((globalSum / globalSamples) * 10) / 10 : null;

    const rows: SectorMetricRow[] = rawRows.map((r) => {
      let prioridad: SectorMetricRow['prioridad'] = 'estable';
      if (r.tiempoRespuestaMin === null) {
        prioridad = 'sin_cierre';
      } else if (
        r.altaCriticaCount >= 2 ||
        (globalAvgMin !== null && r.tiempoRespuestaMin > globalAvgMin * 1.25 && r.volumenTotal >= 2)
      ) {
        prioridad = 'critica';
      } else if (
        r.abiertasCount > 0 ||
        (globalAvgMin !== null && r.tiempoRespuestaMin > globalAvgMin)
      ) {
        prioridad = 'reforzar';
      }
      return { ...r, prioridad };
    });

    rows.sort((a, b) => {
      if (sortBy === 'tiempo') {
        const ta = a.tiempoRespuestaMin ?? -1;
        const tb = b.tiempoRespuestaMin ?? -1;
        if (tb !== ta) return tb - ta;
        return b.volumenTotal - a.volumenTotal;
      }
      if (b.volumenTotal !== a.volumenTotal) return b.volumenTotal - a.volumenTotal;
      return (b.tiempoRespuestaMin ?? -1) - (a.tiempoRespuestaMin ?? -1);
    });

    // Category-sorted rows for the stacked type chart when a specific category is focused
    const categoryChartRows =
      activeCategoryFilter === 'ALL'
        ? rows.slice(0, 10)
        : [...rows]
            .filter((r) => r[activeCategoryFilter] > 0)
            .sort((a, b) => b[activeCategoryFilter] - a[activeCategoryFilter])
            .slice(0, 10);

    const topVolumeSector =
      [...rows].sort((a, b) => b.volumenTotal - a.volumenTotal)[0] ?? null;
    const slowestSector =
      [...rows]
        .filter((r) => r.tiempoRespuestaMin !== null)
        .sort((a, b) => (b.tiempoRespuestaMin ?? 0) - (a.tiempoRespuestaMin ?? 0))[0] ?? null;

    const highCriticalTotal = last30dIncidents.filter(
      (i) => i.severidad === 'alta' || i.severidad === 'critica'
    ).length;

    const attentionRate =
      last30dIncidents.length > 0
        ? Math.round((totalAttendedOrClosed / last30dIncidents.length) * 100)
        : 0;

    return {
      total30d: last30dIncidents.length,
      highCriticalTotal,
      totalAttendedOrClosed,
      attentionRate,
      globalAvgMin,
      globalCategoryTotals,
      sectorCount: rows.length,
      rows,
      chartRows: rows.slice(0, 10),
      categoryChartRows,
      topVolumeSector,
      slowestSector,
    };
  }, [incidents, severityScope, responseBasis, sortBy, activeCategoryFilter]);

  const priorityLabel: Record<
    SectorMetricRow['prioridad'],
    { text: string; colorClass: string }
  > = {
    critica: { text: 'Atención Crítica', colorClass: 'text-red-400 font-semibold' },
    reforzar: { text: 'Reforzar Sector', colorClass: 'text-amber-300 font-semibold' },
    estable: { text: 'Bajo Control', colorClass: 'text-emerald-400 font-medium' },
    sin_cierre: { text: 'Pendiente Atención', colorClass: 'text-slate-400 font-medium' },
  };

  const visibleCategories =
    activeCategoryFilter === 'ALL'
      ? INCIDENT_CATEGORIES
      : INCIDENT_CATEGORIES.filter((c) => c.key === activeCategoryFilter);

  return (
    <section
      aria-label="Análisis de Tiempo de Respuesta y Volumen de Incidencias por Sector (30 días)"
      className="bg-[#111822] border border-slate-800 rounded-lg overflow-hidden"
    >
      {/* Panel Header & Interactive Controls */}
      <div className="p-4 md:p-5 border-b border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-lg md:text-xl font-bold text-white leading-tight">
              Tiempo de Respuesta y Volumen de Incidencias por Sector (Últimos 30 Días)
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Correlación entre carga operativa sectorial y tiempo promedio de atención (
            {selectedDestacamento === 'ALL'
              ? 'Jurisdicción completa SSC Falcón'
              : getDestacamentoMeta(selectedDestacamento).nombreCompleto}
            ) · {analytics.sectorCount} sector{analytics.sectorCount === 1 ? '' : 'es'} con actividad
          </p>
        </div>

        {/* Functional Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Filtro de severidad"
            className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5"
          >
            <button
              type="button"
              onClick={() => setSeverityScope('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityScope === 'all'
                  ? 'bg-[#1F2D40] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todas las severidades
            </button>
            <button
              type="button"
              onClick={() => setSeverityScope('high_critical')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityScope === 'high_critical'
                  ? 'bg-red-900/70 text-red-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Solo Alta / Crítica
            </button>
          </div>

          <div
            role="group"
            aria-label="Base de cálculo del tiempo de respuesta"
            className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5"
          >
            <button
              type="button"
              onClick={() => setResponseBasis('attended_only')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                responseBasis === 'attended_only'
                  ? 'bg-[#1F2D40] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Tiempo real desde creación hasta atención o cierre"
            >
              Atendidas
            </button>
            <button
              type="button"
              onClick={() => setResponseBasis('include_open')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                responseBasis === 'include_open'
                  ? 'bg-amber-900/60 text-amber-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Incluye tiempo de espera acumulado en incidencias abiertas"
            >
              Con abiertas
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'volumen' ? 'tiempo' : 'volumen'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0B1117] hover:bg-[#182332] border border-slate-800 text-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Cambiar orden del gráfico y tabla"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-sky-400" />
            Orden: {sortBy === 'volumen' ? 'Volumen' : 'Tiempo Resp.'}
          </button>
        </div>
      </div>

      {/* Flat Metric Strip (Single-Elevation, Hairline Dividers, Tabular Figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 bg-[#0E151E] border-b border-slate-800">
        <div className="px-4 py-3 space-y-0.5">
          <div className="text-xs text-slate-400">Volumen Total (30 días)</div>
          <div className="font-mono-tabular text-xl font-bold text-white">
            {analytics.total30d}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-tabular">
            {analytics.highCriticalTotal} alta/crítica · {analytics.attentionRate}% atendidas
          </div>
        </div>

        <div className="px-4 py-3 space-y-0.5">
          <div className="text-xs text-slate-400">Promedio Respuesta SSC</div>
          <div className="font-mono-tabular text-xl font-bold text-amber-300">
            {formatDurationMinutes(analytics.globalAvgMin)}
          </div>
          <div className="text-[11px] text-slate-400">
            {responseBasis === 'attended_only'
              ? 'Creación → atención/cierre'
              : 'Atendidas + espera activa'}
          </div>
        </div>

        <div className="px-4 py-3 space-y-0.5">
          <div className="text-xs text-slate-400">Sector Mayor Volumen</div>
          <div className="text-sm font-semibold text-sky-300 truncate pt-0.5">
            {analytics.topVolumeSector ? analytics.topVolumeSector.sector : 'Sin registros'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-tabular">
            {analytics.topVolumeSector
              ? `${analytics.topVolumeSector.volumenTotal} eventos · ${analytics.topVolumeSector.municipio}`
              : 'Últimos 30 días'}
          </div>
        </div>

        <div className="px-4 py-3 space-y-0.5">
          <div className="text-xs text-slate-400">Sector Mayor Demora</div>
          <div className="text-sm font-semibold text-red-300 truncate pt-0.5">
            {analytics.slowestSector ? analytics.slowestSector.sector : 'Sin cierres aún'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-tabular">
            {analytics.slowestSector
              ? `${formatDurationMinutes(analytics.slowestSector.tiempoRespuestaMin)} promedio · ${analytics.slowestSector.municipio}`
              : 'Cambia a "Con abiertas" para medir espera'}
          </div>
        </div>
      </div>

      {/* Main Content: Empty State OR Charts + Sector Table */}
      {analytics.total30d === 0 ? (
        <div className="p-8 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#0B1117] border border-slate-800 text-slate-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-semibold text-white">
              Sin incidencias registradas en los últimos 30 días
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {severityScope === 'high_critical'
                ? 'No existen novedades de severidad Alta o Crítica en este filtro durante los últimos 30 días.'
                : 'Cuando se registren novedades en el módulo de Criminalidad o en el Mapa Táctico, aquí aparecerán automáticamente el volumen por sector, el desglose por tipo y los tiempos de respuesta.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {severityScope === 'high_critical' && (
              <button
                type="button"
                onClick={() => setSeverityScope('all')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243248] border border-slate-700 text-white rounded-md cursor-pointer"
              >
                Ver todas las severidades
              </button>
            )}
            {selectedDestacamento !== 'ALL' && onSelectAllDestacamentos && (
              <button
                type="button"
                onClick={onSelectAllDestacamentos}
                className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
              >
                Ver todo el Estado (SSC Falcón)
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Chart 1: Recharts Dual-Axis ComposedChart (Volume vs Average Response Time) */}
          <div className="p-4 md:p-5 space-y-2">
            {responseBasis === 'attended_only' && analytics.globalAvgMin === null && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Todas las incidencias de los últimos 30 días permanecen en estado &ldquo;Abierta&rdquo;.
                </span>
                <button
                  type="button"
                  onClick={() => setResponseBasis('include_open')}
                  className="text-xs font-semibold text-amber-100 underline hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Medir tiempo de espera actual
                </button>
              </div>
            )}

            <div className={presentationMode ? 'h-80 w-full' : 'h-72 w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={analytics.chartRows}
                  margin={{ top: 12, right: 16, left: -8, bottom: 18 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: '#CBD5E1', fontSize: 11 }}
                    axisLine={{ stroke: '#334155' }}
                    tickLine={false}
                    interval={0}
                    angle={analytics.chartRows.length > 6 ? -20 : 0}
                    textAnchor={analytics.chartRows.length > 6 ? 'end' : 'middle'}
                    height={analytics.chartRows.length > 6 ? 48 : 28}
                  />
                  <YAxis
                    yAxisId="volume"
                    allowDecimals={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: 'Incidencias',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 16,
                      fill: '#64748B',
                      fontSize: 10,
                    }}
                  />
                  <YAxis
                    yAxisId="response"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fill: '#FBBF24', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`)}
                    label={{
                      value: 'Prom. Respuesta',
                      angle: 90,
                      position: 'insideRight',
                      offset: 10,
                      fill: '#D97706',
                      fontSize: 10,
                    }}
                  />
                  <Tooltip
                    content={
                      <SectorAnalyticsTooltip
                        globalAvgMin={analytics.globalAvgMin}
                        responseBasis={responseBasis}
                      />
                    }
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                    iconType="square"
                  />
                  {analytics.globalAvgMin !== null && (
                    <ReferenceLine
                      yAxisId="response"
                      y={analytics.globalAvgMin}
                      stroke="#F59E0B"
                      strokeDasharray="4 4"
                      strokeOpacity={0.65}
                      label={{
                        value: `Prom. SSC (${formatDurationMinutes(analytics.globalAvgMin)})`,
                        position: 'insideTopRight',
                        fill: '#FCD34D',
                        fontSize: 10,
                      }}
                    />
                  )}
                  <Bar
                    yAxisId="volume"
                    dataKey="normalMediaCount"
                    name="Incidencias Baja / Media"
                    stackId="vol"
                    fill="#38BDF8"
                    maxBarSize={38}
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    yAxisId="volume"
                    dataKey="altaCriticaCount"
                    name="Incidencias Alta / Crítica"
                    stackId="vol"
                    fill="#EF4444"
                    maxBarSize={38}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="response"
                    type="monotone"
                    dataKey="tiempoRespuestaMin"
                    name="Prom. Tiempo de Respuesta (min)"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0B1117', stroke: '#F59E0B', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#F59E0B', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Stacked Incident Volume by Category & Sector (Last 30 Days) */}
          <div className="border-t border-slate-800 p-4 md:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <h3 className="font-display text-base md:text-lg font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-sky-400 shrink-0" />
                  Desglose de Incidencias por Tipo y Sector (Últimos 30 Días)
                </h3>
                <p className="text-xs text-slate-400">
                  Distribución por tipología operativa (Delitos Violentos, Seguridad Ciudadana, Orden Público, Tránsito y Ambiental) para focalizar el pie de fuerza.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Modo de visualización del desglose por tipo"
                  className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setCategoryChartMode('count')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryChartMode === 'count'
                        ? 'bg-[#1F2D40] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Cantidad
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryChartMode('percent')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryChartMode === 'percent'
                        ? 'bg-[#1F2D40] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Proporción (%)
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Category Breakdown Selector (Working Filter Controls) */}
            <div
              role="group"
              aria-label="Filtrar por tipo de incidencia"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('ALL')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategoryFilter === 'ALL'
                    ? 'bg-[#1F2D40] border-slate-600 text-white'
                    : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Todas{' '}
                <span className="font-mono-tabular text-slate-300">({analytics.total30d})</span>
              </button>

              {INCIDENT_CATEGORIES.map((cat) => {
                const totalForCat = analytics.globalCategoryTotals[cat.key];
                const sharePct =
                  analytics.total30d > 0
                    ? Math.round((totalForCat / analytics.total30d) * 100)
                    : 0;
                const isSelected = activeCategoryFilter === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() =>
                      setActiveCategoryFilter((curr) => (curr === cat.key ? 'ALL' : cat.key))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#1F2D40] border-slate-500 text-white'
                        : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span>{cat.shortLabel}</span>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      {totalForCat} · {sharePct}%
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Stacked Category BarChart */}
            {analytics.categoryChartRows.length === 0 ? (
              <div className="p-6 text-center rounded-md bg-[#0B1117] border border-slate-800 text-xs text-slate-400 space-y-2">
                <p>
                  No se registraron incidencias de la categoría{' '}
                  <strong className="text-slate-200">
                    {activeCategoryFilter === 'ALL'
                      ? 'seleccionada'
                      : CATEGORY_META_MAP[activeCategoryFilter].label}
                  </strong>{' '}
                  en los últimos 30 días.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('ALL')}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#192332] hover:bg-[#243248] border border-slate-700 text-white rounded-md cursor-pointer"
                >
                  Mostrar todas las categorías
                </button>
              </div>
            ) : (
              <div className={presentationMode ? 'h-80 w-full' : 'h-72 w-full'}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.categoryChartRows}
                    margin={{ top: 10, right: 14, left: -8, bottom: 18 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fill: '#CBD5E1', fontSize: 11 }}
                      axisLine={{ stroke: '#334155' }}
                      tickLine={false}
                      interval={0}
                      angle={analytics.categoryChartRows.length > 6 ? -20 : 0}
                      textAnchor={analytics.categoryChartRows.length > 6 ? 'end' : 'middle'}
                      height={analytics.categoryChartRows.length > 6 ? 48 : 28}
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={categoryChartMode === 'percent' ? [0, 100] : [0, 'auto']}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        categoryChartMode === 'percent' ? `${v}%` : `${v}`
                      }
                      label={{
                        value:
                          categoryChartMode === 'percent' ? 'Participación (%)' : 'Incidencias',
                        angle: -90,
                        position: 'insideLeft',
                        offset: 16,
                        fill: '#64748B',
                        fontSize: 10,
                      }}
                    />
                    <Tooltip
                      content={<CategoryBreakdownTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                      iconType="square"
                    />
                    {visibleCategories.map((cat, idx) => {
                      const isTopBar = idx === visibleCategories.length - 1;
                      return (
                        <Bar
                          key={cat.key}
                          dataKey={categoryChartMode === 'percent' ? cat.pctKey : cat.key}
                          name={cat.label}
                          stackId="types"
                          fill={cat.color}
                          maxBarSize={40}
                          radius={isTopBar ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                        />
                      );
                    })}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* High-Density Sector Decision Matrix Table */}
          {!presentationMode && (
            <div className="border-t border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0E151E] border-b border-slate-800 text-[11px] text-slate-400">
                    <th className="py-2.5 px-4 font-semibold">Sector / Municipio</th>
                    <th className="py-2.5 px-3 font-semibold">Región / CCP</th>
                    <th className="py-2.5 px-3 font-semibold">Categoría Dominante</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Volumen (30d)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Alta / Crítica</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Atendidas</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Prom. Respuesta</th>
                    <th className="py-2.5 px-3 font-semibold">Prioridad</th>
                    {onLocateCoords && (
                      <th className="py-2.5 px-4 font-semibold text-right">Ubicación</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {analytics.rows.slice(0, 10).map((row) => {
                    const prio = priorityLabel[row.prioridad];
                    const domMeta = CATEGORY_META_MAP[row.categoriaDominante] ?? INCIDENT_CATEGORIES[1];
                    return (
                      <tr
                        key={row.sectorKey}
                        className="hover:bg-[#16202E]/60 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-100">{row.sector}</div>
                          <div className="text-[11px] text-slate-400">{row.municipio}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                          {getDestacamentoMeta(row.destacamentoPredominante).shortLabel}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`font-medium ${domMeta.textClass}`}>
                            {domMeta.shortLabel}
                          </span>
                          <span className="font-mono-tabular text-slate-400 ml-1">
                            ({row.categoriaDominantePct}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-white">
                          {row.volumenTotal}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-red-300">
                          {row.altaCriticaCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                          {row.atendidasCount + row.cerradasCount}/{row.volumenTotal}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-amber-300">
                          {formatDurationMinutes(row.tiempoRespuestaMin)}
                        </td>
                        <td className={`py-2.5 px-3 whitespace-nowrap ${prio.colorClass}`}>
                          {prio.text}
                        </td>
                        {onLocateCoords && (
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onLocateCoords(row.lat, row.lng, 13)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:text-white hover:bg-[#1F2D40] rounded transition-colors cursor-pointer"
                              title={`Ubicar sector ${row.sector} en el Mapa Táctico`}
                            >
                              <MapPin className="w-3 h-3" />
                              Mapa
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};
