import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  FileSpreadsheet,
  Filter,
  Flame,
  Plus,
  Printer,
  Radar as RadarIcon,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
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
import * as XLSX from 'xlsx';
import {
  INCIDENT_TYPE_LABELS,
  PREVENTION_ACTIVITY_TYPE_LABELS,
  type Commission,
  type FleetVehicle,
  type Incident,
  type OvsMetricFilterKey,
  type OvsWeeklyReport,
  type PacCheckpoint,
  type PatrolPoint,
  type PreventionActivity,
  type VerificationLog,
  type ZoneUnit,
} from '../types/operations';
import {
  BI_OSC_FILTER_OPTIONS,
  BI_SUBREGIONS,
  BI_TIME_RANGE_LABELS,
  buildBiIntelligenceDashboard,
  type BiFilterState,
  type BiKpiMetric,
  type BiPreventiveGapStatus,
  type BiSubregionId,
  type BiTimeRangePreset,
} from '../lib/biAnalytics';
import { printBiExecutiveReportOfficial } from '../lib/officialPrint';
import { OvsStatsPanel } from './OvsStatsPanel';

export type BiDashboardSection = 'bi' | 'ovs';

interface BiIntelligenceDashboardViewProps {
  incidents: Incident[];
  commissions: Commission[];
  patrolPoints: PatrolPoint[];
  preventionActivities?: PreventionActivity[];
  verificationLogs: VerificationLog[];
  zoneUnits: ZoneUnit[];
  pacCheckpoints?: PacCheckpoint[];
  fleetVehicles?: FleetVehicle[];
  officerLabel?: string;
  canCreatePrevention?: boolean;
  onDeployPreventionForMunicipality?: (
    municipio: string,
    coords: { lat: number; lng: number }
  ) => void;
  onOpenCreateIncident?: () => void;
  onOpenCreatePrevention?: () => void;
  requestedSection?: { section: BiDashboardSection; seq: number } | null;
  ovsReports?: OvsWeeklyReport[];
  selectedOvsYear?: number;
  selectedOvsReportId?: string;
  onSelectOvsYear?: (year: number) => void;
  onSelectOvsReportId?: (reportId: string) => void;
  canUploadOvs?: boolean;
  canDeleteOvs?: boolean;
  onOpenOvsUploadModal?: () => void;
  onDeleteOvsReport?: (report: OvsWeeklyReport) => Promise<void>;
  onOpenOvsMap?: (metric: OvsMetricFilterKey) => void;
  onFocusOvsMunicipality?: (municipioId: string, metric: OvsMetricFilterKey) => void;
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
  Icon: React.FC<{ className?: string }>;
} {
  if (kpi.id === 'incidencia') {
    return {
      deltaTextClass:
        kpi.deltaPct === null
          ? 'text-slate-400'
          : kpi.deltaPct <= 0
            ? 'text-emerald-400'
            : 'text-rose-400',
      Icon: Flame,
    };
  }
  if (kpi.id === 'efectividad') {
    return {
      deltaTextClass:
        kpi.deltaPct === null
          ? 'text-slate-400'
          : kpi.deltaPct >= 0
            ? 'text-sky-400'
            : 'text-amber-300',
      Icon: ShieldCheck,
    };
  }
  if (kpi.id === 'prevencion') {
    return {
      deltaTextClass:
        kpi.deltaPct === null
          ? 'text-slate-400'
          : kpi.deltaPct >= 0
            ? 'text-teal-300'
            : 'text-amber-300',
      Icon: ShieldCheck,
    };
  }
  return {
    deltaTextClass:
      kpi.deltaPct === null
        ? 'text-slate-400'
        : kpi.deltaPct <= 0
          ? 'text-emerald-400'
          : 'text-amber-300',
    Icon: Clock,
  };
}

const GAP_STATUS_META: Record<
  BiPreventiveGapStatus,
  { label: string; textClass: string; actionClass: string }
> = {
  brecha_critica: {
    label: 'Brecha Crítica',
    textClass: 'text-rose-400 font-semibold',
    actionClass:
      'bg-rose-600/20 hover:bg-rose-600/35 border-rose-500/50 text-rose-200',
  },
  reforzar: {
    label: 'Reforzar Cobertura',
    textClass: 'text-amber-300 font-semibold',
    actionClass:
      'bg-amber-600/20 hover:bg-amber-600/35 border-amber-500/50 text-amber-200',
  },
  equilibrado: {
    label: 'Cobertura Equilibrada',
    textClass: 'text-emerald-400 font-medium',
    actionClass:
      'bg-teal-600/20 hover:bg-teal-600/35 border-teal-500/45 text-teal-200',
  },
  preventivo: {
    label: 'Presencia Preventiva',
    textClass: 'text-sky-300 font-medium',
    actionClass:
      'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200',
  },
};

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
  preventionActivities = [],
  verificationLogs,
  zoneUnits,
  pacCheckpoints = [],
  fleetVehicles = [],
  officerLabel,
  canCreatePrevention = false,
  onDeployPreventionForMunicipality,
  onOpenCreateIncident,
  onOpenCreatePrevention,
  requestedSection,
  ovsReports = [],
  selectedOvsYear = new Date().getFullYear(),
  selectedOvsReportId = '',
  onSelectOvsYear,
  onSelectOvsReportId,
  canUploadOvs = false,
  canDeleteOvs = false,
  onOpenOvsUploadModal,
  onDeleteOvsReport,
  onOpenOvsMap,
  onFocusOvsMunicipality,
}) => {
  const defaultDates = useMemo(() => getDefaultCustomDates(), []);

  const [activeSection, setActiveSection] = useState<BiDashboardSection>('bi');

  useEffect(() => {
    if (requestedSection?.section) {
      setActiveSection(requestedSection.section);
    }
  }, [requestedSection?.seq, requestedSection?.section]);

  const ovsYearCount = useMemo(
    () => ovsReports.filter((r) => r.year === selectedOvsYear).length,
    [ovsReports, selectedOvsYear]
  );

  const [filter, setFilter] = useState<BiFilterState>({
    timeRange: '30d',
    customStartDate: defaultDates.start,
    customEndDate: defaultDates.end,
    subregion: 'ALL',
    organismo: 'ALL',
  });

  const [oscChartMode, setOscChartMode] = useState<'bar' | 'radar'>('bar');
  const [gapFilter, setGapFilter] = useState<'ALL' | 'brecha_critica' | 'reforzar'>('ALL');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      buildBiIntelligenceDashboard({
        filter,
        incidents,
        commissions,
        patrolPoints,
        preventionActivities,
        verificationLogs,
        zoneUnits,
        pacCheckpoints,
        fleetVehicles,
      }),
    [
      filter,
      incidents,
      commissions,
      patrolPoints,
      preventionActivities,
      verificationLogs,
      zoneUnits,
      pacCheckpoints,
      fleetVehicles,
    ]
  );

  const hasActiveFilters =
    filter.timeRange !== '30d' ||
    filter.subregion !== 'ALL' ||
    filter.organismo !== 'ALL';

  const handleResetFilters = () => {
    setFilter({
      timeRange: '30d',
      customStartDate: defaultDates.start,
      customEndDate: defaultDates.end,
      subregion: 'ALL',
      organismo: 'ALL',
    });
  };

  const handleExportPdf = () => {
    const ok = printBiExecutiveReportOfficial(analytics, officerLabel);
    if (!ok) {
      setExportNotice('No se pudo abrir la vista de impresión en este navegador.');
    } else {
      setExportNotice(null);
    }
  };

  const handleExportConsolidatedExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const snap = analytics.operationalSnapshot;

      // Hoja 1: Resumen Ejecutivo y KPIs
      const kpiSheetRows = [
        {
          Indicador: 'Período Analizado',
          Valor: analytics.periodLabel,
          Detalle: analytics.scopeLabel,
        },
        {
          Indicador: 'Total Eventos Reales Procesados',
          Valor: analytics.totalEventosPeriodo,
          Detalle: 'Datos en tiempo real de Firestore (sin datos sintéticos)',
        },
        ...analytics.kpis.map((k) => ({
          Indicador: k.label,
          Valor: k.valueDisplay,
          Detalle: `${k.deltaLabel} | ${k.subtext}`,
        })),
        {
          Indicador: 'Apresto Parque Automotor',
          Valor:
            snap.fleetReadinessPct !== null
              ? `${snap.fleetReadinessPct}% (${snap.fleetOperative}/${snap.fleetTotal})`
              : 'Sin flota registrada',
          Detalle: 'Unidades vehiculares operativas',
        },
        {
          Indicador: 'Puntos de Atención al Ciudadano (PAC)',
          Valor: snap.pacsActivos,
          Detalle: `${snap.pacsConNovedadVial} con restricción o cierre vial`,
        },
        {
          Indicador: 'Emergencias PC / Bomberos',
          Valor: snap.emergenciasPcBomberos,
          Detalle: 'Atenciones de riesgo, rescate y emergencias en el período',
        },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(kpiSheetRows),
        'Resumen_KPIs'
      );

      // Hoja 2: Matriz de Brecha Preventiva Municipal
      const gapRows = analytics.preventiveGapMatrix.map((g) => ({
        Municipio: g.municipio,
        Eje_Territorial: g.subregionLabel,
        Prioridad: GAP_STATUS_META[g.prioridad].label,
        Incidencias: g.incidencias,
        Incidencias_Alta_Critica: g.incidenciasCriticas,
        Actividades_Prevencion: g.actividadesPrevencion,
        Puntos_Patrullados: g.patrullajes,
        PAC_Activos: g.pacsActivos,
        Cobertura_Total: g.coberturaTotal,
        Ratio_Cobertura: g.ratioCobertura !== null ? g.ratioCobertura : 'N/A',
        Ciudadanos_Abordados: g.ciudadanosAbordados,
        Horas_Patrullaje: g.horasPatrullaje,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          gapRows.length > 0
            ? gapRows
            : [{ Mensaje: 'Sin registros municipales en el período seleccionado' }]
        ),
        'Brecha_Preventiva'
      );

      // Hoja 3: Rendimiento por Municipio
      const muniRows = analytics.performanceTable.map((r, idx) => ({
        Posicion: idx + 1,
        Municipio: r.municipio,
        Eje: r.subregionLabel,
        Organismo_Lider: r.liderOrganismoLabel,
        Actuaciones_Lider: r.liderProcedimientos,
        Volumen_Total: r.volumenTotal,
        Incidencias: r.incidencias,
        Procedimientos: r.procedimientos,
        Aprehendidos: r.aprehendidos,
        Acciones_Preventivas: r.preventivos,
        Emergencias_PC_Bomberos: r.emergenciasPcBomberos,
        Tiempo_Respuesta_Min:
          r.tiempoRespuestaMin !== null ? r.tiempoRespuestaMin : 'Sin muestras',
        Tasa_Resolucion_Pct:
          r.efectividadPct !== null ? `${r.efectividadPct}%` : 'Sin incidencias',
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          muniRows.length > 0
            ? muniRows
            : [{ Mensaje: 'Sin actividad municipal en el período' }]
        ),
        'Rendimiento_Municipal'
      );

      // Hoja 4: Efectividad por Organismo OSC
      const oscRows = analytics.byOrganism.map((o) => ({
        Organismo: o.organismoLabel,
        Procedimientos: o.procedimientos,
        Aprehendidos: o.aprehendidos,
        Vehiculos_Motos_Recuperados: o.recuperados,
        Armas_Incautadas: o.armas,
        Servicios_Preventivos: o.preventivos,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          oscRows.length > 0
            ? oscRows
            : [{ Mensaje: 'Sin actuaciones por organismo en el período' }]
        ),
        'Efectividad_OSC'
      );

      // Hoja 5: Incidencias del Período
      const incRows = analytics.filteredIncidentsPeriod.map((inc) => ({
        Fecha: inc.createdAt?.toDate
          ? inc.createdAt.toDate().toLocaleString('es-VE')
          : '',
        Municipio: inc.municipio || '',
        Sector: inc.sector || '',
        Tipo: INCIDENT_TYPE_LABELS[inc.tipo] || inc.tipo,
        Severidad: inc.severidad,
        Estado: inc.estado,
        Organismo: inc.organismo || '',
        Detenidos: inc.detenidosCount ?? 0,
        Reportado_Por: inc.reportadoPor || '',
        Descripcion: inc.descripcion || '',
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          incRows.length > 0
            ? incRows
            : [{ Mensaje: 'Sin incidencias registradas en el período' }]
        ),
        'Incidencias_Periodo'
      );

      // Hoja 6: Actividades Preventivas del Período
      const prevRows = analytics.filteredPreventionPeriod.map((act) => ({
        Fecha: act.fechaActividad || '',
        Tipo_Actividad:
          PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad] || act.tipoActividad,
        Organismos: (act.organismos || []).join(', '),
        Municipio: act.municipio,
        Cuadrante_Paz: act.cuadrantePaz || '',
        Efectivos: act.efectivos,
        Unidades: act.unidades,
        Motos: act.motos,
        Ciudadanos_Abordados: act.personasAbordadas,
        Duracion_Horas: act.duracionHoras,
        Registrado_Por: act.registradoPor,
        Observacion: act.observacion || '',
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          prevRows.length > 0
            ? prevRows
            : [{ Mensaje: 'Sin actividades preventivas registradas en el período' }]
        ),
        'Prevencion_Periodo'
      );

      const dateStamp = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `SSC_Falcon_Consolidado_BI_${dateStamp}.xlsx`);
      setExportNotice(null);
    } catch {
      setExportNotice('Error al generar el libro Excel consolidado.');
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

  const visibleGapRows = useMemo(() => {
    if (gapFilter === 'ALL') return analytics.preventiveGapMatrix;
    return analytics.preventiveGapMatrix.filter((r) => r.prioridad === gapFilter);
  }, [analytics.preventiveGapMatrix, gapFilter]);

  const criticalGapCount = useMemo(
    () =>
      analytics.preventiveGapMatrix.filter((r) => r.prioridad === 'brecha_critica')
        .length,
    [analytics.preventiveGapMatrix]
  );

  const reinforceGapCount = useMemo(
    () =>
      analytics.preventiveGapMatrix.filter((r) => r.prioridad === 'reforzar').length,
    [analytics.preventiveGapMatrix]
  );

  const snap = analytics.operationalSnapshot;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 text-slate-100">
      {/* 1. Executive Header + Real Export Actions */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/90 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Secretaría de Seguridad Ciudadana</span>
            <span aria-hidden="true">·</span>
            <span>Estado Falcón</span>
            <span aria-hidden="true">·</span>
            <span>Datos Reales en Tiempo Real</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Estadísticas e Inteligencia Operativa
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {analytics.periodLabel} · {analytics.scopeLabel} ·{' '}
            <span className="font-mono-tabular text-slate-200 font-semibold">
              {analytics.totalEventosPeriodo.toLocaleString('es-VE')}
            </span>{' '}
            registros reales procesados (incidencias, prevención, patrullaje, comisiones y SIIPOL)
          </p>
        </div>

        {activeSection === 'bi' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportConsolidatedExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#162232] hover:bg-[#1E2E42] border border-slate-700 text-slate-100 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Descargar libro Excel (.xlsx) con 6 hojas: KPIs, Brecha Preventiva, Municipios, OSC, Incidencias y Prevención"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Excel Consolidado (6 hojas)</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Exportar Informe PDF</span>
            </button>
          </div>
        )}
      </header>

      {/* Sub-module Switcher: Inteligencia Operativa BI vs Estadísticas OVS */}
      <div
        role="tablist"
        aria-label="Secciones de Estadísticas BI"
        className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'bi'}
          onClick={() => setActiveSection('bi')}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeSection === 'bi'
              ? 'border-emerald-400 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <span>Inteligencia Operativa (BI)</span>
          <span className="font-mono-tabular text-[11px] text-slate-400">
            ({analytics.totalEventosPeriodo})
          </span>
        </button>

        {onSelectOvsYear && onSelectOvsReportId && onOpenOvsUploadModal && (
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'ovs'}
            onClick={() => setActiveSection('ovs')}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeSection === 'ovs'
                ? 'border-sky-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-sky-400" />
            <span>Estadísticas OVS ({selectedOvsYear})</span>
            {ovsYearCount > 0 && (
              <span className="font-mono-tabular text-[11px] text-sky-300/90">
                ({ovsYearCount} sem.)
              </span>
            )}
          </button>
        )}
      </div>

      {activeSection === 'ovs' && onSelectOvsYear && onSelectOvsReportId && onOpenOvsUploadModal ? (
        <OvsStatsPanel
          reports={ovsReports}
          selectedYear={selectedOvsYear}
          selectedReportId={selectedOvsReportId}
          onSelectYear={onSelectOvsYear}
          onSelectReportId={onSelectOvsReportId}
          canUpload={canUploadOvs}
          canDelete={canDeleteOvs}
          onOpenUploadModal={onOpenOvsUploadModal}
          onDeleteReport={onDeleteOvsReport}
          onOpenOvsMap={onOpenOvsMap}
          onFocusMunicipality={onFocusOvsMunicipality}
        />
      ) : (
        <>
          {exportNotice && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-950/35 px-4 py-2.5 text-xs text-amber-200">
              {exportNotice}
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

      {/* 3. Comparative KPI Cards (100% Real Data) */}
      <section
        aria-label="Indicadores clave de rendimiento"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        {analytics.kpis.map((kpi) => {
          const { deltaTextClass, Icon } = KpiToneMeta(kpi);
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
                  {kpi.deltaPct !== null &&
                    (kpi.deltaPct > 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                    ))}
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

      {/* 3B. Operational Readiness Strip (Live Fleet + PACs + Sedes + Prevention Impact) */}
      <section
        aria-label="Estado operativo actual de recursos"
        className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 rounded-xl bg-[#0D141F] border border-slate-800/90 overflow-hidden"
      >
        <div className="px-4 py-3">
          <div className="text-[11px] text-slate-400">Apresto Flota OSC</div>
          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-white">
            {snap.fleetReadinessPct !== null ? `${snap.fleetReadinessPct}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            {snap.fleetTotal > 0
              ? `${snap.fleetOperative}/${snap.fleetTotal} unidades operativas`
              : 'Sin flota cargada'}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] text-slate-400">Control Vial (PAC)</div>
          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-300">
            {snap.pacsActivos}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            {snap.pacsConNovedadVial > 0
              ? `${snap.pacsConNovedadVial} con restricción/cierre`
              : 'Tránsito fluido reportado'}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] text-slate-400">Sedes OSC Activas</div>
          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
            {snap.sedesOperativas}
          </div>
          <div className="text-[11px] text-slate-500">
            Comandos, CCP y puestos en alcance
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] text-slate-400">Emergencias PC / Bomberos</div>
          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
            {snap.emergenciasPcBomberos}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            {snap.detenidosPeriodo} aprehendidos en período
          </div>
        </div>
        <div className="px-4 py-3 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-slate-400">Alcance Preventivo</div>
          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-teal-300">
            {snap.ciudadanosAbordados.toLocaleString('es-VE')}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            ciudadanos · {snap.horasPatrullaje} h patrullaje
          </div>
        </div>
      </section>

      {/* 4. NEW HIGH-VALUE C2 FUNCTION: Matriz de Brecha Preventiva por Municipio */}
      <section
        aria-label="Matriz de brecha preventiva y prioridad territorial"
        className="rounded-xl bg-[#101824] border border-slate-800/90 overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-slate-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                Matriz de Brecha Preventiva y Despacho Prioritario por Municipio
              </h2>
              <p className="text-xs text-slate-400">
                Cruza incidencias reales frente a despliegues preventivos, puntos patrullados y PAC activos para detectar municipios descubiertos y despachar prevención en 1 clic.
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filtro de prioridad de brecha"
            className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-lg p-1 shrink-0 self-start lg:self-auto"
          >
            <button
              type="button"
              onClick={() => setGapFilter('ALL')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                gapFilter === 'ALL'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({analytics.preventiveGapMatrix.length})
            </button>
            <button
              type="button"
              onClick={() => setGapFilter('brecha_critica')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                gapFilter === 'brecha_critica'
                  ? 'bg-rose-950/90 text-rose-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Brecha Crítica ({criticalGapCount})
            </button>
            <button
              type="button"
              onClick={() => setGapFilter('reforzar')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                gapFilter === 'reforzar'
                  ? 'bg-amber-950/90 text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Reforzar ({reinforceGapCount})
            </button>
          </div>
        </div>

        {visibleGapRows.length === 0 ? (
          <div className="p-6 text-center space-y-2 text-xs text-slate-400">
            <p>
              {analytics.preventiveGapMatrix.length === 0
                ? 'Aún no hay incidencias, despliegues preventivos ni PAC activos en este filtro para calcular brechas territoriales.'
                : 'No existen municipios en la categoría de prioridad seleccionada.'}
            </p>
            {gapFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setGapFilter('ALL')}
                className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                Ver todos los municipios con actividad
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B1117] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="py-2.5 px-3.5">Municipio / Eje</th>
                  <th className="py-2.5 px-3 text-right">Incidencias</th>
                  <th className="py-2.5 px-3 text-right">Prevención</th>
                  <th className="py-2.5 px-3 text-right">Patrullaje</th>
                  <th className="py-2.5 px-3 text-right">PAC Activos</th>
                  <th className="py-2.5 px-3 text-right">Ratio Cob.</th>
                  <th className="py-2.5 px-3">Estado Operativo</th>
                  {canCreatePrevention && onDeployPreventionForMunicipality && (
                    <th className="py-2.5 px-3.5 text-right">Acción Directa</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {visibleGapRows.slice(0, 12).map((row) => {
                  const statusMeta = GAP_STATUS_META[row.prioridad];
                  return (
                    <tr
                      key={row.municipio}
                      className="hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-white">
                          {row.municipio}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.subregionLabel} · {row.sedesOsc} sede{row.sedesOsc === 1 ? '' : 's'} OSC
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular">
                        <span className="font-bold text-white">
                          {row.incidencias}
                        </span>
                        {row.incidenciasCriticas > 0 && (
                          <span className="block text-[10px] text-rose-400">
                            {row.incidenciasCriticas} alta/crít.
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-teal-300 font-semibold">
                        {row.actividadesPrevencion}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-sky-300">
                        {row.patrullajes}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                        {row.pacsActivos}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-200">
                        {row.ratioCobertura !== null
                          ? `${row.ratioCobertura.toFixed(1)}x`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={statusMeta.textClass}>
                          {statusMeta.label}
                        </span>
                      </td>
                      {canCreatePrevention && onDeployPreventionForMunicipality && (
                        <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onDeployPreventionForMunicipality(row.municipio, {
                                lat: row.lat,
                                lng: row.lng,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${statusMeta.actionClass}`}
                            title={`Registrar actividad preventiva en Municipio ${row.municipio}`}
                          >
                            <Plus className="w-3 h-3 shrink-0" />
                            <span>Desplegar Prevención</span>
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
      </section>

      {/* Honest Empty State when 0 real events exist in period */}
      {analytics.totalEventosPeriodo === 0 ? (
        <section className="rounded-xl bg-[#101824] border border-slate-800/90 p-8 text-center space-y-3">
          <BarChart3 className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">
              Sin registros operativos en el período seleccionado
            </h2>
            <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
              Este tablero muestra únicamente datos reales almacenados en Firestore (sin cifras simuladas ni históricos sintéticos). Registra una novedad en sala o una actividad preventiva, o amplía el rango temporal para visualizar gráficos comparativos.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer filtros (30 días)</span>
              </button>
            )}
            {onOpenCreatePrevention && canCreatePrevention && (
              <button
                type="button"
                onClick={onOpenCreatePrevention}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar Prevención</span>
              </button>
            )}
            {onOpenCreateIncident && (
              <button
                type="button"
                onClick={onOpenCreateIncident}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Registrar Incidencia</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* 5. Interactive Charts Grid (Row 1: Municipality Breakdown + OSC Effectiveness) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Gráfico 1: Actividad Operativa y Preventiva por Municipio */}
            <section className="xl:col-span-6 rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Incidencia, Emergencias y Prevención por Municipio
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ranking territorial real desglosado por tipología operativa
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
                      allowDecimals={false}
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
                    />
                    <Bar
                      dataKey="personas"
                      name="Contra las Personas"
                      stackId="muni"
                      fill="#EF4444"
                    />
                    <Bar
                      dataKey="vial"
                      name="Vial / Tránsito"
                      stackId="muni"
                      fill="#38BDF8"
                    />
                    <Bar
                      dataKey="emergencia"
                      name="Emergencias PC/B"
                      stackId="muni"
                      fill="#F97316"
                    />
                    <Bar
                      dataKey="prevencion"
                      name="Prevención / Patrullaje"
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
                    Actuación Operativa por Organismo (OSC)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Procedimientos, aprehendidos, vehículos recuperados, armas y preventivos reales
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
                {analytics.byOrganism.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Sin actuaciones atribuibles a organismos en este período.
                  </div>
                ) : oscChartMode === 'bar' ? (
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
                        allowDecimals={false}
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
                        fill="#14B8A6"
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

          {/* 6. Interactive Charts Grid (Row 2: Temporal Trend + Typology Donut) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Gráfico 3: Tendencia Temporal y Franja Horaria Crítica */}
            <section className="xl:col-span-7 rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Tendencia Temporal y Franja Horaria Crítica
                  </h2>
                  <p className="text-xs text-slate-400">
                    Evolución real de despliegues preventivos, procedimientos e incidencia en el período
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
                      <linearGradient id="biGradPrev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="biGradProc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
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
                      allowDecimals={false}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area
                      type="monotone"
                      dataKey="prevencion"
                      name="Prevención / Patrullaje"
                      stroke="#14B8A6"
                      strokeWidth={2}
                      fill="url(#biGradPrev)"
                    />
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
                      Franja de mayor actividad:{' '}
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
                      analytics.criticalTimeSlot?.slotId === slot.slotId &&
                      slot.eventos > 0;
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
                          {slot.hoursLabel} · {slot.eventos} reg.
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPeak ? 'bg-amber-400' : 'bg-sky-500'
                            }`}
                            style={{ width: `${Math.min(100, slot.sharePct)}%` }}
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
                  Distribución Tipológica de Registros
                </h2>
                <p className="text-xs text-slate-400">
                  Proporción real entre Seguridad Ciudadana, Prevención, Tránsito, Riesgos y Orden Público
                </p>
              </div>

              <div className="relative h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.typologyDistribution.filter((s) => s.count > 0)}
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
                      {analytics.typologyDistribution
                        .filter((s) => s.count > 0)
                        .map((slice) => (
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
                  <span className="text-[11px] text-slate-400">Registros</span>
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

          {/* 7. Summary Performance Table by Axis & Municipality */}
          <section className="rounded-xl bg-[#101824] border border-slate-800/90 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                    Tabla Resumen de Rendimiento por Eje y Municipio
                  </h2>
                  <p className="text-xs text-slate-400">
                    Volumen real, organismo líder, prevención y tasa real de atención de incidencias
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-slate-400">
                {analytics.performanceTable.length} municipios con actividad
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
                    <th className="py-2.5 px-3.5 text-right">Incidencias</th>
                    <th className="py-2.5 px-3.5 text-right">Prevención</th>
                    <th className="py-2.5 px-3.5 text-right">Proced. / Det.</th>
                    <th className="py-2.5 px-3.5 text-right">Resp. Real</th>
                    <th className="py-2.5 px-3.5 min-w-[165px]">
                      Volumen y Resolución Real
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
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-teal-300">
                        {row.preventivos.toLocaleString('es-VE')}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-slate-200">
                        {row.procedimientos}{' '}
                        <span className="text-slate-500">/</span>{' '}
                        <span className="text-emerald-300">
                          {row.aprehendidos}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono-tabular text-slate-300">
                        {row.tiempoRespuestaMin !== null
                          ? `${row.tiempoRespuestaMin} min`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                            <span className="text-slate-400">
                              Vol. {row.actividadSharePct}%
                            </span>
                            <span className="text-emerald-300 font-semibold">
                              Res.{' '}
                              {row.efectividadPct !== null
                                ? `${row.efectividadPct}%`
                                : '—'}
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
        </>
      )}
    </div>
  );
};
