import type {
  DestacamentoId,
  FriendlyForce,
  IncidentSeverity,
  IncidentType,
  ZoneUnit,
} from '../types/operations';
import { distanceKm } from './geo';
import { INITIAL_TRUJILLO_INSTITUTIONS } from '../data/trujilloInstitutions';

export type HydroRiskLevel = 'verde' | 'amarillo' | 'rojo';

export interface HydroMeteoStationSpec {
  id: string;
  nombre: string;
  subregion: string;
  municipio: string;
  eje: DestacamentoId;
  lat: number;
  lng: number;
  perfilRiesgo: 'capital_costa' | 'peninsula_vientos' | 'costa_oriental' | 'occidente_vial' | 'sierra_deslizamiento' | 'costa_central';
  riesgoCaracteristico: string;
  preferredUnitOrganismo: 'PROTECCION_CIVIL' | 'BOMBEROS';
  fallbackUnitName: string;
  fallbackUnitPhone: string;
  fallbackUnitRadio: string;
  fallbackUnitLat: number;
  fallbackUnitLng: number;
}

export interface HydroHourlyPoint {
  timeIso: string;
  hourLabel: string;
  precipitationMm: number;
  probabilityPct: number;
  windGustsKmh: number;
  temperatureC: number;
  weatherCode: number;
}

export interface NearestPcBomberosUnit {
  nombre: string;
  organismo: 'PROTECCION_CIVIL' | 'BOMBEROS';
  organismoLabel: string;
  municipio: string;
  telefono: string;
  frecuenciaRadio: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

export interface HydroMeteoNodeReading {
  station: HydroMeteoStationSpec;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  weatherCode: number;
  weatherLabel: string;
  peakNext6hMm: number;
  accumulated24hMm: number;
  peakNext6hGustsKmh: number;
  maxProb24hPct: number;
  hourlyForecast: HydroHourlyPoint[];
  riskLevel: HydroRiskLevel;
  riskLabel: string;
  riskReason: string;
  recommendedAction: string;
  fetchedAtIso: string;
}

export interface HydroMeteoDataset {
  nodes: HydroMeteoNodeReading[];
  fetchedAtMs: number;
  expiresAtMs: number;
  fromCache: boolean;
  source: 'open-meteo';
}

export const HYDRO_CACHE_STORAGE_KEY = 'ssc_falcon_hydrometeo_openmeteo_v1';
export const HYDRO_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutos (rango 15-30 min)

export const HYDRO_STRATEGIC_NODES: HydroMeteoStationSpec[] = [
  {
    id: 'hm_coro',
    nombre: 'Coro (Miranda)',
    subregion: 'Capital / Zona Central',
    municipio: 'Miranda',
    eje: 'REG-CENTRAL',
    lat: 11.4045,
    lng: -69.6734,
    perfilRiesgo: 'capital_costa',
    riesgoCaracteristico: 'Anegación urbana en drenajes y quebradas de la zona metropolitana Coro–La Vela',
    preferredUnitOrganismo: 'PROTECCION_CIVIL',
    fallbackUnitName: 'Protección Civil Falcón — Sede Principal ZOEDAN (Coro)',
    fallbackUnitPhone: '+58 268-2521911',
    fallbackUnitRadio: 'PC-FALCON / VHF 152.911',
    fallbackUnitLat: 11.4142,
    fallbackUnitLng: -69.6812,
  },
  {
    id: 'hm_punto_fijo',
    nombre: 'Punto Fijo (Carirubana)',
    subregion: 'Península de Paraguaná',
    municipio: 'Carirubana',
    eje: 'REG-PARAGUANA',
    lat: 11.6956,
    lng: -70.1996,
    perfilRiesgo: 'peninsula_vientos',
    riesgoCaracteristico: 'Vientos alisios intensos, oleaje en costas de Paraguaná y zona industrial CRP',
    preferredUnitOrganismo: 'BOMBEROS',
    fallbackUnitName: 'Cuerpo de Bomberos de Carirubana — Estación Central Punto Fijo',
    fallbackUnitPhone: '+58 269-2452600',
    fallbackUnitRadio: 'BOMB-PFJ / VHF 153.125',
    fallbackUnitLat: 11.6908,
    fallbackUnitLng: -70.1965,
  },
  {
    id: 'hm_tucacas',
    nombre: 'Tucacas (Silva)',
    subregion: 'Costa Oriental — Morrocoy Sur',
    municipio: 'José Laurencio Silva',
    eje: 'REG-COSTA',
    lat: 10.7905,
    lng: -68.3256,
    perfilRiesgo: 'costa_oriental',
    riesgoCaracteristico: 'Inundaciones costeras, crecida de ríos Aroa/Tocuyo y marejadas en Morrocoy',
    preferredUnitOrganismo: 'PROTECCION_CIVIL',
    fallbackUnitName: 'Protección Civil — Base Operativa Costa Oriental (Tucacas)',
    fallbackUnitPhone: '+58 259-8121911',
    fallbackUnitRadio: 'PC-COSTA / VHF 152.950',
    fallbackUnitLat: 10.7920,
    fallbackUnitLng: -68.3220,
  },
  {
    id: 'hm_chichiriviche',
    nombre: 'Chichiriviche (Iturriza)',
    subregion: 'Costa Oriental — Morrocoy Norte',
    municipio: 'Monseñor Iturriza',
    eje: 'REG-COSTA',
    lat: 10.9308,
    lng: -68.2739,
    perfilRiesgo: 'costa_oriental',
    riesgoCaracteristico: 'Marejadas, restricción de zarpe turístico en cayos y anegamiento de vía de acceso',
    preferredUnitOrganismo: 'BOMBEROS',
    fallbackUnitName: 'Cuerpo de Bomberos de Silva — Estación Tucacas / Costa Oriental',
    fallbackUnitPhone: '+58 259-8122600',
    fallbackUnitRadio: 'BOMB-SILVA / VHF 153.150',
    fallbackUnitLat: 10.7882,
    fallbackUnitLng: -68.3275,
  },
  {
    id: 'hm_dabajuro',
    nombre: 'Dabajuro (Eje Occidente)',
    subregion: 'Eje Occidente — Troncal 003',
    municipio: 'Dabajuro',
    eje: 'REG-OCCIDENTE',
    lat: 11.0235,
    lng: -70.6762,
    perfilRiesgo: 'occidente_vial',
    riesgoCaracteristico: 'Visibilidad reducida en Troncal 003 Falcón–Zulia y crecida de quebradas de llanura',
    preferredUnitOrganismo: 'PROTECCION_CIVIL',
    fallbackUnitName: 'Protección Civil — Base Operativa Occidente (Dabajuro)',
    fallbackUnitPhone: '+58 279-8821911',
    fallbackUnitRadio: 'PC-OCC / VHF 152.975',
    fallbackUnitLat: 11.0210,
    fallbackUnitLng: -70.6790,
  },
  {
    id: 'hm_mauroa',
    nombre: 'Mene de Mauroa (Mauroa)',
    subregion: 'Occidente — Límite Zulia',
    municipio: 'Mauroa',
    eje: 'REG-OCCIDENTE',
    lat: 10.7285,
    lng: -71.0315,
    perfilRiesgo: 'occidente_vial',
    riesgoCaracteristico: 'Escorrentías en corredor Falcón–Zulia, vientos de tormenta y puentes en Troncal 003',
    preferredUnitOrganismo: 'PROTECCION_CIVIL',
    fallbackUnitName: 'Protección Civil — Base Operativa Occidente (Dabajuro)',
    fallbackUnitPhone: '+58 279-8821911',
    fallbackUnitRadio: 'PC-OCC / VHF 152.975',
    fallbackUnitLat: 11.0210,
    fallbackUnitLng: -70.6790,
  },
  {
    id: 'hm_churuguara',
    nombre: 'Churuguara (Federación)',
    subregion: 'Sierra de San Luis — Sur',
    municipio: 'Federación',
    eje: 'REG-SIERRA',
    lat: 10.8165,
    lng: -69.5382,
    perfilRiesgo: 'sierra_deslizamiento',
    riesgoCaracteristico: 'Alto riesgo de deslizamientos de taludes en Troncal 004 y crecida súbita de quebradas',
    preferredUnitOrganismo: 'BOMBEROS',
    fallbackUnitName: 'Cuerpo de Bomberos — Estación Federación (Churuguara)',
    fallbackUnitPhone: '+58 268-9912600',
    fallbackUnitRadio: 'BOMB-SIERRA / VHF 153.200',
    fallbackUnitLat: 10.8142,
    fallbackUnitLng: -69.5410,
  },
  {
    id: 'hm_cabure',
    nombre: 'Cabure (Petit)',
    subregion: 'Sierra de San Luis — Norte',
    municipio: 'Petit',
    eje: 'REG-SIERRA',
    lat: 11.1489,
    lng: -69.6138,
    perfilRiesgo: 'sierra_deslizamiento',
    riesgoCaracteristico: 'Saturación de suelos montañosos, derrumbes viales en Sierra de San Luis y neblina densa',
    preferredUnitOrganismo: 'PROTECCION_CIVIL',
    fallbackUnitName: 'Protección Civil Falcón — Despliegue Sierra / ZOEDAN Coro',
    fallbackUnitPhone: '+58 268-2521911',
    fallbackUnitRadio: 'PC-FALCON / VHF 152.911',
    fallbackUnitLat: 11.4142,
    fallbackUnitLng: -69.6812,
  },
  {
    id: 'hm_cumarebo_tocopero',
    nombre: 'Cumarebo / Tocópero (Zamora)',
    subregion: 'Eje Costero Central',
    municipio: 'Zamora',
    eje: 'REG-CENTRAL',
    lat: 11.4875,
    lng: -69.3490,
    perfilRiesgo: 'costa_central',
    riesgoCaracteristico: 'Oleaje costero en vía Morón–Coro, ráfagas litorales y escorrentía en quebradas costeras',
    preferredUnitOrganismo: 'BOMBEROS',
    fallbackUnitName: 'Cuerpo de Bomberos — Estación Colina / La Vela de Coro',
    fallbackUnitPhone: '+58 268-2772600',
    fallbackUnitRadio: 'BOMB-COLINA / VHF 153.175',
    fallbackUnitLat: 11.4545,
    fallbackUnitLng: -69.5690,
  },
];

export const HYDRO_RISK_STYLES: Record<
  HydroRiskLevel,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    cardBorderClass: string;
    markerClass: string;
    dotClass: string;
    popupTone: string;
  }
> = {
  verde: {
    label: 'Normal (Verde)',
    shortLabel: 'NORMAL',
    badgeClass: 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200',
    cardBorderClass: 'border-emerald-500/35',
    markerClass: 'bg-[#0C1D17]/95 border-emerald-400 text-emerald-50',
    dotClass: 'bg-emerald-400',
    popupTone: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  amarillo: {
    label: 'Precaución / Vigilancia (Amarillo)',
    shortLabel: 'PRECAUCIÓN',
    badgeClass: 'bg-amber-950/90 border-amber-400/75 text-amber-100',
    cardBorderClass: 'border-amber-400/65',
    markerClass: 'bg-amber-950/95 border-amber-300 text-amber-50 ring-2 ring-amber-400/45',
    dotClass: 'bg-amber-400',
    popupTone: 'bg-amber-100 text-amber-950 border-amber-400',
  },
  rojo: {
    label: 'Alerta Roja / Riesgo Crítico',
    shortLabel: 'ALERTA ROJA',
    badgeClass: 'bg-red-950/95 border-red-400/85 text-red-100',
    cardBorderClass: 'border-red-500/80',
    markerClass: 'bg-red-950/95 border-red-300 text-red-50 ring-2 ring-red-500/65',
    dotClass: 'bg-red-400',
    popupTone: 'bg-red-100 text-red-950 border-red-400',
  },
};

export function decodeWmoWeatherLabel(code: number): string {
  if (code === 0) return 'Despejado';
  if (code === 1) return 'Mayormente despejado';
  if (code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Neblina / Baja visibilidad';
  if (code === 51 || code === 53 || code === 55) return 'Llovizna';
  if (code === 61) return 'Lluvia ligera';
  if (code === 63) return 'Lluvia moderada';
  if (code === 65) return 'Lluvia intensa';
  if (code === 80) return 'Chubasco ligero';
  if (code === 81) return 'Chubasco moderado';
  if (code === 82) return 'Chubasco torrencial';
  if (code === 95) return 'Tormenta eléctrica';
  if (code === 96 || code === 99) return 'Tormenta severa con ráfagas';
  return 'Condición variable';
}

export function getWmoConditionKind(
  code: number,
  windGustsKmh: number
): 'storm' | 'rain' | 'wind' | 'cloudy' | 'clear' {
  if (code >= 95) return 'storm';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 86)) return 'rain';
  if (windGustsKmh > 45) return 'wind';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloudy';
  return 'clear';
}

export function evaluateHydroRisk(
  station: HydroMeteoStationSpec,
  precipitationMm: number,
  windGustsKmh: number,
  weatherCode: number,
  peakNext6hMm: number,
  peakNext6hGustsKmh: number
): {
  riskLevel: HydroRiskLevel;
  riskLabel: string;
  riskReason: string;
  recommendedAction: string;
} {
  const isSierra = station.perfilRiesgo === 'sierra_deslizamiento';
  const isCostaOrCoro =
    station.perfilRiesgo === 'costa_oriental' ||
    station.perfilRiesgo === 'capital_costa' ||
    station.perfilRiesgo === 'costa_central';
  const isStormCode = weatherCode >= 95 || weatherCode === 65 || weatherCode === 82;

  // 1. Alerta Roja (> 15 mm/h o lluvias intensas críticas en Sierra de San Luis / Costa Oriental / Coro)
  const criticalRainThreshold = isSierra || isCostaOrCoro ? 12 : 15;
  if (
    precipitationMm > 15 ||
    peakNext6hMm > 15 ||
    ((isSierra || isCostaOrCoro) && precipitationMm >= criticalRainThreshold) ||
    windGustsKmh >= 65
  ) {
    if (isSierra) {
      return {
        riskLevel: 'rojo',
        riskLabel: 'Alerta Roja / Riesgo Crítico',
        riskReason: `Lluvia intensa (${Math.max(precipitationMm, peakNext6hMm).toFixed(1)} mm/h) sobre la Sierra de San Luis: alto riesgo de deslizamientos en Troncal 004 y crecida súbita de quebradas.`,
        recommendedAction:
          'Desplegar cuadrillas de Protección Civil y Bomberos hacia tramos montañosos (Churuguara–Cabure), inspeccionar puentes/taludes y restringir tránsito preventivo si hay caída de rocas.',
      };
    }
    if (isCostaOrCoro) {
      return {
        riskLevel: 'rojo',
        riskLabel: 'Alerta Roja / Riesgo Crítico',
        riskReason: `Precipitación acumulada crítica (${Math.max(precipitationMm, peakNext6hMm).toFixed(1)} mm/h) en ${station.subregion}: riesgo de anegaciones urbanas, desbordamiento de drenajes y marejadas.`,
        recommendedAction:
          'Activar Puesto de Comando PC–Bomberos en zonas bajas, monitorear drenajes/quebradas en tiempo real y suspender zarpe menor en eje costero.',
      };
    }
    return {
      riskLevel: 'rojo',
      riskLabel: 'Alerta Roja / Riesgo Crítico',
      riskReason: `Condición meteorológica crítica (${precipitationMm.toFixed(1)} mm/h · ráfagas ${Math.round(windGustsKmh)} km/h) en ${station.nombre}.`,
      recommendedAction:
        'Despliegue preventivo inmediato de Protección Civil y Bomberos en corredor vial Troncal 003 y sectores vulnerables.',
    };
  }

  // 2. Precaución / Vigilancia (Amarillo): > 5 mm/h o ráfagas > 45 km/h o código de tormenta/lluvia fuerte
  if (
    precipitationMm > 5 ||
    peakNext6hMm > 5 ||
    windGustsKmh > 45 ||
    peakNext6hGustsKmh > 45 ||
    isStormCode ||
    weatherCode === 63 ||
    weatherCode === 81
  ) {
    const reasons: string[] = [];
    if (precipitationMm > 5 || peakNext6hMm > 5) {
      reasons.push(
        `lluvia moderada (${Math.max(precipitationMm, peakNext6hMm).toFixed(1)} mm/h)`
      );
    }
    if (windGustsKmh > 45 || peakNext6hGustsKmh > 45) {
      reasons.push(
        `ráfagas de ${Math.round(Math.max(windGustsKmh, peakNext6hGustsKmh))} km/h (alerta de oleaje en costas / visibilidad reducida)`
      );
    }
    if (reasons.length === 0) {
      reasons.push(`actividad convectiva (${decodeWmoWeatherLabel(weatherCode).toLowerCase()})`);
    }

    return {
      riskLevel: 'amarillo',
      riskLabel: 'Precaución / Vigilancia',
      riskReason: `${station.nombre}: ${reasons.join(' y ')}.`,
      recommendedAction:
        windGustsKmh > 45 || peakNext6hGustsKmh > 45
          ? 'Mantener alerta temprana por oleaje en zona costera, prevención de caída de árboles/tendido eléctrico y patrullaje vial con luces de emergencia.'
          : isSierra
            ? 'Vigilancia activa de Protección Civil y Bomberos en taludes de la Sierra de San Luis y monitoreo de caudales.'
            : 'Preposicionar unidad de Protección Civil / Bomberos en sectores vulnerables y verificar drenajes principales.',
    };
  }

  // 3. Normal (Verde)
  return {
    riskLevel: 'verde',
    riskLabel: 'Normal',
    riskReason: `Condiciones estables (${precipitationMm.toFixed(1)} mm/h · ráfagas ${Math.round(windGustsKmh)} km/h).`,
    recommendedAction: 'Monitoreo preventivo rutinario de sala situacional PC / Bomberos.',
  };
}

interface OpenMeteoPayloadItem {
  current?: {
    time?: string;
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
    precipitation_probability?: number[];
    wind_gusts_10m?: number[];
    weather_code?: number[];
  };
}

function parseNodeReading(
  station: HydroMeteoStationSpec,
  item: OpenMeteoPayloadItem,
  fetchedAtIso: string
): HydroMeteoNodeReading {
  const cur = item.current ?? {};
  const hourly = item.hourly ?? {};

  const temp = Number.isFinite(Number(cur.temperature_2m))
    ? Number(Number(cur.temperature_2m).toFixed(1))
    : 28;
  const apparent = Number.isFinite(Number(cur.apparent_temperature))
    ? Number(Number(cur.apparent_temperature).toFixed(1))
    : temp;
  const humidity = Number.isFinite(Number(cur.relative_humidity_2m))
    ? Math.round(Number(cur.relative_humidity_2m))
    : 65;
  const precip = Math.max(
    Number(cur.precipitation ?? 0) || 0,
    Number(cur.rain ?? 0) || 0
  );
  const precipitationMm = Number(precip.toFixed(1));
  const windSpeedKmh = Math.round(Number(cur.wind_speed_10m ?? 0) || 0);
  const windGustsKmh = Math.round(Number(cur.wind_gusts_10m ?? windSpeedKmh) || 0);
  const weatherCode = Number(cur.weather_code ?? 0) || 0;

  const times = Array.isArray(hourly.time) ? hourly.time : [];
  const hPrecip = Array.isArray(hourly.precipitation) ? hourly.precipitation : [];
  const hProb = Array.isArray(hourly.precipitation_probability)
    ? hourly.precipitation_probability
    : [];
  const hGusts = Array.isArray(hourly.wind_gusts_10m) ? hourly.wind_gusts_10m : [];
  const hTemp = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
  const hCode = Array.isArray(hourly.weather_code) ? hourly.weather_code : [];

  // Find starting index closest to current time (or >= now - 30 min)
  const currentMs = cur.time ? Date.parse(cur.time) : Date.now();
  let startIdx = 0;
  if (times.length > 0 && Number.isFinite(currentMs)) {
    const idx = times.findIndex((t) => {
      const ms = Date.parse(t);
      return Number.isFinite(ms) && ms >= currentMs - 30 * 60 * 1000;
    });
    startIdx = idx >= 0 ? idx : 0;
  }

  const next24: HydroHourlyPoint[] = [];
  for (let i = startIdx; i < Math.min(times.length, startIdx + 24); i++) {
    const timeIso = times[i] || '';
    const hourPart = timeIso.includes('T') ? timeIso.split('T')[1]?.slice(0, 5) : timeIso.slice(0, 5);
    next24.push({
      timeIso,
      hourLabel: hourPart || `+${i - startIdx}h`,
      precipitationMm: Number((Number(hPrecip[i] ?? 0) || 0).toFixed(1)),
      probabilityPct: Math.round(Number(hProb[i] ?? 0) || 0),
      windGustsKmh: Math.round(Number(hGusts[i] ?? 0) || 0),
      temperatureC: Number((Number(hTemp[i] ?? temp) || temp).toFixed(1)),
      weatherCode: Number(hCode[i] ?? weatherCode) || 0,
    });
  }

  const next6 = next24.slice(0, 6);
  const peakNext6hMm =
    next6.length > 0
      ? Number(Math.max(...next6.map((h) => h.precipitationMm)).toFixed(1))
      : precipitationMm;
  const peakNext6hGustsKmh =
    next6.length > 0
      ? Math.max(...next6.map((h) => h.windGustsKmh))
      : windGustsKmh;
  const accumulated24hMm = Number(
    next24.reduce((acc, h) => acc + h.precipitationMm, 0).toFixed(1)
  );
  const maxProb24hPct =
    next24.length > 0 ? Math.max(...next24.map((h) => h.probabilityPct)) : 0;

  const evalRes = evaluateHydroRisk(
    station,
    precipitationMm,
    windGustsKmh,
    weatherCode,
    peakNext6hMm,
    peakNext6hGustsKmh
  );

  return {
    station,
    temperatureC: temp,
    apparentTemperatureC: apparent,
    humidityPct: humidity,
    precipitationMm,
    windSpeedKmh,
    windGustsKmh,
    weatherCode,
    weatherLabel: decodeWmoWeatherLabel(weatherCode),
    peakNext6hMm,
    accumulated24hMm,
    peakNext6hGustsKmh,
    maxProb24hPct,
    hourlyForecast: next24,
    riskLevel: evalRes.riskLevel,
    riskLabel: evalRes.riskLabel,
    riskReason: evalRes.riskReason,
    recommendedAction: evalRes.recommendedAction,
    fetchedAtIso,
  };
}

let inMemoryHydroCache: HydroMeteoDataset | null = null;

export function readHydroMeteoCache(allowExpired = false): HydroMeteoDataset | null {
  const now = Date.now();
  if (inMemoryHydroCache && (allowExpired || now < inMemoryHydroCache.expiresAtMs)) {
    return { ...inMemoryHydroCache, fromCache: true };
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HYDRO_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HydroMeteoDataset;
    if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
      return null;
    }
    if (!allowExpired && now >= parsed.expiresAtMs) {
      return null;
    }
    inMemoryHydroCache = parsed;
    return { ...parsed, fromCache: true };
  } catch {
    return null;
  }
}

function writeHydroMeteoCache(dataset: HydroMeteoDataset): void {
  inMemoryHydroCache = dataset;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HYDRO_CACHE_STORAGE_KEY, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchFalconHydroMeteo(
  forceRefresh = false
): Promise<HydroMeteoDataset> {
  if (!forceRefresh) {
    const cached = readHydroMeteoCache(false);
    if (cached) return cached;
  }

  const latitudes = HYDRO_STRATEGIC_NODES.map((n) => n.lat.toFixed(4)).join(',');
  const longitudes = HYDRO_STRATEGIC_NODES.map((n) => n.lng.toFixed(4)).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${latitudes}` +
    `&longitude=${longitudes}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,precipitation,precipitation_probability,weather_code,wind_gusts_10m` +
    `&forecast_days=2` +
    `&timezone=America%2FCaracas`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Open-Meteo respondió con código ${response.status}`);
    }

    const json = (await response.json()) as OpenMeteoPayloadItem | OpenMeteoPayloadItem[];
    const list: OpenMeteoPayloadItem[] = Array.isArray(json) ? json : [json];
    const nowMs = Date.now();
    const fetchedAtIso = new Date(nowMs).toISOString();

    const nodes = HYDRO_STRATEGIC_NODES.map((station, idx) =>
      parseNodeReading(station, list[idx] ?? {}, fetchedAtIso)
    );

    const dataset: HydroMeteoDataset = {
      nodes,
      fetchedAtMs: nowMs,
      expiresAtMs: nowMs + HYDRO_CACHE_TTL_MS,
      fromCache: false,
      source: 'open-meteo',
    };

    writeHydroMeteoCache(dataset);
    return dataset;
  } catch (err) {
    const stale = readHydroMeteoCache(true);
    if (stale) {
      return stale;
    }
    throw err instanceof Error
      ? err
      : new Error('No se pudo consultar la API meteorológica Open-Meteo.');
  }
}

export function resolveNearestPcOrBomberosUnit(
  station: HydroMeteoStationSpec,
  zoneUnits: ZoneUnit[] = [],
  friendlyForces: FriendlyForce[] = []
): NearestPcBomberosUnit {
  const candidates: NearestPcBomberosUnit[] = [];

  for (const u of zoneUnits) {
    const org = (u.organismo || '').toUpperCase();
    const isPc = org === 'PROTECCION_CIVIL' || u.nombre.toUpperCase().includes('PROTECCIÓN CIVIL');
    const isBomb = org === 'BOMBEROS' || u.nombre.toUpperCase().includes('BOMBERO');
    if (!isPc && !isBomb) continue;
    if (u.estadoOperativo === 'inactivo') continue;
    candidates.push({
      nombre: u.nombre,
      organismo: isBomb ? 'BOMBEROS' : 'PROTECCION_CIVIL',
      organismoLabel: isBomb ? 'Cuerpo de Bomberos' : 'Protección Civil',
      municipio: u.municipio,
      telefono: u.telefono,
      frecuenciaRadio: u.frecuenciaRadio,
      distanceKm: Number(distanceKm(station, u).toFixed(1)),
      lat: u.lat,
      lng: u.lng,
    });
  }

  const forcePool =
    friendlyForces.length > 0 ? friendlyForces : INITIAL_TRUJILLO_INSTITUTIONS;
  for (const f of forcePool) {
    if (f.organismo !== 'PROTECCION_CIVIL' && f.organismo !== 'BOMBEROS') continue;
    if (!f.disponible) continue;
    candidates.push({
      nombre: f.nombre,
      organismo: f.organismo,
      organismoLabel: f.organismo === 'BOMBEROS' ? 'Cuerpo de Bomberos' : 'Protección Civil',
      municipio: station.municipio,
      telefono: f.telefono,
      frecuenciaRadio: f.frecuenciaRadio,
      distanceKm: Number(distanceKm(station, f).toFixed(1)),
      lat: f.lat,
      lng: f.lng,
    });
  }

  if (candidates.length === 0) {
    return {
      nombre: station.fallbackUnitName,
      organismo: station.preferredUnitOrganismo,
      organismoLabel:
        station.preferredUnitOrganismo === 'BOMBEROS'
          ? 'Cuerpo de Bomberos'
          : 'Protección Civil',
      municipio: station.municipio,
      telefono: station.fallbackUnitPhone,
      frecuenciaRadio: station.fallbackUnitRadio,
      distanceKm: Number(
        distanceKm(station, {
          lat: station.fallbackUnitLat,
          lng: station.fallbackUnitLng,
        }).toFixed(1)
      ),
      lat: station.fallbackUnitLat,
      lng: station.fallbackUnitLng,
    };
  }

  candidates.sort((a, b) => a.distanceKm - b.distanceKm);
  return candidates[0];
}

export function buildPreventiveIncidentDefaultsFromHydro(
  reading: HydroMeteoNodeReading,
  nearestUnit: NearestPcBomberosUnit
): {
  coords: { lat: number; lng: number };
  defaultTipo: IncidentType;
  defaultSeveridad: IncidentSeverity;
  defaultOrganismo: string;
  defaultTitulo: string;
  defaultDescripcion: string;
  defaultMunicipio: string;
  defaultSector: string;
} {
  const { station } = reading;
  const isRed = reading.riskLevel === 'rojo';
  const defaultSeveridad: IncidentSeverity = isRed
    ? 'critica'
    : reading.riskLevel === 'amarillo'
      ? 'alta'
      : 'media';

  const isRoadThreat =
    station.perfilRiesgo === 'sierra_deslizamiento' ||
    station.perfilRiesgo === 'occidente_vial' ||
    reading.windGustsKmh > 45;
  const defaultTipo: IncidentType = isRoadThreat ? 'obstruccion_vial' : 'falla_servicio_critico';

  const statusTag =
    reading.riskLevel === 'rojo'
      ? 'ALERTA ROJA HIDROMETEOROLÓGICA'
      : reading.riskLevel === 'amarillo'
        ? 'DESPLIEGUE PREVENTIVO METEOROLÓGICO'
        : 'INSPECCIÓN PREVENTIVA PC/BOMBEROS';

  const defaultTitulo = `${statusTag}: ${station.nombre} (${reading.precipitationMm} mm/h · Ráf. ${reading.windGustsKmh} km/h)`.slice(
    0,
    140
  );

  const defaultDescripcion = [
    `Monitoreo Hidrometeorológico Open-Meteo — Subregión: ${station.subregion} (${station.municipio}).`,
    `Lectura actual: ${reading.temperatureC}°C, ${reading.weatherLabel}, precipitación ${reading.precipitationMm} mm/h (pico próx. 6h: ${reading.peakNext6hMm} mm/h), ráfagas de viento ${reading.windGustsKmh} km/h.`,
    `Evaluación de riesgo: ${reading.riskReason}`,
    `Unidad asignada: ${nearestUnit.nombre} (${nearestUnit.distanceKm} km · ${nearestUnit.frecuenciaRadio}).`,
    `Acción recomendada: ${reading.recommendedAction}`,
  ]
    .join(' ')
    .slice(0, 950);

  return {
    coords: { lat: station.lat, lng: station.lng },
    defaultTipo,
    defaultSeveridad,
    defaultOrganismo: nearestUnit.organismo,
    defaultTitulo,
    defaultDescripcion,
    defaultMunicipio: station.municipio,
    defaultSector: `${station.nombre} — ${station.subregion}`,
  };
}

export type RiskFacilityCategory = 'refugio_temporal' | 'centro_acopio' | 'zona_vulnerable';
export type RiskFacilityStatus = 'habilitado' | 'alerta_preventiva' | 'saturado';

export interface FalconRiskFacility {
  id: string;
  nombre: string;
  categoria: RiskFacilityCategory;
  municipio: string;
  subregion: string;
  sector: string;
  capacidad: string;
  estatus: RiskFacilityStatus;
  organismoResponsable: 'PROTECCION_CIVIL' | 'BOMBEROS';
  contacto: string;
  observaciones: string;
  lat: number;
  lng: number;
}

export const RISK_FACILITY_CATEGORY_LABELS: Record<RiskFacilityCategory, string> = {
  refugio_temporal: 'Refugio Temporal',
  centro_acopio: 'Centro de Acopio',
  zona_vulnerable: 'Zona Vulnerable',
};

export const RISK_FACILITY_STATUS_STYLES: Record<
  RiskFacilityStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  habilitado: {
    label: 'Habilitado / Listo',
    dotClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
  },
  alerta_preventiva: {
    label: 'Vigilancia Activa',
    dotClass: 'bg-amber-400',
    textClass: 'text-amber-300',
  },
  saturado: {
    label: 'Capacidad Crítica',
    dotClass: 'bg-red-400',
    textClass: 'text-red-300',
  },
};

export const FALCON_RISK_FACILITIES: FalconRiskFacility[] = [
  {
    id: 'rf_ref_coro_fenelon',
    nombre: 'Gimnasio Cubierto Fenelón Díaz (Refugio Central)',
    categoria: 'refugio_temporal',
    municipio: 'Miranda',
    subregion: 'Centro (Miranda / Colina / Zamora)',
    sector: 'Av. Independencia, Coro',
    capacidad: '350 personas · 85 familias',
    estatus: 'habilitado',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'ZOEDAN PC Coro · 0268-2528114',
    observaciones: 'Planta eléctrica auxiliar, agua potable y punto médico de triaje PC.',
    lat: 11.4045,
    lng: -69.6712,
  },
  {
    id: 'rf_ref_punto_fijo',
    nombre: 'Domo Polideportivo Punto Fijo',
    categoria: 'refugio_temporal',
    municipio: 'Carirubana',
    subregion: 'Paraguaná',
    sector: 'Av. Jacinto Lara, Punto Fijo',
    capacidad: '280 personas · 70 familias',
    estatus: 'habilitado',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'PC Carirubana · 0269-2474811',
    observaciones: 'Resguardo ante vendavales, marejadas y contingencias industriales.',
    lat: 11.6948,
    lng: -70.1935,
  },
  {
    id: 'rf_ref_tucacas',
    nombre: 'U.E. Bolivariana Silva (Refugio Costa Oriental)',
    categoria: 'refugio_temporal',
    municipio: 'Silva',
    subregion: 'Costa Oriental',
    sector: 'Sector Centro, Tucacas',
    capacidad: '190 personas · 45 familias',
    estatus: 'habilitado',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'PC Silva / Bomberos Tucacas · 0259-8122411',
    observaciones: 'Cota elevada fuera de zona anegadiza del río Aroa.',
    lat: 10.7931,
    lng: -68.3274,
  },
  {
    id: 'rf_ref_churuguara',
    nombre: 'Centro Cívico Sierra de San Luis',
    categoria: 'refugio_temporal',
    municipio: 'Federación',
    subregion: 'Sierra de Falcón',
    sector: 'Churuguara Centro',
    capacidad: '140 personas · 35 familias',
    estatus: 'habilitado',
    organismoResponsable: 'BOMBEROS',
    contacto: 'Bomberos Federación · 0268-9211411',
    observaciones: 'Albergue preventivo ante deslizamientos y cortes en Troncal 004.',
    lat: 10.8165,
    lng: -69.5382,
  },
  {
    id: 'rf_aco_coro',
    nombre: 'Centro de Acopio Estadal ZOEDAN — Coro',
    categoria: 'centro_acopio',
    municipio: 'Miranda',
    subregion: 'Centro (Miranda / Colina / Zamora)',
    sector: 'Zona Industrial Sabana Larga, Coro',
    capacidad: '45 toneladas insumos / agua / colchonetas',
    estatus: 'habilitado',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'Logística ZOEDAN · 0268-2528114',
    observaciones: 'Stock de kits de higiene, agua potable, motobombas y carpas.',
    lat: 11.3912,
    lng: -69.6541,
  },
  {
    id: 'rf_aco_paraguana',
    nombre: 'Centro de Acopio Paraguaná — Estación Bomberos Carirubana',
    categoria: 'centro_acopio',
    municipio: 'Carirubana',
    subregion: 'Paraguaná',
    sector: 'Comunidad Cardón / Punto Fijo',
    capacidad: '24 toneladas insumos y equipos rescate',
    estatus: 'habilitado',
    organismoResponsable: 'BOMBEROS',
    contacto: 'Bomberos Carirubana · 0269-2481911',
    observaciones: 'Equipamiento de rescate vehicular, espumas AFFF e insumos médicos.',
    lat: 11.6584,
    lng: -70.2128,
  },
  {
    id: 'rf_aco_dabajuro',
    nombre: 'Centro de Acopio Occidente — Dabajuro',
    categoria: 'centro_acopio',
    municipio: 'Dabajuro',
    subregion: 'Eje Occidente',
    sector: 'Troncal 003, Entrada Dabajuro',
    capacidad: '18 toneladas insumos de emergencia',
    estatus: 'habilitado',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'PC Occidente · 0268-8911211',
    observaciones: 'Reserva estratégica para crecientes del río Mitare y eje Troncal 003.',
    lat: 11.0246,
    lng: -70.6775,
  },
  {
    id: 'rf_vul_boca_aroa',
    nombre: 'Desembocadura Río Aroa / Boca de Aroa',
    categoria: 'zona_vulnerable',
    municipio: 'Silva',
    subregion: 'Costa Oriental',
    sector: 'Eje Morón-Tucacas (Km 18)',
    capacidad: '380 viviendas en cota baja de inundación',
    estatus: 'alerta_preventiva',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'Puesto Avanzado PC Boca de Aroa',
    observaciones: 'Monitoreo permanente de cota de crecida y obstrucción de drenajes costeros.',
    lat: 10.6904,
    lng: -68.2942,
  },
  {
    id: 'rf_vul_sierra_curimagua',
    nombre: 'Taludes Carretera Coro–Churuguara (Curimagua / La Negrita)',
    categoria: 'zona_vulnerable',
    municipio: 'Petit',
    subregion: 'Sierra de Falcón',
    sector: 'Troncal 004, tramo Curimagua–Cabure',
    capacidad: 'Corredor crítico de deslizamientos de masa',
    estatus: 'alerta_preventiva',
    organismoResponsable: 'BOMBEROS',
    contacto: 'Estación Bomberos Sierra · Canal VHF 154.350',
    observaciones: 'Saturación de suelos en temporada de lluvias; requiere evaluación tras >15 mm/h.',
    lat: 11.1682,
    lng: -69.5914,
  },
  {
    id: 'rf_vul_quebrada_coro',
    nombre: 'Cauce Quebrada La Candelaria / Pantano Abajo',
    categoria: 'zona_vulnerable',
    municipio: 'Miranda',
    subregion: 'Centro (Miranda / Colina / Zamora)',
    sector: 'Coro Sur / Pantano Abajo',
    capacidad: '210 familias en área de anegamiento rápido',
    estatus: 'alerta_preventiva',
    organismoResponsable: 'PROTECCION_CIVIL',
    contacto: 'ZOEDAN Miranda · 0268-2528114',
    observaciones: 'Drenaje pluvial urbano; vigilancia con lluvia intensa >20 mm/h.',
    lat: 11.3965,
    lng: -69.6854,
  },
];

