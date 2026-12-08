import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  MapPin,
  Megaphone,
  Send,
  Users,
  Wrench,
} from 'lucide-react';
import {
  INCIDENT_TYPE_LABELS,
  ROAD_ACCESS_STATUS_LABELS,
  type Incident,
} from '../types/operations';

interface PublicOrderAlertBannerProps {
  activeAlerts: Incident[];
  canOperate?: boolean;
  canEditIncident?: (incident: Incident) => boolean;
  onLocate: (incident: Incident) => void;
  onEditIncident?: (incident: Incident) => void;
  onMarkRoadCleared: (incident: Incident) => Promise<void>;
  onOpenTelegramReport?: (incident: Incident) => void;
}

export const PublicOrderAlertBanner: React.FC<PublicOrderAlertBannerProps> = ({
  activeAlerts,
  canOperate = true,
  canEditIncident,
  onLocate,
  onEditIncident,
  onMarkRoadCleared,
  onOpenTelegramReport,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (activeAlerts.length === 0) return null;

  const closedRoadCount = activeAlerts.filter(
    (inc) =>
      inc.pasoHabilitado === 'cerrado_total' ||
      inc.tipo === 'cierre_via_servicios' ||
      inc.tipo === 'cierre_via_gremial'
  ).length;

  const primary = activeAlerts[0];

  return (
    <div
      role="status"
      className="bg-red-950/95 border-b border-red-500/75 text-red-50 px-2.5 sm:px-4 py-1.5 sm:py-2 shrink-0 z-20"
    >
      {/* Mobile Compact Single-Line Alert Strip (< sm): never blocks map or controls */}
      <div className="sm:hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
            aria-expanded={expanded}
          >
            <span className="p-1 rounded bg-red-600/45 border border-red-400/60 shrink-0">
              <Megaphone className="w-3.5 h-3.5 text-red-100" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wide text-red-200 whitespace-nowrap shrink-0">
                  ALERTA ({activeAlerts.length})
                </span>
                {closedRoadCount > 0 && (
                  <span className="font-mono-tabular text-[9px] font-bold px-1 py-0.5 rounded bg-red-600 text-white whitespace-nowrap shrink-0">
                    VÍA CERRADA
                  </span>
                )}
                <span className="text-[11px] font-semibold text-white truncate">
                  {primary.titulo}
                </span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onLocate(primary)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold bg-white text-red-950 hover:bg-red-100 rounded cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3 h-3" />
              Ubicar
            </button>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-0.5 px-2 py-1 text-[10px] font-semibold bg-red-900/90 hover:bg-red-800 border border-red-400/50 text-red-100 rounded cursor-pointer whitespace-nowrap"
              aria-label={expanded ? 'Contraer alerta' : 'Ver opciones de alerta'}
            >
              {expanded ? (
                <>
                  <span>Ocultar</span>
                  <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  <span>Más</span>
                  <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-2 pt-2 border-t border-red-500/35 space-y-2 max-h-[40vh] overflow-y-auto">
            {activeAlerts.map((inc) => (
              <div
                key={inc.id}
                className="bg-[#23090C]/90 border border-red-500/45 rounded p-2 space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-white leading-snug">
                    {inc.titulo}
                  </span>
                  {inc.pasoHabilitado && (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-red-900/90 border border-red-400/50 text-red-100 whitespace-nowrap">
                      {ROAD_ACCESS_STATUS_LABELS[inc.pasoHabilitado]}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-red-100/90">
                  {inc.municipio} · {inc.viaAfectada || inc.sector}
                  {inc.servicioPublico ? ` · ${inc.servicioPublico}` : ''}
                  {typeof inc.personasConcentradas === 'number' && inc.personasConcentradas > 0
                    ? ` · ~${inc.personasConcentradas} pers.`
                    : ''}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onLocate(inc);
                      setExpanded(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-white text-red-950 rounded cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    Ubicar
                  </button>
                  {onEditIncident && (!canEditIncident || canEditIncident(inc)) && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        onEditIncident(inc);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Editar
                    </button>
                  )}
                  {onOpenTelegramReport && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenTelegramReport(inc);
                        setExpanded(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-[#1D74B8] hover:bg-[#2388D6] text-white rounded cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Telegram
                    </button>
                  )}
                  {canOperate && (!canEditIncident || canEditIncident(inc)) && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        void onMarkRoadCleared(inc);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Vía Despejada
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tablet / Desktop Full Horizontal Red Banner (>= sm) */}
      <div className="hidden sm:block">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="p-1.5 rounded bg-red-600/40 border border-red-400/60 shrink-0">
              <Megaphone className="w-4 h-4 text-red-100" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-red-200">
                  Alerta Novedad / Orden Público · {activeAlerts.length}{' '}
                  {activeAlerts.length === 1 ? 'Evento Activo' : 'Eventos Activos'}
                </span>
                {closedRoadCount > 0 && (
                  <span className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                    {closedRoadCount} {closedRoadCount === 1 ? 'VÍA CERRADA' : 'VÍAS CERRADAS'}
                  </span>
                )}
                {primary.pasoHabilitado && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-900/90 border border-red-400/50 text-red-100">
                    {ROAD_ACCESS_STATUS_LABELS[primary.pasoHabilitado]}
                  </span>
                )}
              </div>
              <div className="text-xs text-red-100/95 truncate mt-0.5">
                <strong className="text-white">{primary.titulo}</strong>
                {primary.viaAfectada
                  ? ` · ${primary.viaAfectada}`
                  : ` · ${primary.municipio} (${primary.sector})`}
                {primary.servicioPublico ? ` · Reclamo: ${primary.servicioPublico}` : ''}
                {typeof primary.personasConcentradas === 'number' && primary.personasConcentradas > 0
                  ? ` · ~${primary.personasConcentradas} pers.`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onLocate(primary)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-red-950 hover:bg-red-100 rounded cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Ubicar
            </button>
            {onEditIncident && (!canEditIncident || canEditIncident(primary)) && (
              <button
                type="button"
                onClick={() => onEditIncident(primary)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded cursor-pointer"
                title="Modificar o reubicar esta novedad"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Editar
              </button>
            )}
            {onOpenTelegramReport && (
              <button
                type="button"
                onClick={() => onOpenTelegramReport(primary)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#1D74B8] hover:bg-[#2388D6] text-white rounded cursor-pointer"
                title="Generar y enviar reporte oficial por Telegram en 1 toque"
              >
                <Send className="w-3.5 h-3.5" />
                Telegram
              </button>
            )}
            {canOperate && (!canEditIncident || canEditIncident(primary)) && (
              <button
                type="button"
                onClick={() => void onMarkRoadCleared(primary)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                title="Marcar manifestación atendida, vía despejada y preparar reporte *FINALIZO*"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Vía Despejada
              </button>
            )}
            {activeAlerts.length > 1 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-red-900/85 hover:bg-red-800 border border-red-400/50 text-red-100 rounded cursor-pointer"
              >
                {expanded ? (
                  <>
                    Ocultar
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Ver todos ({activeAlerts.length})
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {expanded && activeAlerts.length > 1 && (
          <div className="max-w-[1600px] mx-auto mt-2 pt-2 border-t border-red-500/35 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {activeAlerts.map((inc) => (
              <div
                key={inc.id}
                className="bg-[#23090C]/90 border border-red-500/45 rounded p-2.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-bold text-white truncate">{inc.titulo}</div>
                  <div className="text-[10px] text-red-200/90 truncate">
                    {INCIDENT_TYPE_LABELS[inc.tipo].replace(
                      /^Orden Público:\s*|^Servicios Públicos:\s*/i,
                      ''
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-300">
                    <span>
                      {inc.municipio} · {inc.viaAfectada || inc.sector}
                    </span>
                    {inc.servicioPublico && (
                      <span className="inline-flex items-center gap-0.5 text-red-300">
                        <Wrench className="w-2.5 h-2.5" />
                        {inc.servicioPublico}
                      </span>
                    )}
                    {typeof inc.personasConcentradas === 'number' && inc.personasConcentradas > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-200 font-mono-tabular">
                        <Users className="w-2.5 h-2.5" />~{inc.personasConcentradas}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLocate(inc)}
                    className="px-2 py-1 text-[10px] font-semibold bg-red-700 hover:bg-red-600 text-white rounded cursor-pointer"
                  >
                    Mapa
                  </button>
                  {onEditIncident && (!canEditIncident || canEditIncident(inc)) && (
                    <button
                      type="button"
                      onClick={() => onEditIncident(inc)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded cursor-pointer"
                    >
                      <Edit3 className="w-2.5 h-2.5" />
                      Editar
                    </button>
                  )}
                  {onOpenTelegramReport && (
                    <button
                      type="button"
                      onClick={() => onOpenTelegramReport(inc)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#1D74B8] hover:bg-[#2388D6] text-white rounded cursor-pointer"
                    >
                      <Send className="w-2.5 h-2.5" />
                      Telegram
                    </button>
                  )}
                  {canOperate && (!canEditIncident || canEditIncident(inc)) && (
                    <button
                      type="button"
                      onClick={() => void onMarkRoadCleared(inc)}
                      className="px-2 py-1 text-[10px] font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                    >
                      Despejada
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
