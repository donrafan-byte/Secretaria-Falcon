import React from 'react';
import type { AeroMarSvgVariant } from '../data/aeromarData';

interface AeroMarTacticalSvgProps {
  variant: AeroMarSvgVariant;
  accentColor?: string;
  label?: string;
  className?: string;
}

/**
 * Crisp tactical vector silhouette fallback for aircraft & maritime vessels.
 * Rendered automatically whenever external reference photography is unavailable.
 */
export const AeroMarTacticalSvg: React.FC<AeroMarTacticalSvgProps> = ({
  variant,
  accentColor = '#38bdf8',
  label,
  className = 'w-full h-full',
}) => {
  const isShip =
    variant === 'tanker' ||
    variant === 'cargo' ||
    variant === 'patrol_ship' ||
    variant === 'tug_fishing';

  return (
    <svg
      viewBox="0 0 320 170"
      className={className}
      role="img"
      aria-label={label || 'Silueta táctica AeroMar'}
    >
      <defs>
        <linearGradient id={`bg_${variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#07131d" />
          <stop offset="100%" stopColor="#040b0e" />
        </linearGradient>
        <pattern
          id={`grid_${variant}`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="rgba(56,189,248,0.12)"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>

      <rect width="320" height="170" fill={`url(#bg_${variant})`} />
      <rect width="320" height="170" fill={`url(#grid_${variant})`} />

      {/* Radar rings */}
      <circle
        cx="160"
        cy="86"
        r="58"
        fill="none"
        stroke={accentColor}
        strokeOpacity="0.22"
        strokeDasharray="3 4"
      />
      <circle
        cx="160"
        cy="86"
        r="34"
        fill="none"
        stroke={accentColor}
        strokeOpacity="0.18"
      />

      {/* Waterline horizon for ships */}
      {isShip && (
        <path
          d="M 20 116 Q 75 110 130 116 T 240 116 T 300 116"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />
      )}

      {/* Silhouettes */}
      {variant === 'airliner' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 65 95 L 228 83 C 248 82 258 88 260 93 C 254 98 238 100 220 100 L 72 100 Z" />
          <path d="M 75 94 L 54 63 L 70 63 L 96 93 Z" />
          <path d="M 148 93 L 118 118 L 136 118 L 182 95 Z" fillOpacity="0.88" />
          <path d="M 155 88 L 135 68 L 149 68 L 176 87 Z" fillOpacity="0.65" />
          <ellipse cx="164" cy="104" rx="14" ry="4.5" fill="#0f172a" stroke={accentColor} />
        </g>
      )}

      {variant === 'turboprop' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 74 92 L 226 85 C 244 85 252 90 252 94 C 244 98 228 99 214 99 L 80 99 Z" />
          <path d="M 78 92 L 62 66 L 76 66 L 94 92 Z" />
          <path d="M 60 66 L 90 66" stroke="#e0f2fe" strokeWidth="2.2" />
          <path d="M 142 86 L 194 86 L 188 94 L 146 94 Z" />
          <line x1="176" y1="74" x2="176" y2="108" stroke="#f8fafc" strokeWidth="2" />
        </g>
      )}

      {variant === 'helicopter' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <line x1="76" y1="62" x2="246" y2="62" stroke="#e0f2fe" strokeWidth="2.4" />
          <line x1="162" y1="62" x2="162" y2="78" stroke="#e0f2fe" strokeWidth="2.6" />
          <path d="M 134 78 L 196 78 C 216 78 228 89 228 100 C 228 107 215 110 198 110 L 138 110 C 126 110 120 102 120 94 C 120 84 126 78 134 78 Z" />
          <path d="M 122 92 L 66 86 L 60 72 L 70 72 L 76 84 L 122 86 Z" />
          <circle cx="64" cy="79" r="8" fill="none" stroke="#e0f2fe" strokeWidth="1.5" />
          <path d="M 136 110 L 130 122 M 204 110 L 210 122 M 120 122 L 222 122" fill="none" stroke="#e0f2fe" strokeWidth="2" />
        </g>
      )}

      {variant === 'business_jet' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 80 94 L 236 86 C 254 87 262 92 262 95 C 254 99 240 100 226 100 L 84 100 Z" />
          <path d="M 86 94 L 68 68 L 80 68 L 102 93 Z" />
          <path d="M 64 68 L 90 68" stroke="#e0f2fe" strokeWidth="2" />
          <path d="M 152 95 L 126 114 L 146 114 L 184 97 Z" fillOpacity="0.88" />
          <ellipse cx="114" cy="87" rx="12" ry="4" fill="#0f172a" stroke={accentColor} />
        </g>
      )}

      {variant === 'tanker' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 44 102 L 266 102 L 278 96 L 268 116 L 52 116 Z" />
          <rect x="64" y="76" width="28" height="26" rx="2" fill="#0f172a" stroke={accentColor} />
          <rect x="70" y="64" width="12" height="12" fill={accentColor} />
          <line x1="92" y1="95" x2="256" y2="95" stroke="#e0f2fe" strokeWidth="1.6" />
          <rect x="115" y="90" width="24" height="10" fill="#1e293b" />
          <rect x="155" y="90" width="24" height="10" fill="#1e293b" />
          <rect x="195" y="90" width="24" height="10" fill="#1e293b" />
        </g>
      )}

      {variant === 'cargo' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 48 100 L 262 100 L 276 92 L 264 116 L 56 116 Z" />
          <rect x="64" y="74" width="24" height="26" fill="#0f172a" stroke={accentColor} />
          <rect x="98" y="82" width="32" height="18" fill="#0ea5e9" />
          <rect x="134" y="76" width="32" height="24" fill="#f59e0b" />
          <rect x="170" y="82" width="32" height="18" fill="#10b981" />
          <rect x="206" y="86" width="32" height="14" fill="#38bdf8" />
        </g>
      )}

      {variant === 'patrol_ship' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 54 102 L 264 102 L 280 90 L 264 116 L 62 116 Z" />
          <path d="M 106 102 L 118 80 L 182 80 L 198 102 Z" fill="#0f172a" stroke={accentColor} />
          <line x1="146" y1="80" x2="146" y2="54" stroke="#e0f2fe" strokeWidth="2" />
          <line x1="136" y1="62" x2="156" y2="62" stroke="#38bdf8" strokeWidth="2" />
          <path d="M 218 102 L 222 92 L 236 92 L 244 86" fill="none" stroke="#f8fafc" strokeWidth="2" />
        </g>
      )}

      {variant === 'tug_fishing' && (
        <g fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2">
          <path d="M 86 98 L 230 98 L 242 90 L 232 116 L 94 116 Z" />
          <rect x="122" y="74" width="44" height="24" rx="3" fill="#0f172a" stroke={accentColor} />
          <rect x="134" y="62" width="16" height="12" fill={accentColor} />
          <line x1="176" y1="98" x2="210" y2="68" stroke="#e0f2fe" strokeWidth="2" />
        </g>
      )}

      {/* Corner tactical brackets & caption */}
      <path d="M 10 22 L 10 10 L 22 10 M 298 10 L 310 10 L 310 22 M 10 148 L 10 160 L 22 160 M 298 160 L 310 160 L 310 148" fill="none" stroke={accentColor} strokeOpacity="0.65" strokeWidth="1.5" />
      <text
        x="160"
        y="152"
        textAnchor="middle"
        fill="#94a3b8"
        fontSize="10"
        fontFamily="ui-monospace, monospace"
        fontWeight="700"
      >
        {label ? label.slice(0, 42) : 'SILUETA TÁCTICA AEROMAR'}
      </text>
    </svg>
  );
};
