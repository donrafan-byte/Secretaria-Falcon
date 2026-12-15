import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Lock,
  Navigation,
  Radio,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import {
  PLAN_CANDADO_EVENT_LABELS,
  ROAD_CORRIDOR_LABELS,
  type Commission,
  type PacCheckpoint,
  type PlanCandadoAlert,
  type ZoneUnit,
} from '../types/operations';
import {
  evaluatePlanCandadoScope,
  formatPlanCandadoBroadcastMessage,
} from '../data/roadControlData';

interface PlanCandadoBannerProps {
  activeAlerts: PlanCandadoAlert[];
  pacCheckpoints: PacCheckpoint[];
  zoneUnits: ZoneUnit[];
  commissions: Commission[];
  canLiftAlert?: (alert: PlanCandadoAlert) => boolean;
  onFocusOnMap: (alert: PlanCandadoAlert) => void;
  onOpenRoadControl: () => void;
  onRequestLift: (alert: PlanCandadoAlert) => void;
}

export const PlanCandadoBanner: React.FC<PlanCandadoBannerProps> = ({
  activeAlerts,
  pacCheckpoints,
  zoneUnits,
  commissions,
  canLiftAlert,
  onFocusOnMap,
  onOpenRoadControl,
  onRequestLift,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null);

  const primaryAlert = activeAlerts[0] ?? null;

  const scopesById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluatePlanCandadoScope>>();
    for (const alert of activeAlerts) {
      map.set(alert.id, evaluatePlanCandadoScope(alert, pacCheckpoints, zoneUnits, commissions));
    }
    return map;
  }, [activeAlerts, pacCheckpoints, zoneUnits, commissions]);

  if (!primaryAlert) return null;

  const handleCopyBroadcast = async (alert: PlanCandadoAlert) => {
    const scope = scopesById.get(alert.id) ?? evaluatePlanCandadoScope(alert, pacCheckpoints, zoneUnits, commissions);
    const message = formatPlanCandadoBroadcastMessage(alert, scope);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedAlertId(alert.id);
      window.setTimeout(() => {
        setCopiedAlertId((curr) => (curr === alert.id ? null : curr));
      }, 2400);
    } catch {
      setCopiedAlertId(null);
    }
  };

  const primaryScope = scopesById.get(primaryAlert.id);

  return (
    <div
      role="alert"
      className="relative bg-gradient-to-r from-[#380612] via-[#5c0b1e] to-[#380612] border-b-2 border-rose-500 px-3 sm:px-5 py-2 text-rose-50 shrink-0 z-30 shadow-lg shadow-rose-950/50"
    >
      <div className="max-w-[1680px] mx-auto space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-85" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500 border border-rose-200" />
            </span>
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0">
              <Lock className="w-3 h-3" />
              <span>PLAN CANDADO ACTIVO</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-mono font-bold text-rose-200">
                  {primaryAlert.codigoEvento}
                </span>
                <span className="font-bold text-white truncate">
                  {PLAN_CANDADO_EVENT_LABELS[primaryAlert.tipoEvento]}
                </span>
                <span className="text-rose-200/90 hidden md:inline">•</span>
                <span className="text-amber-200 font-semibold truncate">
                  {primaryAlert.vehiculoDescripcion}
                  {primaryAlert.placaSospechosa ? ` · Placa: ${primaryAlert.placaSospechosa}` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-rose-200/90 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Navigation className="w-3 h-3 text-rose-300" />
                  <span>
                    {primaryAlert.ultimaUbicacion} ({primaryAlert.municipio}) →{' '}
                    <strong className="text-white">{primaryAlert.sentidoDesplazamiento}</strong>
                  </span>
                </span>
                {primaryScope && (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-100 tabular-nums">
                    <Radio className="w-3 h-3 text-amber-300" />
                    <span>
                      Radio {primaryAlert.radioKm} km / {ROAD_CORRIDOR_LABELS[primaryAlert.corredor]}:{' '}
                      {primaryScope.impactedPacs.length} PAC y{' '}
                      {primaryScope.impactedUnits.length + primaryScope.impactedCommissions.length}{' '}
                      unidades en cierre
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onFocusOnMap(primaryAlert)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-900/90 hover:bg-rose-800 border border-rose-400/50 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-300" />
              <span>Ver Cierre en Mapa</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyBroadcast(primaryAlert)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900/85 hover:bg-slate-800 border border-rose-300/35 text-[11px] font-semibold text-rose-100 cursor-pointer whitespace-nowrap"
            >
              {copiedAlertId === primaryAlert.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Alerta copiada</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-sky-300" />
                  <span>Copiar Difusión</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenRoadControl}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900/80 hover:bg-slate-800 border border-slate-600/60 text-[11px] font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-300" />
              <span>Panel Vial</span>
            </button>

            {(!canLiftAlert || canLiftAlert(primaryAlert)) && (
              <button
                type="button"
                onClick={() => onRequestLift(primaryAlert)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Desactivar / Levantar</span>
              </button>
            )}

            {activeAlerts.length > 1 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-rose-900/70 border border-rose-400/40 text-[11px] font-semibold text-rose-100 cursor-pointer"
              >
                <span>+{activeAlerts.length - 1}</span>
                {expanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {expanded && activeAlerts.length > 1 && (
          <div className="pt-2 border-t border-rose-500/40 grid grid-cols-1 md:grid-cols-2 gap-2">
            {activeAlerts.slice(1).map((alert) => {
              const sc = scopesById.get(alert.id);
              return (
                <div
                  key={alert.id}
                  className="bg-rose-950/80 border border-rose-500/40 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      <span className="font-mono text-rose-300 mr-1.5">{alert.codigoEvento}</span>
                      {alert.vehiculoDescripcion}
                      {alert.placaSospechosa ? ` (${alert.placaSospechosa})` : ''}
                    </p>
                    <p className="text-[11px] text-rose-200 truncate">
                      {alert.ultimaUbicacion} → {alert.sentidoDesplazamiento} ·{' '}
                      {sc ? `${sc.impactedPacs.length} PAC en alerta` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onFocusOnMap(alert)}
                      className="px-2 py-1 rounded bg-rose-900 hover:bg-rose-800 border border-rose-400/40 text-[10px] font-semibold text-white cursor-pointer"
                    >
                      Mapa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyBroadcast(alert)}
                      className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-[10px] font-semibold text-slate-100 cursor-pointer"
                    >
                      {copiedAlertId === alert.id ? 'Copiado' : 'Copiar'}
                    </button>
                    {(!canLiftAlert || canLiftAlert(alert)) && (
                      <button
                        type="button"
                        onClick={() => onRequestLift(alert)}
                        className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Levantar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
