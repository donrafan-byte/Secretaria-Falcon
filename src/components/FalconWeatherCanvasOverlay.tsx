import React, { useEffect, useRef } from 'react';
import type { WeatherGridNode } from './FalconTelemetryPanel';
import {
  getPrecipitationColorRgba,
  getWindSpeedRgba,
  sampleWeatherField,
} from '../lib/weatherFieldMath';

export interface MapProjectionAdapter {
  project: (lat: number, lng: number) => { x: number; y: number } | null;
  unproject: (x: number, y: number) => { lat: number; lng: number } | null;
  getSize: () => { width: number; height: number };
  subscribeMove: (callback: () => void) => () => void;
}

interface FalconWeatherCanvasOverlayProps {
  projection: MapProjectionAdapter | null;
  nodes: WeatherGridNode[];
  showPrecipitation: boolean;
  showWind: boolean;
  /** True when user is viewing real-time RainViewer satellite IR tiles vs Open-Meteo +24h forecast */
  isSatelliteLiveFrame?: boolean;
  /** Optional z-index class for stacking inside Leaflet vs MapLibre container */
  zIndexClass?: string;
}

interface WindParticle {
  lat: number;
  lng: number;
  age: number;
  maxAge: number;
  trail: Array<{ lat: number; lng: number }>;
}

const FALCON_FIELD_BOUNDS = {
  minLat: 10.25,
  maxLat: 12.35,
  minLng: -71.45,
  maxLng: -67.95,
};

function spawnParticle(): WindParticle {
  const lat =
    FALCON_FIELD_BOUNDS.minLat +
    Math.random() * (FALCON_FIELD_BOUNDS.maxLat - FALCON_FIELD_BOUNDS.minLat);
  const lng =
    FALCON_FIELD_BOUNDS.minLng +
    Math.random() * (FALCON_FIELD_BOUNDS.maxLng - FALCON_FIELD_BOUNDS.minLng);
  return {
    lat,
    lng,
    age: Math.floor(Math.random() * 45),
    maxAge: 55 + Math.floor(Math.random() * 55),
    trail: [{ lat, lng }],
  };
}

/**
 * Unified high-FPS HTML5 Canvas overlay for both 2D Leaflet and 3D MapLibre views:
 * - Animated wind flow streamlines (colored by real km/h speed along Open-Meteo vectors)
 * - Smooth IDW-interpolated precipitation & cloud forecast heatmap field across Falcón
 */
export const FalconWeatherCanvasOverlay: React.FC<FalconWeatherCanvasOverlayProps> = ({
  projection,
  nodes,
  showPrecipitation,
  showWind,
  isSatelliteLiveFrame = false,
  zIndexClass = 'z-[408]',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<WindParticle[]>([]);
  const precipCacheCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const precipDirtyRef = useRef(true);
  const rafRef = useRef<number | null>(null);

  const active = (showPrecipitation || showWind) && nodes.length > 0 && projection !== null;

  useEffect(() => {
    precipDirtyRef.current = true;
  }, [nodes, showPrecipitation, isSatelliteLiveFrame]);

  useEffect(() => {
    if (!active || !projection) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const PARTICLE_COUNT = prefersReducedMotion ? 90 : 210;
    if (particlesRef.current.length !== PARTICLE_COUNT) {
      particlesRef.current = Array.from({ length: PARTICLE_COUNT }, () => spawnParticle());
    }

    if (!precipCacheCanvasRef.current && typeof document !== 'undefined') {
      precipCacheCanvasRef.current = document.createElement('canvas');
    }

    const renderPrecipBuffer = (width: number, height: number) => {
      const off = precipCacheCanvasRef.current;
      if (!off || !showPrecipitation || width < 10 || height < 10) return;

      // Render on a lower-res grid and draw upscaled with blur for smooth meteorological contours
      const scale = 8;
      const gw = Math.max(16, Math.ceil(width / scale));
      const gh = Math.max(16, Math.ceil(height / scale));
      if (off.width !== gw || off.height !== gh) {
        off.width = gw;
        off.height = gh;
      }
      const octx = off.getContext('2d');
      if (!octx) return;

      const img = octx.createImageData(gw, gh);
      const data = img.data;
      // When RainViewer IR satellite tiles are active, keep the Open-Meteo precipitation overlay focused on rain/storms so clouds don't double-darken
      const alphaScale = isSatelliteLiveFrame ? 0.68 : 0.92;

      for (let py = 0; py < gh; py++) {
        const sy = (py + 0.5) * scale;
        for (let px = 0; px < gw; px++) {
          const sx = (px + 0.5) * scale;
          const ll = projection.unproject(sx, sy);
          if (!ll) continue;
          // Soft geographic mask around Falcón & adjacent Caribbean basin
          if (
            ll.lat < FALCON_FIELD_BOUNDS.minLat - 0.35 ||
            ll.lat > FALCON_FIELD_BOUNDS.maxLat + 0.35 ||
            ll.lng < FALCON_FIELD_BOUNDS.minLng - 0.35 ||
            ll.lng > FALCON_FIELD_BOUNDS.maxLng + 0.35
          ) {
            continue;
          }

          const sample = sampleWeatherField(ll.lat, ll.lng, nodes);
          const [r, g, b, a] = getPrecipitationColorRgba(
            sample.precipitationMm,
            sample.rainProbPct,
            isSatelliteLiveFrame ? 0 : sample.cloudCoverPct
          );

          if (a <= 0) continue;

          // Edge fade near bounding box so the field blends naturally into the ocean
          const latFade = Math.min(
            1,
            Math.max(0, (ll.lat - (FALCON_FIELD_BOUNDS.minLat - 0.35)) / 0.45),
            Math.max(0, (FALCON_FIELD_BOUNDS.maxLat + 0.35 - ll.lat) / 0.45)
          );
          const lngFade = Math.min(
            1,
            Math.max(0, (ll.lng - (FALCON_FIELD_BOUNDS.minLng - 0.35)) / 0.45),
            Math.max(0, (FALCON_FIELD_BOUNDS.maxLng + 0.35 - ll.lng) / 0.45)
          );
          const finalAlpha = Math.round(a * alphaScale * latFade * lngFade);
          const idx = (py * gw + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = finalAlpha;
        }
      }

      octx.putImageData(img, 0, 0);
      precipDirtyRef.current = false;
    };

    let lastFrameMs = performance.now();

    const syncCanvasSize = () => {
      const size = projection.getSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(size.width * dpr));
      const targetH = Math.max(1, Math.round(size.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.style.width = `${size.width}px`;
        canvas.style.height = `${size.height}px`;
        precipDirtyRef.current = true;
      }
      return { width: size.width, height: size.height, dpr };
    };

    const drawFrame = (nowMs: number) => {
      const dtSec = Math.min(0.06, Math.max(0.008, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const { width, height, dpr } = syncCanvasSize();
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Precipitation / Cloud Forecast Field
      if (showPrecipitation) {
        if (precipDirtyRef.current) {
          renderPrecipBuffer(width, height);
        }
        const off = precipCacheCanvasRef.current;
        if (off && off.width > 0 && off.height > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.filter = 'blur(8px)';
          ctx.drawImage(off, 0, 0, width, height);
          ctx.restore();
        }
      }

      // 2. Animated Wind Streamlines (Particles advected by real Open-Meteo u/v vectors)
      if (showWind) {
        const particles = particlesRef.current;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Advection speed tuned for smooth readable trade-wind motion over Estado Falcón
        const degPerKmhPerSec = 0.0052;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const sample = sampleWeatherField(p.lat, p.lng, nodes);

          if (!prefersReducedMotion) {
            const speedFloor = Math.max(6, sample.windSpeedKmh);
            const scale = speedFloor / Math.max(1, Math.hypot(sample.uEast, sample.vNorth));
            const nextLng = p.lng + sample.uEast * scale * degPerKmhPerSec * dtSec;
            const nextLat = p.lat + sample.vNorth * scale * degPerKmhPerSec * dtSec;

            p.lat = nextLat;
            p.lng = nextLng;
            p.age += 1;
            p.trail.push({ lat: nextLat, lng: nextLng });
            if (p.trail.length > 11) {
              p.trail.shift();
            }

            const outOfBounds =
              p.lat < FALCON_FIELD_BOUNDS.minLat - 0.1 ||
              p.lat > FALCON_FIELD_BOUNDS.maxLat + 0.1 ||
              p.lng < FALCON_FIELD_BOUNDS.minLng - 0.1 ||
              p.lng > FALCON_FIELD_BOUNDS.maxLng + 0.1;

            if (p.age >= p.maxAge || outOfBounds) {
              particles[i] = spawnParticle();
              continue;
            }
          }

          if (p.trail.length < 2) continue;

          // Fade in and out smoothly over particle lifetime
          const lifeRatio = p.age / p.maxAge;
          const lifeAlpha =
            lifeRatio < 0.15
              ? lifeRatio / 0.15
              : lifeRatio > 0.8
                ? (1 - lifeRatio) / 0.2
                : 1;

          const baseAlpha = Math.max(0.15, Math.min(0.92, lifeAlpha * 0.88));

          ctx.beginPath();
          let started = false;
          for (let j = 0; j < p.trail.length; j++) {
            const pt = projection.project(p.trail[j].lat, p.trail[j].lng);
            if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
            if (!started) {
              ctx.moveTo(pt.x, pt.y);
              started = true;
            } else {
              ctx.lineTo(pt.x, pt.y);
            }
          }

          if (started) {
            ctx.strokeStyle = getWindSpeedRgba(sample.windSpeedKmh, baseAlpha);
            ctx.lineWidth = sample.windSpeedKmh >= 30 ? 2.1 : 1.5;
            ctx.stroke();

            // Glowing particle head
            const head = projection.project(p.lat, p.lng);
            if (head && head.x >= -10 && head.x <= width + 10 && head.y >= -10 && head.y <= height + 10) {
              ctx.fillStyle = getWindSpeedRgba(sample.windSpeedKmh, Math.min(1, baseAlpha + 0.12));
              ctx.beginPath();
              ctx.arc(head.x, head.y, sample.windSpeedKmh >= 30 ? 1.8 : 1.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Draw crisp directional wind arrows + km/h readouts at main Falcón nodes
        const labelNodes = nodes.slice(0, 7);
        for (let i = 0; i < labelNodes.length; i++) {
          const n = labelNodes[i];
          const pt = projection.project(n.lat, n.lng);
          if (!pt || pt.x < 30 || pt.x > width - 30 || pt.y < 30 || pt.y > height - 30) {
            continue;
          }
          const rad = (n.windDirectionDeg * Math.PI) / 180;
          // Vector wind blows TOWARD
          const dx = -Math.sin(rad);
          const dy = Math.cos(rad); // screen Y increases downward
          const arrowLen = 13;
          const x2 = pt.x + dx * arrowLen;
          const y2 = pt.y + dy * arrowLen;

          ctx.strokeStyle = getWindSpeedRgba(n.windSpeedKmh, 0.95);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pt.x - dx * 6, pt.y - dy * 6);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          // Arrowhead
          const headAngle = Math.atan2(dy, dx);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(
            x2 - 5.5 * Math.cos(headAngle - 0.55),
            y2 - 5.5 * Math.sin(headAngle - 0.55)
          );
          ctx.moveTo(x2, y2);
          ctx.lineTo(
            x2 - 5.5 * Math.cos(headAngle + 0.55),
            y2 - 5.5 * Math.sin(headAngle + 0.55)
          );
          ctx.stroke();

          // Compact km/h tag
          const text = `${Math.round(n.windSpeedKmh)} km/h`;
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          const tw = ctx.measureText(text).width;
          const bx = pt.x - tw / 2 - 4;
          const by = pt.y + 11;
          ctx.fillStyle = 'rgba(4, 11, 8, 0.82)';
          ctx.strokeStyle = getWindSpeedRgba(n.windSpeedKmh, 0.65);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw + 8, 14, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e2f8f5';
          ctx.fillText(text, bx + 4, by + 10);
        }
      }

      ctx.restore();

      if (showWind && !prefersReducedMotion) {
        rafRef.current = requestAnimationFrame(drawFrame);
      } else {
        rafRef.current = null;
      }
    };

    const scheduleRedraw = () => {
      precipDirtyRef.current = true;
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(drawFrame);
      }
    };

    const unsubscribeMove = projection.subscribeMove(scheduleRedraw);
    rafRef.current = requestAnimationFrame(drawFrame);

    return () => {
      unsubscribeMove();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [active, projection, nodes, showPrecipitation, showWind, isSatelliteLiveFrame]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${zIndexClass}`}
    />
  );
};
