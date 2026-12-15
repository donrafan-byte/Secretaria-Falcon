import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  Filter,
  Flame,
  Printer,
  Radar as RadarIcon,
  RotateCcw,
  ShieldCheck,
  Siren,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  Commission,
  Incident,
  PatrolPoint,
  VerificationLog,
  ZoneUnit,
} from '../types/operations';
import {
  BI_OSC_FILTER_OPTIONS,
  BI_SUBREGIONS,
  BI_TIME_RANGE_LABELS,
  buildBiIntelligenceDashboard,
  type BiDataMode,
  type BiFilterState,
  type BiKpiMetric,
  type BiSubregionId,
  type BiTimeRangePreset,
} from '../lib/biAnalytics';
import { printBiExecutiveReportOfficial } from '../lib/officialPrint';

interface BiIntelligenceDashboardViewProps {
  incidents: Incident[];
  commissions: Commission[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  officerLabel?: string;
}

function getDefaultCustomDates(): { start: string; end: string } {
  const now = new Date();
  const prev = new Date(now.getTime() - 14 * 86_400_000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  return { start: fmt(prev), end: fmt(now) };
}

function KpiToneMeta(kpi: BiKpiMetric): {
  deltaTextClass: string;
  accentBarClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  if (kpi.id === 'incidencia') {
    return {
      deltaTextClass: kpi.deltaPct <= 0 ? 'text-emerald-400' : 'text-rose-400',
      accentBarClass: 'bg-rose-500/70',
      Icon: Flame,
    };
  }
  if (kpi.id === 'efectividad') {
    return {
      deltaTextClass: kpi.deltaPct >= 0 ? 'text-sky-400' : 'text-amber-300',
      accentBarClass: 'bg-sky-500/75',
      Icon: ShieldCheck,
    };
  }
  if (kpi.id === 'emergencias') {
    return {
      deltaTextClass: 'text-amber-300',
      accentBarClass: 'bg-amber-500/75',
      Icon: Siren,
    };
  }
  return {
    deltaTextClass: kpi.deltaPct <= 0 ? 'text-emerald-400' : 'text-amber-300',
    accentBarClass: 'bg-emerald-500/75',
    Icon: Clock,
  };
}

const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#0C1420',
  border: '1px solid #1E293B',
  borderRadius: '8px',
  color: '#F1F5F9',
  fontSize: '12px',
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.45)',
};

export const BiIntelligenceDashboardView: React.FC<
  BiIntelligenceDashboardViewProps
> = ({
  incidents,
  commissions,
  patrolPoints,
  verificationLogs,
  zoneUnits,
  officerLabel,
}) => {
  const defaultDates = useMemo(() => getDefaultCustomDates(), []);

  const [filter, setFilter] = useState<BiFilterState>({
    timeRange: '30d',
    customStartDate: defaultDates.start,
    customEndDate: defaultDates.end,
    subregion: 'ALL',
    organismo: 'ALL',
    dataMode: 'consolidado',
  });

  const [oscChartMode, setOscChartMode] = useState<'bar' | 'radar'>('bar');
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      buildBiIntelligenceDashboard({
        filter,
        incidents,
        commissions,
        patrolPoints,
        verificationLogs,
        zoneUnits,
      }),
    [filter, incidents, commissions, patrolPoints, verificationLogs, zoneUnits]
  );

  const hasActiveFilters =
    filter.timeRange !== '30d' ||
    filter.subregion !== 'ALL' ||
    filter.organismo !== 'ALL' ||
    filter.dataMode !== 'consolidado';

  const handleResetFilters = () => {
    setFilter({
      timeRange: '30d',
      customStartDate: defaultDates.start,
      customEndDate: defaultDates.end,
      subregion: 'ALL',
      organismo: 'ALL',
      dataMode: 'consolidado',
    });
  };

  const handleExportPdf = () => {
    const ok = printBiExecutiveReportOfficial(analytics, officerLabel);
    if (!ok) {
      setPrintNotice('No se pudo abrir la vista de impresión en este navegador.');
    } else {
      setPrintNotice(null);
    }
  };

  // Top 5 agencies for Radar clarity
  const radarData = useMemo(() => {
    const topOrgs = analytics.byOrganism.slice(0, 5);
    const axes = [
      { metric: 'Procedimientos', key: 'radarProcedimientos' },
      { metric: 'Aprehendidos', key: 'radarAprehendidos' },
      { metric: 'Veh./Motos', key: 'radarRecuperados' },
      { metric: 'Armas Incaut.', key: 'radarArmas' },
      { metric: 'Preventivos', key: 'radarPreventivos' },
    ] as const;

    return {
      orgs: topOrgs,
      rows: axes.map((ax) => {
        const entry: Record<string, string | number> = { metric: ax.metric };
        topOrgs.forEach((org) => {
          entry[org.organismoLabel] = org[ax.key];
        });
        return entry;
      }),
    };
  }, [analytics.byOrganism]);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 text-slate-100">
      {/* 1. Executive Header + Export Action */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/90 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Secretaría de Seguridad Ciudadana</span>
            <span aria-hidden="true">·</span>
            <span>Estado Falcón</span>
            <span aria-hidden="true">·</span>
            <span>Inteligencia Operativa</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Estadísticas e Inteligencia Operativa
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {analytics.periodLabel} · {analytics.scopeLabel} ·{' '}
            <span className="font-mono-tabular text-slate-200 font-semibold">
              {analytics.totalEventosPeriodo.toLocaleString('es-VE')}
            </span>{' '}
            eventos procesados
            {analytics.totalLiveMatched > 0
              ? ` (${analytics.totalLiveMatched} en vivo)`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Fuente de datos"
            className="inline-flex items-center bg-[#0D1520] border border-slate-800 rounded-lg p-1"
          >
            {(
              [
                { id: 'consolidado', label: 'Consolidado + Histórico' },
                { id: 'en_vivo', label: 'Solo En Vivo' },
              ] as Array<{ id: BiDataMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setFilter((prev) => ({ ...prev, dataMode: opt.id }))
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter.dataMode === opt.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Exportar Informe Estadístico</span>
          </button>
        </div>
      </header>

      {printNotice && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-950/35 px-4 py-2.5 text-xs text-amber-200">
          {printNotice}
        </div>
      )}

      {/* 2. Global Filter Bar */}
      <section
        aria-label="Filtros globales del dashboard"
        className="rounded-xl bg-[#101824] border border-slate-800/90 p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Filter className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Filtros Globales de Inteligencia Situacional</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restablecer filtros</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          {/* Time Range Selector */}
          <div className="lg:col-span-5 space-y-1.5">
            <span className="block text-[11px] font-medium text-slate-400">
              Rango de Tiempo
            </span>
            <div className="flex flex-wrap items-center gap-1 bg-[#0B1117] border border-slate-800 rounded-lg p-1">
              {(
                ['24h', '7d', '30d', '90d', 'custom'] as BiTimeRangePreset[]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, timeRange: preset }))
                  }
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter.timeRange === preset
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {BI_TIME_RANGE_LABELS[preset]}
                </button>
              ))}
            </div>
          </div>

          {/* Territorial Axis Selector */}
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="bi-subregion-select"
              className="block text-[11px] font-medium text-slate-400"
            >
              Eje Territorial / Subregión de Falcón
            </label>
            <select
              id="bi-subregion-select"
              value={filter.subregion}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  subregion: e.target.value as BiSubregionId,
                }))
              }
              className="w-full h-9 rounded-lg bg-[#0B1117] border border-slate-800 px-3 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {BI_SUBREGIONS.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.label}
                </option>
              ))}
            </select>
          </div>

          {/* OSC Agency Selector */}
          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="bi-osc-select"
              className="block text-[11px] font-medium text-slate-400"
            >
              Organismo (OSC / Unidad)
            </label>
            <select
              id="bi-osc-select"
              value={filter.organismo}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, organismo: e.target.value }))
              }
              className="w-full h-9 rounded-lg bg-[#0B1117] border border-slate-800 px-3 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {BI_OSC_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filter.timeRange === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
            <div className="space-y-1">
              <label
                htmlFor="bi-date-start"
                className="block text-[11px] text-slate-400"
              >
                Fecha Inicial
              </label>
              <input
                id="bi-date-start"
                type="date"
                value={filter.customStartDate}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    customStartDate: e.target.value,
                  }))
                }
                className="w-full h-9 rounded-lg bg-[#0B1117] border border-slate-800 px-3 text-xs text-slate-100 font-mono-tabular focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="bi-date-end"
                className="block text-[11px] text-slate-400"
              >
                Fecha de Corte
              </label>
              <input
                id="bi-date-end"
                type="date"
                value={filter.customEndDate}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    customEndDate: e.target.value,
                  }))
                }
                className="w-full h-9 rounded-lg bg-[#0B1117] border border-slate-800 px-3 text-xs text-slate-100 font-mono-tabular focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}
      </section>

      {/* 3. Comparative KPI Cards */}
      <section
        aria-label="Indicadores clave de rendimiento"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        {analytics.kpis.map((kpi) => {
          const { deltaTextClass, Icon } = KpiToneMeta(kpi);
          const isUp = kpi.deltaPct > 0;
          return (
            <div
              key={kpi.id}
              className="rounded-xl bg-[#101824] border border-slate-800/90 p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-400 leading-snug">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              </div>

              <div className="space-y-1">
                <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {kpi.valueDisplay}
                </div>
                <div
                  className={`inline-flex items-center gap-1 text-xs font-semibold font-mono-tabular ${deltaTextClass}`}
                >
                  {isUp ? (
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{kpi.deltaLabel}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-0.5">
                <div className="truncate">Ant.: {kpi.previousDisplay}</div>
                <div className="text-slate-500 truncate">{kpi.subtext}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Empty State if strict live-only filter returns 0 */}
      {analytics.totalEventosPeriodo === 0 ? (
        <section className="rounded-xl bg-[#101824] border border-slate-800/90 p-8 text-center space-y-3">
          <BarChart3 className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">
              Sin eventos en vivo para este filtro
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              No hay registros cargados en tiempo real que coincidan con el rango,
              eje territorial y organismo seleccionados. Puedes ampliar la ventana o
              activar el consolidado histórico.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ver consolidado completo de Falcón</span>
          </button>
        </section>
      ) : (
        <>
          {/* 4. Interactive Charts Grid (Row 1: Municipality Breakdown + OSC Effectiveness) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Gráfico 1: Incidencia Delictiva y Emergencias por Municipio */}
            <section className="xl:col-span-6 rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Incidencia Delictiva y Emergencias por Municipio
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ranking territorial desglosado por tipología operativa
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  Top {analytics.byMunicipality.length} municipios
                </span>
              </div>

              <div className="h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.byMunicipality}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1E293B"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="municipioDisplay"
                      width={118}
                      tick={{ fill: '#E2E8F0', fontSize: 11 }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                    />
                    <Bar
                      dataKey="propiedad"
                      name="Contra la Propiedad"
                      stackId="muni"
                      fill="#F59E0B"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="personas"
                      name="Contra las Personas"
                      stackId="muni"
                      fill="#EF4444"
                    />
                    <Bar
                      dataKey="vial"
                      name="Accidentes Viales"
                      stackId="muni"
                      fill="#38BDF8"
                    />
                    <Bar
                      dataKey="emergencia"
                      name="Emerg. Amb./Médicas"
                      stackId="muni"
                      fill="#14B8A6"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Gráfico 2: Efectividad Operativa por Organismo / OSC */}
            <section className="xl:col-span-6 rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Efectividad Operativa por Organismo (OSC)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Procedimientos, aprehendidos, vehículos recuperados, armas y preventivos
                  </p>
                </div>

                <div className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-lg p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setOscChartMode('bar')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                      oscChartMode === 'bar'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <BarChart3 className="w-3 h-3" />
                    <span>Barras</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOscChartMode('radar')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                      oscChartMode === 'radar'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <RadarIcon className="w-3 h-3" />
                    <span>Radar Top 5</span>
                  </button>
                </div>
              </div>

              <div className="h-[340px] w-full">
                {oscChartMode === 'bar' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.byOrganism}
                      margin={{ top: 8, right: 12, left: -12, bottom: 24 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1E293B"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="organismoLabel"
                        tick={{ fill: '#CBD5E1', fontSize: 10 }}
                        axisLine={{ stroke: '#1E293B' }}
                        tickLine={false}
                        interval={0}
                        angle={-24}
                        textAnchor="end"
                        height={48}
                      />
                      <YAxis
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
                        axisLine={{ stroke: '#1E293B' }}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={CHART_TOOLTIP_STYLE}
                        cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                      />
                      <Bar
                        dataKey="procedimientos"
                        name="Procedimientos"
                        fill="#2563EB"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="aprehendidos"
                        name="Aprehendidos"
                        fill="#10B981"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="recuperados"
                        name="Veh./Motos"
                        fill="#F59E0B"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="armas"
                        name="Armas"
                        fill="#EF4444"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="preventivos"
                        name="Serv. Preventivos"
                        fill="#8B5CF6"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData.rows}>
                      <PolarGrid stroke="#1E293B" />
                      <PolarAngleAxis
                        dataKey="metric"
                        tick={{ fill: '#CBD5E1', fontSize: 11 }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 100]}
                        tick={{ fill: '#64748B', fontSize: 9 }}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      {radarData.orgs.map((org, idx) => {
                        const palette = [
                          '#38BDF8',
                          '#10B981',
                          '#F59E0B',
                          '#A855F7',
                          '#F43F5E',
                        ];
                        const color = palette[idx % palette.length];
                        return (
                          <Radar
                            key={org.organismoId}
                            name={org.organismoLabel}
                            dataKey={org.organismoLabel}
                            stroke={color}
                            fill={color}
                            fillOpacity={0.14}
                          />
                        );
                      })}
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          {/* 5. Interactive Charts Grid (Row 2: Temporal Trend + Typology Donut) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Gráfico 3: Tendencia Temporal y Franja Horaria Crítica */}
            <section className="xl:col-span-7 rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Tendencia Temporal y Franja Horaria Crítica
                  </h2>
                  <p className="text-xs text-slate-400">
                    Evolución operativa del período · Detección de picos en fines de semana y quincenas
                  </p>
                </div>
                <div className="text-right text-xs font-mono-tabular">
                  <span className="text-slate-400">Pico: </span>
                  <span className="text-amber-300 font-semibold">
                    {analytics.peakDayLabel} ({analytics.peakDayCount})
                  </span>
                </div>
              </div>

              <div className="h-[245px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.temporalTrend}
                    margin={{ top: 8, right: 12, left: -14, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="biGradInc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="biGradProc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="biGradEmerg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1E293B"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                      minTickGap={18}
                    />
                    <YAxis
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area
                      type="monotone"
                      dataKey="procedimientos"
                      name="Procedimientos"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      fill="url(#biGradProc)"
                    />
                    <Area
                      type="monotone"
                      dataKey="incidencia"
                      name="Incidencia Delictiva"
                      stroke="#EF4444"
                      strokeWidth={2}
                      fill="url(#biGradInc)"
                    />
                    <Area
                      type="monotone"
                      dataKey="emergencias"
                      name="Emergencias / Vial"
                      stroke="#F59E0B"
                      strokeWidth={1.75}
                      fill="url(#biGradEmerg)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Critical Time-Slot Distribution */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                    Distribución por Franja Horaria (24h)
                  </span>
                  {analytics.criticalTimeSlot && (
                    <span className="text-slate-400">
                      Franja de mayor ocurrencia:{' '}
                      <strong className="text-amber-300">
                        {analytics.criticalTimeSlot.label} ({analytics.criticalTimeSlot.hoursLabel})
                      </strong>{' '}
                      · {analytics.criticalTimeSlot.sharePct}%
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {analytics.timeSlots.map((slot) => {
                    const isPeak =
                      analytics.criticalTimeSlot?.slotId === slot.slotId;
                    return (
                      <div
                        key={slot.slotId}
                        className={`rounded-lg border px-3 py-2 space-y-1.5 ${
                          isPeak
                            ? 'bg-amber-950/20 border-amber-500/50'
                            : 'bg-[#0B1117] border-slate-800/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-white">
                            {slot.label}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-slate-200">
                            {slot.sharePct}%
                          </span>
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400">
                          {slot.hoursLabel} · {slot.eventos} ev.
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPeak ? 'bg-amber-400' : 'bg-sky-500'
                            }`}
                            style={{ width: `${Math.min(100, slot.sharePct * 2.2)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Gráfico 4: Distribución Tipológica (Gráfico de Dona / Anillo) */}
            <section className="xl:col-span-5 rounded-xl bg-[#101824] border border-slate-800/90 p-4 flex flex-col justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Distribución Tipológica de Eventos
                </h2>
                <p className="text-xs text-slate-400">
                  Proporción de atenciones en Seguridad Ciudadana, Tránsito, Riesgos y Orden Público
                </p>
              </div>

              <div className="relative h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.typologyDistribution}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={64}
                      outerRadius={94}
                      paddingAngle={2.5}
                      stroke="#0B1117"
                      strokeWidth={2}
                    >
                      {analytics.typologyDistribution.map((slice) => (
                        <Cell key={slice.id} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono-tabular text-2xl font-bold text-white">
                    {analytics.totalEventosPeriodo.toLocaleString('es-VE')}
                  </span>
                  <span className="text-[11px] text-slate-400">Eventos</span>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                {analytics.typologyDistribution.map((slice) => (
                  <div
                    key={slice.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-slate-200 truncate">
                        {slice.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono-tabular shrink-0">
                      <span className="text-slate-400">
                        {slice.count.toLocaleString('es-VE')}
                      </span>
                      <span className="text-white font-semibold w-12 text-right">
                        {slice.pct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 6. Summary Performance Table by Axis & Municipality */}
          <section className="rounded-xl bg-[#101824] border border-slate-800/90 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                    Tabla Resumen de Rendimiento por Eje y Municipio
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ordenado por volumen operativo total · Organismo líder por jurisdicción y tasa de resolución
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-slate-400">
                {analytics.performanceTable.length} municipios activos
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1117] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 px-3.5">#</th>
                    <th className="py-2.5 px-3.5">Municipio / Eje Territorial</th>
                    <th className="py-2.5 px-3.5">Organismo Líder</th>
                    <th className="py-2.5 px-3.5 text-right">Volumen</th>
                    <th className="py-2.5 px-3.5 text-right">Incidencia</th>
                    <th className="py-2.5 px-3.5 text-right">Proced. / Det.</th>
                    <th className="py-2.5 px-3.5 text-right">Emerg. PC/B</th>
                    <th className="py-2.5 px-3.5 text-right">Resp. Prom.</th>
                    <th className="py-2.5 px-3.5 min-w-[165px]">
                      Índice de Actividad y Efectividad
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/75">
                  {analytics.performanceTable.map((row, idx) => (
                    <tr
                      key={row.municipio}
                      className="hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-mono-tabular text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-white">
                          {row.municipio}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.subregionLabel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-sky-300">
                          {row.liderOrganismoLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-tabular">
                          {row.liderProcedimientos} actuaciones
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular font-bold text-white">
                        {row.volumenTotal.toLocaleString('es-VE')}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-rose-300">
                        {row.incidencias.toLocaleString('es-VE')}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-slate-200">
                        {row.procedimientos}{' '}
                        <span className="text-slate-500">/</span>{' '}
                        <span className="text-emerald-300">
                          {row.aprehendidos}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-amber-300">
                        {row.emergenciasPcBomberos}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-slate-300">
                        {row.tiempoRespuestaMin} min
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                            <span className="text-slate-400">
                              Vol. {row.actividadSharePct}%
                            </span>
                            <span className="text-emerald-300 font-semibold">
                              Efect. {row.efectividadPct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                              style={{
                                width: `${Math.max(4, row.actividadSharePct)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
