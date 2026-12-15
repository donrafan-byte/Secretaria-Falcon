import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Edit3,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Radio,
  Route,
  Search,
  Shield,
  ShieldAlert,
  TrafficCone,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import {
  PLAN_CANDADO_EVENT_LABELS,
  ROAD_CORRIDOR_LABELS,
  ROAD_TRAFFIC_STATUS_LABELS,
  ROAD_TRAFFIC_STATUS_SHORT_LABELS,
  PAC_TYPE_LABELS,
  type Commission,
  type PacCheckpoint,
  type PacType,
  type PlanCandadoAlert,
  type RoadCorridorId,
  type RoadTrafficStatus,
  type ZoneUnit,
} from '../types/operations';
import {
  FALCON_ROAD_CORRIDORS,
  ROAD_STATUS_BADGE_STYLES,
  evaluatePlanCandadoScope,
  formatPlanCandadoBroadcastMessage,
} from '../data/roadControlData';
import { formatTraceabilityLine } from '../lib/rbac';

interface RoadControlViewProps {
  pacCheckpoints: PacCheckpoint[];
  planCandadoAlerts: PlanCandadoAlert[];
  zoneUnits: ZoneUnit[];
  commissions: Commission[];
  canOperate: boolean;
  canActivatePlanCandado?: boolean;
  canEditPac: (pac: PacCheckpoint) => boolean;
  canDeletePac: (pac: PacCheckpoint) => boolean;
  canQuickPacStatus?: (pac: PacCheckpoint) => boolean;
  canLiftAlert: (alert: PlanCandadoAlert) => boolean;
  onOpenCreatePac: (defaultCorredor?: RoadCorridorId) => void;
  onEditPac: (pac: PacCheckpoint) => void;
  onDeletePac: (pac: PacCheckpoint) => void;
  onQuickPacStatus: (pac: PacCheckpoint, nextStatus: RoadTrafficStatus) => Promise<void>;
  onFocusPacOnMap: (pac: PacCheckpoint) => void;
  onFocusCorridorOnMap: (corredorId: RoadCorridorId) => void;
  onOpenActivatePlanCandado: () => void;
  onRequestLiftPlanCandado: (alert: PlanCandadoAlert) => void;
  onFocusAlertOnMap: (alert: PlanCandadoAlert) => void;
}

function getWorstTrafficStatus(statuses: RoadTrafficStatus[]): RoadTrafficStatus {
  if (statuses.includes('cerrado')) return 'cerrado';
  if (statuses.includes('restringido')) return 'restringido';
  return 'fluido';
}

function formatAlertDate(alert: PlanCandadoAlert): string {
  const ts = alert.createdAt;
  if (!ts || typeof ts.toDate !== 'function') return 'Reciente';
  return ts.toDate().toLocaleString('es-VE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RoadControlView: React.FC<RoadControlViewProps> = ({
  pacCheckpoints,
  planCandadoAlerts,
  zoneUnits,
  commissions,
  canOperate,
  canActivatePlanCandado,
  canEditPac,
  canDeletePac,
  canQuickPacStatus,
  canLiftAlert,
  onOpenCreatePac,
  onEditPac,
  onDeletePac,
  onQuickPacStatus,
  onFocusPacOnMap,
  onFocusCorridorOnMap,
  onOpenActivatePlanCandado,
  onRequestLiftPlanCandado,
  onFocusAlertOnMap,
}) => {
  const allowActivateCandado = canActivatePlanCandado ?? canOperate;
  const [selectedCorridor, setSelectedCorridor] = useState<'all' | RoadCorridorId>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PacType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RoadTrafficStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [updatingPacId, setUpdatingPacId] = useState<string | null>(null);
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null);

  const activeAlerts = useMemo(
    () => planCandadoAlerts.filter((a) => a.estado === 'activo'),
    [planCandadoAlerts]
  );

  const pastAlerts = useMemo(
    () => planCandadoAlerts.filter((a) => a.estado === 'levantado').slice(0, 8),
    [planCandadoAlerts]
  );

  const activeScopes = useMemo(() => {
    const allImpactedPacIds = new Set<string>();
    const map = new Map<string, ReturnType<typeof evaluatePlanCandadoScope>>();
    for (const alert of activeAlerts) {
      const scope = evaluatePlanCandadoScope(alert, pacCheckpoints, zoneUnits, commissions);
      map.set(alert.id, scope);
      scope.impactedPacIds.forEach((id) => allImpactedPacIds.add(id));
    }
    return { map, allImpactedPacIds };
  }, [activeAlerts, pacCheckpoints, zoneUnits, commissions]);

  const kpis = useMemo(() => {
    const activePacs = pacCheckpoints.filter((p) => p.activo);
    const fixedCount = activePacs.filter((p) => p.tipo === 'fijo').length;
    const mobileCount = activePacs.filter((p) => p.tipo === 'movil').length;
    const totalEfectivos = activePacs.reduce((sum, p) => sum + (p.pieDeFuerza || 0), 0);
    const totalUnidades = activePacs.reduce((sum, p) => sum + (p.unidadesAsignadas || 0), 0);
    const fluidoCount = activePacs.filter((p) => p.estatusVia === 'fluido').length;
    const restringidoCount = activePacs.filter((p) => p.estatusVia === 'restringido').length;
    const cerradoCount = activePacs.filter((p) => p.estatusVia === 'cerrado').length;
    return {
      totalActive: activePacs.length,
      fixedCount,
      mobileCount,
      totalEfectivos,
      totalUnidades,
      fluidoCount,
      restringidoCount,
      cerradoCount,
    };
  }, [pacCheckpoints]);

  const filteredPacs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return pacCheckpoints.filter((pac) => {
      if (selectedCorridor !== 'all' && pac.corredor !== selectedCorridor) return false;
      if (typeFilter !== 'all' && pac.tipo !== typeFilter) return false;
      if (statusFilter !== 'all' && pac.estatusVia !== statusFilter) return false;
      if (q) {
        const hay = `${pac.codigo} ${pac.nombre} ${pac.municipio} ${pac.sectorKm} ${pac.organismos.join(' ')} ${pac.comandantePunto}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pacCheckpoints, selectedCorridor, typeFilter, statusFilter, searchText]);

  const handleStatusChange = async (pac: PacCheckpoint, nextStatus: RoadTrafficStatus) => {
    const allowed = canQuickPacStatus ? canQuickPacStatus(pac) : canOperate;
    if (!allowed || pac.estatusVia === nextStatus) return;
    setUpdatingPacId(pac.id);
    try {
      await onQuickPacStatus(pac, nextStatus);
    } finally {
      setUpdatingPacId(null);
    }
  };

  const handleCopyBroadcast = async (alert: PlanCandadoAlert) => {
    const scope =
      activeScopes.map.get(alert.id) ??
      evaluatePlanCandadoScope(alert, pacCheckpoints, zoneUnits, commissions);
    const msg = formatPlanCandadoBroadcastMessage(alert, scope);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedAlertId(alert.id);
      window.setTimeout(() => {
        setCopiedAlertId((curr) => (curr === alert.id ? null : curr));
      }, 2400);
    } catch {
      setCopiedAlertId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0B1117] text-slate-100 p-3 sm:p-5 space-y-5">
      <div className="max-w-[1680px] mx-auto space-y-5">
        {/* Encabezado */}
        <div className="bg-[#101824] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                <TrafficCone className="w-3.5 h-3.5" />
                <span>Secretaría de Seguridad Ciudadana — Estado Falcón</span>
              </span>
              {activeAlerts.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider animate-pulse">
                  <Lock className="w-3 h-3" />
                  <span>{activeAlerts.length} Plan Candado Activo</span>
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white">
              Control Vial, Puntos de Atención al Ciudadano (PAC) y Plan Candado
            </h1>
            <p className="text-xs text-slate-400">
              Monitoreo en tiempo real de las Troncales 003 y 004, Corredor Coro–Punto Fijo y Eje Costa Oriental, estatus vial y cierre perimetral digital.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canOperate && (
              <button
                type="button"
                onClick={() =>
                  onOpenCreatePac(selectedCorridor === 'all' ? 'troncal_003' : selectedCorridor)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#192332] hover:bg-[#233247] border border-sky-500/40 text-xs font-semibold text-sky-200 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-sky-400" />
                <span>Registrar PAC</span>
              </button>
            )}
            {allowActivateCandado && (
              <button
                type="button"
                onClick={onOpenActivatePlanCandado}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white uppercase tracking-wide cursor-pointer shadow-lg shadow-rose-950/60"
              >
                <Lock className="w-4 h-4" />
                <span>Activar Plan Candado</span>
              </button>
            )}
          </div>
        </div>

        {/* KPIs Consolidados */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#101824] border border-slate-800 rounded-xl p-3.5">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              PAC Activos en Falcón
            </p>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-white tabular-nums">
                {kpis.totalActive}
              </span>
              <span className="text-[11px] text-sky-300 font-medium tabular-nums">
                {kpis.fixedCount} Fijos · {kpis.mobileCount} Móviles
              </span>
            </div>
          </div>

          <div className="bg-[#101824] border border-slate-800 rounded-xl p-3.5">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Pie de Fuerza en Vías
            </p>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-amber-300 tabular-nums">
                {kpis.totalEfectivos}
              </span>
              <span className="text-[11px] text-slate-300 font-medium tabular-nums">
                {kpis.totalUnidades} Unidades asignadas
              </span>
            </div>
          </div>

          <div className="bg-[#101824] border border-slate-800 rounded-xl p-3.5">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Semáforo Vial
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {kpis.fluidoCount} Fluido
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                {kpis.restringidoCount} Restr.
              </span>
              <span className="inline-flex items-center gap-1 text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                {kpis.cerradoCount} Cerrada
              </span>
            </div>
          </div>

          <div
            className={`rounded-xl p-3.5 border ${
              activeAlerts.length > 0
                ? 'bg-rose-950/45 border-rose-500/60'
                : 'bg-[#101824] border-slate-800'
            }`}
          >
            <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
              Estado Plan Candado
            </p>
            <div className="mt-1.5 flex items-center justify-between">
              <span
                className={`text-lg font-extrabold ${
                  activeAlerts.length > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {activeAlerts.length > 0 ? 'ACTIVO — CIERRE' : 'EN PREVENCIÓN'}
              </span>
              {activeAlerts.length > 0 ? (
                <Lock className="w-5 h-5 text-rose-400" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              )}
            </div>
          </div>
        </div>

        {/* Panel de Plan Candado Activo */}
        {activeAlerts.length > 0 && (
          <div className="space-y-3">
            {activeAlerts.map((alert) => {
              const scope = activeScopes.map.get(alert.id);
              const broadcastText = scope
                ? formatPlanCandadoBroadcastMessage(alert, scope)
                : '';

              return (
                <div
                  key={alert.id}
                  className="bg-gradient-to-br from-[#2b0811] via-[#1a0d16] to-[#101824] border-2 border-rose-500/70 rounded-xl p-4 sm:p-5 space-y-4 shadow-xl"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                          Plan Candado Activo
                        </span>
                        <span className="font-mono text-xs font-bold text-rose-200">
                          {alert.codigoEvento}
                        </span>
                        <span className="text-xs text-slate-300">
                          · Activado: {formatAlertDate(alert)} por{' '}
                          <strong className="text-white">{alert.activadoPor}</strong>
                        </span>
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-white">
                        {PLAN_CANDADO_EVENT_LABELS[alert.tipoEvento]} — {alert.vehiculoDescripcion}
                        {alert.placaSospechosa ? ` (Placa: ${alert.placaSospechosa})` : ''}
                      </h2>
                      <p className="text-xs text-rose-100/90 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-300" />
                          <span>
                            Último reporte: {alert.ultimaUbicacion} (Mcpo. {alert.municipio})
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Navigation className="w-3.5 h-3.5 text-amber-300" />
                          <span>Sentido: {alert.sentidoDesplazamiento}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Radio className="w-3.5 h-3.5 text-sky-300" />
                          <span>
                            Radio {alert.radioKm} km + {ROAD_CORRIDOR_LABELS[alert.corredor]}
                          </span>
                        </span>
                      </p>
                      {alert.detallesTacticos && (
                        <p className="text-xs text-amber-200/90 bg-black/25 border border-rose-500/25 rounded-lg px-3 py-1.5">
                          {alert.detallesTacticos}
                        </p>
                      )}
                      <div className="text-[11px] text-rose-200/80">
                        {formatTraceabilityLine({
                          ...alert,
                          creadoPor: alert.creadoPor || alert.activadoPor,
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onFocusAlertOnMap(alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-900/90 hover:bg-rose-800 border border-rose-400/50 text-xs font-bold text-white cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                        <span>Ver Cierre en Mapa</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyBroadcast(alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1117] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
                      >
                        {copiedAlertId === alert.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-300">Difusión Copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-sky-300" />
                            <span>Copiar Alerta Comandantes</span>
                          </>
                        )}
                      </button>

                      {canLiftAlert(alert) && (
                        <button
                          type="button"
                          onClick={() => onRequestLiftPlanCandado(alert)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Desactivar / Levantar Plan Candado</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {scope && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-2 border-t border-rose-500/30">
                      {/* PAC alertados */}
                      <div className="bg-[#0B1117]/80 border border-rose-500/30 rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-rose-200">
                          <span>PAC en Alerta de Cierre</span>
                          <span className="tabular-nums">{scope.impactedPacs.length}</span>
                        </div>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {scope.impactedPacs.length === 0 ? (
                            <p className="text-[11px] text-slate-400">
                              Sin PAC registrados en el radio inmediato.
                            </p>
                          ) : (
                            scope.impactedPacs.map((item) => (
                              <div
                                key={item.pac.id}
                                className="flex items-center justify-between gap-2 text-[11px] bg-rose-950/40 border border-rose-500/25 rounded px-2 py-1.5"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">
                                    {item.pac.codigo} · {item.pac.municipio}
                                  </p>
                                  <p className="text-[10px] text-rose-200/80 truncate">
                                    {item.pac.organismos.join(' / ')} · {item.pac.frecuenciaRadio}
                                  </p>
                                </div>
                                <span className="text-[10px] font-mono font-bold text-amber-300 shrink-0">
                                  {item.distanceKm.toFixed(1)} km
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Unidades OSC / Comisiones en radio */}
                      <div className="bg-[#0B1117]/80 border border-rose-500/30 rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-rose-200">
                          <span>Unidades OSC y Comisiones ({alert.radioKm} km)</span>
                          <span className="tabular-nums">
                            {scope.impactedUnits.length + scope.impactedCommissions.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {scope.impactedUnits.length === 0 &&
                          scope.impactedCommissions.length === 0 ? (
                            <p className="text-[11px] text-slate-400">
                              Sin unidades adicionales en el radio de 30 km.
                            </p>
                          ) : (
                            <>
                              {scope.impactedCommissions.map((item) => (
                                <div
                                  key={item.commission.id}
                                  className="flex items-center justify-between gap-2 text-[11px] bg-amber-950/35 border border-amber-500/30 rounded px-2 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-amber-200 truncate">
                                      Comisión {item.commission.codigo} · {item.commission.sector}
                                    </p>
                                    <p className="text-[10px] text-slate-300 truncate">
                                      {[item.commission.jefeGrado, item.commission.jefeNombre]
                                        .filter(Boolean)
                                        .join(' ') || item.commission.nombre}{' '}
                                      · {Array.isArray(item.commission.efectivos) ? item.commission.efectivos.length : 0} ef.
                                    </p>
                                  </div>
                                  <span className="text-[10px] font-mono font-bold text-amber-300 shrink-0">
                                    {item.distanceKm.toFixed(1)} km
                                  </span>
                                </div>
                              ))}
                              {scope.impactedUnits.map((item) => (
                                <div
                                  key={item.unit.id}
                                  className="flex items-center justify-between gap-2 text-[11px] bg-slate-900/80 border border-slate-700/70 rounded px-2 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-100 truncate">
                                      {item.unit.nombre}
                                    </p>
                                    <p className="text-[10px] text-slate-400 truncate">
                                      {item.unit.organismo ?? item.unit.destacamento} ·{' '}
                                      {item.unit.municipio}
                                    </p>
                                  </div>
                                  <span className="text-[10px] font-mono font-bold text-sky-300 shrink-0">
                                    {item.distanceKm.toFixed(1)} km
                                  </span>
                                </div>
                              ))}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Mensaje listo para difundir */}
                      <div className="bg-[#0B1117]/90 border border-slate-800 rounded-lg p-3 space-y-2 flex flex-col">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                          <span>Mensaje Operativo de Difusión</span>
                          <span className="text-[10px] text-slate-400">WhatsApp / Radio</span>
                        </div>
                        <pre className="text-[10px] text-slate-300 whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto flex-1 bg-black/30 rounded p-2 border border-slate-800/80">
                          {broadcastText}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 4 Ejes Viales del Estado Falcón */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Route className="w-4 h-4 text-sky-400" />
              <span>Principales Corredores Viales del Estado Falcón</span>
            </h2>
            {selectedCorridor !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCorridor('all')}
                className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Mostrar todos los ejes
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {FALCON_ROAD_CORRIDORS.map((corridor) => {
              const corridorPacs = pacCheckpoints.filter((p) => p.corredor === corridor.id && p.activo);
              const worstStatus = getWorstTrafficStatus(corridorPacs.map((p) => p.estatusVia));
              const statusStyle = ROAD_STATUS_BADGE_STYLES[worstStatus];
              const totalEfectivos = corridorPacs.reduce((acc, p) => acc + (p.pieDeFuerza || 0), 0);
              const totalUnidades = corridorPacs.reduce(
                (acc, p) => acc + (p.unidadesAsignadas || 0),
                0
              );
              const isSelected = selectedCorridor === corridor.id;

              return (
                <div
                  key={corridor.id}
                  onClick={() =>
                    setSelectedCorridor((curr) => (curr === corridor.id ? 'all' : corridor.id))
                  }
                  className={`rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#152234] border-sky-400 ring-1 ring-sky-400/50'
                      : 'bg-[#101824] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold border border-slate-700 bg-[#0B1117]"
                        style={{ color: corridor.strokeHex }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: corridor.strokeHex }}
                        />
                        {corridor.codigo} · ~{corridor.longitudKm} km
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusStyle.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                        {ROAD_TRAFFIC_STATUS_SHORT_LABELS[worstStatus]}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {corridor.nombre}
                    </h3>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{corridor.descripcion}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-3 text-slate-300 tabular-nums">
                      <span>
                        <strong className="text-white">{corridorPacs.length}</strong> PAC
                      </span>
                      <span>
                        <strong className="text-amber-300">{totalEfectivos}</strong> ef.
                      </span>
                      <span>
                        <strong className="text-sky-300">{totalUnidades}</strong> unid.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFocusCorridorOnMap(corridor.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B1117] hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-sky-300 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Ver en mapa</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filtros y Directorio de PAC */}
        <div className="bg-[#101824] border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-400" />
                <span>Puntos de Atención al Ciudadano (PAC) Fijos y Móviles</span>
                <span className="text-xs font-normal text-slate-400 tabular-nums">
                  ({filteredPacs.length} mostrados)
                </span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Buscar PAC, municipio, organismo..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 w-56 focus:outline-none focus:border-sky-500"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | PacType)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-200"
              >
                <option value="all">Modalidad: Todos</option>
                <option value="fijo">PAC Fijos</option>
                <option value="movil">PAC Móviles</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | RoadTrafficStatus)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-200"
              >
                <option value="all">Vía: Todos los estatus</option>
                <option value="fluido">Tránsito Fluido</option>
                <option value="restringido">Restringido / Precaución</option>
                <option value="cerrado">Vía Cerrada / Emergencia</option>
              </select>
            </div>
          </div>

          {filteredPacs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
              No se encontraron PAC con los filtros seleccionados.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredPacs.map((pac) => {
                const statusStyles = ROAD_STATUS_BADGE_STYLES[pac.estatusVia];
                const isImpacted = activeScopes.allImpactedPacIds.has(pac.id);
                const isBusy = updatingPacId === pac.id;

                return (
                  <div
                    key={pac.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                      isImpacted
                        ? 'bg-[#210d14] border-rose-500 ring-1 ring-rose-500/60 shadow-lg shadow-rose-950/40'
                        : 'bg-[#0B1117] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[10px] font-bold">
                              {pac.codigo}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                pac.tipo === 'fijo'
                                  ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35'
                                  : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                              }`}
                            >
                              {PAC_TYPE_LABELS[pac.tipo]}
                            </span>
                            {isImpacted && (
                              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase animate-pulse inline-flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3" />
                                Cierre Candado
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {pac.nombre}
                          </h3>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold shrink-0 ${statusStyles.badge}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${statusStyles.dot}`} />
                          {ROAD_TRAFFIC_STATUS_SHORT_LABELS[pac.estatusVia]}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-300 space-y-1">
                        <p className="text-sky-300 font-medium">
                          {ROAD_CORRIDOR_LABELS[pac.corredor]} · Mcpo. {pac.municipio}
                        </p>
                        <p className="text-slate-400">{pac.sectorKm}</p>
                      </div>

                      {/* Organismos a cargo */}
                      <div className="flex flex-wrap gap-1">
                        {pac.organismos.map((org) => (
                          <span
                            key={org}
                            className="px-2 py-0.5 rounded bg-[#141f2e] border border-slate-700/80 text-[10px] font-semibold text-slate-200"
                          >
                            {org}
                          </span>
                        ))}
                      </div>

                      {/* Pie de fuerza, unidades, comandante */}
                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#101824] border border-slate-800/90 rounded-lg p-2.5">
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="tabular-nums">
                            <strong>{pac.pieDeFuerza}</strong> efectivos
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <TrafficCone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span className="tabular-nums">
                            <strong>{pac.unidadesAsignadas}</strong> unidades
                          </span>
                        </div>
                        <div className="col-span-2 text-[11px] text-slate-300 truncate">
                          Cmdte: <strong className="text-white">{pac.comandantePunto || 'Por asignar'}</strong>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                          <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>{pac.frecuenciaRadio || 'Sin frec.'}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                          <Phone className="w-3 h-3 text-sky-400 shrink-0" />
                          <span>{pac.telefonoContacto || 'Sin teléfono'}</span>
                        </div>
                      </div>

                      {pac.observacionVia && (
                        <div className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${statusStyles.banner}`}>
                          {pac.observacionVia}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        {formatTraceabilityLine({
                          ...pac,
                          creadoPor: pac.creadoPor || pac.comandantePunto,
                        })}
                      </div>
                    </div>

                    {/* Acciones + Cambio rápido de semáforo vial */}
                    <div className="pt-2.5 border-t border-slate-800 space-y-2">
                      {(canQuickPacStatus ? canQuickPacStatus(pac) : canOperate) && (
                        <div className="grid grid-cols-3 gap-1">
                          {(['fluido', 'restringido', 'cerrado'] as RoadTrafficStatus[]).map(
                            (st) => {
                              const stStyles = ROAD_STATUS_BADGE_STYLES[st];
                              const active = pac.estatusVia === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStatusChange(pac, st)}
                                  className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                                    active
                                      ? `${stStyles.badge} ring-1 ring-current`
                                      : 'bg-[#101824] border-slate-800 text-slate-400 hover:text-slate-200'
                                  }`}
                                  title={`Marcar tramo como: ${ROAD_TRAFFIC_STATUS_LABELS[st]}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${stStyles.dot}`} />
                                  <span>{ROAD_TRAFFIC_STATUS_SHORT_LABELS[st]}</span>
                                </button>
                              );
                            }
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onFocusPacOnMap(pac)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#152030] hover:bg-[#1e2d44] border border-slate-700 text-[11px] font-semibold text-sky-300 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Ubicar en Mapa</span>
                        </button>

                        <div className="flex items-center gap-1">
                          {canEditPac(pac) && (
                            <button
                              type="button"
                              onClick={() => onEditPac(pac)}
                              className="p-1.5 rounded bg-[#101824] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                              title="Editar PAC"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeletePac(pac) && (
                            <button
                              type="button"
                              onClick={() => onDeletePac(pac)}
                              className="p-1.5 rounded bg-[#101824] hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/50 text-slate-400 hover:text-rose-300 cursor-pointer"
                              title="Eliminar PAC"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Histórico de Plan Candado */}
        {pastAlerts.length > 0 && (
          <div className="bg-[#101824] border border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Historial Reciente de Plan Candado Levantados</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {pastAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-300">
                      {alert.codigoEvento} · {PLAN_CANDADO_EVENT_LABELS[alert.tipoEvento]}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300">
                      Levantado
                    </span>
                  </div>
                  <p className="text-slate-300">
                    {alert.vehiculoDescripcion}
                    {alert.placaSospechosa ? ` (${alert.placaSospechosa})` : ''} —{' '}
                    {alert.ultimaUbicacion}
                  </p>
                  {alert.motivoLevantamiento && (
                    <p className="text-[11px] text-emerald-300/90">
                      Resolución: {alert.motivoLevantamiento} (por {alert.levantadoPor || 'Comando'})
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
