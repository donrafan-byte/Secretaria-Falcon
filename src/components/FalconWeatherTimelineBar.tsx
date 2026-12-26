import React from 'react';
import {
  CloudRain,
  Flame,
  Pause,
  Play,
  Satellite,
  SkipBack,
  SkipForward,
  Wind,
} from 'lucide-react';
import type {
  SatelliteRadarFrame,
  WeatherForecastFrame,
} from './FalconTelemetryPanel';

export interface UnifiedWeatherTimelineStep {
  id: string;
  kind: 'satellite' | 'forecast';
  label: string;
  shortLabel: string;
  satelliteTs?: string;
  forecastIndex: number;
  summaryText: string;
}

export function buildUnifiedWeatherSteps(
  satelliteFrames: SatelliteRadarFrame[] | undefined,
  weatherTimeline: WeatherForecastFrame[] | undefined
): UnifiedWeatherTimelineStep[] {
  const steps: UnifiedWeatherTimelineStep[] = [];
  const satList = Array.isArray(satelliteFrames) ? satelliteFrames : [];
  const fcList = Array.isArray(weatherTimeline) ? weatherTimeline : [];

  // Past/recent real infrared satellite cloud frames (map onto current hour's Open-Meteo wind/fire grid)
  for (let i = 0; i < satList.length; i++) {
    const sf = satList[i];
    const isLatestSat = i === satList.length - 1;
    steps.push({
      id: `sat_${sf.ts}`,
      kind: 'satellite',
      label: sf.label,
      shortLabel: isLatestSat ? 'IR Vivo' : sf.label.replace('Satélite IR · ', '').replace(' HLV', ''),
      satelliteTs: sf.ts,
      forecastIndex: 0,
      summaryText: isLatestSat
        ? 'Nubosidad satelital infrarroja en tiempo real'
        : 'Secuencia satelital infrarroja reciente',
    });
  }

  // Open-Meteo hourly forecast frames (Ahora through +24h)
  for (let i = 0; i < fcList.length; i++) {
    const fc = fcList[i];
    // If satellite frames exist, skip duplicate "Ahora" or keep as +0h forecast with live sat overlay
    steps.push({
      id: `fc_${fc.offsetHours}`,
      kind: 'forecast',
      label: `Previsión · ${fc.label}`,
      shortLabel: fc.shortLabel,
      satelliteTs: i === 0 ? satList[satList.length - 1]?.ts : undefined,
      forecastIndex: i,
      summaryText: `Lluvia máx ${fc.maxRainMm} mm/h (${fc.maxRainProbPct}%) · Viento máx ${fc.maxWindKmh} km/h · Ráf. ${fc.maxGustsKmh} km/h`,
    });
  }

  return steps;
}

interface FalconWeatherTimelineBarProps {
  steps: UnifiedWeatherTimelineStep[];
  activeStepIndex: number;
  isPlaying: boolean;
  playbackSpeed: 1 | 2;
  showPrecipitation: boolean;
  showWind: boolean;
  showFireRisk: boolean;
  onTogglePlay: () => void;
  onStepChange: (nextIndex: number) => void;
  onToggleSpeed: () => void;
}

export const FalconWeatherTimelineBar: React.FC<FalconWeatherTimelineBarProps> = ({
  steps,
  activeStepIndex,
  isPlaying,
  playbackSpeed,
  showPrecipitation,
  showWind,
  showFireRisk,
  onTogglePlay,
  onStepChange,
  onToggleSpeed,
}) => {
  if (steps.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(steps.length - 1, activeStepIndex));
  const currentStep = steps[safeIdx];

  return (
    <div className="px-3 py-2 bg-[#07110D]/95 border-t border-emerald-500/30 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Playback controls & active timestamp */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => onStepChange((safeIdx - 1 + steps.length) % steps.length)}
            className="p-1 rounded bg-[#0E1C16] hover:bg-emerald-950 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
            title="Fotograma anterior"
            aria-label="Fotograma anterior"
          >
            <SkipBack className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-mono text-[11px] font-extrabold border transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                : 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-400/60'
            }`}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pausar' : 'Animar'}</span>
          </button>

          <button
            type="button"
            onClick={() => onStepChange((safeIdx + 1) % steps.length)}
            className="p-1 rounded bg-[#0E1C16] hover:bg-emerald-950 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
            title="Fotograma siguiente"
            aria-label="Fotograma siguiente"
          >
            <SkipForward className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onToggleSpeed}
            className="px-1.5 py-1 rounded bg-[#0E1C16] hover:bg-emerald-950 border border-slate-700/80 font-mono text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
            title="Velocidad de animación"
          >
            {playbackSpeed}x
          </button>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-extrabold border whitespace-nowrap ${
              currentStep.kind === 'satellite'
                ? 'bg-sky-950/90 border-sky-400/60 text-sky-200'
                : 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
            }`}
          >
            {currentStep.kind === 'satellite' ? (
              <Satellite className="w-3 h-3 shrink-0" />
            ) : (
              <CloudRain className="w-3 h-3 shrink-0" />
            )}
            <span>{currentStep.label}</span>
          </span>
        </div>

        {/* Right: Compact live color scales for active atmospheric layers */}
        <div className="flex items-center gap-3 flex-wrap font-mono text-[9.5px] text-slate-300">
          {showPrecipitation && (
            <div className="inline-flex items-center gap-1.5">
              <CloudRain className="w-3 h-3 text-sky-300" />
              <span>Lluvia:</span>
              <span
                className="w-16 h-2 rounded-full inline-block border border-slate-700"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(148,197,232,0.55) 0%, #38bdf8 38%, #0ea5e9 65%, #f59e0b 86%, #ec4899 100%)',
                }}
              />
              <span className="text-slate-400">mm/h</span>
            </div>
          )}

          {showWind && (
            <div className="inline-flex items-center gap-1.5">
              <Wind className="w-3 h-3 text-teal-300" />
              <span>Viento:</span>
              <span
                className="w-16 h-2 rounded-full inline-block border border-slate-700"
                style={{
                  background:
                    'linear-gradient(90deg, #7dd3fc 0%, #2dd4bf 32%, #facc15 62%, #f97316 82%, #f43f5e 100%)',
                }}
              />
              <span className="text-slate-400">km/h</span>
            </div>
          )}

          {showFireRisk && (
            <div className="inline-flex items-center gap-1.5">
              <Flame className="w-3 h-3 text-orange-400" />
              <span>Incendio:</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="w-2 h-2 rounded-full bg-orange-500" />
                <span className="w-2 h-2 rounded-full bg-red-500" />
              </span>
              <span className="text-slate-400">Bajo→Extremo</span>
            </div>
          )}
        </div>
      </div>

      {/* Scrubber Slider + Step Tick Labels */}
      <div className="flex items-center gap-2.5">
        <input
          type="range"
          min={0}
          max={Math.max(0, steps.length - 1)}
          step={1}
          value={safeIdx}
          onChange={(e) => onStepChange(Number(e.target.value))}
          aria-label="Línea de tiempo satelital y previsión meteorológica"
          className="flex-1 h-1.5 accent-emerald-400 bg-slate-800 rounded-lg cursor-pointer"
        />
        <span className="hidden md:inline font-mono text-[10px] text-slate-400 truncate max-w-[340px]">
          {currentStep.summaryText}
        </span>
      </div>
    </div>
  );
};
