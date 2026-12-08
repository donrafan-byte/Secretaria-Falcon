import React, { useEffect, useRef, useState } from 'react';
import {
  decimalToDms,
  dmsToDecimal,
  type GeoHemisphere,
} from '../lib/geo';

interface GeoCoordInputProps {
  axis: 'lat' | 'lng';
  label: string;
  value: number;
  onChange: (nextDecimal: number) => void;
  compact?: boolean;
  bgClass?: string;
}

export const GeoCoordInput: React.FC<GeoCoordInputProps> = ({
  axis,
  label,
  value,
  onChange,
  compact = false,
  bgClass = 'bg-[#0B1117]',
}) => {
  const initial = decimalToDms(value, axis);
  const [degStr, setDegStr] = useState(() => String(initial.degrees).padStart(2, '0'));
  const [minStr, setMinStr] = useState(() => String(initial.minutes).padStart(2, '0'));
  const [secStr, setSecStr] = useState(() => initial.seconds.toFixed(1));
  const [hemi, setHemi] = useState<GeoHemisphere>(initial.hemisphere);
  const lastEmittedRef = useRef<number | null>(value);

  useEffect(() => {
    if (!Number.isFinite(value)) return;
    if (
      lastEmittedRef.current !== null &&
      Math.abs(lastEmittedRef.current - value) < 0.000002
    ) {
      return;
    }
    const parts = decimalToDms(value, axis);
    setDegStr(String(parts.degrees).padStart(2, '0'));
    setMinStr(String(parts.minutes).padStart(2, '0'));
    setSecStr(parts.seconds.toFixed(1));
    setHemi(parts.hemisphere);
    lastEmittedRef.current = value;
  }, [value, axis]);

  const maxDeg = axis === 'lat' ? 90 : 180;
  const hemispheres: GeoHemisphere[] = axis === 'lat' ? ['N', 'S'] : ['O', 'E'];

  const emitChange = (
    nextDegStr: string,
    nextMinStr: string,
    nextSecStr: string,
    nextHemi: GeoHemisphere
  ) => {
    const d = Math.min(maxDeg, Math.max(0, Number(nextDegStr) || 0));
    const m = Math.min(59, Math.max(0, Number(nextMinStr) || 0));
    const s = Math.min(59.99, Math.max(0, Number(nextSecStr.replace(',', '.')) || 0));
    const decimal = dmsToDecimal(d, m, s, nextHemi);
    lastEmittedRef.current = decimal;
    onChange(decimal);
  };

  const inputPad = compact ? 'px-1.5 py-1 text-xs' : 'px-2 py-1.5 text-xs';

  return (
    <div>
      <label
        className={`block mb-1 ${
          compact
            ? 'text-[10px] text-slate-400'
            : 'text-[11px] font-semibold text-slate-300'
        }`}
      >
        {label}
      </label>
      <div
        className={`flex items-center gap-1 ${bgClass} border border-slate-700 rounded-md px-1.5 py-0.5 focus-within:border-emerald-500`}
      >
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={maxDeg}
          step={1}
          aria-label={`${label} grados`}
          value={degStr}
          onChange={(e) => {
            const v = e.target.value;
            setDegStr(v);
            emitChange(v, minStr, secStr, hemi);
          }}
          className={`w-11 bg-transparent ${inputPad} font-mono-tabular text-white text-right focus:outline-none`}
        />
        <span className="text-slate-400 text-xs font-mono-tabular select-none">°</span>

        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          step={1}
          aria-label={`${label} minutos`}
          value={minStr}
          onChange={(e) => {
            const v = e.target.value;
            setMinStr(v);
            emitChange(degStr, v, secStr, hemi);
          }}
          className={`w-10 bg-transparent ${inputPad} font-mono-tabular text-white text-right focus:outline-none`}
        />
        <span className="text-slate-400 text-xs font-mono-tabular select-none">&apos;</span>

        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={59.9}
          step={0.1}
          aria-label={`${label} segundos`}
          value={secStr}
          onChange={(e) => {
            const v = e.target.value;
            setSecStr(v);
            emitChange(degStr, minStr, v, hemi);
          }}
          className={`w-14 bg-transparent ${inputPad} font-mono-tabular text-white text-right focus:outline-none`}
        />
        <span className="text-slate-400 text-xs font-mono-tabular select-none">&quot;</span>

        <select
          aria-label={`${label} hemisferio`}
          value={hemi}
          onChange={(e) => {
            const nextHemi = e.target.value as GeoHemisphere;
            setHemi(nextHemi);
            emitChange(degStr, minStr, secStr, nextHemi);
          }}
          className="ml-auto bg-[#162130] border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono-tabular font-semibold text-emerald-300 focus:outline-none cursor-pointer"
        >
          {hemispheres.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
