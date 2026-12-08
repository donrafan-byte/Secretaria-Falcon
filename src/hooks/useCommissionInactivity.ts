import { useEffect, useMemo, useState } from 'react';
import type { Commission, GpsTrailPoint } from '../types/operations';
import { distanceKm } from '../lib/geo';

export const STALE_UPDATE_THRESHOLD_MINUTES = 120; // 2 hours without GPS/status update
export const OVERDUE_DEPLOYMENT_THRESHOLD_MINUTES = 360; // 6 hours active without closing
export const MAX_GPS_TRAIL_POINTS = 60;

export interface CommissionInactivityInfo {
  commission: Commission;
  minutesSinceUpdate: number;
  minutesSinceCreated: number;
  isStaleUpdate: boolean;
  isOverdueDeployment: boolean;
  severity: 'warning' | 'critical';
  label: string;
}

export function formatElapsedMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getCommissionInactivity(
  comm: Commission,
  nowMs: number = Date.now()
): CommissionInactivityInfo | null {
  if (comm.estado === 'finalizada') return null;

  const lastTrailTs =
    comm.gpsTrail && comm.gpsTrail.length > 0
      ? comm.gpsTrail[comm.gpsTrail.length - 1].ts
      : 0;
  const updatedMs = comm.updatedAt?.toDate ? comm.updatedAt.toDate().getTime() : 0;
  const createdMs = comm.createdAt?.toDate ? comm.createdAt.toDate().getTime() : 0;

  const latestActivityMs = Math.max(lastTrailTs, updatedMs, createdMs);
  if (latestActivityMs <= 0) return null;

  const minutesSinceUpdate = Math.max(0, (nowMs - latestActivityMs) / 60000);
  const minutesSinceCreated =
    createdMs > 0 ? Math.max(0, (nowMs - createdMs) / 60000) : minutesSinceUpdate;

  const isStaleUpdate = minutesSinceUpdate >= STALE_UPDATE_THRESHOLD_MINUTES;
  const isOverdueDeployment =
    minutesSinceCreated >= OVERDUE_DEPLOYMENT_THRESHOLD_MINUTES;

  if (!isStaleUpdate && !isOverdueDeployment) return null;

  const severity: 'warning' | 'critical' =
    minutesSinceUpdate >= STALE_UPDATE_THRESHOLD_MINUTES * 2 ||
    minutesSinceCreated >= OVERDUE_DEPLOYMENT_THRESHOLD_MINUTES * 2
      ? 'critical'
      : 'warning';

  const label = isStaleUpdate
    ? `Sin reporte hace ${formatElapsedMinutes(minutesSinceUpdate)}`
    : `Desplegada hace ${formatElapsedMinutes(minutesSinceCreated)} sin cierre`;

  return {
    commission: comm,
    minutesSinceUpdate,
    minutesSinceCreated,
    isStaleUpdate,
    isOverdueDeployment,
    severity,
    label,
  };
}

/**
 * Appends a new coordinate to a commission's bounded GPS breadcrumb trail
 * (deduplicated if <25m and <20s from last point, capped at MAX_GPS_TRAIL_POINTS).
 */
export function appendGpsTrailPoint(
  existingTrail: GpsTrailPoint[] | undefined,
  lat: number,
  lng: number,
  nowMs: number = Date.now()
): GpsTrailPoint[] {
  const safeLat = Number(lat.toFixed(6));
  const safeLng = Number(lng.toFixed(6));
  const base = Array.isArray(existingTrail)
    ? existingTrail.filter(
        (p) =>
          p &&
          typeof p.lat === 'number' &&
          typeof p.lng === 'number' &&
          typeof p.ts === 'number'
      )
    : [];

  if (base.length > 0) {
    const last = base[base.length - 1];
    const distKm = distanceKm({ lat: last.lat, lng: last.lng }, { lat: safeLat, lng: safeLng });
    const elapsedMs = nowMs - last.ts;
    if (distKm < 0.025 && elapsedMs < 20_000) {
      return base.slice(-MAX_GPS_TRAIL_POINTS);
    }
  }

  return [...base, { lat: safeLat, lng: safeLng, ts: nowMs }].slice(
    -MAX_GPS_TRAIL_POINTS
  );
}

/**
 * Calculates total patrolled distance in kilometers along a GPS trail.
 */
export function computeTrailDistanceKm(trail?: GpsTrailPoint[]): number {
  if (!trail || trail.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < trail.length; i += 1) {
    total += distanceKm(
      { lat: trail[i - 1].lat, lng: trail[i - 1].lng },
      { lat: trail[i].lat, lng: trail[i].lng }
    );
  }
  return total;
}

export function useCommissionInactivity(commissions: Commission[]) {
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const inactivityMap = useMemo(() => {
    const map = new Map<string, CommissionInactivityInfo>();
    for (const comm of commissions) {
      const info = getCommissionInactivity(comm, tick);
      if (info) {
        map.set(comm.id, info);
      }
    }
    return map;
  }, [commissions, tick]);

  const staleCommissions = useMemo(
    () =>
      Array.from(inactivityMap.values()).sort(
        (a, b) => b.minutesSinceUpdate - a.minutesSinceUpdate
      ),
    [inactivityMap]
  );

  return {
    inactivityMap,
    staleCommissions,
  };
}
