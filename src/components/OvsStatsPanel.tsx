import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  FileSpreadsheet,
  Map as MapIcon,
  MapPin,
  Minus,
  Search,
  Shield,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  OVS_CRIME_LABELS,
  OVS_CRIME_ORDER,
  type OvsCrimeKey,
  type OvsMetricFilterKey,
  type OvsMunicipalityRow,
  type OvsWeeklyComparisonBlock,
  type OvsWeeklyReport,
} from '../types/operations';

interface OvsStatsPanelProps {
  reports: OvsWeeklyReport[];
  selectedYear: number;
  selectedReportId: string;
  onSelectYear: (year: number) => void;
  onSelectReportId: (reportId: string) => void;
  canUpload: boolean;
  canDelete: boolean;
  onOpenUploadModal: () => void;
  onDeleteReport?: (report: OvsWeeklyReport) => Promise<void>;
  onOpenOvsMap?: (metric: OvsMetricFilterKey) => void;
  onFocusMunicipality?: (municipioId: string, metric: OvsMetricFilterKey) => void;
  compact?: boolean;
}

type OvsSubTab = 'resumen' | 'municipios' | 'cuadrantes';

function renderVariationBadge(varPct: number) {
  if (varPct > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded border border-red-500/35 bg-red-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-300">
        <ArrowUpRight className="h-3 w-3 shrink-0" />+{varPct.toFixed(1)}%
      </span>
    );
  }
  if (varPct < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
        <ArrowDownRight className="h-3 w-3 shrink-0" />
        {varPct.toFixed(1)}%
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
      <Minus className="h-3 w-3 shrink-0" />
      0.0%
    </span>
  );
}

function getMunicipalityMetricValue(row: OvsMunicipalityRow, metric: OvsMetricFilterKey): number {
  if (metric === 'total') return row.total;
  return row[metric] ?? 0;
}

const WeeklyComparisonCard: React.FC<{
  title: string;
  subtitle: string;
  block: OvsWeeklyComparisonBlock;
}> = ({ title, subtitle, block }) => {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">{title}</h4>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-slate-400">
            {block.prevLabel}: <strong className="text-slate-200">{block.total.prev}</strong>
          </span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">
            {block.currLabel}: <strong className="text-white">{block.total.curr}</strong>
          </span>
          {renderVariationBadge(block.total.varPct)}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
              <th className="py-1.5 pr-2 font-medium">Indicador</th>
              <th className="px-2 py-1.5 text-right font-mono font-medium">{block.prevLabel}</th>
              <th className="px-2 py-1.5 text-right font-mono font-medium">{block.currLabel}</th>
              <th className="px-2 py-1.5 text-right font-mono font-medium">Dif.</th>
              <th className="pl-2 py-1.5 text-right font-medium">Var %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {block.rows.map((row) => (
              <tr key={row.key} className="hover:bg-slate-900/60">
                <td className="py-1.5 pr-2 text-slate-200">{row.label}</td>
                <td className="px-2 py-1.5 text-right font-mono text-slate-400">{row.prev}</td>
                <td className="px-2 py-1.5 text-right font-mono font-semibold text-white">
                  {row.curr}
                </td>
                <td
                  className={`px-2 py-1.5 text-right font-mono text-[11px] ${
                    row.diffAbs > 0
                      ? 'text-red-300'
                      : row.diffAbs < 0
                        ? 'text-sky-300'
                        : 'text-slate-500'
                  }`}
                >
                  {row.diffAbs > 0 ? `+${row.diffAbs}` : row.diffAbs}
                </td>
                <td className="pl-2 py-1.5 text-right">{renderVariationBadge(row.varPct)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-700 bg-slate-900/80 font-semibold">
              <td className="py-2 pr-2 text-white">Total Semana</td>
              <td className="px-2 py-2 text-right font-mono text-slate-300">{block.total.prev}</td>
              <td className="px-2 py-2 text-right font-mono text-white">{block.total.curr}</td>
              <td className="px-2 py-2 text-right font-mono text-slate-200">
                {block.total.diffAbs > 0 ? `+${block.total.diffAbs}` : block.total.diffAbs}
              </td>
              <td className="pl-2 py-2 text-right">{renderVariationBadge(block.total.varPct)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export const OvsStatsPanel: React.FC<OvsStatsPanelProps> = ({
  reports,
  selectedYear,
  selectedReportId,
  onSelectYear,
  onSelectReportId,
  canUpload,
  canDelete,
  onOpenUploadModal,
  onDeleteReport,
  onOpenOvsMap,
  onFocusMunicipality,
  compact = false,
}) => {
  const [subTab, setSubTab] = useState<OvsSubTab>('resumen');
  const [municipalityMetric, setMunicipalityMetric] = useState<OvsMetricFilterKey>('total');
  const [municipalitySearch, setMunicipalitySearch] = useState<string>('');
  const [selectedCuadranteCrime, setSelectedCuadranteCrime] = useState<OvsMetricFilterKey>('total');
  const [cuadranteMuniFilter, setCuadranteMuniFilter] = useState<string>('todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Strict Annual Separation: extract distinct statistical years descending
  const availableYears = useMemo(() => {
    return Array.from(new Set(reports.map((r) => r.year))).sort((a, b) => b - a);
  }, [reports]);

  // Reports strictly belonging to the selected statistical year (NEVER mixes years)
  const yearReports = useMemo(() => {
    return reports
      .filter((r) => r.year === selectedYear)
      .sort((a, b) => b.weekNumber - a.weekNumber);
  }, [reports, selectedYear]);

  const activeReport = useMemo(() => {
    if (yearReports.length === 0) return reports[0] ?? null;
    return yearReports.find((r) => r.id === selectedReportId) ?? yearReports[0];
  }, [reports, yearReports, selectedReportId]);

  // Within-year evolution data (chronological ascending, strictly within selectedYear)
  const withinYearTrend = useMemo(() => {
    return [...yearReports]
      .sort((a, b) => a.weekNumber - b.weekNumber)
      .map((r) => ({
        label: `SEM ${String(r.weekNumber).padStart(2, '0')}`,
        acumulado: r.multiYearTotal.y2,
        semanal: r.weeklyWoW.total.curr,
        homicidios: r.nationalHomicide.count,
      }));
  }, [yearReports]);

  const filteredMunicipalities = useMemo(() => {
    if (!activeReport) return [];
    const q = municipalitySearch.trim().toLowerCase();
    return [...activeReport.municipalities]
      .filter((m) => !q || m.municipio.toLowerCase().includes(q))
      .sort((a, b) => {
        const diff =
          getMunicipalityMetricValue(b, municipalityMetric) -
          getMunicipalityMetricValue(a, municipalityMetric);
        return diff !== 0 ? diff : b.total - a.total;
      });
  }, [activeReport, municipalityMetric, municipalitySearch]);

  const maxMunicipalityValue = useMemo(() => {
    if (filteredMunicipalities.length === 0) return 1;
    return Math.max(
      1,
      ...filteredMunicipalities.map((m) => getMunicipalityMetricValue(m, municipalityMetric))
    );
  }, [filteredMunicipalities, municipalityMetric]);

  const activeCuadranteTable = useMemo(() => {
    if (!activeReport || activeReport.cuadranteTables.length === 0) return null;
    return (
      activeReport.cuadranteTables.find((t) => t.crimeKey === selectedCuadranteCrime) ??
      activeReport.cuadranteTables[0]
    );
  }, [activeReport, selectedCuadranteCrime]);

  const cuadranteMunicipalities = useMemo(() => {
    if (!activeCuadranteTable) return [];
    return Array.from(new Set(activeCuadranteTable.rows.map((r) => r.municipio))).sort((a, b) =>
      a.localeCompare(b, 'es')
    );
  }, [activeCuadranteTable]);

  const effectiveCuadranteMuniFilter =
    cuadranteMuniFilter === 'todos' || cuadranteMunicipalities.includes(cuadranteMuniFilter)
      ? cuadranteMuniFilter
      : 'todos';

  const filteredCuadranteRows = useMemo(() => {
    if (!activeCuadranteTable) return [];
    if (effectiveCuadranteMuniFilter === 'todos') return activeCuadranteTable.rows;
    return activeCuadranteTable.rows.filter((r) => r.municipio === effectiveCuadranteMuniFilter);
  }, [activeCuadranteTable, effectiveCuadranteMuniFilter]);

  const handleConfirmDelete = async () => {
    if (!activeReport || !onDeleteReport || deleting) return;
    setDeleting(true);
    try {
      await onDeleteReport(activeReport);
      setConfirmDeleteId(null);
    } catch {
      // Notice is displayed by onDeleteReport
    } finally {
      setDeleting(false);
    }
  };

  if (!activeReport) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/90 p-6 text-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Estadísticas Semanales OVS — Estado Falcón
              </h3>
              <p className="text-xs text-slate-400">
                Aún no se ha cargado ningún boletín PDF del Observatorio Venezolano de Seguridad Ciudadana.
              </p>
            </div>
          </div>
          {canUpload && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Upload className="h-3.5 w-3.5" />
              Cargar PDF OVS
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      className={`rounded-xl border border-slate-800 bg-slate-900/90 text-slate-100 shadow-lg ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      {/* Top Bar: Identity + Strict Annual Partition Selector + Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold tracking-tight text-white">
                Observatorio Venezolano de Seguridad (OVS) — Estado Falcón
              </h3>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                {activeReport.weekLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Semana: <span className="text-slate-200">{activeReport.dateRange}</span> · Acumulado{' '}
              <strong className="text-slate-200">{activeReport.year}</strong>:{' '}
              <span className="text-slate-300">{activeReport.accumulatedRange}</span>
            </p>
          </div>
        </div>

        {/* Strict Year Selector + Week Selector + Upload/Map Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Annual Cycle Partition Selector */}
          <div
            className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-950 p-0.5"
            role="group"
            aria-label="Año Estadístico OVS"
          >
            <span className="hidden items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:inline-flex">
              <Calendar className="h-3 w-3" /> Año
            </span>
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onSelectYear(yr)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${
                  yr === selectedYear
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* Week Selector strictly inside selectedYear */}
          <select
            value={activeReport.id}
            onChange={(e) => onSelectReportId(e.target.value)}
            aria-label={`Semana del año ${selectedYear}`}
            className="rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs font-medium text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {yearReports.map((rep) => (
              <option key={rep.id} value={rep.id}>
                SEM {String(rep.weekNumber).padStart(2, '0')} · {rep.dateRange}
              </option>
            ))}
          </select>

          {onOpenOvsMap && (
            <button
              type="button"
              onClick={() => onOpenOvsMap(municipalityMetric)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Mapa OVS
            </button>
          )}

          {canUpload && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Upload className="h-3.5 w-3.5" />
              Cargar PDF OVS
            </button>
          )}

          {canDelete && onDeleteReport && (
            <button
              type="button"
              onClick={() => setConfirmDeleteId(activeReport.id)}
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-400 transition hover:border-red-500/40 hover:bg-red-950/60 hover:text-red-300"
              title={`Eliminar boletín ${activeReport.weekLabel}`}
              aria-label={`Eliminar boletín ${activeReport.weekLabel}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Delete Confirmation Banner (never window.confirm) */}
      {confirmDeleteId === activeReport.id && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-100">
          <span>
            ¿Confirmar eliminación del boletín <strong>{activeReport.weekLabel}</strong> ({activeReport.dateRange})?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              disabled={deleting}
              className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
              className="rounded bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {deleting ? 'Eliminando…' : 'Eliminar Boletín'}
            </button>
          </div>
        </div>
      )}

      {/* Annual Separation Indicator Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/50 px-3 py-2 text-[11px] text-slate-400">
        <span>
          Ciclo Anual <strong className="font-mono text-slate-200">{selectedYear}</strong> estrictamente
          aislado ({yearReports.length} {yearReports.length === 1 ? 'boletín' : 'boletines'} en {selectedYear}).
          Al cargar <span className="font-mono text-slate-300">SEM_01_{selectedYear + 1}</span> se abrirá
          automáticamente un nuevo ciclo anual independiente.
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          Fuente: {activeReport.sourceFileName}
        </span>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Incidencia Acumulada {activeReport.year}
            </span>
            {activeReport.multiYearTotal.varY1vsY2 <= 0 ? (
              <TrendingDown className="h-4 w-4 text-sky-400" />
            ) : (
              <TrendingUp className="h-4 w-4 text-red-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-white">
              {activeReport.multiYearTotal.y2.toLocaleString('es-VE')}
            </span>
            {renderVariationBadge(activeReport.multiYearTotal.varY1vsY2)}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            vs {activeReport.comparisonYears[1]} ({activeReport.multiYearTotal.y1.toLocaleString('es-VE')}) · vs{' '}
            {activeReport.comparisonYears[0]} ({activeReport.multiYearTotal.y0.toLocaleString('es-VE')},{' '}
            {activeReport.multiYearTotal.varY0vsY2 > 0 ? '+' : ''}
            {activeReport.multiYearTotal.varY0vsY2}%)
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Posición Nacional General
            </span>
            <Shield className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white">
              #{activeReport.nationalGeneral.rank}
            </span>
            <span className="font-mono text-xs text-emerald-300">
              {activeReport.nationalGeneral.pct.toFixed(1)}% del país
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Total nacional: {activeReport.nationalGeneral.nationalTotal.toLocaleString('es-VE')} casos
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Homicidios Acumulados
            </span>
            <span className="font-mono text-[11px] font-semibold text-slate-300">
              Puesto #{activeReport.nationalHomicide.rank}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-white">
              {activeReport.nationalHomicide.count}
            </span>
            {renderVariationBadge(
              activeReport.multiYearIndicators.find((r) => r.key === 'homicidio')?.varY1vsY2 ?? 0
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {activeReport.nationalHomicide.pct.toFixed(1)}% nacional (
            {activeReport.nationalHomicide.nationalTotal.toLocaleString('es-VE')} víctimas país)
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pulso Semanal (SEM {String(activeReport.weekNumber).padStart(2, '0')})
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {activeReport.weeklyWoW.prevLabel.replace('_', ' ')}→{activeReport.weeklyWoW.currLabel.replace('_', ' ')}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-white">
              {activeReport.weeklyWoW.total.curr}
            </span>
            {renderVariationBadge(activeReport.weeklyWoW.total.varPct)}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Sem. ant.: <span className="font-mono text-slate-200">{activeReport.weeklyWoW.total.prev}</span> · Año
            ant. ({activeReport.weeklyYoY.prevLabel}):{' '}
            <span className="font-mono text-slate-200">{activeReport.weeklyYoY.total.prev}</span> (
            {activeReport.weeklyYoY.total.varPct > 0 ? '+' : ''}
            {activeReport.weeklyYoY.total.varPct}%)
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { id: 'resumen', label: 'Resumen y Comparativos' },
              { id: 'municipios', label: `Matriz Municipal (${activeReport.municipalities.length})` },
              {
                id: 'cuadrantes',
                label: `Cuadrantes Prioritarios (${activeReport.cuadranteTables.length})`,
              },
            ] as Array<{ id: OvsSubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === t.id
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Official OVS Color Key */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-400" /> Aumentó
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Disminuyó
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Se mantiene
          </span>
        </div>
      </div>

      {/* TAB 1: Multi-Year + Weekly YoY/WoW + Within-Year Chart */}
      {subTab === 'resumen' && (
        <div className="mt-4 space-y-5">
          {/* Multi-Year 11 Indicators Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Comparativo Trienal de los 11 Indicadores Delictivos ({activeReport.comparisonYears.join(' – ')})
                </h4>
                <p className="text-[11px] text-slate-400">
                  Acumulado oficial OVS · {activeReport.accumulatedRange}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-medium">Indicador Delictivo</th>
                    <th className="px-2.5 py-2 text-right font-mono font-medium">
                      {activeReport.comparisonYears[0]}
                    </th>
                    <th className="px-2.5 py-2 text-right font-mono font-medium">
                      {activeReport.comparisonYears[1]}
                    </th>
                    <th className="px-2.5 py-2 text-right font-mono font-semibold text-white">
                      {activeReport.comparisonYears[2]}
                    </th>
                    <th className="px-2.5 py-2 text-right font-medium">
                      Var {activeReport.comparisonYears[0]}→{activeReport.comparisonYears[2]}
                    </th>
                    <th className="pl-2.5 py-2 text-right font-medium">
                      Var {activeReport.comparisonYears[1]}→{activeReport.comparisonYears[2]}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {activeReport.multiYearIndicators.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-900/60">
                      <td className="py-2 pr-3 font-medium text-slate-200">{row.label}</td>
                      <td className="px-2.5 py-2 text-right font-mono text-slate-400">{row.y0}</td>
                      <td className="px-2.5 py-2 text-right font-mono text-slate-300">{row.y1}</td>
                      <td className="px-2.5 py-2 text-right font-mono font-bold text-white">
                        {row.y2}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        {renderVariationBadge(row.varY0vsY2)}
                      </td>
                      <td className="pl-2.5 py-2 text-right">
                        {renderVariationBadge(row.varY1vsY2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-700 bg-slate-900/90 font-bold">
                    <td className="py-2.5 pr-3 text-white">Total General Estado Falcón</td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-300">
                      {activeReport.multiYearTotal.y0.toLocaleString('es-VE')}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-200">
                      {activeReport.multiYearTotal.y1.toLocaleString('es-VE')}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-white">
                      {activeReport.multiYearTotal.y2.toLocaleString('es-VE')}
                    </td>
                    <td className="px-2.5 py-2.5 text-right">
                      {renderVariationBadge(activeReport.multiYearTotal.varY0vsY2)}
                    </td>
                    <td className="pl-2.5 py-2.5 text-right">
                      {renderVariationBadge(activeReport.multiYearTotal.varY1vsY2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Weekly YoY & WoW side by side */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <WeeklyComparisonCard
              title="Comparativo Semanal Interanual (Misma Semana)"
              subtitle={activeReport.weeklyYoY.caption || `${activeReport.weeklyYoY.prevLabel} vs ${activeReport.weeklyYoY.currLabel}`}
              block={activeReport.weeklyYoY}
            />
            <WeeklyComparisonCard
              title="Comparativo Semana Anterior (Pulso Semanal)"
              subtitle={activeReport.weeklyWoW.caption || `${activeReport.weeklyWoW.prevLabel} vs ${activeReport.weeklyWoW.currLabel}`}
              block={activeReport.weeklyWoW}
            />
          </div>

          {/* Within-Year Weekly Evolution Chart (strictly isolated to selectedYear) */}
          {withinYearTrend.length >= 2 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Evolución Semanal · Solo Año Estadístico {selectedYear}
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Muestra exclusivamente las semanas cargadas del ciclo {selectedYear} (sin mezclar otros años)
                  </p>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={withinYearTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.5rem',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="acumulado" name={`Acumulado ${selectedYear}`} fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="semanal" name="Casos en la Semana" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 25-Municipality Crime Matrix */}
      {subTab === 'municipios' && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-medium text-slate-400" htmlFor="ovs-muni-metric">
                Ordenar / Visualizar:
              </label>
              <select
                id="ovs-muni-metric"
                value={municipalityMetric}
                onChange={(e) => setMunicipalityMetric(e.target.value as OvsMetricFilterKey)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="total">Incidencia Total (Todos los delitos)</option>
                {OVS_CRIME_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {OVS_CRIME_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={municipalitySearch}
                onChange={(e) => setMunicipalitySearch(e.target.value)}
                placeholder="Buscar municipio…"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="sticky left-0 z-10 bg-slate-950 px-3 py-2.5 font-medium">Municipio</th>
                  <th className="px-2 py-2.5 text-right font-mono font-semibold text-white">Total</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">Hom.</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">Les.</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">Hurto</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">H.Veh</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">Robo</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">R.Veh</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">V.Fís</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">Ext.</th>
                  <th className="px-2 py-2.5 text-right font-mono font-medium">D.Inf</th>
                  {onFocusMunicipality && (
                    <th className="px-3 py-2.5 text-right font-medium">Mapa</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredMunicipalities.map((m) => {
                  const val = getMunicipalityMetricValue(m, municipalityMetric);
                  const pctWidth = Math.round((val / maxMunicipalityValue) * 100);
                  return (
                    <tr key={m.municipioId} className="hover:bg-slate-900/70">
                      <td className="sticky left-0 z-10 bg-slate-950/95 px-3 py-2 font-medium text-slate-100">
                        <div className="min-w-[140px]">
                          <span>{m.municipio}</span>
                          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-500/80"
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-mono font-bold text-white">
                        {m.total}
                      </td>
                      <td
                        className={`px-2 py-2 text-right font-mono ${
                          m.homicidio > 0 ? 'font-semibold text-red-300' : 'text-slate-500'
                        }`}
                      >
                        {m.homicidio}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.lesionesPersonales}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">{m.hurto}</td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.hurtoVehiculo}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">{m.robo}</td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.roboVehiculo}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.violenciaFisica}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.extorsion}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-slate-300">
                        {m.delitosInformaticos}
                      </td>
                      {onFocusMunicipality && (
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onFocusMunicipality(m.municipioId, municipalityMetric)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-sky-300 transition hover:border-sky-500/50 hover:bg-sky-950/50"
                          >
                            <MapPin className="h-3 w-3" />
                            Ver
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Priority Cuadrantes de Paz + Weekly Characterization */}
      {subTab === 'cuadrantes' && (
        <div className="mt-4 space-y-4">
          {/* Crime Table Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {activeReport.cuadranteTables.map((tbl) => (
                <button
                  key={tbl.crimeKey}
                  type="button"
                  onClick={() => {
                    setSelectedCuadranteCrime(tbl.crimeKey);
                    setCuadranteMuniFilter('todos');
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeCuadranteTable?.crimeKey === tbl.crimeKey
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {tbl.crimeKey === 'total'
                    ? 'General'
                    : OVS_CRIME_LABELS[tbl.crimeKey as OvsCrimeKey] ?? tbl.crimeLabel}
                </button>
              ))}
            </div>

            {cuadranteMunicipalities.length > 1 && (
              <select
                value={effectiveCuadranteMuniFilter}
                onChange={(e) => setCuadranteMuniFilter(e.target.value)}
                aria-label="Filtrar cuadrantes por municipio"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                <option value="todos">Todos los municipios</option>
                {cuadranteMunicipalities.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
          </div>

          {activeCuadranteTable && (
            <div className="space-y-3">
              {activeCuadranteTable.highlight && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                  <strong className="text-amber-300">Foco Prioritario OVS:</strong>{' '}
                  {activeCuadranteTable.highlight}
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="px-3 py-2 font-mono font-medium">#</th>
                      <th className="px-3 py-2 font-medium">Municipio</th>
                      <th className="px-3 py-2 font-medium">Parroquia</th>
                      <th className="px-3 py-2 font-mono font-medium">Cuadrante</th>
                      <th className="px-3 py-2 text-right font-mono font-medium">
                        {activeReport.cuadrantePrevYear}
                      </th>
                      <th className="px-3 py-2 text-right font-mono font-semibold text-white">
                        {activeReport.cuadranteCurrYear}
                      </th>
                      <th className="px-3 py-2 text-right font-medium">Var %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredCuadranteRows.map((row) => (
                      <tr key={`${row.rank}-${row.municipio}-${row.cuadrante}`} className="hover:bg-slate-900/60">
                        <td className="px-3 py-2 font-mono text-slate-400">{row.rank}</td>
                        <td className="px-3 py-2 font-medium text-slate-200">{row.municipio}</td>
                        <td className="px-3 py-2 text-slate-300">{row.parroquia}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-emerald-300">
                          {row.cuadrante}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-400">
                          {row.prevYear}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-white">
                          {row.currYear}
                        </td>
                        <td className="px-3 py-2 text-right">{renderVariationBadge(row.varPct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Optional Weekly Characterization Cards (shown when PDF includes characterization slides) */}
          {activeReport.characterization.length > 0 && (
            <div className="pt-2">
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Caracterización Semanal ({activeReport.weekLabel})
              </h4>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {activeReport.characterization.map((grp, idx) => (
                  <div
                    key={`${grp.category}-${idx}`}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                      {grp.category}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-200">{grp.title}</p>
                    <div className="mt-2.5 space-y-2">
                      {grp.items.map((item, j) => (
                        <div key={j}>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300">{item.label}</span>
                            <span className="font-mono font-semibold text-white">
                              {item.pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-sky-400"
                              style={{ width: `${Math.min(100, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
