import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  getIncidentCategory,
  isTrafficIncidentType,
  type Incident,
  type IncidentCategoryGroup,
  type IncidentType,
} from '../types/operations';
import { useMap as useLeafletMap } from 'react-leaflet';

export type HeatmapTimeRange = '24h' | '7d' | '30d' | '90d' | 'all';

export const HEATMAP_TIME_RANGE_LABELS: Record<HeatmapTimeRange, string> = {
  '24h': 'Últimas 24h',
  '7d': '7 días',
  '30d': '30 días',
  '90d': '90 días',
  all: 'Todo el historial',
};

export type HeatmapAnalyticalCategory =
  | 'all'
  | 'propiedad'
  | 'violencia'
  | 'vial'
  | 'emergencias';

export const HEATMAP_ANALYTICAL_CATEGORY_LABELS: Record<HeatmapAnalyticalCategory, string> = {
  all: 'Todas las Categorías',
  propiedad: 'Delitos contra la Propiedad (Hurto / Robo)',
  violencia: 'Violencia y Personas',
  vial: 'Accidentes Viales',
  emergencias: 'Emergencias Médicas / Riesgos (PC / Bomberos)',
};

export const HEATMAP_ANALYTICAL_CATEGORY_SHORT_LABELS: Record<HeatmapAnalyticalCategory, string> = {
  all: 'Todas',
  propiedad: 'Propiedad (Hurto/Robo)',
  violencia: 'Violencia',
  vial: 'Accidentes Viales',
  emergencias: 'Emergencias / Riesgos',
};

export type HeatmapTimeSlot = 'all' | 'madrugada' | 'manana' | 'tarde' | 'noche';

export const HEATMAP_TIME_SLOT_LABELS: Record<HeatmapTimeSlot, string> = {
  all: 'Todo el día (00:00 - 24:00)',
  madrugada: 'Madrugada (00:00 - 06:00)',
  manana: 'Mañana (06:00 - 12:00)',
  tarde: 'Tarde (12:00 - 18:00)',
  noche: 'Noche (18:00 - 24:00)',
};

export const HEATMAP_TIME_SLOT_SHORT_LABELS: Record<HeatmapTimeSlot, string> = {
  all: 'Todo el día',
  madrugada: 'Madrugada (00-06)',
  manana: 'Mañana (06-12)',
  tarde: 'Tarde (12-18)',
  noche: 'Noche (18-24)',
};

const PROPERTY_INCIDENT_TYPES: ReadonlySet<IncidentType> = new Set([
  'robo',
  'hurto_generico',
  'hurto_vehiculo',
  'hurto_material_estrategico',
  'abigeato',
  'extorsion',
  'estafa_delito_informatico',
  'contrabando_combustible',
  'trafico',
  'pirateria_lacustre',
]);

const VIOLENCE_INCIDENT_TYPES: ReadonlySet<IncidentType> = new Set([
  'homicidio',
  'femicidio',
  'lesiones_graves',
  'enfrentamiento',
  'secuestro',
  'violencia_genero',
  'lesiones_personales',
  'resistencia_autoridad',
  'manifestacion_violenta',
]);

const EMERGENCY_RISK_INCIDENT_TYPES: ReadonlySet<IncidentType> = new Set([
  'incendio_forestal',
  'contaminacion_hidrica',
  'desechos_toxicos',
  'falla_servicio_critico',
  'cierre_via_servicios',
]);

const TIME_RANGE_MS: Record<Exclude<HeatmapTimeRange, 'all'>, number> = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  '90d': 90 * 24 * 60 * 60 * 1000,
};

/** Duration (ms) during which a newly reported incident emits an intensified shockwave burst */
const BURST_WINDOW_MS = 45_000;

export function getIncidentTimestampMs(inc: Incident): number {
  const ts = inc.createdAt as unknown as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') {
    const ms = ts.toMillis();
    if (Number.isFinite(ms)) return ms;
  }
  if (ts && typeof ts.seconds === 'number' && Number.isFinite(ts.seconds)) {
    return ts.seconds * 1000;
  }
  return Date.now();
}

export function getIncidentVetHour(inc: Incident): number {
  const ms = getIncidentTimestampMs(inc);
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Caracas',
      hour: '2-digit',
      hour12: false,
    }).format(new Date(ms));
    const parsed = Number.parseInt(formatted, 10);
    if (Number.isFinite(parsed)) {
      return ((parsed % 24) + 24) % 24;
    }
  } catch {
    // Fallback to local clock hour if timezone data is unavailable
  }
  return new Date(ms).getHours();
}

export function matchesHeatmapAnalyticalCategory(
  inc: Incident,
  category: HeatmapAnalyticalCategory
): boolean {
  if (category === 'all') return true;
  if (category === 'propiedad') {
    return PROPERTY_INCIDENT_TYPES.has(inc.tipo);
  }
  if (category === 'violencia') {
    return VIOLENCE_INCIDENT_TYPES.has(inc.tipo);
  }
  if (category === 'vial') {
    return isTrafficIncidentType(inc.tipo);
  }
  if (category === 'emergencias') {
    if (EMERGENCY_RISK_INCIDENT_TYPES.has(inc.tipo)) return true;
    if (
      inc.organismo === 'BOMBEROS' ||
      inc.organismo === 'PROTECCION_CIVIL' ||
      inc.organismo === 'HOSPITAL' ||
      inc.organismo === 'CENTRO_SALUD'
    ) {
      return true;
    }
    const text = `${inc.titulo || ''} ${inc.descripcion || ''}`;
    return /emergencia|médic|medic|rescate|prehospital|ambulancia|incendio|inundaci|deslizamiento|derrumbe|socorro/i.test(
      text
    );
  }
  return true;
}

export function matchesHeatmapTimeSlot(inc: Incident, slot: HeatmapTimeSlot): boolean {
  if (slot === 'all') return true;
  const hour = getIncidentVetHour(inc);
  if (slot === 'madrugada') return hour >= 0 && hour < 6;
  if (slot === 'manana') return hour >= 6 && hour < 12;
  if (slot === 'tarde') return hour >= 12 && hour < 18;
  if (slot === 'noche') return hour >= 18 && hour < 24;
  return true;
}

export function filterIncidentsForHeatmap(
  incidents: Incident[],
  timeRange: HeatmapTimeRange,
  categoryFilter: 'all' | IncidentCategoryGroup = 'all',
  timelineCutoffMs?: number | null,
  analyticalCategory: HeatmapAnalyticalCategory = 'all',
  timeSlot: HeatmapTimeSlot = 'all'
): Incident[] {
  const now = Date.now();
  const minMs = timeRange === 'all' ? 0 : now - TIME_RANGE_MS[timeRange];

  return incidents.filter((inc) => {
    if (!Number.isFinite(inc.lat) || !Number.isFinite(inc.lng)) return false;
    if (categoryFilter !== 'all' && getIncidentCategory(inc.tipo) !== categoryFilter) {
      return false;
    }
    if (analyticalCategory !== 'all' && !matchesHeatmapAnalyticalCategory(inc, analyticalCategory)) {
      return false;
    }
    if (timeSlot !== 'all' && !matchesHeatmapTimeSlot(inc, timeSlot)) {
      return false;
    }
    const tsMs = getIncidentTimestampMs(inc);
    if (minMs > 0 && tsMs < minMs) return false;
    if (typeof timelineCutoffMs === 'number' && tsMs > timelineCutoffMs) return false;
    return true;
  });
}

function getIncidentHeatWeight(inc: Incident): number {
  let base = 0.55;
  switch (inc.severidad) {
    case 'critica':
      base = 1.0;
      break;
    case 'alta':
      base = 0.85;
      break;
    case 'media':
      base = 0.65;
      break;
    case 'baja':
      base = 0.45;
      break;
  }
  const cat = getIncidentCategory(inc.tipo);
  if (cat === 'violento') base = Math.min(1.0, base + 0.12);
  if (cat === 'orden_publico') base = Math.min(1.0, base + 0.1);
  return base;
}

interface WaveColorSpec {
  coreRgb: string;
  ringRgb: string;
  outerRgb: string;
  speedMultiplier: number;
}

function getWaveColorSpec(inc: Incident): WaveColorSpec {
  const cat = getIncidentCategory(inc.tipo);
  const isCritical = inc.severidad === 'critica' || inc.severidad === 'alta';
  const isOpen = inc.estado !== 'cerrada';

  if (cat === 'orden_publico') {
    return {
      coreRgb: '244, 63, 94',
      ringRgb: '239, 68, 68',
      outerRgb: '249, 115, 22',
      speedMultiplier: isOpen ? 1.25 : 0.9,
    };
  }
  if (cat === 'violento') {
    return {
      coreRgb: '239, 68, 68',
      ringRgb: '248, 113, 113',
      outerRgb: '220, 38, 38',
      speedMultiplier: isCritical ? 1.2 : 1.0,
    };
  }
  if (cat === 'vial') {
    return {
      coreRgb: '250, 204, 21',
      ringRgb: '249, 115, 22',
      outerRgb: '56, 189, 248',
      speedMultiplier: isCritical ? 1.1 : 0.95,
    };
  }
  if (cat === 'ambiental') {
    return {
      coreRgb: '132, 204, 22',
      ringRgb: '34, 197, 94',
      outerRgb: '16, 185, 129',
      speedMultiplier: 0.85,
    };
  }
  return {
    coreRgb: '249, 115, 22',
    ringRgb: '250, 204, 21',
    outerRgb: '239, 68, 68',
    speedMultiplier: isCritical ? 1.12 : 0.95,
  };
}

function getPhaseSeed(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 1000) / 1000;
}

function buildThermalPalette(): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8ClampedArray(256 * 4);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, 'rgba(30, 64, 175, 0)');
  grad.addColorStop(0.18, 'rgba(37, 99, 235, 0.55)');
  grad.addColorStop(0.36, 'rgba(6, 182, 212, 0.72)');
  grad.addColorStop(0.54, 'rgba(34, 197, 94, 0.82)');
  grad.addColorStop(0.72, 'rgba(250, 204, 21, 0.90)');
  grad.addColorStop(0.86, 'rgba(249, 115, 22, 0.95)');
  grad.addColorStop(1.0, 'rgba(239, 68, 68, 1.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);
  return ctx.getImageData(0, 0, 256, 1).data;
}

export interface IncidentWaveBurst {
  id: string;
  lat: number;
  lng: number;
  startedAt: number;
  incident?: Incident;
}

interface IncidentHeatmapOverlayProps {
  incidents: Incident[];
  visible: boolean;
  radiusScale?: number;
  opacity?: number;
  recentBurst?: IncidentWaveBurst | null;
}

interface WeightedWavePoint {
  id: string;
  lat: number;
  lng: number;
  weight: number;
  createdAtMs: number;
  phaseSeed: number;
  waveColor: WaveColorSpec;
  isOpen: boolean;
}

/**
 * High-performance Dual-Canvas KDE Thermal Heatmap + Animated Concentric Wave ("Ondas")
 * rendered directly inside Leaflet's overlayPane for OpenStreetMap.
 */
export const IncidentHeatmapOverlay: React.FC<IncidentHeatmapOverlayProps> = ({
  incidents,
  visible,
  radiusScale = 1,
  opacity = 0.82,
  recentBurst = null,
}) => {
  const map = useLeafletMap();
  const seenIncidentIdsRef = useRef<Set<string> | null>(null);
  const autoBurstExpiryRef = useRef<Map<string, number>>(new Map());
  const [autoBurstUntil, setAutoBurstUntil] = useState<number>(0);

  useEffect(() => {
    const now = Date.now();
    let latestExpiry = 0;

    if (seenIncidentIdsRef.current === null) {
      seenIncidentIdsRef.current = new Set(incidents.map((inc) => inc.id));
      for (const inc of incidents) {
        const ts = getIncidentTimestampMs(inc);
        if (now - ts >= -5_000 && now - ts <= 30_000) {
          const exp = now + BURST_WINDOW_MS;
          autoBurstExpiryRef.current.set(inc.id, exp);
          if (exp > latestExpiry) latestExpiry = exp;
        }
      }
      if (latestExpiry > 0) {
        setAutoBurstUntil((prev) => Math.max(prev, latestExpiry));
      }
      return;
    }

    for (const inc of incidents) {
      if (!seenIncidentIdsRef.current.has(inc.id)) {
        seenIncidentIdsRef.current.add(inc.id);
        const ts = getIncidentTimestampMs(inc);
        if (now - ts <= 10 * 60 * 1000) {
          const exp = now + BURST_WINDOW_MS;
          autoBurstExpiryRef.current.set(inc.id, exp);
          if (exp > latestExpiry) latestExpiry = exp;
        }
      }
    }

    if (latestExpiry > 0) {
      setAutoBurstUntil((prev) => Math.max(prev, latestExpiry));
    }
  }, [incidents]);

  useEffect(() => {
    if (!recentBurst) return;
    const exp = recentBurst.startedAt + BURST_WINDOW_MS;
    autoBurstExpiryRef.current.set(recentBurst.id, exp);
    setAutoBurstUntil((prev) => Math.max(prev, exp));
  }, [recentBurst]);

  useEffect(() => {
    if (autoBurstUntil <= 0) return;
    const remaining = autoBurstUntil - Date.now();
    if (remaining <= 0) {
      setAutoBurstUntil(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoBurstUntil((prev) => (prev <= Date.now() + 200 ? 0 : prev));
    }, remaining + 100);
    return () => window.clearTimeout(timer);
  }, [autoBurstUntil]);

  const weightedPoints = useMemo<WeightedWavePoint[]>(
    () =>
      incidents
        .filter((inc) => Number.isFinite(inc.lat) && Number.isFinite(inc.lng))
        .map((inc) => ({
          id: inc.id,
          lat: inc.lat,
          lng: inc.lng,
          weight: getIncidentHeatWeight(inc),
          createdAtMs: getIncidentTimestampMs(inc),
          phaseSeed: getPhaseSeed(inc.id),
          waveColor: getWaveColorSpec(inc),
          isOpen: inc.estado !== 'cerrada',
        })),
    [incidents]
  );

  const hasActiveBurst = autoBurstUntil > Date.now();
  const shouldMountOverlay = visible || hasActiveBurst;

  useEffect(() => {
    if (!map || !shouldMountOverlay) return;

    const overlayPane = map.getPanes().overlayPane;
    if (!overlayPane) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const palette = buildThermalPalette();
    const offscreen = document.createElement('canvas');

    const container = document.createElement('div');
    container.className = 'leaflet-zoom-hide';
    container.style.position = 'absolute';
    container.style.pointerEvents = 'none';
    container.style.zIndex = '420';

    const kdeCanvas = document.createElement('canvas');
    kdeCanvas.style.position = 'absolute';
    kdeCanvas.style.top = '0';
    kdeCanvas.style.left = '0';
    kdeCanvas.style.pointerEvents = 'none';
    kdeCanvas.style.opacity = String(opacity);

    const waveCanvas = document.createElement('canvas');
    waveCanvas.style.position = 'absolute';
    waveCanvas.style.top = '0';
    waveCanvas.style.left = '0';
    waveCanvas.style.pointerEvents = 'none';

    if (visible) {
      container.appendChild(kdeCanvas);
    }
    container.appendChild(waveCanvas);
    overlayPane.appendChild(container);

    let kdeDirty = true;
    let rafId: number | null = null;
    let isMounted = true;

    const syncGeometry = (): { width: number; height: number } | null => {
      const size = map.getSize();
      const width = Math.max(1, Math.min(2048, Math.round(size.x)));
      const height = Math.max(1, Math.min(2048, Math.round(size.y)));
      if (width <= 1 || height <= 1) return null;

      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(container, topLeft);
      container.style.width = `${width}px`;
      container.style.height = `${height}px`;

      if (visible) {
        kdeCanvas.style.width = `${width}px`;
        kdeCanvas.style.height = `${height}px`;
        if (kdeCanvas.width !== width || kdeCanvas.height !== height) {
          kdeCanvas.width = width;
          kdeCanvas.height = height;
          kdeDirty = true;
        }
        if (offscreen.width !== width || offscreen.height !== height) {
          offscreen.width = width;
          offscreen.height = height;
          kdeDirty = true;
        }
      }

      waveCanvas.style.width = `${width}px`;
      waveCanvas.style.height = `${height}px`;
      if (waveCanvas.width !== width || waveCanvas.height !== height) {
        waveCanvas.width = width;
        waveCanvas.height = height;
      }

      return { width, height };
    };

    const drawKdeBase = (width: number, height: number) => {
      const ctx = kdeCanvas.getContext('2d');
      const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!ctx || !offCtx) return;

      ctx.clearRect(0, 0, width, height);
      offCtx.clearRect(0, 0, width, height);

      if (!visible || weightedPoints.length === 0) return;

      const zoom = map.getZoom();
      const baseRadius = Math.max(26, Math.min(76, (zoom - 6) * 7.5 + 24));
      const radius = Math.round(baseRadius * radiusScale);

      for (const pt of weightedPoints) {
        const px = map.latLngToContainerPoint([pt.lat, pt.lng]);
        const x = px.x;
        const y = px.y;
        if (x < -radius || x > width + radius || y < -radius || y > height + radius) {
          continue;
        }

        const grad = offCtx.createRadialGradient(x, y, 0, x, y, radius);
        const peakAlpha = Math.min(0.86, Math.max(0.28, pt.weight * 0.7));
        grad.addColorStop(0, `rgba(0, 0, 0, ${peakAlpha})`);
        grad.addColorStop(0.45, `rgba(0, 0, 0, ${(peakAlpha * 0.5).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        offCtx.fillStyle = grad;
        offCtx.beginPath();
        offCtx.arc(x, y, radius, 0, Math.PI * 2);
        offCtx.fill();
      }

      const imgData = offCtx.getImageData(0, 0, width, height);
      const pixels = imgData.data;
      for (let i = 0; i < pixels.length; i += 4) {
        const alpha = pixels[i + 3];
        if (alpha === 0) continue;
        const lutIdx = alpha * 4;
        pixels[i] = palette[lutIdx];
        pixels[i + 1] = palette[lutIdx + 1];
        pixels[i + 2] = palette[lutIdx + 2];
        pixels[i + 3] = Math.round((palette[lutIdx + 3] * Math.min(255, alpha * 1.15)) / 255);
      }

      ctx.putImageData(imgData, 0, 0);
    };

    const drawWaves = (width: number, height: number, nowMs: number) => {
      const ctx = waveCanvas.getContext('2d');
      if (!ctx) return false;

      ctx.clearRect(0, 0, width, height);

      const zoom = map.getZoom();
      const baseRadius = Math.max(26, Math.min(76, (zoom - 6) * 7.5 + 24));
      const kernelRadius = baseRadius * radiusScale;

      const activePoints: Array<WeightedWavePoint & { isBurst: boolean }> = [];
      const seenIds = new Set<string>();

      if (visible) {
        const capped =
          weightedPoints.length > 140 ? weightedPoints.slice(0, 140) : weightedPoints;
        for (const pt of capped) {
          const burstUntil = autoBurstExpiryRef.current.get(pt.id) ?? 0;
          const isBurst = burstUntil > nowMs || nowMs - pt.createdAtMs < BURST_WINDOW_MS;
          activePoints.push({ ...pt, isBurst });
          seenIds.add(pt.id);
        }
      } else {
        for (const pt of weightedPoints) {
          const burstUntil = autoBurstExpiryRef.current.get(pt.id) ?? 0;
          if (burstUntil > nowMs) {
            activePoints.push({ ...pt, isBurst: true });
            seenIds.add(pt.id);
          }
        }
      }

      if (
        recentBurst &&
        nowMs - recentBurst.startedAt < BURST_WINDOW_MS &&
        !seenIds.has(recentBurst.id)
      ) {
        const waveColor = recentBurst.incident
          ? getWaveColorSpec(recentBurst.incident)
          : {
              coreRgb: '244, 63, 94',
              ringRgb: '239, 68, 68',
              outerRgb: '249, 115, 22',
              speedMultiplier: 1.25,
            };
        activePoints.push({
          id: recentBurst.id,
          lat: recentBurst.lat,
          lng: recentBurst.lng,
          weight: recentBurst.incident ? getIncidentHeatWeight(recentBurst.incident) : 0.95,
          createdAtMs: recentBurst.startedAt,
          phaseSeed: getPhaseSeed(recentBurst.id),
          waveColor,
          isOpen: true,
          isBurst: true,
        });
      }

      if (activePoints.length === 0) return false;

      const tSec = nowMs / 1000;
      let anyBurstActive = false;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const pt of activePoints) {
        if (pt.isBurst) anyBurstActive = true;

        const px = map.latLngToContainerPoint([pt.lat, pt.lng]);
        const x = px.x;
        const y = px.y;
        const maxWaveRadius = kernelRadius * (pt.isBurst ? 2.55 : pt.isOpen ? 1.85 : 1.45);

        if (
          x < -maxWaveRadius ||
          x > width + maxWaveRadius ||
          y < -maxWaveRadius ||
          y > height + maxWaveRadius
        ) {
          continue;
        }

        const { coreRgb, ringRgb, outerRgb, speedMultiplier } = pt.waveColor;

        if (prefersReducedMotion) {
          for (const frac of [0.42, 0.76, 1.0]) {
            const r = Math.max(8, maxWaveRadius * frac);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${ringRgb}, ${(0.45 * (1 - frac * 0.55)).toFixed(3)})`;
            ctx.lineWidth = frac === 0.42 ? 2 : 1.25;
            ctx.stroke();
          }
          continue;
        }

        const breathe =
          0.5 + 0.5 * Math.sin((tSec * 2.8 + pt.phaseSeed * 6.28) * speedMultiplier);
        const coreRadius = Math.max(
          8,
          kernelRadius * (pt.isBurst ? 0.52 : 0.34) * (0.9 + breathe * 0.22)
        );
        const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, coreRadius);
        const coreAlpha = (pt.isBurst ? 0.55 : 0.32) * pt.weight;
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${(coreAlpha * 0.85).toFixed(3)})`);
        coreGrad.addColorStop(0.35, `rgba(${coreRgb}, ${coreAlpha.toFixed(3)})`);
        coreGrad.addColorStop(1, `rgba(${coreRgb}, 0)`);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(x, y, coreRadius, 0, Math.PI * 2);
        ctx.fill();

        const ringCount = pt.isBurst ? 4 : pt.isOpen ? 3 : 2;
        const cycleDurationSec = (pt.isBurst ? 2.1 : 3.2) / speedMultiplier;

        for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
          const rawPhase = (tSec / cycleDurationSec + pt.phaseSeed + rIdx / ringCount) % 1;
          const eased = 1 - Math.pow(1 - rawPhase, 2.2);
          const waveRadius = Math.max(6, 5 + eased * maxWaveRadius);
          const birthFade = rawPhase < 0.08 ? rawPhase / 0.08 : 1;
          const decay = Math.pow(1 - rawPhase, 1.55);
          const alpha =
            birthFade *
            decay *
            (pt.isBurst ? 0.88 : pt.isOpen ? 0.58 : 0.34) *
            Math.max(0.65, pt.weight);

          if (alpha <= 0.015) continue;

          const bandInner = Math.max(0, waveRadius - (pt.isBurst ? 18 : 12));
          const bandGrad = ctx.createRadialGradient(x, y, bandInner, x, y, waveRadius + 2);
          bandGrad.addColorStop(0, `rgba(${outerRgb}, 0)`);
          bandGrad.addColorStop(0.65, `rgba(${ringRgb}, ${(alpha * 0.28).toFixed(3)})`);
          bandGrad.addColorStop(0.92, `rgba(${coreRgb}, ${(alpha * 0.52).toFixed(3)})`);
          bandGrad.addColorStop(1, `rgba(${coreRgb}, 0)`);

          ctx.fillStyle = bandGrad;
          ctx.beginPath();
          ctx.arc(x, y, waveRadius + 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, waveRadius, 0, Math.PI * 2);
          ctx.strokeStyle =
            rawPhase < 0.35
              ? `rgba(${coreRgb}, ${Math.min(0.95, alpha * 1.15).toFixed(3)})`
              : `rgba(${ringRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = pt.isBurst ? 2.6 - rawPhase * 1.3 : 1.9 - rawPhase * 0.9;
          ctx.stroke();
        }
      }

      ctx.restore();
      return visible || anyBurstActive;
    };

    const renderFrame = () => {
      rafId = null;
      if (!isMounted) return;
      const dims = syncGeometry();
      if (!dims) return;

      if (visible && kdeDirty) {
        drawKdeBase(dims.width, dims.height);
        kdeDirty = false;
      }

      const keepAnimating = drawWaves(dims.width, dims.height, Date.now());

      if (!prefersReducedMotion && keepAnimating && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      if (!isMounted) return;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(renderFrame);
    };

    const handleMapMove = () => {
      kdeDirty = true;
      startLoop();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        startLoop();
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    map.on('move', handleMapMove);
    map.on('moveend', handleMapMove);
    map.on('zoomend', handleMapMove);
    map.on('resize', handleMapMove);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startLoop();

    return () => {
      isMounted = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      map.off('move', handleMapMove);
      map.off('moveend', handleMapMove);
      map.off('zoomend', handleMapMove);
      map.off('resize', handleMapMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    };
  }, [map, shouldMountOverlay, visible, weightedPoints, radiusScale, opacity, recentBurst]);

  return null;
};
