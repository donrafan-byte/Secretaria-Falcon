import type {
  FireRiskLevel,
  FireRiskZone,
  WeatherForecastFrame,
  WeatherGridNode,
} from '../components/FalconTelemetryPanel';

export interface InterpolatedWeatherSample {
  precipitationMm: number;
  rainProbPct: number;
  cloudCoverPct: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  /** Eastward wind velocity component in km/h (blowing TOWARD east when positive) */
  uEast: number;
  /** Northward wind velocity component in km/h (blowing TOWARD north when positive) */
  vNorth: number;
  windDirectionDeg: number;
  temperatureC: number;
  humidityPct: number;
  fireRiskScore: number;
}

/**
 * Spatial Inverse-Distance-Weighting (IDW) interpolation of Open-Meteo grid nodes
 * across Estado Falcón and surrounding Caribbean coastal waters.
 */
export function sampleWeatherField(
  lat: number,
  lng: number,
  nodes: WeatherGridNode[]
): InterpolatedWeatherSample {
  if (nodes.length === 0) {
    return {
      precipitationMm: 0,
      rainProbPct: 0,
      cloudCoverPct: 0,
      windSpeedKmh: 0,
      windGustsKmh: 0,
      uEast: 0,
      vNorth: 0,
      windDirectionDeg: 75,
      temperatureC: 29,
      humidityPct: 65,
      fireRiskScore: 30,
    };
  }

  let wSum = 0;
  let precip = 0;
  let rainProb = 0;
  let cloud = 0;
  let windSpeed = 0;
  let windGusts = 0;
  let uSum = 0;
  let vSum = 0;
  let temp = 0;
  let hum = 0;
  let fire = 0;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const dLat = lat - n.lat;
    const dLng = (lng - n.lng) * 0.98; // cos(11.3 deg) ~ 0.98
    const distSq = dLat * dLat + dLng * dLng;
    // Softening kernel keeps smooth gradients across Falcón municipalities
    const w = 1 / (distSq + 0.045);

    const rad = (n.windDirectionDeg * Math.PI) / 180;
    // Meteorological direction is FROM; negate to get vector wind blows TOWARD
    const u = -n.windSpeedKmh * Math.sin(rad);
    const v = -n.windSpeedKmh * Math.cos(rad);

    wSum += w;
    precip += n.precipitationMm * w;
    rainProb += n.rainProbPct * w;
    cloud += n.cloudCoverPct * w;
    windSpeed += n.windSpeedKmh * w;
    windGusts += n.windGustsKmh * w;
    uSum += u * w;
    vSum += v * w;
    temp += n.temperatureC * w;
    hum += n.humidityPct * w;
    fire += n.fireRiskScore * w;
  }

  const uEast = uSum / wSum;
  const vNorth = vSum / wSum;
  // Convert vector back to meteorological FROM degrees
  const fromRad = Math.atan2(-uEast, -vNorth);
  const windDirectionDeg = ((fromRad * 180) / Math.PI + 360) % 360;

  return {
    precipitationMm: precip / wSum,
    rainProbPct: rainProb / wSum,
    cloudCoverPct: cloud / wSum,
    windSpeedKmh: windSpeed / wSum,
    windGustsKmh: windGusts / wSum,
    uEast,
    vNorth,
    windDirectionDeg,
    temperatureC: temp / wSum,
    humidityPct: hum / wSum,
    fireRiskScore: fire / wSum,
  };
}

/**
 * Color for animated wind streamline based on speed in km/h.
 */
export function getWindSpeedRgba(speedKmh: number, alpha = 0.85): string {
  if (speedKmh >= 45) return `rgba(244, 63, 94, ${alpha})`; // Crimson (very strong gusts)
  if (speedKmh >= 34) return `rgba(249, 115, 22, ${alpha})`; // Orange (strong trade winds)
  if (speedKmh >= 24) return `rgba(250, 204, 21, ${alpha})`; // Yellow/Amber (moderate-strong)
  if (speedKmh >= 14) return `rgba(45, 212, 191, ${alpha})`; // Teal/Emerald (breeze)
  return `rgba(125, 211, 252, ${alpha})`; // Soft sky (calm)
}

/**
 * Color for precipitation & cloud forecast heatmap field.
 */
export function getPrecipitationColorRgba(
  precipMm: number,
  rainProbPct: number,
  cloudCoverPct: number
): [number, number, number, number] {
  // Intense rain (> 4 mm/h): amber-magenta storm core
  if (precipMm >= 4) {
    const t = Math.min(1, (precipMm - 4) / 8);
    return [
      Math.round(245 + 10 * t),
      Math.round(158 - 95 * t),
      Math.round(11 + 120 * t),
      Math.round(145 + 55 * t),
    ];
  }
  // Moderate rain (0.8 - 4 mm/h): vivid radar blue -> cyan-emerald
  if (precipMm >= 0.8) {
    const t = (precipMm - 0.8) / 3.2;
    return [
      Math.round(14 + 42 * t),
      Math.round(165 + 55 * t),
      Math.round(233 - 105 * t),
      Math.round(115 + 45 * t),
    ];
  }
  // Light rain / high probability (> 0.1 mm or prob >= 45%)
  if (precipMm >= 0.1 || rainProbPct >= 45) {
    const intensity = Math.max(
      Math.min(1, precipMm / 0.8),
      Math.max(0, (rainProbPct - 40) / 60)
    );
    return [56, 189, 248, Math.round(45 + 75 * intensity)];
  }
  // Cloud canopy (satellite cloud cover visualization)
  if (cloudCoverPct >= 30) {
    const intensity = Math.min(1, (cloudCoverPct - 30) / 70);
    return [148, 197, 232, Math.round(14 + 46 * intensity)];
  }
  return [0, 0, 0, 0];
}

export function getFireRiskColor(level: FireRiskLevel): {
  stroke: string;
  fill: string;
  badgeClass: string;
  label: string;
} {
  switch (level) {
    case 'EXTREMO':
      return {
        stroke: '#ef4444',
        fill: '#dc2626',
        badgeClass: 'bg-red-950/95 border-red-400 text-red-100',
        label: 'EXTREMO',
      };
    case 'ALTO':
      return {
        stroke: '#f97316',
        fill: '#ea580c',
        badgeClass: 'bg-orange-950/95 border-orange-400 text-orange-100',
        label: 'ALTO',
      };
    case 'MODERADO':
      return {
        stroke: '#f59e0b',
        fill: '#d97706',
        badgeClass: 'bg-amber-950/95 border-amber-400 text-amber-100',
        label: 'MODERADO',
      };
    default:
      return {
        stroke: '#10b981',
        fill: '#059669',
        badgeClass: 'bg-emerald-950/95 border-emerald-400 text-emerald-100',
        label: 'BAJO',
      };
  }
}

export function getFireLevelFromScore(score: number): FireRiskLevel {
  if (score >= 75) return 'EXTREMO';
  if (score >= 55) return 'ALTO';
  if (score >= 35) return 'MODERADO';
  return 'BAJO';
}

export function resolveFireZoneScoreForFrame(
  zone: FireRiskZone,
  forecastIndex: number
): { score: number; level: FireRiskLevel } {
  const raw =
    Array.isArray(zone.hourlyScores) &&
    forecastIndex >= 0 &&
    forecastIndex < zone.hourlyScores.length
      ? zone.hourlyScores[forecastIndex]
      : zone.score;
  const score = Number.isFinite(raw) ? raw : zone.score;
  return { score, level: getFireLevelFromScore(score) };
}

/**
 * Build a GeoJSON circle polygon (in degrees) around a lat/lng point for 3D MapLibre fire susceptibility zones.
 */
export function buildFireZonesGeoJson(
  zones: FireRiskZone[],
  forecastIndex: number
): GeoJSON.FeatureCollection {
  const EARTH_KM_PER_LAT = 110.574;
  const steps = 32;

  return {
    type: 'FeatureCollection',
    features: zones.map((zone) => {
      const { score, level } = resolveFireZoneScoreForFrame(zone, forecastIndex);
      const colors = getFireRiskColor(level);
      const kmPerLng = 111.32 * Math.cos((zone.lat * Math.PI) / 180);
      const dLat = zone.radiusKm / EARTH_KM_PER_LAT;
      const dLng = zone.radiusKm / Math.max(20, kmPerLng);

      const ring: Array<[number, number]> = [];
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        ring.push([
          Number((zone.lng + Math.cos(angle) * dLng).toFixed(5)),
          Number((zone.lat + Math.sin(angle) * dLat).toFixed(5)),
        ]);
      }

      return {
        type: 'Feature',
        properties: {
          id: zone.id,
          name: zone.name,
          shortName: zone.shortName,
          score,
          level,
          fillColor: colors.fill,
          strokeColor: colors.stroke,
          fillOpacity:
            level === 'EXTREMO'
              ? 0.42
              : level === 'ALTO'
                ? 0.32
                : level === 'MODERADO'
                  ? 0.22
                  : 0.14,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      };
    }),
  };
}

export function getActiveForecastFrame(
  timeline: WeatherForecastFrame[] | undefined,
  forecastIndex: number
): WeatherForecastFrame | null {
  if (!timeline || timeline.length === 0) return null;
  const clamped = Math.max(0, Math.min(timeline.length - 1, forecastIndex));
  return timeline[clamped] ?? timeline[0] ?? null;
}
