import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Loader2,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldAlert,
  Sun,
  Wind,
} from 'lucide-react';
import type { FriendlyForce, ZoneUnit } from '../types/operations';
import {
  FALCON_RISK_FACILITIES,
  HYDRO_RISK_STYLES,
  RISK_FACILITY_CATEGORY_LABELS,
  RISK_FACILITY_STATUS_STYLES,
  getWmoConditionKind,
  resolveNearestPcOrBomberosUnit,
  type HydroMeteoNodeReading,
  type RiskFacilityCategory,
} from '../lib/hydroMeteo';
import { sanitizePhoneForTel } from '../lib/geo';

interface HydroMeteoRiskPanelProps {
  nodes: HydroMeteoNodeReading[];
  loading: boolean;
  error: string | null;
  updatedAtMs: number | null;
  fromCache: boolean;
  zoneUnits: ZoneUnit[];
  friendlyForces: FriendlyForce[];
  isRiskManagementFocused: boolean;
  canOperate: boolean;
  onRefresh: () => void;
  onFocusMapWeatherNode: (reading: HydroMeteoNodeReading) => void;
  onDeployPreventiveUnit: (reading: HydroMeteoNodeReading) => void;
}

function WeatherGlyph({
  code,
  gusts,
  className,
}: {
  code: number;
  gusts: number;
  className: string;
}) {
  const kind = getWmoConditionKind(code, gusts);
  switch (kind) {
    case 'storm':
      return <CloudLightning className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'cloudy':
      return code === 2 ? <CloudSun className={className} /> : <Cloud className={className} />;
    default:
      return <Sun className={className} />;
  }
}

export const HydroMeteoRiskPanel: React.FC<HydroMeteoRiskPanelProps> = ({
  nodes,
  loading,
  error,
  updatedAtMs,
  fromCache,
  zoneUnits,
  friendlyForces,
  isRiskManagementFocused,
  canOperate,
  onRefresh,
  onFocusMapWeatherNode,
  onDeployPreventiveUnit,
}) => {
  const [expandedBoard, setExpandedBoard] = useState(false);
  const [facilityFilter, setFacilityFilter] = useState<'all' | RiskFacilityCategory>('all');

  const alertedNodes = useMemo(
    () =>
      nodes
        .filter((n) => n.riskLevel !== 'verde')
        .sort((a, b) => {
          if (a.riskLevel === b.riskLevel) {
            return b.precipitationMm - a.precipitationMm || b.windGustsKmh - a.windGustsKmh;
          }
          return a.riskLevel === 'rojo' ? -1 : 1;
        }),
    [nodes]
  );

  const redCount = useMemo(
    () => nodes.filter((n) => n.riskLevel === 'rojo').length,
    [nodes]
  );
  const yellowCount = useMemo(
    () => nodes.filter((n) => n.riskLevel === 'amarillo').length,
    [nodes]
  );

  const filteredRiskFacilities = useMemo(
    () =>
      FALCON_RISK_FACILITIES.filter(
        (f) => facilityFilter === 'all' || f.categoria === facilityFilter
      ),
    [facilityFilter]
  );

  const showFullBoard = isRiskManagementFocused || expandedBoard;
  const hasAlerts = alertedNodes.length > 0;

  // When not focused on PC/Bomberos and all nodes are Green, render a slim non-intrusive bar
  if (!isRiskManagementFocused && !hasAlerts && !expandedBoard) {
    return (
      <div className="rounded-xl bg-[#0D161A] border border-teal-800/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-xs flex-wrap">
          <CloudSun className="w-4 h-4 text-teal-300 shrink-0" />
          <span className="font-semibold text-slate-100">
            Monitor Hidrometeorológico PC / Bomberos (Open-Meteo)
          </span>
          <span className="text-slate-400">·</span>
          {loading && nodes.length === 0 ? (
            <span className="text-slate-400 inline-flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              Consultando 9 subregiones...
            </span>
          ) : error && nodes.length === 0 ? (
            <span className="text-amber-300 font-semibold">
              {error}
            </span>
          ) : nodes.length === 0 ? (
            <span className="text-slate-400">
              Sin lecturas cargadas aún
            </span>
          ) : (
            <span className="text-emerald-300 font-semibold">
              Semáforo Verde ({nodes.length} nodos en condición normal)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {nodes.length === 0 && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-950/80 hover:bg-amber-900/80 border border-amber-500/50 text-[11px] font-semibold text-amber-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              {error ? 'Reintentar' : 'Consultar Open-Meteo'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpandedBoard(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-950/80 hover:bg-teal-900/80 border border-teal-600/50 text-[11px] font-semibold text-teal-200 cursor-pointer"
          >
            Ver 9 nodos climáticos y refugios
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      {/* Preventive Early Warning Banner when Yellow or Red conditions exist */}
      {hasAlerts && (
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            redCount > 0
              ? 'bg-[#200D11] border-red-500/75'
              : 'bg-[#1D160B] border-amber-400/70'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                  redCount > 0
                    ? 'bg-red-950 border-red-400/70 text-red-200'
                    : 'bg-amber-950 border-amber-400/70 text-amber-200'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-sm sm:text-base font-bold text-white">
                    {redCount > 0
                      ? 'Alerta Roja Hidrometeorológica — Despliegue Preventivo PC / Bomberos'
                      : 'Aviso de Precaución Meteorológica — Vigilancia Protección Civil y Bomberos'}
                  </h2>
                  <span className="text-[11px] font-mono-tabular text-slate-300">
                    {redCount > 0 ? `${redCount} Alerta Roja` : ''}
                    {redCount > 0 && yellowCount > 0 ? ' · ' : ''}
                    {yellowCount > 0 ? `${yellowCount} Precaución` : ''}
                  </span>
                </div>
                <p className="text-xs text-slate-200">
                  {alertedNodes[0].recommendedAction}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/35 hover:bg-black/55 border border-slate-600 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              )}
              {!isRiskManagementFocused && (
                <button
                  type="button"
                  onClick={() => setExpandedBoard((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black/35 hover:bg-black/55 border border-slate-600 text-xs font-semibold text-slate-100 cursor-pointer"
                >
                  {expandedBoard ? 'Ocultar tablero' : `Ver ${nodes.length} nodos y refugios`}
                  {expandedBoard ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {alertedNodes.map((reading) => {
              const riskStyle = HYDRO_RISK_STYLES[reading.riskLevel];
              const nearest = resolveNearestPcOrBomberosUnit(
                reading.station,
                zoneUnits,
                friendlyForces
              );
              const cleanTel = sanitizePhoneForTel(nearest.telefono);

              return (
                <div
                  key={reading.station.id}
                  className="rounded-lg bg-[#0B1117]/90 border border-slate-700/90 p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <WeatherGlyph
                          code={reading.weatherCode}
                          gusts={reading.windGustsKmh}
                          className={`w-4 h-4 shrink-0 ${
                            reading.riskLevel === 'rojo' ? 'text-red-300' : 'text-amber-300'
                          }`}
                        />
                        <span className="text-xs font-bold text-white truncate">
                          {reading.station.nombre}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                          · {reading.station.subregion}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${riskStyle.badgeClass}`}
                      >
                        {riskStyle.shortLabel}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-200 leading-snug">
                      {reading.riskReason}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-slate-300">
                      <span>Temp: {reading.temperatureC}°C</span>
                      <span>Lluvia: {reading.precipitationMm} mm/h</span>
                      <span>Próx. 6h: {reading.peakNext6hMm} mm</span>
                      <span>Ráfagas: {reading.windGustsKmh} km/h</span>
                    </div>

                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-1 pt-0.5">
                      <span className="truncate">
                        Unidad asignada:{' '}
                        <strong className="text-orange-200">{nearest.nombre}</strong> (
                        {nearest.distanceKm} km)
                      </span>
                      {cleanTel && (
                        <a
                          href={`tel:${cleanTel}`}
                          className="inline-flex items-center gap-1 text-emerald-300 hover:underline font-mono-tabular text-[10px]"
                        >
                          <Phone className="w-3 h-3" />
                          {nearest.telefono}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => onFocusMapWeatherNode(reading)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-teal-200 text-[11px] font-semibold cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Ver en Capa Meteorológica
                    </button>

                    {canOperate && (
                      <button
                        type="button"
                        onClick={() => onDeployPreventiveUnit(reading)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold shadow cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Convertir en Novedad / Desplegar Unidad PC-Bomberos
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full 9-Node Subregional Hydro-Meteorological Matrix + Shelters / Supply Centers */}
      {showFullBoard && (
        <div className="rounded-xl bg-[#0D151D] border border-teal-700/45 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CloudRain className="w-4 h-4 text-teal-300" />
                <h2 className="font-display text-sm sm:text-base font-bold text-white">
                  Monitor Hidrometeorológico y Riesgo Ambiental — Protección Civil y Bomberos
                </h2>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Red de {nodes.length} nodos estratégicos en tiempo real (Open-Meteo · pronóstico 24h)
                {updatedAtMs
                  ? ` · Actualizado ${new Date(updatedAtMs).toLocaleTimeString('es-VE', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}${fromCache ? ' (caché local)' : ''}`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-950/90 hover:bg-teal-900 border border-teal-500/50 text-teal-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Consultar Open-Meteo
              </button>
              {!isRiskManagementFocused && (
                <button
                  type="button"
                  onClick={() => setExpandedBoard(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Contraer
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-amber-500/45 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
              {error}
            </div>
          )}

          {loading && nodes.length === 0 ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
              Consultando estaciones hidrometeorológicas de Falcón en Open-Meteo...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {nodes.map((reading) => {
                const riskStyle = HYDRO_RISK_STYLES[reading.riskLevel];
                const nearest = resolveNearestPcOrBomberosUnit(
                  reading.station,
                  zoneUnits,
                  friendlyForces
                );
                return (
                  <div
                    key={reading.station.id}
                    className={`rounded-lg bg-[#0A1017] border ${riskStyle.cardBorderClass} p-3 flex flex-col justify-between gap-2`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xs font-bold text-white truncate">
                            {reading.station.nombre}
                          </h3>
                          <p className="text-[10px] text-slate-400 truncate">
                            {reading.station.subregion}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${riskStyle.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${riskStyle.dotClass}`} />
                          {riskStyle.shortLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <WeatherGlyph
                            code={reading.weatherCode}
                            gusts={reading.windGustsKmh}
                            className="w-5 h-5 text-cyan-300 shrink-0"
                          />
                          <div>
                            <div className="font-mono-tabular text-base font-extrabold text-white leading-none">
                              {reading.temperatureC}°C
                            </div>
                            <div className="text-[10px] text-slate-300 mt-0.5">
                              {reading.weatherLabel}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono-tabular text-[10px] text-slate-300 space-y-0.5">
                          <div>
                            Lluvia: <strong className="text-sky-300">{reading.precipitationMm} mm</strong>
                          </div>
                          <div>
                            Ráfagas:{' '}
                            <strong
                              className={
                                reading.windGustsKmh > 45 ? 'text-amber-300' : 'text-slate-100'
                              }
                            >
                              {reading.windGustsKmh} km/h
                            </strong>
                          </div>
                        </div>
                      </div>

                      <p className="text-[10px] text-slate-400 leading-snug">
                        Próx. 6h máx: <span className="text-slate-200 font-mono-tabular">{reading.peakNext6hMm} mm/h</span> · Acum. 24h:{' '}
                        <span className="text-slate-200 font-mono-tabular">{reading.accumulated24hMm} mm</span> · Resp.:{' '}
                        <span className="text-orange-200">{nearest.organismoLabel} ({nearest.distanceKm} km)</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => onFocusMapWeatherNode(reading)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-teal-200 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        Mapa
                      </button>

                      {canOperate && (
                        <button
                          type="button"
                          onClick={() => onDeployPreventiveUnit(reading)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            reading.riskLevel === 'verde'
                              ? 'bg-[#172536] hover:bg-orange-700 text-slate-200 hover:text-white'
                              : 'bg-orange-600 hover:bg-orange-500 text-white'
                          }`}
                        >
                          <ShieldAlert className="w-3 h-3" />
                          {reading.riskLevel === 'verde'
                            ? 'Registrar Novedad PC'
                            : 'Desplegar PC-Bomberos'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Refugios Temporales, Centros de Acopio y Zonas Vulnerables */}
          <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-orange-300 shrink-0" />
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    Refugios Temporales, Centros de Acopio y Zonas Vulnerables
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Infraestructura priorizada de Protección Civil y Bomberos para contingencias ambientales
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-[#090F15] border border-slate-800 rounded-md p-0.5 flex-wrap">
                {(
                  [
                    { id: 'all', label: `Todos (${FALCON_RISK_FACILITIES.length})` },
                    { id: 'refugio_temporal', label: 'Refugios Temporales' },
                    { id: 'centro_acopio', label: 'Centros de Acopio' },
                    { id: 'zona_vulnerable', label: 'Zonas Vulnerables' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFacilityFilter(tab.id)}
                    className={`px-2 py-1 text-[10px] font-semibold rounded cursor-pointer transition-colors ${
                      facilityFilter === tab.id
                        ? 'bg-orange-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {filteredRiskFacilities.map((facility) => {
                const statusMeta = RISK_FACILITY_STATUS_STYLES[facility.estatus];
                const catLabel = RISK_FACILITY_CATEGORY_LABELS[facility.categoria];
                return (
                  <div
                    key={facility.id}
                    className="rounded-lg bg-[#0A1017] border border-slate-800 p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-orange-300">
                          {facility.categoria === 'centro_acopio' ? (
                            <Package className="w-3 h-3" />
                          ) : facility.categoria === 'zona_vulnerable' ? (
                            <AlertTriangle className="w-3 h-3 text-amber-300" />
                          ) : (
                            <Building2 className="w-3 h-3 text-teal-300" />
                          )}
                          {catLabel}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${statusMeta.textClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-white leading-snug">
                        {facility.nombre}
                      </div>

                      <div className="text-[11px] text-slate-400">
                        {facility.municipio} · {facility.sector}
                      </div>

                      <div className="text-[11px] text-slate-200">
                        <span className="text-slate-400">Capacidad:</span>{' '}
                        <span className="font-mono-tabular font-semibold">{facility.capacidad}</span>
                      </div>

                      <p className="text-[10px] text-slate-400 leading-snug">
                        {facility.observaciones}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="truncate">
                        {facility.organismoResponsable === 'BOMBEROS'
                          ? 'Bomberos Falcón'
                          : 'Protección Civil'}
                      </span>
                      <span className="font-mono-tabular text-slate-300 shrink-0">
                        {facility.contacto}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

