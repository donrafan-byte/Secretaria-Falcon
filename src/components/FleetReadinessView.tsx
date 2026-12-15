import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  Bike,
  Calendar,
  Car,
  CheckCircle2,
  Edit3,
  Filter,
  Flame,
  Gauge,
  Plus,
  Search,
  Shield,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  DESTACAMENTO_META,
  FLEET_STATUS_LABELS,
  FLEET_VEHICLE_TYPE_LABELS,
  FLEET_VEHICLE_TYPE_SHORT_LABELS,
  type DestacamentoId,
  type FleetReadinessStatus,
  type FleetVehicle,
  type FleetVehicleType,
} from '../types/operations';
import {
  BUILT_IN_OSC_AGENCIES,
  formatOscDisplayBadge,
  getOscAgencyMeta,
  normalizeOscAgencyId,
} from '../data/oscCatalog';
import {
  FleetVehicleFormModal,
  type FleetVehicleFormPayload,
} from './FleetVehicleFormModal';
import { useAuth } from '../contexts/AuthContext';
import {
  canDeleteScopedRecord,
  canEditScopedRecord,
  formatTraceabilityLine,
} from '../lib/rbac';

interface FleetReadinessViewProps {
  fleetVehicles: FleetVehicle[];
  currentUserUid: string;
  canOperate: boolean;
  canDelete: boolean;
  isCommandAdmin: boolean;
  selectedDestacamento: DestacamentoId | 'ALL';
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onSaveFleetVehicle: (
    payload: FleetVehicleFormPayload,
    editing?: FleetVehicle | null
  ) => Promise<void>;
  onQuickUpdateStatus: (
    vehicle: FleetVehicle,
    nextStatus: FleetReadinessStatus,
    observacionFalla?: string
  ) => Promise<void>;
  onDeleteFleetVehicle: (vehicle: FleetVehicle) => Promise<void>;
}

const VEHICLE_TYPE_ORDER: FleetVehicleType[] = [
  'radio_patrulla',
  'moto',
  'ambulancia',
  'incendios_rescate',
  'unidad_tactica',
];

function renderVehicleTypeIcon(tipo: FleetVehicleType, className = 'w-3.5 h-3.5') {
  switch (tipo) {
    case 'moto':
      return <Bike className={className} />;
    case 'ambulancia':
      return <Ambulance className={className} />;
    case 'incendios_rescate':
      return <Flame className={className} />;
    case 'unidad_tactica':
      return <Shield className={className} />;
    default:
      return <Car className={className} />;
  }
}

function getAvailabilityBarColor(pct: number): string {
  if (pct >= 75) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-amber-400';
  return 'bg-red-500';
}

function getAvailabilityTextColor(pct: number): string {
  if (pct >= 75) return 'text-emerald-300';
  if (pct >= 50) return 'text-amber-300';
  return 'text-red-300';
}

export const FleetReadinessView: React.FC<FleetReadinessViewProps> = ({
  fleetVehicles,
  currentUserUid,
  canOperate,
  canDelete,
  isCommandAdmin,
  selectedDestacamento,
  customOscAgencies = [],
  onRegisterCustomOsc,
  onSaveFleetVehicle,
  onQuickUpdateStatus,
  onDeleteFleetVehicle,
}) => {
  const { activeSession, permissions } = useAuth();
  const [selectedAgency, setSelectedAgency] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<FleetVehicleType | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<FleetReadinessStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const [modalState, setModalState] = useState<{
    open: boolean;
    editing: FleetVehicle | null;
    presetStatus: FleetReadinessStatus | null;
  }>({ open: false, editing: null, presetStatus: null });

  const [deleteTarget, setDeleteTarget] = useState<FleetVehicle | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Scoped by Eje Territorial if selected in global filter
  const territorialVehicles = useMemo(() => {
    if (selectedDestacamento === 'ALL') return fleetVehicles;
    return fleetVehicles.filter((v) => v.destacamento === selectedDestacamento);
  }, [fleetVehicles, selectedDestacamento]);

  // Overall statewide / territorial summary
  const summary = useMemo(() => {
    const total = territorialVehicles.length;
    let operativas = 0;
    let mantenimiento = 0;
    let inoperativas = 0;

    const byType: Record<
      FleetVehicleType,
      { total: number; operativas: number; mantenimiento: number; inoperativas: number }
    > = {
      radio_patrulla: { total: 0, operativas: 0, mantenimiento: 0, inoperativas: 0 },
      moto: { total: 0, operativas: 0, mantenimiento: 0, inoperativas: 0 },
      ambulancia: { total: 0, operativas: 0, mantenimiento: 0, inoperativas: 0 },
      incendios_rescate: { total: 0, operativas: 0, mantenimiento: 0, inoperativas: 0 },
      unidad_tactica: { total: 0, operativas: 0, mantenimiento: 0, inoperativas: 0 },
    };

    for (const v of territorialVehicles) {
      if (v.estatus === 'operativa') operativas += 1;
      else if (v.estatus === 'mantenimiento') mantenimiento += 1;
      else inoperativas += 1;

      const slot = byType[v.tipo];
      if (slot) {
        slot.total += 1;
        if (v.estatus === 'operativa') slot.operativas += 1;
        else if (v.estatus === 'mantenimiento') slot.mantenimiento += 1;
        else slot.inoperativas += 1;
      }
    }

    const pctOperativas = total > 0 ? Math.round((operativas / total) * 100) : 0;
    const pctMantenimiento = total > 0 ? Math.round((mantenimiento / total) * 100) : 0;
    const pctInoperativas = total > 0 ? Math.max(0, 100 - pctOperativas - pctMantenimiento) : 0;

    return {
      total,
      operativas,
      mantenimiento,
      inoperativas,
      pctOperativas,
      pctMantenimiento,
      pctInoperativas,
      byType,
    };
  }, [territorialVehicles]);

  // Per-organism availability breakdown (built-in 13 OSC + any custom OSC present in fleet)
  const agencyBreakdown = useMemo(() => {
    const baseAgencyIds = BUILT_IN_OSC_AGENCIES.filter((a) => !a.isRector).map((a) => a.id);
    const allIdsSet = new Set<string>(baseAgencyIds);
    for (const v of territorialVehicles) {
      allIdsSet.add(normalizeOscAgencyId(v.organismo));
    }

    const rows = Array.from(allIdsSet).map((agencyId) => {
      const meta = getOscAgencyMeta(agencyId);
      const list = territorialVehicles.filter(
        (v) => normalizeOscAgencyId(v.organismo) === agencyId
      );
      const total = list.length;
      const operativas = list.filter((v) => v.estatus === 'operativa').length;
      const mantenimiento = list.filter((v) => v.estatus === 'mantenimiento').length;
      const inoperativas = list.filter((v) => v.estatus === 'inoperativa').length;
      const pct = total > 0 ? Math.round((operativas / total) * 100) : 0;
      return {
        agencyId,
        meta,
        total,
        operativas,
        mantenimiento,
        inoperativas,
        pct,
      };
    });

    return rows.sort((a, b) => {
      if (b.total !== a.total && (a.total === 0 || b.total === 0)) {
        return b.total - a.total;
      }
      return b.pct - a.pct || b.total - a.total;
    });
  }, [territorialVehicles]);

  // Filtered vehicles list
  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return territorialVehicles
      .filter((v) => {
        if (selectedAgency !== 'ALL' && normalizeOscAgencyId(v.organismo) !== selectedAgency) {
          return false;
        }
        if (selectedType !== 'ALL' && v.tipo !== selectedType) {
          return false;
        }
        if (selectedStatus !== 'ALL' && v.estatus !== selectedStatus) {
          return false;
        }
        if (q) {
          const hay = [
            v.siglasPlaca,
            v.marcaModelo,
            v.municipio,
            v.organismo,
            v.adiDetalle || '',
            v.observacionFalla || '',
            FLEET_VEHICLE_TYPE_LABELS[v.tipo],
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const statusOrder: Record<FleetReadinessStatus, number> = {
          inoperativa: 0,
          mantenimiento: 1,
          operativa: 2,
        };
        const aOwn =
          permissions.lockedOrganismo &&
          normalizeOscAgencyId(a.organismo) === permissions.lockedOrganismo
            ? 0
            : 1;
        const bOwn =
          permissions.lockedOrganismo &&
          normalizeOscAgencyId(b.organismo) === permissions.lockedOrganismo
            ? 0
            : 1;
        const aRisk =
          permissions.isRiskFocused &&
          (a.tipo === 'ambulancia' || a.tipo === 'incendios_rescate')
            ? 0
            : 1;
        const bRisk =
          permissions.isRiskFocused &&
          (b.tipo === 'ambulancia' || b.tipo === 'incendios_rescate')
            ? 0
            : 1;
        return (
          aOwn - bOwn ||
          aRisk - bRisk ||
          statusOrder[a.estatus] - statusOrder[b.estatus] ||
          a.organismo.localeCompare(b.organismo, 'es') ||
          a.siglasPlaca.localeCompare(b.siglasPlaca, 'es')
        );
      });
  }, [
    territorialVehicles,
    selectedAgency,
    selectedType,
    selectedStatus,
    search,
    permissions.lockedOrganismo,
    permissions.isRiskFocused,
  ]);

  const handleQuickTrafficLightClick = (
    vehicle: FleetVehicle,
    nextStatus: FleetReadinessStatus
  ) => {
    if (!canOperate || !activeSession) return;
    if (
      !canEditScopedRecord(activeSession, vehicle, {
        allowSystemRefForAdminOrMilitary: true,
      })
    ) {
      return;
    }
    if (nextStatus === vehicle.estatus) return;

    if (nextStatus === 'operativa') {
      void onQuickUpdateStatus(vehicle, 'operativa', '');
      return;
    }

    // For Mantenimiento or Inoperativa, open modal pre-targeted to capture exact cause (cauchos, batería, motor...)
    setModalState({
      open: true,
      editing: vehicle,
      presetStatus: nextStatus,
    });
  };

  return (
    <div className="space-y-5">
      {/* 1. Banner & Action */}
      <div className="rounded-xl bg-[#101824] border border-sky-500/35 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              <Gauge className="w-3 h-3 text-emerald-400" />
              Parque Automotor y Logística Diaria · Estado Falcón
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono-tabular text-slate-300">
              <Calendar className="w-3 h-3 text-sky-400" />
              Corte Diario: {new Date().toLocaleDateString('es-VE')}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            Tablero de Apresto Operacional — Flota Vehicular OSC
          </h2>
          <p className="text-xs text-slate-300">
            Control diario de disponibilidad operativa por organismo, clasificación vehicular y semáforo técnico con seguimiento de fallas críticas.
          </p>
        </div>

        {canOperate && (
          <button
            type="button"
            onClick={() =>
              setModalState({ open: true, editing: null, presetStatus: null })
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Registrar Unidad Vehicular
          </button>
        )}
      </div>

      {/* 2. Disponibilidad General del Estado + Semáforo + Tipos de Unidad */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Progress Bar Card */}
        <div className="xl:col-span-7 rounded-xl bg-[#101824] border border-slate-800 p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Disponibilidad General de Flota ({selectedDestacamento === 'ALL' ? 'Todo el Estado Falcón' : DESTACAMENTO_META[selectedDestacamento].shortLabel})
              </div>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span
                  className={`font-display text-3xl sm:text-4xl font-bold font-mono-tabular ${getAvailabilityTextColor(
                    summary.pctOperativas
                  )}`}
                >
                  {summary.pctOperativas}%
                </span>
                <span className="text-xs text-slate-300 font-medium">
                  ({summary.operativas} de {summary.total} unidades 100% operativas)
                </span>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-400">
              <div>Meta Estadal: ≥ 80%</div>
              <div className="font-mono-tabular text-slate-300 font-semibold">
                {summary.total} Unidades
              </div>
            </div>
          </div>

          {/* Stacked Traffic-Light Progress Bar */}
          <div className="space-y-1.5">
            <div className="w-full h-4 rounded-full bg-[#090E15] border border-slate-700/80 overflow-hidden flex">
              {summary.total > 0 ? (
                <>
                  <div
                    style={{ width: `${summary.pctOperativas}%` }}
                    className="h-full bg-emerald-500 transition-all duration-500"
                    title={`Operativas: ${summary.operativas} (${summary.pctOperativas}%)`}
                  />
                  <div
                    style={{ width: `${summary.pctMantenimiento}%` }}
                    className="h-full bg-amber-400 transition-all duration-500"
                    title={`Mantenimiento / Falla Leve: ${summary.mantenimiento} (${summary.pctMantenimiento}%)`}
                  />
                  <div
                    style={{ width: `${summary.pctInoperativas}%` }}
                    className="h-full bg-red-500 transition-all duration-500"
                    title={`Inoperativas: ${summary.inoperativas} (${summary.pctInoperativas}%)`}
                  />
                </>
              ) : (
                <div className="w-full h-full bg-slate-800" />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Operativas: <strong className="font-mono-tabular text-emerald-300">{summary.operativas}</strong> ({summary.pctOperativas}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                Mant. / Falla Leve: <strong className="font-mono-tabular text-amber-300">{summary.mantenimiento}</strong> ({summary.pctMantenimiento}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                Inoperativas: <strong className="font-mono-tabular text-red-300">{summary.inoperativas}</strong> ({summary.pctInoperativas}%)
              </span>
            </div>
          </div>

          {/* Semáforo Clickable KPI Cards */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                setSelectedStatus((prev) => (prev === 'operativa' ? 'ALL' : 'operativa'))
              }
              className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                selectedStatus === 'operativa'
                  ? 'bg-emerald-950/75 border-emerald-400 ring-1 ring-emerald-400/50'
                  : 'bg-[#0B1117] border-emerald-800/50 hover:border-emerald-500/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-emerald-300">
                  Operativas
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="font-display text-2xl font-bold text-white font-mono-tabular mt-0.5">
                {summary.operativas}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedStatus((prev) =>
                  prev === 'mantenimiento' ? 'ALL' : 'mantenimiento'
                )
              }
              className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                selectedStatus === 'mantenimiento'
                  ? 'bg-amber-950/75 border-amber-400 ring-1 ring-amber-400/50'
                  : 'bg-[#0B1117] border-amber-800/50 hover:border-amber-500/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-amber-300">
                  Mantenimiento
                </span>
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="font-display text-2xl font-bold text-white font-mono-tabular mt-0.5">
                {summary.mantenimiento}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedStatus((prev) => (prev === 'inoperativa' ? 'ALL' : 'inoperativa'))
              }
              className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                selectedStatus === 'inoperativa'
                  ? 'bg-red-950/75 border-red-400 ring-1 ring-red-400/50'
                  : 'bg-[#0B1117] border-red-800/50 hover:border-red-500/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-red-300">
                  Inoperativas
                </span>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
              </div>
              <div className="font-display text-2xl font-bold text-white font-mono-tabular mt-0.5">
                {summary.inoperativas}
              </div>
            </button>
          </div>
        </div>

        {/* Clasificación por Tipo de Unidad */}
        <div className="xl:col-span-5 rounded-xl bg-[#101824] border border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Clasificación por Tipo de Unidad
            </span>
            {selectedType !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedType('ALL')}
                className="text-[11px] text-sky-300 hover:underline cursor-pointer"
              >
                Ver todos los tipos
              </button>
            )}
          </div>
          <div className="space-y-2">
            {VEHICLE_TYPE_ORDER.map((typeKey) => {
              const slot = summary.byType[typeKey];
              const pct = slot.total > 0 ? Math.round((slot.operativas / slot.total) * 100) : 0;
              const active = selectedType === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() =>
                    setSelectedType((prev) => (prev === typeKey ? 'ALL' : typeKey))
                  }
                  className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-950/70 border-sky-400'
                      : 'bg-[#0B1117] border-slate-800/90 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-100">
                      <span className="text-sky-400">{renderVehicleTypeIcon(typeKey)}</span>
                      {FLEET_VEHICLE_TYPE_SHORT_LABELS[typeKey]}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-300">
                      <strong className={getAvailabilityTextColor(pct)}>{slot.operativas}</strong>/{slot.total} op. ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1.5">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${getAvailabilityBarColor(pct)} transition-all`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Desglose de Disponibilidad por Organismo (Barras de Progreso Individuales) */}
      <div className="rounded-xl bg-[#101824] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Disponibilidad Desglosada por Organismo (OSC)
            </h3>
            <p className="text-[11px] text-slate-400">
              Toca cualquier organismo para filtrar su flota vehicular y revisar novedades mecánicas.
            </p>
          </div>
          {selectedAgency !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedAgency('ALL')}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-sky-300 font-semibold cursor-pointer"
            >
              Mostrar todos los organismos
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {agencyBreakdown.map((row) => {
            const active = selectedAgency === row.agencyId;
            return (
              <button
                key={row.agencyId}
                type="button"
                onClick={() =>
                  setSelectedAgency((prev) =>
                    prev === row.agencyId ? 'ALL' : row.agencyId
                  )
                }
                className={`rounded-lg border p-3 text-left transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#162336] border-sky-400 ring-1 ring-sky-400/60'
                    : 'bg-[#0B1117] border-slate-800/90 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold ${row.meta.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${row.meta.dotClass}`} />
                    {row.meta.shortLabel}
                  </span>
                  <span
                    className={`font-mono-tabular text-sm font-bold ${
                      row.total > 0 ? getAvailabilityTextColor(row.pct) : 'text-slate-500'
                    }`}
                  >
                    {row.total > 0 ? `${row.pct}%` : '—'}
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    style={{ width: `${row.total > 0 ? row.pct : 0}%` }}
                    className={`h-full ${getAvailabilityBarColor(row.pct)} transition-all duration-300`}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                  <span>Flota: {row.total}</span>
                  <span>
                    <span className="text-emerald-300">{row.operativas} Op</span> ·{' '}
                    <span className="text-amber-300">{row.mantenimiento} Mant</span> ·{' '}
                    <span className="text-red-300">{row.inoperativas} Inop</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Buscador y Lista Detallada de Parque Automotor */}
      <div className="rounded-xl bg-[#101824] border border-slate-800 p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-bold text-slate-200">
              Parque Automotor Registrado ({filteredVehicles.length})
            </span>
            {selectedAgency !== 'ALL' && (
              <span className="px-2 py-0.5 rounded bg-sky-950 border border-sky-500/40 text-[11px] text-sky-200">
                OSC: {getOscAgencyMeta(selectedAgency).shortLabel}
              </span>
            )}
            {selectedType !== 'ALL' && (
              <span className="px-2 py-0.5 rounded bg-indigo-950 border border-indigo-500/40 text-[11px] text-indigo-200">
                Tipo: {FLEET_VEHICLE_TYPE_LABELS[selectedType]}
              </span>
            )}
            {selectedStatus !== 'ALL' && (
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-[11px] text-slate-200">
                Estatus: {FLEET_STATUS_LABELS[selectedStatus]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar placa, sigla, modelo, municipio o falla..."
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            {(selectedAgency !== 'ALL' ||
              selectedType !== 'ALL' ||
              selectedStatus !== 'ALL' ||
              search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAgency('ALL');
                  setSelectedType('ALL');
                  setSelectedStatus('ALL');
                  setSearch('');
                }}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-amber-300 cursor-pointer shrink-0"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {filteredVehicles.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-lg">
            No se encontraron unidades vehiculares con los filtros seleccionados.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredVehicles.map((v) => {
              const oscMeta = getOscAgencyMeta(v.organismo);
              const badgeLabel = formatOscDisplayBadge(v.organismo, v.adiDetalle);
              const canEditThis =
                canOperate &&
                Boolean(activeSession) &&
                (isCommandAdmin ||
                  canEditScopedRecord(activeSession!, v, {
                    allowSystemRefForAdminOrMilitary: true,
                  }));
              const canDeleteThis =
                canDelete &&
                Boolean(activeSession) &&
                !v.id.startsWith('seed_fleet_') &&
                (isCommandAdmin || canDeleteScopedRecord(activeSession!, v));

              const statusChipClass =
                v.estatus === 'operativa'
                  ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/55'
                  : v.estatus === 'mantenimiento'
                    ? 'bg-amber-950/90 text-amber-200 border-amber-500/55'
                    : 'bg-red-950/90 text-red-200 border-red-500/60';

              const statusDotClass =
                v.estatus === 'operativa'
                  ? 'bg-emerald-400'
                  : v.estatus === 'mantenimiento'
                    ? 'bg-amber-400'
                    : 'bg-red-500';

              return (
                <div
                  key={v.id}
                  className={`rounded-lg bg-[#0B1117] border p-3.5 space-y-2.5 ${
                    v.estatus === 'inoperativa'
                      ? 'border-red-500/45'
                      : v.estatus === 'mantenimiento'
                        ? 'border-amber-500/40'
                        : 'border-slate-800/90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${oscMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${oscMeta.dotClass}`} />
                          {badgeLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-semibold text-slate-200">
                          {renderVehicleTypeIcon(v.tipo, 'w-3 h-3 text-sky-400')}
                          {FLEET_VEHICLE_TYPE_LABELS[v.tipo]}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-mono-tabular text-sm font-bold text-white">
                          {v.siglasPlaca}
                        </span>
                        <span className="text-xs text-slate-300 truncate">
                          {v.marcaModelo}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-bold shrink-0 ${statusChipClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
                      {v.estatus === 'operativa'
                        ? 'Operativa'
                        : v.estatus === 'mantenimiento'
                          ? 'Mantenimiento'
                          : 'Inoperativa'}
                    </span>
                  </div>

                  {/* Causa de falla / mantenimiento */}
                  {v.estatus !== 'operativa' && (
                    <div
                      className={`rounded-md border px-2.5 py-2 text-[11px] flex items-start gap-2 ${
                        v.estatus === 'inoperativa'
                          ? 'bg-red-950/40 border-red-500/40 text-red-100'
                          : 'bg-amber-950/35 border-amber-500/40 text-amber-100'
                      }`}
                    >
                      {v.estatus === 'inoperativa' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      ) : (
                        <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-bold">
                          {v.estatus === 'inoperativa' ? 'Causa: ' : 'Observación: '}
                        </span>
                        {v.observacionFalla || 'Sin detalle registrado.'}
                      </div>
                    </div>
                  )}

                  {/* Footer metadata & quick traffic-light actions */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <div className="text-[10px] text-slate-400">
                      {formatTraceabilityLine({
                        ...v,
                        organismoOrigen: v.organismoOrigen || v.organismo,
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-[10px] text-slate-400 space-x-2">
                        <span>{v.municipio}</span>
                        <span>·</span>
                        <span>{DESTACAMENTO_META[v.destacamento]?.shortLabel || v.destacamento}</span>
                        <span>·</span>
                        <span className="font-mono-tabular">{v.fechaReporte}</span>
                      </div>

                      {canEditThis && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleQuickTrafficLightClick(v, 'operativa')}
                          disabled={v.estatus === 'operativa'}
                          title="Marcar Operativa (Verde)"
                          className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            v.estatus === 'operativa'
                              ? 'bg-emerald-600 text-white cursor-default'
                              : 'bg-slate-900 hover:bg-emerald-900/70 text-emerald-300 border border-slate-700'
                          }`}
                        >
                          Op.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickTrafficLightClick(v, 'mantenimiento')}
                          title="Marcar En Mantenimiento / Falla Leve (Amarillo)"
                          className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            v.estatus === 'mantenimiento'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 hover:bg-amber-900/70 text-amber-300 border border-slate-700'
                          }`}
                        >
                          Mant.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickTrafficLightClick(v, 'inoperativa')}
                          title="Marcar Inoperativa e indicar causa (Rojo)"
                          className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            v.estatus === 'inoperativa'
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-900 hover:bg-red-900/70 text-red-300 border border-slate-700'
                          }`}
                        >
                          Inop.
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({
                              open: true,
                              editing: v,
                              presetStatus: null,
                            })
                          }
                          className="p-1.5 rounded bg-slate-900 hover:bg-amber-900/60 text-amber-300 cursor-pointer ml-1"
                          title="Editar unidad vehicular"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        {canDeleteThis && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(v)}
                            className="p-1.5 rounded bg-slate-900 hover:bg-red-900/60 text-red-400 cursor-pointer"
                            title="Eliminar unidad vehicular"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Form Modal */}
      <FleetVehicleFormModal
        open={modalState.open}
        existingVehicle={modalState.editing}
        presetStatus={modalState.presetStatus}
        defaultOrganismo={
          permissions.lockedOrganismo
            ? permissions.lockedOrganismo
            : selectedAgency !== 'ALL'
              ? selectedAgency
              : 'POLIFALCON'
        }
        defaultDestacamento={
          selectedDestacamento === 'ALL' ? 'REG-CENTRAL' : selectedDestacamento
        }
        customOscAgencies={customOscAgencies}
        onRegisterCustomOsc={onRegisterCustomOsc}
        onClose={() =>
          setModalState({ open: false, editing: null, presetStatus: null })
        }
        onSubmit={onSaveFleetVehicle}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[1350] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111822] border border-red-500/50 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 bg-red-950/70 border-b border-red-500/40 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                Confirmar Eliminación de Unidad Vehicular
              </h3>
            </div>
            <div className="p-4 space-y-2 text-xs text-slate-200">
              <p>
                ¿Deseas eliminar la unidad{' '}
                <strong className="text-white">
                  {deleteTarget.siglasPlaca} — {deleteTarget.marcaModelo}
                </strong>{' '}
                ({getOscAgencyMeta(deleteTarget.organismo).shortLabel}) del registro de apresto operacional?
              </p>
            </div>
            <div className="px-4 py-3 bg-[#0B1117] border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={async () => {
                  setDeletingBusy(true);
                  try {
                    await onDeleteFleetVehicle(deleteTarget);
                    setDeleteTarget(null);
                  } finally {
                    setDeletingBusy(false);
                  }
                }}
                className="px-3.5 py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
              >
                {deletingBusy ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
