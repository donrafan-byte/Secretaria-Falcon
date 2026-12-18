import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  Download,
  Filter,
  RotateCcw,
  MapPin,
  Pencil,
  Trash2,
  Users,
  Clock,
  HeartHandshake,
  Activity,
  Navigation,
  Search,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import * as XLSX from 'xlsx';
import {
  FALCON_MUNICIPALITIES,
  PREVENTION_ACTIVITY_TYPE_LABELS,
  PREVENTION_ACTIVITY_TYPE_META,
  PREVENTION_ACTIVITY_TYPE_SHORT_LABELS,
  PREVENTION_ORGANISM_OPTIONS,
  type Incident,
  type PreventionActivity,
  type PreventionActivityType,
} from '../types/operations';

type PeriodScope = 'dia' | 'semana' | 'mes' | 'todo';
type ComparisonMode = 'municipio' | 'dias';

interface PreventionViewProps {
  activities: PreventionActivity[];
  incidents: Incident[];
  isStrictOperator: boolean;
  canCreate: boolean;
  canManage: boolean;
  canViewGlobalStats: boolean;
  onOpenCreate: () => void;
  onEdit: (activity: PreventionActivity) => void;
  onDelete: (activity: PreventionActivity) => Promise<void> | void;
  onLocateOnMap: (activity: PreventionActivity) => void;
}

function getActivityDateMs(act: PreventionActivity): number {
  if (act.fechaActividad && /^\d{4}-\d{2}-\d{2}$/.test(act.fechaActividad)) {
    const parsed = Date.parse(`${act.fechaActividad}T12:00:00`);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (act.createdAt && typeof act.createdAt.toMillis === 'function') {
    return act.createdAt.toMillis();
  }
  return Date.now();
}

function getIncidentDateMs(inc: Incident): number {
  if (inc.createdAt && typeof inc.createdAt.toMillis === 'function') {
    return inc.createdAt.toMillis();
  }
  return 0;
}

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isInPeriod(dateMs: number, period: PeriodScope, nowMs: number): boolean {
  if (period === 'todo') return true;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  if (period === 'dia') {
    return dateMs >= todayStartMs;
  }
  if (period === 'semana') {
    return dateMs >= todayStartMs - 6 * 86400000;
  }
  // mes (últimos 30 días)
  return dateMs >= todayStartMs - 29 * 86400000;
}

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

export const PreventionView: React.FC<PreventionViewProps> = ({
  activities,
  incidents,
  isStrictOperator,
  canCreate,
  canManage,
  canViewGlobalStats,
  onOpenCreate,
  onEdit,
  onDelete,
  onLocateOnMap,
}) => {
  const [period, setPeriod] = useState<PeriodScope>('mes');
  const [municipioFilter, setMunicipioFilter] = useState<string>('todos');
  const [organismoFilter, setOrganismoFilter] = useState<string>('todos');
  const [tipoFilter, setTipoFilter] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('municipio');
  const [pendingDelete, setPendingDelete] = useState<PreventionActivity | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [nowMs] = useState<number>(() => Date.now());

  const availableOrganisms = useMemo(() => {
    const set = new Set<string>(PREVENTION_ORGANISM_OPTIONS);
    for (const act of activities) {
      for (const org of act.organismos || []) {
        if (org) set.add(org);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [activities]);

  // Base filtered activities (by Municipio, Organismo, Tipo, Search) — before period slice so KPIs can show Day/Week/Month simultaneously
  const attributeFilteredActivities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activities.filter((act) => {
      if (municipioFilter !== 'todos' && act.municipio !== municipioFilter) return false;
      if (
        organismoFilter !== 'todos' &&
        !(act.organismos || []).some(
          (o) => o.toLowerCase() === organismoFilter.toLowerCase()
        )
      ) {
        return false;
      }
      if (tipoFilter !== 'todos' && act.tipoActividad !== tipoFilter) return false;
      if (q) {
        const hay = [
          act.municipio,
          act.cuadrantePaz,
          act.observacion,
          act.registradoPor,
          ...(act.organismos || []),
          PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad],
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, municipioFilter, organismoFilter, tipoFilter, searchTerm]);

  const filteredActivities = useMemo(() => {
    return attributeFilteredActivities
      .filter((act) => isInPeriod(getActivityDateMs(act), period, nowMs))
      .sort((a, b) => getActivityDateMs(b) - getActivityDateMs(a));
  }, [attributeFilteredActivities, period, nowMs]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (municipioFilter !== 'todos' && inc.municipio !== municipioFilter) return false;
      return isInPeriod(getIncidentDateMs(inc), period, nowMs);
    });
  }, [incidents, municipioFilter, period, nowMs]);

  // Tri-period KPI computation (Día, Semana, Mes + Active Period)
  const kpiStats = useMemo(() => {
    const computeBucket = (list: PreventionActivity[]) => {
      let despliegues = 0;
      let patrullajes = 0;
      let jornadas = 0;
      let ciudadanos = 0;
      let horas = 0;
      let efectivos = 0;
      let unidadesTotal = 0;

      for (const act of list) {
        if (act.tipoActividad === 'despliegue') despliegues += 1;
        if (act.tipoActividad === 'patrullaje') patrullajes += 1;
        if (
          act.tipoActividad === 'jornada_prevencion' ||
          act.tipoActividad === 'charla_comunitaria'
        ) {
          jornadas += 1;
        }
        ciudadanos += Number(act.personasAbordadas || 0);
        horas += Number(act.duracionHoras || 0);
        efectivos += Number(act.efectivos || 0);
        unidadesTotal += Number(act.unidades || 0) + Number(act.motos || 0);
      }

      return {
        total: list.length,
        despliegues,
        patrullajes,
        jornadas,
        ciudadanos,
        horas: Number(horas.toFixed(1)),
        efectivos,
        unidadesTotal,
      };
    };

    const diaList = attributeFilteredActivities.filter((a) =>
      isInPeriod(getActivityDateMs(a), 'dia', nowMs)
    );
    const semanaList = attributeFilteredActivities.filter((a) =>
      isInPeriod(getActivityDateMs(a), 'semana', nowMs)
    );
    const mesList = attributeFilteredActivities.filter((a) =>
      isInPeriod(getActivityDateMs(a), 'mes', nowMs)
    );

    return {
      active: computeBucket(filteredActivities),
      dia: computeBucket(diaList),
      semana: computeBucket(semanaList),
      mes: computeBucket(mesList),
    };
  }, [attributeFilteredActivities, filteredActivities, nowMs]);

  // Chart 1: Actividades preventivas por municipio
  const activitiesByMunicipalityData = useMemo(() => {
    const counts = new Map<
      string,
      {
        municipio: string;
        despliegues: number;
        patrullajes: number;
        jornadas: number;
        otros: number;
        total: number;
      }
    >();

    for (const act of filteredActivities) {
      const key = act.municipio || 'Sin Municipio';
      const entry = counts.get(key) || {
        municipio: key,
        despliegues: 0,
        patrullajes: 0,
        jornadas: 0,
        otros: 0,
        total: 0,
      };
      if (act.tipoActividad === 'despliegue') entry.despliegues += 1;
      else if (act.tipoActividad === 'patrullaje') entry.patrullajes += 1;
      else if (
        act.tipoActividad === 'jornada_prevencion' ||
        act.tipoActividad === 'charla_comunitaria'
      ) {
        entry.jornadas += 1;
      } else {
        entry.otros += 1;
      }
      entry.total += 1;
      counts.set(key, entry);
    }

    return Array.from(counts.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [filteredActivities]);

  // Chart 2: Despliegues / Patrullajes vs. Incidencias
  const comparisonData = useMemo(() => {
    if (comparisonMode === 'municipio') {
      const map = new Map<
        string,
        { label: string; prevencion: number; incidencias: number }
      >();

      for (const act of filteredActivities) {
        if (act.tipoActividad !== 'despliegue' && act.tipoActividad !== 'patrullaje') {
          continue;
        }
        const key = act.municipio || 'Sin Municipio';
        const cur = map.get(key) || { label: key, prevencion: 0, incidencias: 0 };
        cur.prevencion += 1;
        map.set(key, cur);
      }

      for (const inc of filteredIncidents) {
        const key = inc.municipio || 'Sin Municipio';
        const cur = map.get(key) || { label: key, prevencion: 0, incidencias: 0 };
        cur.incidencias += 1;
        map.set(key, cur);
      }

      return Array.from(map.values())
        .sort((a, b) => b.prevencion + b.incidencias - (a.prevencion + a.incidencias))
        .slice(0, 10);
    }

    // Últimos 14 días
    const days: Array<{ iso: string; label: string; prevencion: number; incidencias: number }> = [];
    const byDay = new Map<string, { iso: string; label: string; prevencion: number; incidencias: number }>();
    for (let i = 13; i >= 0; i -= 1) {
      const iso = toIsoDate(nowMs - i * 86400000);
      const item = { iso, label: formatShortDate(iso), prevencion: 0, incidencias: 0 };
      days.push(item);
      byDay.set(iso, item);
    }

    for (const act of attributeFilteredActivities) {
      if (act.tipoActividad !== 'despliegue' && act.tipoActividad !== 'patrullaje') continue;
      const iso = toIsoDate(getActivityDateMs(act));
      const row = byDay.get(iso);
      if (row) row.prevencion += 1;
    }

    for (const inc of incidents) {
      if (municipioFilter !== 'todos' && inc.municipio !== municipioFilter) continue;
      const iso = toIsoDate(getIncidentDateMs(inc));
      const row = byDay.get(iso);
      if (row) row.incidencias += 1;
    }

    return days;
  }, [
    comparisonMode,
    filteredActivities,
    filteredIncidents,
    attributeFilteredActivities,
    incidents,
    municipioFilter,
    nowMs,
  ]);

  const hasActiveFilters =
    municipioFilter !== 'todos' ||
    organismoFilter !== 'todos' ||
    tipoFilter !== 'todos' ||
    searchTerm.trim() !== '';

  const resetFilters = () => {
    setMunicipioFilter('todos');
    setOrganismoFilter('todos');
    setTipoFilter('todos');
    setSearchTerm('');
  };

  const handleExportExcel = () => {
    const rows = filteredActivities.map((act) => ({
      Fecha: act.fechaActividad,
      'Tipo de Actividad': PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad],
      'Organismo(s)': (act.organismos || []).join(', '),
      Municipio: act.municipio,
      'Cuadrante de Paz': act.cuadrantePaz || 'N/A',
      Efectivos: act.efectivos,
      Unidades: act.unidades,
      Motos: act.motos,
      'Personas Abordadas': act.personasAbordadas,
      'Duración (Horas)': act.duracionHoras,
      Observación: act.observacion || '',
      Latitud: act.lat,
      Longitud: act.lng,
      'Registrado Por': act.registradoPor,
    }));

    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Mensaje: 'Sin registros en el filtro actual' }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Prevencion_SSC_Falcon');
    const stamp = toIsoDate(Date.now());
    XLSX.writeFile(wb, `SSC_Falcon_Prevencion_${stamp}.xlsx`);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      setDeleting(true);
      await onDelete(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const periodLabel: Record<PeriodScope, string> = {
    dia: 'Hoy',
    semana: 'Últimos 7 días',
    mes: 'Últimos 30 días',
    todo: 'Todo el histórico',
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0A0F16] text-slate-100 p-4 sm:p-5 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#111824] border border-slate-800/90 rounded-2xl p-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-400/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-teal-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Prevención del Delito y Despliegue Preventivo
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-teal-950/90 border border-teal-500/40 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                SSC Falcón
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isStrictOperator
                ? 'Modo Operador: registra nuevas actividades preventivas y consulta tu historial georreferenciado.'
                : 'Panel consolidado de despliegues, patrullajes, jornadas preventivas y comparativo frente a incidencia delictiva.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Period Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#0A0F16] border border-slate-800">
            {(['dia', 'semana', 'mes', 'todo'] as PeriodScope[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  period === p
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p === 'dia' ? 'Día' : p === 'semana' ? 'Semana' : p === 'mes' ? 'Mes' : 'Todo'}
              </button>
            ))}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="h-9 px-3.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="h-9 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-teal-950/50 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Prevención
            </button>
          )}
        </div>
      </div>

      {/* 5 KPI Cards (Día / Semana / Mes) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* KPI 1: Total de Despliegues */}
        <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total de Despliegues
            </span>
            <span className="w-8 h-8 rounded-lg bg-teal-500/15 border border-teal-500/35 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-teal-300" />
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-white tabular-nums">
              {kpiStats.active.despliegues.toLocaleString('es-VE')}
            </div>
            <div className="text-[10px] text-teal-300/90 font-medium">{periodLabel[period]}</div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">Día</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.dia.despliegues}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Sem</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.semana.despliegues}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Mes</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.mes.despliegues}</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Patrullajes Realizados */}
        <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Patrullajes Realizados
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
              <Navigation className="w-4 h-4 text-emerald-300" />
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-white tabular-nums">
              {kpiStats.active.patrullajes.toLocaleString('es-VE')}
            </div>
            <div className="text-[10px] text-emerald-300/90 font-medium">{periodLabel[period]}</div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">Día</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.dia.patrullajes}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Sem</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.semana.patrullajes}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Mes</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.mes.patrullajes}</span>
            </div>
          </div>
        </div>

        {/* KPI 3: Jornadas de Prevención */}
        <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Jornadas de Prevención
            </span>
            <span className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center">
              <Activity className="w-4 h-4 text-cyan-300" />
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-white tabular-nums">
              {kpiStats.active.jornadas.toLocaleString('es-VE')}
            </div>
            <div className="text-[10px] text-cyan-300/90 font-medium">
              Jornadas y charlas · {periodLabel[period]}
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">Día</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.dia.jornadas}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Sem</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.semana.jornadas}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Mes</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.mes.jornadas}</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Ciudadanos Abordados */}
        <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ciudadanos Abordados
            </span>
            <span className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/35 flex items-center justify-center">
              <HeartHandshake className="w-4 h-4 text-violet-300" />
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-white tabular-nums">
              {kpiStats.active.ciudadanos.toLocaleString('es-VE')}
            </div>
            <div className="text-[10px] text-violet-300/90 font-medium">
              Beneficiados · {periodLabel[period]}
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">Día</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.dia.ciudadanos}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Sem</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.semana.ciudadanos}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Mes</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.mes.ciudadanos}</span>
            </div>
          </div>
        </div>

        {/* KPI 5: Horas de Patrullaje */}
        <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Horas de Patrullaje
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-300" />
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-white tabular-nums">
              {kpiStats.active.horas.toLocaleString('es-VE')} h
            </div>
            <div className="text-[10px] text-amber-300/90 font-medium">
              {kpiStats.active.efectivos.toLocaleString('es-VE')} efectivos · {periodLabel[period]}
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">Día</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.dia.horas}h</span>
            </div>
            <div>
              <span className="text-slate-500 block">Sem</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.semana.horas}h</span>
            </div>
            <div>
              <span className="text-slate-500 block">Mes</span>
              <span className="font-bold text-slate-200 tabular-nums">{kpiStats.mes.horas}h</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mr-1">
          <Filter className="w-3.5 h-3.5 text-teal-400" />
          <span>Filtros:</span>
        </div>

        <select
          value={municipioFilter}
          onChange={(e) => setMunicipioFilter(e.target.value)}
          aria-label="Filtrar por municipio"
          className="h-9 px-3 rounded-xl bg-[#0A0F16] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-teal-500/70"
        >
          <option value="todos">Todos los municipios (25)</option>
          {FALCON_MUNICIPALITIES.map((mun) => (
            <option key={mun} value={mun}>
              {mun}
            </option>
          ))}
        </select>

        <select
          value={organismoFilter}
          onChange={(e) => setOrganismoFilter(e.target.value)}
          aria-label="Filtrar por organismo"
          className="h-9 px-3 rounded-xl bg-[#0A0F16] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-teal-500/70"
        >
          <option value="todos">Todos los organismos</option>
          {availableOrganisms.map((org) => (
            <option key={org} value={org}>
              {org}
            </option>
          ))}
        </select>

        <select
          value={tipoFilter}
          onChange={(e) => setTipoFilter(e.target.value)}
          aria-label="Filtrar por tipo de actividad"
          className="h-9 px-3 rounded-xl bg-[#0A0F16] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-teal-500/70"
        >
          <option value="todos">Todos los tipos</option>
          {(Object.keys(PREVENTION_ACTIVITY_TYPE_LABELS) as PreventionActivityType[]).map((key) => (
            <option key={key} value={key}>
              {PREVENTION_ACTIVITY_TYPE_LABELS[key]}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar cuadrante, observación u oficial..."
            className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#0A0F16] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500/70"
          />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="h-9 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpiar
          </button>
        )}
      </div>

      {/* Charts Grid (Global Overview for Admin / Mando Superior / Consulta) */}
      {canViewGlobalStats && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Chart 1: Actividades Preventivas por Municipio */}
          <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-teal-400" />
                  Actividades Preventivas por Municipio
                </h2>
                <p className="text-[11px] text-slate-400">
                  Distribución por tipo en los municipios con mayor despliegue ({periodLabel[period]})
                </p>
              </div>
              <span className="text-xs font-semibold text-teal-300 tabular-nums">
                {filteredActivities.length} reg.
              </span>
            </div>

            {activitiesByMunicipalityData.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-slate-500 border border-dashed border-slate-800 rounded-xl p-4">
                <ShieldCheck className="w-8 h-8 text-slate-600 mb-2" />
                <p className="text-xs font-medium text-slate-400">
                  No hay actividades preventivas registradas en el período seleccionado.
                </p>
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activitiesByMunicipalityData}
                    margin={{ top: 8, right: 12, left: -16, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="municipio"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                      height={44}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F1620',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                    <Bar dataKey="despliegues" name="Despliegues" stackId="a" fill="#14b8a6" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="patrullajes" name="Patrullajes" stackId="a" fill="#10b981" />
                    <Bar dataKey="jornadas" name="Jornadas / Charlas" stackId="a" fill="#06b6d4" />
                    <Bar dataKey="otros" name="Disp. Vial" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Chart 2: Despliegues / Patrullajes vs. Incidencias */}
          <div className="bg-[#111824] border border-slate-800/90 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  Despliegues / Patrullajes vs. Incidencias
                </h2>
                <p className="text-[11px] text-slate-400">
                  Comparativo operativo entre presencia preventiva y novedades delictivas
                </p>
              </div>
              <div className="inline-flex p-0.5 rounded-lg bg-[#0A0F16] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setComparisonMode('municipio')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                    comparisonMode === 'municipio'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Por Municipio
                </button>
                <button
                  type="button"
                  onClick={() => setComparisonMode('dias')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                    comparisonMode === 'dias'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Últimos 14 días
                </button>
              </div>
            </div>

            {comparisonData.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-slate-500 border border-dashed border-slate-800 rounded-xl p-4">
                <BarChart3 className="w-8 h-8 text-slate-600 mb-2" />
                <p className="text-xs font-medium text-slate-400">
                  Sin datos suficientes para comparar despliegues frente a incidencias.
                </p>
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonData}
                    margin={{ top: 8, right: 12, left: -16, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      angle={comparisonMode === 'municipio' ? -20 : 0}
                      textAnchor={comparisonMode === 'municipio' ? 'end' : 'middle'}
                      interval={0}
                      height={44}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F1620',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                    <Bar
                      dataKey="prevencion"
                      name="Despliegues / Patrullajes"
                      fill="#14b8a6"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="incidencias"
                      name="Incidencias"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Records Table */}
      <div className="bg-[#111824] border border-slate-800/90 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">
              {isStrictOperator ? 'Mis Actividades Preventivas Registradas' : 'Bitácora de Actividades Preventivas'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Mostrando {filteredActivities.length} registro{filteredActivities.length === 1 ? '' : 's'} ({periodLabel[period]})
            </p>
          </div>
          {canCreate && filteredActivities.length === 0 && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="px-3 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-xs font-semibold text-teal-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Registrar primera actividad
            </button>
          )}
        </div>

        {filteredActivities.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-2">
            <ShieldCheck className="w-9 h-9 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              Sin actividades preventivas en este filtro
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Utilice el botón "+ Prevención" desde aquí o directamente en el Mapa Situacional para georreferenciar despliegues, patrullajes, jornadas o dispositivos viales.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-[#0C121B] border-b border-slate-800/90 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Fecha / Tipo</th>
                  <th className="px-3 py-3">Organismo(s)</th>
                  <th className="px-3 py-3">Municipio / Cuadrante</th>
                  <th className="px-3 py-3 text-center">Pie de Fuerza</th>
                  <th className="px-3 py-3 text-center">Abordados</th>
                  <th className="px-3 py-3 text-center">Horas</th>
                  <th className="px-3 py-3">Observación / Responsable</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredActivities.map((act) => {
                  const meta = PREVENTION_ACTIVITY_TYPE_META[act.tipoActividad];
                  return (
                    <tr
                      key={act.id}
                      className="hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-[11px] text-slate-300 font-semibold">
                          {act.fechaActividad}
                        </div>
                        <span
                          className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {PREVENTION_ACTIVITY_TYPE_SHORT_LABELS[act.tipoActividad]}
                        </span>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {(act.organismos || []).map((org) => (
                            <span
                              key={org}
                              className="px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700/80 text-[10px] text-slate-200"
                            >
                              {org}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="font-semibold text-white">{act.municipio}</div>
                        <div className="text-[11px] text-slate-400">
                          {act.cuadrantePaz || 'Eje municipal'}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top text-center">
                        <div className="inline-flex items-center gap-1 font-bold text-slate-100 tabular-nums">
                          <Users className="w-3 h-3 text-teal-400" />
                          {act.efectivos}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {act.unidades} und · {act.motos} mot
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top text-center font-bold text-violet-200 tabular-nums">
                        {act.personasAbordadas.toLocaleString('es-VE')}
                      </td>
                      <td className="px-3 py-3 align-top text-center font-bold text-amber-200 tabular-nums">
                        {act.duracionHoras} h
                      </td>
                      <td className="px-3 py-3 align-top max-w-[260px]">
                        <p className="text-slate-300 line-clamp-2">
                          {act.observacion || 'Sin observaciones adicionales.'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Por: {act.registradoPor}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLocateOnMap(act)}
                            title="Ubicar en el Mapa Situacional"
                            className="p-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/40 text-teal-300 cursor-pointer transition-colors"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEdit(act)}
                                title="Editar registro"
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(act)}
                                title="Eliminar registro"
                                className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[2700] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[#0F1620] border border-rose-500/45 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Eliminar Registro de Prevención
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  ¿Confirma eliminar{' '}
                  <strong className="text-slate-200">
                    {PREVENTION_ACTIVITY_TYPE_LABELS[pendingDelete.tipoActividad]}
                  </strong>{' '}
                  en <strong className="text-slate-200">{pendingDelete.municipio}</strong> ({pendingDelete.fechaActividad})? Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
