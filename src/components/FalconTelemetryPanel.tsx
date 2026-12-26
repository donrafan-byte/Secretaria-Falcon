import React, { useState } from 'react';
import {
  Activity,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Factory,
  Flame,
  Loader2,
  MapPin,
  RefreshCw,
  Thermometer,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';

export type FireRiskLevel = 'BAJO' | 'MODERADO' | 'ALTO' | 'EXTREMO';

export interface WeatherAxisStation {
  id: string;
  eje: string;
  city: string;
  municipio: string;
  lat: number;
  lng: number;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg?: number;
  windCompass?: string;
  cloudCoverPct?: number;
  weatherCode: number;
  weatherLabel: string;
  tempMaxC: number | null;
  tempMinC: number | null;
  rainProbMaxPct: number | null;
  fireRiskScore?: number;
  fireRiskLevel?: FireRiskLevel;
  status: 'NORMAL' | 'PRECAUCION' | 'ALERTA';
  alertReason?: string;
}

export interface WeatherGridNode {
  id: string;
  label: string;
  municipio: string;
  eje: string;
  lat: number;
  lng: number;
  precipitationMm: number;
  rainProbPct: number;
  cloudCoverPct: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  temperatureC: number;
  humidityPct: number;
  vpdKpa: number;
  fireRiskScore: number;
  fireRiskLevel: FireRiskLevel;
}

export interface WeatherForecastFrame {
  offsetHours: number;
  timestampIso: string;
  label: string;
  shortLabel: string;
  maxRainMm: number;
  maxRainProbPct: number;
  maxWindKmh: number;
  maxGustsKmh: number;
  avgCloudCoverPct: number;
  maxFireRiskScore: number;
  nodes: WeatherGridNode[];
}

export interface SatelliteRadarFrame {
  ts: string;
  timeSec: number;
  label: string;
  type: 'satellite_ir' | 'radar';
}

export interface FireRiskZone {
  id: string;
  name: string;
  shortName: string;
  municipio: string;
  eje: string;
  biome: string;
  lat: number;
  lng: number;
  radiusKm: number;
  score: number;
  level: FireRiskLevel;
  temperatureC: number;
  humidityPct: number;
  windGustsKmh: number;
  vpdKpa: number;
  rain24hMm: number;
  advisory: string;
  hourlyScores: number[];
}

export interface MarineCoastStation {
  id: string;
  zone: string;
  eje: string;
  lat: number;
  lng: number;
  waveHeightM: number;
  waveMaxM: number | null;
  wavePeriodS: number;
  waveDirectionDeg: number;
  waveCompass: string;
  swellHeightM: number;
  seaTempC: number | null;
  status: 'APTO ZARPE' | 'PRECAUCION' | 'ALERTA MARITIMA';
  advisory: string;
}

export interface SeismicEventItem {
  id: string;
  magnitude: number;
  depthKm: number;
  place: string;
  lat: number;
  lng: number;
  timestampMs: number;
  relativeTime: string;
  distanceCoroKm: number;
  inFalconDirect: boolean;
  severity: 'critica' | 'alta' | 'media' | 'baja';
  detailUrl?: string;
}

export interface StrategicFacilityReport {
  headline: string;
  sourceName: string;
  sourceUrl?: string;
  publishedLabel: string;
  timestampMs: number;
  severity: 'critica' | 'alta' | 'media';
}

export interface StrategicFacilityStatus {
  id: string;
  name: string;
  shortName: string;
  type: 'refineria' | 'energia' | 'agua';
  municipio: string;
  eje: string;
  lat: number;
  lng: number;
  status: 'OPERACION NORMAL' | 'ATENCION OSINT' | 'ALERTA INCIDENTE';
  statusSummary: string;
  telemetryNote: string;
  localTempC: number | null;
  localWindGustsKmh: number | null;
  recentReports: StrategicFacilityReport[];
}

export interface FalconTelemetryData {
  weather: WeatherAxisStation[];
  weatherTimeline?: WeatherForecastFrame[];
  satelliteFrames?: SatelliteRadarFrame[];
  radarFrames?: SatelliteRadarFrame[];
  fireRiskZones?: FireRiskZone[];
  marine: MarineCoastStation[];
  earthquakes: SeismicEventItem[];
  seismicSummary: {
    status: 'ESTABLE' | 'ACTIVIDAD RECIENTE' | 'ALERTA SISMICA';
    count30d: number;
    count7d: number;
    maxMag30d: number | null;
    label: string;
  };
  facilities: StrategicFacilityStatus[];
  updatedAt: string;
  scope: string;
}

type TelemetryTab = 'crp' | 'clima' | 'incendios' | 'oleaje' | 'sismos';

interface FalconTelemetryPanelProps {
  data: FalconTelemetryData | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onFocusMap: (lat: number, lng: number, zoom?: number) => void;
}

function sanitizeSafeUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return null;
  }
  return null;
}

export const FalconTelemetryPanel: React.FC<FalconTelemetryPanelProps> = ({
  data,
  loading,
  error,
  onRefresh,
  onFocusMap,
}) => {
  const [activeTab, setActiveTab] = useState<TelemetryTab>('clima');

  const weatherStations = data?.weather ?? [];
  const fireZones = data?.fireRiskZones ?? [];
  const marineStations = data?.marine ?? [];
  const quakes = data?.earthquakes ?? [];
  const facilities = data?.facilities ?? [];

  const coroWeather = weatherStations.find((w) => w.id === 'central') ?? weatherStations[0];
  const maxTemp =
    weatherStations.length > 0 ? Math.max(...weatherStations.map((w) => w.temperatureC)) : null;
  const maxGusts =
    weatherStations.length > 0 ? Math.max(...weatherStations.map((w) => w.windGustsKmh)) : null;
  const weatherAlertCount = weatherStations.filter((w) => w.status !== 'NORMAL').length;

  const topFireZone = fireZones[0] ?? null;
  const highFireZonesCount = fireZones.filter(
    (z) => z.level === 'ALTO' || z.level === 'EXTREMO'
  ).length;

  const maxWave =
    marineStations.length > 0 ? Math.max(...marineStations.map((m) => m.waveHeightM)) : null;
  const worstMarine = marineStations.find((m) => m.status === 'ALERTA MARITIMA')
    ? 'ALERTA MARÍTIMA'
    : marineStations.find((m) => m.status === 'PRECAUCION')
      ? 'PRECAUCIÓN'
      : 'APTO ZARPE';

  const seismicStatus = data?.seismicSummary?.status ?? 'ESTABLE';
  const crpWorst = facilities.find((f) => f.status === 'ALERTA INCIDENTE')
    ? 'ALERTA'
    : facilities.find((f) => f.status === 'ATENCION OSINT')
      ? 'ATENCIÓN'
      : 'NORMAL';

  return (
    <section className="rounded-xl border border-emerald-900/60 bg-[#08100D] overflow-hidden shadow-xl">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 bg-[#0A1511] border-b border-emerald-900/50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
          <h2 className="font-mono text-[11px] sm:text-xs font-bold tracking-widest uppercase text-slate-100 truncate">
            TELEMETRÍA EN VIVO · CLIMA, OLEAJE, SISMOS Y REFINERÍAS CRP
          </h2>
          {data?.updatedAt && (
            <span className="hidden md:inline font-mono text-[10px] text-slate-400">
              · {new Date(data.updatedAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0F1E18] hover:bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 font-mono text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
          title="Actualizar telemetría meteorológica, marítima, sísmica y CRP"
        >
          {loading ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <RefreshCw className="w-3 h-3" />
          )}
          <span>Refrescar sensores</span>
        </button>
      </div>

      {/* 5 Always-Visible Live KPI Cards (Click to switch detail view) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 p-2.5 border-b border-slate-800/80 bg-[#070D0B]">
        {/* KPI 1: Clima y Temperatura */}
        <button
          type="button"
          onClick={() => setActiveTab('clima')}
          className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
            activeTab === 'clima'
              ? 'bg-emerald-950/50 border-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.18)]'
              : 'bg-[#0B1410] border-slate-800 hover:border-emerald-700/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-amber-300">
              <Thermometer className="w-3.5 h-3.5" />
              Clima / Temp
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold ${
                weatherAlertCount > 0
                  ? 'bg-amber-950/90 border border-amber-500/50 text-amber-200'
                  : 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {weatherAlertCount > 0 ? `${weatherAlertCount} AVISO` : 'NORMAL'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-extrabold text-white">
              {coroWeather ? `${coroWeather.temperatureC}°C` : '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              {maxTemp !== null ? `Máx ${maxTemp}°C · Ráf. ${maxGusts ?? 0} km/h` : 'Cargando...'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            {coroWeather ? `Coro: ${coroWeather.weatherLabel}` : 'Open-Meteo Falcón'}
          </p>
        </button>

        {/* KPI 2: Susceptibilidad a Incendios Forestales */}
        <button
          type="button"
          onClick={() => setActiveTab('incendios')}
          className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
            activeTab === 'incendios'
              ? 'bg-orange-950/50 border-orange-400/80 shadow-[0_0_12px_rgba(249,115,22,0.22)]'
              : 'bg-[#0B1410] border-slate-800 hover:border-orange-700/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-orange-300">
              <Flame className="w-3.5 h-3.5" />
              Incendios
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold ${
                topFireZone?.level === 'EXTREMO'
                  ? 'bg-red-950/90 border border-red-500/60 text-red-200'
                  : topFireZone?.level === 'ALTO'
                    ? 'bg-orange-950/90 border border-orange-500/60 text-orange-200'
                    : topFireZone?.level === 'MODERADO'
                      ? 'bg-amber-950/90 border border-amber-500/50 text-amber-200'
                      : 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {topFireZone ? topFireZone.level : 'CALC.'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-extrabold text-white">
              {topFireZone ? `${topFireZone.score}/100` : '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              {fireZones.length > 0
                ? `${highFireZonesCount} zona(s) alto riesgo`
                : 'Evaluando...'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            {topFireZone ? `Foco: ${topFireZone.shortName}` : 'Sierra · Paraguaná · Morrocoy'}
          </p>
        </button>

        {/* KPI 3: Oleaje Costero */}
        <button
          type="button"
          onClick={() => setActiveTab('oleaje')}
          className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
            activeTab === 'oleaje'
              ? 'bg-cyan-950/45 border-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
              : 'bg-[#0B1410] border-slate-800 hover:border-cyan-700/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
              <Waves className="w-3.5 h-3.5" />
              Oleaje Costas
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold ${
                worstMarine === 'ALERTA MARÍTIMA'
                  ? 'bg-red-950/90 border border-red-500/60 text-red-200'
                  : worstMarine === 'PRECAUCIÓN'
                    ? 'bg-amber-950/90 border border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {worstMarine}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-extrabold text-white">
              {maxWave !== null ? `${maxWave.toFixed(2)} m` : '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              {marineStations.length > 0 ? `${marineStations.length} costas vigiladas` : 'Cargando...'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            Amuay · Adícora · La Vela · Morrocoy
          </p>
        </button>

        {/* KPI 3: Sismos en Vivo */}
        <button
          type="button"
          onClick={() => setActiveTab('sismos')}
          className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
            activeTab === 'sismos'
              ? 'bg-amber-950/45 border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.18)]'
              : 'bg-[#0B1410] border-slate-800 hover:border-amber-700/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-orange-300">
              <Activity className="w-3.5 h-3.5" />
              Sismos (USGS)
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold ${
                seismicStatus === 'ALERTA SISMICA'
                  ? 'bg-red-950/90 border border-red-500/60 text-red-200'
                  : seismicStatus === 'ACTIVIDAD RECIENTE'
                    ? 'bg-amber-950/90 border border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {seismicStatus === 'ALERTA SISMICA'
                ? 'ALERTA'
                : seismicStatus === 'ACTIVIDAD RECIENTE'
                  ? 'ACTIVO'
                  : 'ESTABLE'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-extrabold text-white">
              {data ? `${data.seismicSummary.count7d}` : '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              {data
                ? `últimos 7d (${data.seismicSummary.count30d} en 30d)`
                : 'Consultando red sísmica...'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            {data?.seismicSummary.maxMag30d
              ? `Máx 30d: M${data.seismicSummary.maxMag30d}`
              : 'Falcón y Golfo de Venezuela'}
          </p>
        </button>

        {/* KPI 4: Refinerías CRP y Servicios */}
        <button
          type="button"
          onClick={() => setActiveTab('crp')}
          className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
            activeTab === 'crp'
              ? 'bg-violet-950/45 border-violet-400/80 shadow-[0_0_12px_rgba(167,139,250,0.18)]'
              : 'bg-[#0B1410] border-slate-800 hover:border-violet-700/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-violet-300">
              <Factory className="w-3.5 h-3.5" />
              CRP · Servicios
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold ${
                crpWorst === 'ALERTA'
                  ? 'bg-red-950/90 border border-red-500/60 text-red-200'
                  : crpWorst === 'ATENCIÓN'
                    ? 'bg-amber-950/90 border border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {crpWorst}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-extrabold text-white">
              {facilities.length || 4}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              instalaciones estratégicas
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            Amuay · Cardón · Corpoelec · El Isiro
          </p>
        </button>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="mx-3 mt-2.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
          {error}
        </div>
      )}

      {/* Detail Body for Active Tab */}
      <div className="p-3">
        {loading && !data ? (
          <div className="py-6 flex items-center justify-center gap-2 text-slate-400 font-mono text-xs">
            <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
            <span>Consultando clima, oleaje, sismos y red estratégica del Estado Falcón...</span>
          </div>
        ) : activeTab === 'clima' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {weatherStations.map((w) => {
              const badgeClass =
                w.status === 'ALERTA'
                  ? 'bg-red-950/90 border-red-500/60 text-red-200'
                  : w.status === 'PRECAUCION'
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300';
              return (
                <div
                  key={w.id}
                  className="rounded-lg bg-[#0B1411] border border-slate-800/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-emerald-300 truncate">
                        {w.eje}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold ${badgeClass}`}>
                        {w.status === 'PRECAUCION' ? 'PRECAUCIÓN' : w.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white mt-0.5 truncate">{w.city}</p>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="font-mono text-xl font-extrabold text-white">
                        {w.temperatureC}°C
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        Sens. {w.apparentTemperatureC}°C
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">{w.weatherLabel}</p>
                  </div>

                  <div className="space-y-1 pt-1.5 border-t border-slate-800/80 font-mono text-[10px] text-slate-400">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Wind className="w-3 h-3 text-cyan-400" />
                        Viento / Ráf.
                      </span>
                      <span className="text-slate-200">
                        {w.windSpeedKmh} / {w.windGustsKmh} km/h
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <CloudRain className="w-3 h-3 text-sky-400" />
                        Lluvia / Prob.
                      </span>
                      <span className="text-slate-200">
                        {w.precipitationMm} mm · {w.rainProbMaxPct ?? 0}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Droplets className="w-3 h-3 text-emerald-400" />
                        Humedad
                      </span>
                      <span className="text-slate-200">{w.humidityPct}%</span>
                    </div>
                    {w.alertReason && (
                      <p className="text-[10px] text-amber-300 font-semibold pt-0.5">
                        ⚠ {w.alertReason}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onFocusMap(w.lat, w.lng, 11)}
                      className="w-full mt-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-[#10201A] hover:bg-emerald-900/50 border border-emerald-800/60 text-[10px] text-emerald-200 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Ubicar en mapa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : activeTab === 'oleaje' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {marineStations.map((m) => {
              const badgeClass =
                m.status === 'ALERTA MARITIMA'
                  ? 'bg-red-950/90 border-red-500/60 text-red-200'
                  : m.status === 'PRECAUCION'
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300';
              return (
                <div
                  key={m.id}
                  className="rounded-lg bg-[#0B1411] border border-slate-800/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-cyan-300 truncate">
                        {m.eje}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold shrink-0 ${badgeClass}`}>
                        {m.status === 'ALERTA MARITIMA'
                          ? 'ALERTA'
                          : m.status === 'PRECAUCION'
                            ? 'PRECAUCIÓN'
                            : 'APTO ZARPE'}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white mt-0.5 truncate">{m.zone}</p>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="font-mono text-xl font-extrabold text-cyan-200">
                        {m.waveHeightM.toFixed(2)} m
                      </span>
                      {m.waveMaxM !== null && (
                        <span className="font-mono text-[10px] text-slate-400">
                          Máx {m.waveMaxM.toFixed(2)} m
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">{m.advisory}</p>
                  </div>

                  <div className="space-y-1 pt-1.5 border-t border-slate-800/80 font-mono text-[10px] text-slate-400">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Compass className="w-3 h-3 text-cyan-400" />
                        Dirección / Per.
                      </span>
                      <span className="text-slate-200">
                        {m.waveCompass} ({m.waveDirectionDeg}°) · {m.wavePeriodS}s
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Mar de fondo</span>
                      <span className="text-slate-200">{m.swellHeightM.toFixed(2)} m</span>
                    </div>
                    {m.seaTempC !== null && (
                      <div className="flex items-center justify-between">
                        <span>Temp. mar</span>
                        <span className="text-slate-200">{m.seaTempC}°C</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onFocusMap(m.lat, m.lng, 10)}
                      className="w-full mt-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-[#0E1E22] hover:bg-cyan-950/60 border border-cyan-800/60 text-[10px] text-cyan-200 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Ver costa en mapa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : activeTab === 'sismos' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0B1411] border border-slate-800/90 text-xs">
              <span className="font-mono text-slate-200">{data?.seismicSummary.label}</span>
              <span className="font-mono text-[10px] text-slate-400">
                Fuente: Red Sísmica USGS (M ≥ 2.0 · Falcón, Golfo de Venezuela y estados vecinos)
              </span>
            </div>

            {quakes.length === 0 ? (
              <div className="rounded-lg bg-emerald-950/20 border border-emerald-800/40 px-3.5 py-4 text-center">
                <p className="font-mono text-xs text-emerald-300 font-bold">
                  Actividad Sísmica Estable en Falcón y Golfo de Venezuela
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  No se registran sismos ≥ M2.0 en los últimos 30 días dentro del cuadrante de monitoreo de Falcón. Cualquier nuevo evento aparecerá automáticamente en el mapa táctico.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {quakes.slice(0, 9).map((q) => {
                  const safeUrl = sanitizeSafeUrl(q.detailUrl);
                  return (
                    <div
                      key={q.id}
                      className="rounded-lg bg-[#0B1411] border border-slate-800 p-2.5 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-xs font-extrabold ${
                                q.severity === 'critica'
                                  ? 'bg-red-600 text-white'
                                  : q.severity === 'alta'
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-amber-900/90 text-amber-200'
                              }`}
                            >
                              M{q.magnitude.toFixed(1)}
                            </span>
                            {q.inFalconDirect && (
                              <span className="px-1.5 py-0.5 rounded bg-red-950/90 border border-red-500/50 font-mono text-[9px] font-bold text-red-200">
                                EN FALCÓN
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-white mt-1">{q.place}</p>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {q.relativeTime}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 font-mono text-[10px] text-slate-400">
                        <span>
                          Prof. {q.depthKm} km · {q.distanceCoroKm} km de Coro
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onFocusMap(q.lat, q.lng, 9)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10201A] hover:bg-emerald-900/50 border border-emerald-800/60 text-emerald-200 cursor-pointer"
                          >
                            <MapPin className="w-2.5 h-2.5" />
                            Mapa
                          </button>
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300 hover:text-sky-200"
                            >
                              USGS
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'incendios' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {fireZones.map((zone) => {
              const levelClass =
                zone.level === 'EXTREMO'
                  ? 'bg-red-950/90 border-red-500/70 text-red-200'
                  : zone.level === 'ALTO'
                    ? 'bg-orange-950/90 border-orange-500/70 text-orange-200'
                    : zone.level === 'MODERADO'
                      ? 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                      : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300';
              return (
                <div
                  key={zone.id}
                  className="rounded-lg bg-[#0B1411] border border-slate-800/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-orange-300 truncate">
                        {zone.eje}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-extrabold ${levelClass}`}
                      >
                        {zone.level}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white mt-0.5 truncate" title={zone.name}>
                      {zone.shortName}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{zone.municipio}</p>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="font-mono text-lg font-extrabold text-white">
                        {zone.score}
                        <span className="text-[10px] text-slate-400 font-normal">/100</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-300">
                        {zone.temperatureC}°C · HR {zone.humidityPct}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-400">
                      <span>Ráf. {zone.windGustsKmh} km/h</span>
                      <span>· VPD {zone.vpdKpa}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-snug">
                      {zone.biome}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusMap(zone.lat, zone.lng, 11)}
                    className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-[#1B110A] hover:bg-orange-950/70 border border-orange-700/60 text-[10px] font-mono text-orange-200 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    Ubicar zona
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {facilities.map((fac) => {
              const badgeClass =
                fac.status === 'ALERTA INCIDENTE'
                  ? 'bg-red-950/90 border-red-500/60 text-red-200'
                  : fac.status === 'ATENCION OSINT'
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                    : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300';
              const Icon =
                fac.type === 'refineria' ? Flame : fac.type === 'energia' ? Zap : Droplets;

              return (
                <div
                  key={fac.id}
                  className="rounded-lg bg-[#0B1411] border border-slate-800/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-violet-300 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {fac.municipio}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold shrink-0 ${badgeClass}`}>
                        {fac.status === 'OPERACION NORMAL'
                          ? 'NORMAL'
                          : fac.status === 'ATENCION OSINT'
                            ? 'ATENCIÓN'
                            : 'ALERTA'}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-white leading-snug">{fac.name}</h3>
                    <p className="text-[11px] text-slate-300 leading-snug">{fac.statusSummary}</p>
                    {fac.recentReports.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {fac.recentReports.slice(0, 2).map((rep, idx) => {
                          const safeUrl = sanitizeSafeUrl(rep.sourceUrl);
                          return (
                            <div
                              key={idx}
                              className="text-[10px] rounded bg-[#070D0B] border border-slate-800 px-2 py-1"
                            >
                              <div className="flex items-center justify-between gap-1 font-mono text-[9px] text-slate-400">
                                <span className="truncate">{rep.sourceName}</span>
                                <span className="shrink-0">{rep.publishedLabel}</span>
                              </div>
                              {safeUrl ? (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-200 hover:text-emerald-300 line-clamp-2 mt-0.5 inline-flex items-start gap-1"
                                >
                                  <span>{rep.headline}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 mt-0.5" />
                                </a>
                              ) : (
                                <p className="text-slate-200 line-clamp-2 mt-0.5">{rep.headline}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>Clima local:</span>
                      <span className="text-slate-200">
                        {fac.localTempC !== null ? `${fac.localTempC}°C` : '—'} · Ráf.{' '}
                        {fac.localWindGustsKmh !== null ? `${fac.localWindGustsKmh} km/h` : '—'}
                      </span>
                    </div>
                    <p className="text-[9px] font-mono text-slate-500 leading-tight">
                      {fac.telemetryNote}
                    </p>
                    <button
                      type="button"
                      onClick={() => onFocusMap(fac.lat, fac.lng, 12)}
                      className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-[#141022] hover:bg-violet-950/60 border border-violet-800/60 text-[10px] font-mono text-violet-200 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Ubicar instalación
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
