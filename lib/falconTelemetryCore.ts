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
  windDirectionDeg: number;
  windCompass: string;
  cloudCoverPct: number;
  weatherCode: number;
  weatherLabel: string;
  tempMaxC: number | null;
  tempMinC: number | null;
  rainProbMaxPct: number | null;
  fireRiskScore: number;
  fireRiskLevel: FireRiskLevel;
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

export interface FalconTelemetryPayload {
  weather: WeatherAxisStation[];
  weatherTimeline: WeatherForecastFrame[];
  satelliteFrames: SatelliteRadarFrame[];
  radarFrames: SatelliteRadarFrame[];
  fireRiskZones: FireRiskZone[];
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

const WEATHER_STATIONS: ReadonlyArray<{
  id: string;
  eje: string;
  city: string;
  municipio: string;
  lat: number;
  lng: number;
  isPrimaryAxis: boolean;
}> = [
  { id: 'central', eje: 'Eje Central', city: 'Santa Ana de Coro', municipio: 'Miranda', lat: 11.4045, lng: -69.6734, isPrimaryAxis: true },
  { id: 'peninsula', eje: 'Eje Península', city: 'Punto Fijo · CRP', municipio: 'Carirubana', lat: 11.6919, lng: -70.1995, isPrimaryAxis: true },
  { id: 'oriental', eje: 'Eje Oriental', city: 'Tucacas · Morrocoy', municipio: 'Silva', lat: 10.7908, lng: -68.3256, isPrimaryAxis: true },
  { id: 'occidental', eje: 'Eje Occidental', city: 'Dabajuro', municipio: 'Dabajuro', lat: 11.0233, lng: -70.6789, isPrimaryAxis: true },
  { id: 'sierra', eje: 'Eje La Sierra', city: 'Churuguara', municipio: 'Federación', lat: 10.8167, lng: -69.5381, isPrimaryAxis: true },
  // Spatial coverage nodes for smooth Falcón precipitation, wind & wildfire interpolation
  { id: 'adicora', eje: 'Eje Península', city: 'Adícora · Pueblo Nuevo', municipio: 'Falcón', lat: 11.9436, lng: -69.8056, isPrimaryAxis: false },
  { id: 'mauroa', eje: 'Eje Occidental', city: 'Mene de Mauroa', municipio: 'Mauroa', lat: 10.7289, lng: -71.0319, isPrimaryAxis: false },
  { id: 'san_luis', eje: 'Eje La Sierra', city: 'San Luis · Cabure', municipio: 'Bolívar', lat: 11.1167, lng: -69.6983, isPrimaryAxis: false },
  { id: 'cumarebo', eje: 'Eje Central', city: 'Puerto Cumarebo', municipio: 'Zamora', lat: 11.4889, lng: -69.3514, isPrimaryAxis: false },
  { id: 'piritu', eje: 'Eje Oriental', city: 'Píritu · Tocópero', municipio: 'Píritu', lat: 11.3711, lng: -69.1322, isPrimaryAxis: false },
  { id: 'mirimire', eje: 'Eje Oriental', city: 'Mirimire · Jacura', municipio: 'San Francisco', lat: 11.1583, lng: -68.7269, isPrimaryAxis: false },
  { id: 'chichiriviche', eje: 'Eje Oriental', city: 'Chichiriviche · Cuare', municipio: 'Monseñor Iturriza', lat: 10.9317, lng: -68.2739, isPrimaryAxis: false },
  { id: 'pedregal', eje: 'Eje Occidental', city: 'Pedregal · Urumaco', municipio: 'Democracia', lat: 11.0189, lng: -70.1194, isPrimaryAxis: false },
  { id: 'yaracal', eje: 'Eje Oriental', city: 'Yaracal · San Juan de los Cayos', municipio: 'Cacique Manaure', lat: 10.9736, lng: -68.5892, isPrimaryAxis: false },
];

const FIRE_RISK_ZONE_SPECS: ReadonlyArray<{
  id: string;
  name: string;
  shortName: string;
  municipio: string;
  eje: string;
  biome: string;
  lat: number;
  lng: number;
  radiusKm: number;
  stationId: string;
  fuelBonus: number;
}> = [
  {
    id: 'sierra_san_luis',
    name: 'Parque Nacional Sierra de San Luis',
    shortName: 'Sierra de San Luis',
    municipio: 'Bolívar / Petit / Miranda',
    eje: 'Eje La Sierra',
    biome: 'Bosque montano y sabanas de piedemonte',
    lat: 11.155,
    lng: -69.695,
    radiusKm: 18,
    stationId: 'san_luis',
    fuelBonus: 8,
  },
  {
    id: 'paraguana_arida',
    name: 'Península de Paraguaná · Corredor Xerófilo y CRP',
    shortName: 'Paraguaná / CRP',
    municipio: 'Carirubana / Los Taques',
    eje: 'Eje Península',
    biome: 'Matorral espinoso seco y zona perimetral industrial',
    lat: 11.735,
    lng: -70.125,
    radiusKm: 19,
    stationId: 'peninsula',
    fuelBonus: 12,
  },
  {
    id: 'cerro_santa_ana',
    name: 'Monumento Natural Cerro Santa Ana',
    shortName: 'Cerro Santa Ana',
    municipio: 'Falcón / Carirubana',
    eje: 'Eje Península',
    biome: 'Vegetación xerófila y bosque seco premontano',
    lat: 11.815,
    lng: -69.948,
    radiusKm: 13,
    stationId: 'adicora',
    fuelBonus: 10,
  },
  {
    id: 'medanos_coro',
    name: 'Corredor Xerófilo de Coro · La Vela',
    shortName: 'Coro / El Isiro',
    municipio: 'Miranda / Colina',
    eje: 'Eje Central',
    biome: 'Cardonal-espinal y vegetación seca periurbana',
    lat: 11.385,
    lng: -69.64,
    radiusKm: 16,
    stationId: 'central',
    fuelBonus: 11,
  },
  {
    id: 'morrocoy_cuare',
    name: 'Parque Nacional Morrocoy y Refugio de Cuare',
    shortName: 'Morrocoy / Cuare',
    municipio: 'Silva / Monseñor Iturriza',
    eje: 'Eje Oriental',
    biome: 'Bosque seco costero, sabana y borde de manglar',
    lat: 10.875,
    lng: -68.315,
    radiusKm: 16,
    stationId: 'chichiriviche',
    fuelBonus: 7,
  },
  {
    id: 'churuguara_sur',
    name: 'Sierra de Churuguara y Piedemonte Sur',
    shortName: 'Sierra Churuguara',
    municipio: 'Federación / Unión',
    eje: 'Eje La Sierra',
    biome: 'Bosque tropófilo y zonas agrícolas de quema',
    lat: 10.815,
    lng: -69.51,
    radiusKm: 20,
    stationId: 'sierra',
    fuelBonus: 8,
  },
  {
    id: 'llanuras_occidente',
    name: 'Llanuras Semiáridas de Dabajuro y Mauroa',
    shortName: 'Eje Occidental Seco',
    municipio: 'Dabajuro / Buchivacoa / Mauroa',
    eje: 'Eje Occidental',
    biome: 'Sabana seca, pastizales y matorral semiárido',
    lat: 10.94,
    lng: -70.79,
    radiusKm: 24,
    stationId: 'occidental',
    fuelBonus: 12,
  },
  {
    id: 'pedregal_urumaco',
    name: 'Serranía de Pedregal y Urumaco',
    shortName: 'Pedregal / Urumaco',
    municipio: 'Democracia / Urumaco',
    eje: 'Eje Occidental',
    biome: 'Matorral árido y colinas secas con alta insolación',
    lat: 11.05,
    lng: -70.16,
    radiusKm: 18,
    stationId: 'pedregal',
    fuelBonus: 11,
  },
  {
    id: 'cuenca_tocuyo',
    name: 'Cuenca del Río Tocuyo · Yaracal y Mirimire',
    shortName: 'Cuenca Río Tocuyo',
    municipio: 'Acosta / Jacura / Cacique Manaure',
    eje: 'Eje Oriental',
    biome: 'Bosque seco tropical y corredores agropecuarios',
    lat: 11.06,
    lng: -68.67,
    radiusKm: 19,
    stationId: 'mirimire',
    fuelBonus: 8,
  },
  {
    id: 'cumarebo_piritu',
    name: 'Colinas Costeras Cumarebo · Píritu',
    shortName: 'Cumarebo / Píritu',
    municipio: 'Zamora / Píritu / Tocópero',
    eje: 'Eje Central',
    biome: 'Matorral costero y bosque deciduo',
    lat: 11.425,
    lng: -69.255,
    radiusKm: 15,
    stationId: 'cumarebo',
    fuelBonus: 9,
  },
];

function computeFireRiskScore(params: {
  temperatureC: number;
  humidityPct: number;
  windGustsKmh: number;
  vpdKpa: number;
  rain24hMm: number;
  fuelBonus?: number;
}): { score: number; level: FireRiskLevel } {
  const tempPts = Math.max(0, Math.min(25, ((params.temperatureC - 22) / 18) * 25));
  const dryPts = Math.max(0, Math.min(30, ((88 - params.humidityPct) / 58) * 30));
  const windPts = Math.max(0, Math.min(20, ((params.windGustsKmh - 8) / 47) * 20));
  const vpdPts = Math.max(0, Math.min(15, (params.vpdKpa / 3.2) * 15));
  const fuelPts = Math.max(0, Math.min(12, params.fuelBonus ?? 8));
  // Active or accumulated rain significantly dampens vegetation ignition risk
  const rainDamping = Math.min(38, params.rain24hMm * 4.5);

  const score = Math.round(
    Math.max(5, Math.min(100, tempPts + dryPts + windPts + vpdPts + fuelPts - rainDamping))
  );
  const level: FireRiskLevel =
    score >= 75 ? 'EXTREMO' : score >= 55 ? 'ALTO' : score >= 35 ? 'MODERADO' : 'BAJO';
  return { score, level };
}

function buildFireAdvisory(level: FireRiskLevel, tempC: number, humidityPct: number, gustsKmh: number): string {
  if (level === 'EXTREMO') {
    return `Riesgo extremo de propagación rápida (${tempC}°C · HR ${humidityPct}% · ráfagas ${gustsKmh} km/h). Activar alerta preventiva Bomberos/INPARQUES y prohibir quemas.`;
  }
  if (level === 'ALTO') {
    return `Alta susceptibilidad por calor, baja humedad (${humidityPct}%) y viento (${gustsKmh} km/h). Mantener vigilancia forestal y patrullaje perimetral.`;
  }
  if (level === 'MODERADO') {
    return `Susceptibilidad moderada en vegetación seca. Recomendar monitoreo en horas de mayor insolación (11:00–16:00).`;
  }
  return `Condición controlada por humedad ambiental (${humidityPct}%) o presencia de lluvias recientes.`;
}

const MARINE_STATIONS: ReadonlyArray<{
  id: string;
  zone: string;
  eje: string;
  lat: number;
  lng: number;
}> = [
  { id: 'amuay', zone: 'Amuay · Terminal CRP', eje: 'Eje Península', lat: 11.78, lng: -70.35 },
  { id: 'adicora', zone: 'Adícora · Cabo San Román', eje: 'Eje Península', lat: 12.02, lng: -69.75 },
  { id: 'lavela', zone: 'La Vela · Cumarebo', eje: 'Eje Central', lat: 11.56, lng: -69.52 },
  { id: 'tucacas', zone: 'Tucacas · Morrocoy', eje: 'Eje Oriental', lat: 10.85, lng: -68.18 },
  { id: 'chichiriviche', zone: 'Chichiriviche · Cayos', eje: 'Eje Oriental', lat: 11.15, lng: -68.25 },
];

const STRATEGIC_FACILITIES: ReadonlyArray<{
  id: string;
  name: string;
  shortName: string;
  type: 'refineria' | 'energia' | 'agua';
  municipio: string;
  eje: string;
  weatherStationId: string;
  lat: number;
  lng: number;
  keywords: RegExp;
}> = [
  {
    id: 'crp_amuay',
    name: 'Refinería de Amuay (CRP)',
    shortName: 'Refinería Amuay',
    type: 'refineria',
    municipio: 'Los Taques',
    eje: 'Eje Península',
    weatherStationId: 'peninsula',
    lat: 11.7456,
    lng: -70.2114,
    keywords: /\b(amuay|complejo refinador|crp|refineria de amuay|pdvsa paraguana|judibana)\b/i,
  },
  {
    id: 'crp_cardon',
    name: 'Refinería Cardón (CRP)',
    shortName: 'Refinería Cardón',
    type: 'refineria',
    municipio: 'Carirubana',
    eje: 'Eje Península',
    weatherStationId: 'peninsula',
    lat: 11.6289,
    lng: -70.2194,
    keywords: /\b(cardon|punta cardon|refineria cardon|complejo refinador|crp|pdvsa paraguana|gasolina paraguana)\b/i,
  },
  {
    id: 'termo_josefa_camejo',
    name: 'Sistema Eléctrico · Planta Josefa Camejo',
    shortName: 'Eléctrico · Corpoelec',
    type: 'energia',
    municipio: 'Los Taques / Miranda',
    eje: 'Eje Península',
    weatherStationId: 'peninsula',
    lat: 11.7715,
    lng: -70.1815,
    keywords: /\b(josefa camejo|corpoelec|apagon|cortes? electric|falla electric|sindicato electrico|subestacion)\b/i,
  },
  {
    id: 'hidrico_isiro',
    name: 'Sistema Hídrico · El Isiro / Hidrofalcón',
    shortName: 'Hídrico · Hidrofalcón',
    type: 'agua',
    municipio: 'Miranda / Colina',
    eje: 'Eje Central',
    weatherStationId: 'central',
    lat: 11.3358,
    lng: -69.6442,
    keywords: /\b(el isiro|hidrofalcon|hidroven|aduccion|tuberia|acueducto|aguas servidas|saneamiento|sin agua|estacion de bombeo)\b/i,
  },
];

function decodeWmoCodeEs(code: number): string {
  if (code === 0) return 'Despejado';
  if (code === 1) return 'Mayormente despejado';
  if (code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Neblina';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if (code === 61) return 'Lluvia leve';
  if (code === 63) return 'Lluvia moderada';
  if (code === 65) return 'Lluvia fuerte';
  if (code >= 80 && code <= 82) return code === 82 ? 'Chubascos intensos' : 'Chubascos';
  if (code >= 95) return 'Tormenta eléctrica';
  return 'Condición variable';
}

function degToCompass(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const idx = Math.round(((deg % 360) / 22.5)) % 16;
  return dirs[(idx + 16) % 16] || 'NE';
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatRelativeTimeEs(ms: number): string {
  if (!Number.isFinite(ms)) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} ${diffHr === 1 ? 'hora' : 'horas'}`;
  const diffDays = Math.floor(diffHr / 24);
  return `hace ${diffDays} ${diffDays === 1 ? 'día' : 'días'}`;
}

function decodeHtmlSimple(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SSCFalconMonitor/1.0)',
        Accept: 'application/json',
      },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5500): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SSCFalconMonitor/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

interface RawInfraRssItem {
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  timestampMs: number;
}

function parseInfraRss(xml: string, fallbackSource: string, stripDash: boolean): RawInfraRssItem[] {
  const out: RawInfraRssItem[] = [];
  const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1] || '';
    const fullTitle = decodeHtmlSimple(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
    const rawLink = decodeHtmlSimple(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '');
    const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
    const rawSource = decodeHtmlSimple(block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '');
    const rawDesc = decodeHtmlSimple(block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '');
    let headline = fullTitle;
    let sourceName = rawSource || fallbackSource;
    if (stripDash) {
      const idx = fullTitle.lastIndexOf(' - ');
      if (idx > 15) {
        headline = fullTitle.slice(0, idx).trim();
        if (!rawSource) sourceName = fullTitle.slice(idx + 3).trim() || sourceName;
      }
    }
    const ts = Date.parse(rawPubDate.trim());
    if (headline.length >= 14 && Number.isFinite(ts)) {
      out.push({
        headline: headline.slice(0, 150),
        summary: rawDesc.slice(0, 180),
        sourceName: sourceName.slice(0, 42),
        sourceUrl: sanitizeHttpUrl(rawLink),
        timestampMs: ts,
      });
    }
  }
  return out;
}

interface WeatherBundleResult {
  weather: WeatherAxisStation[];
  weatherTimeline: WeatherForecastFrame[];
  fireRiskZones: FireRiskZone[];
}

function formatCaracasHourLabel(isoLocal: string, offsetHours: number): { label: string; shortLabel: string } {
  const timePart = isoLocal.includes('T') ? isoLocal.slice(11, 16) : '';
  if (offsetHours === 0) {
    return {
      label: timePart ? `Ahora (${timePart} HLV)` : 'Ahora',
      shortLabel: 'Ahora',
    };
  }
  return {
    label: timePart ? `+${offsetHours}h (${timePart} HLV)` : `+${offsetHours}h`,
    shortLabel: `+${offsetHours}h`,
  };
}

async function fetchWeatherBundle(): Promise<WeatherBundleResult> {
  const lats = WEATHER_STATIONS.map((s) => s.lat).join(',');
  const lngs = WEATHER_STATIONS.map((s) => s.lng).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,cloud_cover,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,vapour_pressure_deficit` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,vapour_pressure_deficit` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum` +
    `&forecast_days=2&timezone=America%2FCaracas`;

  const raw = await fetchJsonWithTimeout(url, 8000);
  const arr = Array.isArray(raw) ? raw : [raw];

  const primaryStations: WeatherAxisStation[] = [];
  const stationEntryById = new Map<
    string,
    {
      current: Record<string, number>;
      currentTime: string;
      hourly: Record<string, unknown[]>;
      daily: Record<string, number[]>;
      startHourIdx: number;
      rain24hMm: number;
    }
  >();

  WEATHER_STATIONS.forEach((st, idx) => {
    const entry = (arr[idx] ?? {}) as {
      current?: Record<string, unknown>;
      hourly?: Record<string, unknown[]>;
      daily?: Record<string, number[]>;
    };
    const rawCur = entry.current ?? {};
    const cur: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawCur)) {
      if (typeof v === 'number' && Number.isFinite(v)) cur[k] = v;
    }
    const currentTime = typeof rawCur.time === 'string' ? rawCur.time : '';
    const hourly = entry.hourly ?? {};
    const daily = entry.daily ?? {};
    const hourlyTimes = Array.isArray(hourly.time) ? (hourly.time as string[]) : [];

    // Locate the hourly slot closest to current Caracas hour
    const curHourPrefix = currentTime ? currentTime.slice(0, 13) : '';
    let startHourIdx = curHourPrefix
      ? hourlyTimes.findIndex((t) => typeof t === 'string' && t.startsWith(curHourPrefix))
      : 0;
    if (startHourIdx < 0) startHourIdx = 0;

    const hourlyPrecip = Array.isArray(hourly.precipitation) ? (hourly.precipitation as number[]) : [];
    let rain24hMm = 0;
    for (let h = Math.max(0, startHourIdx - 6); h < Math.min(hourlyPrecip.length, startHourIdx + 18); h++) {
      const p = hourlyPrecip[h];
      if (typeof p === 'number' && Number.isFinite(p)) rain24hMm += p;
    }
    rain24hMm = Number(rain24hMm.toFixed(1));

    stationEntryById.set(st.id, {
      current: cur,
      currentTime,
      hourly,
      daily,
      startHourIdx,
      rain24hMm,
    });

    if (!st.isPrimaryAxis) return;

    const temp = Number.isFinite(cur.temperature_2m) ? Number(cur.temperature_2m.toFixed(1)) : 29.0;
    const apparent = Number.isFinite(cur.apparent_temperature)
      ? Number(cur.apparent_temperature.toFixed(1))
      : temp;
    const humidity = Number.isFinite(cur.relative_humidity_2m)
      ? Math.round(cur.relative_humidity_2m)
      : 65;
    const precip = Number.isFinite(cur.precipitation) ? Number(cur.precipitation.toFixed(1)) : 0;
    const wind = Number.isFinite(cur.wind_speed_10m) ? Number(cur.wind_speed_10m.toFixed(1)) : 0;
    const gusts = Number.isFinite(cur.wind_gusts_10m) ? Number(cur.wind_gusts_10m.toFixed(1)) : wind;
    const windDir = Number.isFinite(cur.wind_direction_10m) ? Math.round(cur.wind_direction_10m) : 75;
    const cloudCover = Number.isFinite(cur.cloud_cover) ? Math.round(cur.cloud_cover) : 25;
    const vpd = Number.isFinite(cur.vapour_pressure_deficit)
      ? Number(cur.vapour_pressure_deficit.toFixed(2))
      : 1.4;
    const code = Number.isFinite(cur.weather_code) ? cur.weather_code : 1;
    const tempMax = Number.isFinite(daily.temperature_2m_max?.[0])
      ? Number(daily.temperature_2m_max[0].toFixed(1))
      : null;
    const tempMin = Number.isFinite(daily.temperature_2m_min?.[0])
      ? Number(daily.temperature_2m_min[0].toFixed(1))
      : null;
    const rainProb = Number.isFinite(daily.precipitation_probability_max?.[0])
      ? Math.round(daily.precipitation_probability_max[0])
      : null;

    const fire = computeFireRiskScore({
      temperatureC: temp,
      humidityPct: humidity,
      windGustsKmh: gusts,
      vpdKpa: vpd,
      rain24hMm,
      fuelBonus: st.id === 'peninsula' || st.id === 'occidental' ? 11 : 8,
    });

    let status: 'NORMAL' | 'PRECAUCION' | 'ALERTA' = 'NORMAL';
    let alertReason: string | undefined;

    if (code >= 95 || precip >= 6 || gusts >= 55 || temp >= 38) {
      status = 'ALERTA';
      alertReason =
        code >= 95
          ? 'Tormenta eléctrica activa'
          : precip >= 6
            ? `Lluvia intensa (${precip} mm)`
            : gusts >= 55
              ? `Ráfagas fuertes (${gusts} km/h)`
              : `Calor extremo (${temp}°C)`;
    } else if (precip >= 1 || gusts >= 40 || temp >= 35 || (rainProb !== null && rainProb >= 70)) {
      status = 'PRECAUCION';
      alertReason =
        precip >= 1
          ? `Precipitación activa (${precip} mm)`
          : gusts >= 40
            ? `Viento fuerte (${gusts} km/h)`
            : temp >= 35
              ? `Alta sensación térmica (${apparent}°C)`
              : `Probabilidad de lluvia ${rainProb}%`;
    }

    primaryStations.push({
      id: st.id,
      eje: st.eje,
      city: st.city,
      municipio: st.municipio,
      lat: st.lat,
      lng: st.lng,
      temperatureC: temp,
      apparentTemperatureC: apparent,
      humidityPct: humidity,
      precipitationMm: precip,
      windSpeedKmh: wind,
      windGustsKmh: gusts,
      windDirectionDeg: windDir,
      windCompass: degToCompass(windDir),
      cloudCoverPct: cloudCover,
      weatherCode: code,
      weatherLabel: decodeWmoCodeEs(code),
      tempMaxC: tempMax,
      tempMinC: tempMin,
      rainProbMaxPct: rainProb,
      fireRiskScore: fire.score,
      fireRiskLevel: fire.level,
      status,
      alertReason,
    });
  });

  // Build 9 forecast timeline frames (Ahora through +24h every 3 hours) across all 14 Falcón grid nodes
  const OFFSETS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  const weatherTimeline: WeatherForecastFrame[] = OFFSETS.map((offsetHours) => {
    let frameIso = '';
    const nodes: WeatherGridNode[] = WEATHER_STATIONS.map((st) => {
      const info = stationEntryById.get(st.id);
      const hourly = info?.hourly ?? {};
      const times = Array.isArray(hourly.time) ? (hourly.time as string[]) : [];
      const slotIdx = Math.min(
        Math.max(0, (info?.startHourIdx ?? 0) + offsetHours),
        Math.max(0, times.length - 1)
      );
      if (!frameIso && typeof times[slotIdx] === 'string') {
        frameIso = times[slotIdx];
      }

      const pickNum = (arrKey: string, fallback: number): number => {
        const list = hourly[arrKey];
        const v = Array.isArray(list) ? list[slotIdx] : undefined;
        return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
      };

      const cur = info?.current ?? {};
      const useCur = offsetHours === 0;
      const precipitationMm = Number(
        (useCur && Number.isFinite(cur.precipitation)
          ? cur.precipitation
          : pickNum('precipitation', 0)
        ).toFixed(2)
      );
      const rainProbPct = Math.round(pickNum('precipitation_probability', precipitationMm > 0.2 ? 65 : 15));
      const cloudCoverPct = Math.round(
        useCur && Number.isFinite(cur.cloud_cover) ? cur.cloud_cover : pickNum('cloud_cover', 30)
      );
      const windSpeedKmh = Number(
        (useCur && Number.isFinite(cur.wind_speed_10m)
          ? cur.wind_speed_10m
          : pickNum('wind_speed_10m', 18)
        ).toFixed(1)
      );
      const windGustsKmh = Number(
        (useCur && Number.isFinite(cur.wind_gusts_10m)
          ? cur.wind_gusts_10m
          : pickNum('wind_gusts_10m', windSpeedKmh + 8)
        ).toFixed(1)
      );
      const windDirectionDeg = Math.round(
        useCur && Number.isFinite(cur.wind_direction_10m)
          ? cur.wind_direction_10m
          : pickNum('wind_direction_10m', 72)
      );
      const temperatureC = Number(
        (useCur && Number.isFinite(cur.temperature_2m)
          ? cur.temperature_2m
          : pickNum('temperature_2m', 29)
        ).toFixed(1)
      );
      const humidityPct = Math.round(
        useCur && Number.isFinite(cur.relative_humidity_2m)
          ? cur.relative_humidity_2m
          : pickNum('relative_humidity_2m', 64)
      );
      const vpdKpa = Number(
        (useCur && Number.isFinite(cur.vapour_pressure_deficit)
          ? cur.vapour_pressure_deficit
          : pickNum('vapour_pressure_deficit', 1.4)
        ).toFixed(2)
      );

      const fire = computeFireRiskScore({
        temperatureC,
        humidityPct,
        windGustsKmh,
        vpdKpa,
        rain24hMm: Math.max(precipitationMm * 2, (info?.rain24hMm ?? 0) * (offsetHours === 0 ? 1 : 0.65)),
        fuelBonus: st.eje === 'Eje Península' || st.eje === 'Eje Occidental' ? 11 : 8,
      });

      return {
        id: st.id,
        label: st.city,
        municipio: st.municipio,
        eje: st.eje,
        lat: st.lat,
        lng: st.lng,
        precipitationMm,
        rainProbPct,
        cloudCoverPct,
        windSpeedKmh,
        windGustsKmh,
        windDirectionDeg,
        temperatureC,
        humidityPct,
        vpdKpa,
        fireRiskScore: fire.score,
        fireRiskLevel: fire.level,
      };
    });

    const { label, shortLabel } = formatCaracasHourLabel(frameIso, offsetHours);
    const maxRainMm = nodes.length > 0 ? Math.max(...nodes.map((n) => n.precipitationMm)) : 0;
    const maxRainProbPct = nodes.length > 0 ? Math.max(...nodes.map((n) => n.rainProbPct)) : 0;
    const maxWindKmh = nodes.length > 0 ? Math.max(...nodes.map((n) => n.windSpeedKmh)) : 0;
    const maxGustsKmh = nodes.length > 0 ? Math.max(...nodes.map((n) => n.windGustsKmh)) : 0;
    const avgCloudCoverPct =
      nodes.length > 0
        ? Math.round(nodes.reduce((sum, n) => sum + n.cloudCoverPct, 0) / nodes.length)
        : 0;
    const maxFireRiskScore = nodes.length > 0 ? Math.max(...nodes.map((n) => n.fireRiskScore)) : 0;

    return {
      offsetHours,
      timestampIso: frameIso || new Date(Date.now() + offsetHours * 3600_000).toISOString(),
      label,
      shortLabel,
      maxRainMm: Number(maxRainMm.toFixed(1)),
      maxRainProbPct,
      maxWindKmh: Number(maxWindKmh.toFixed(1)),
      maxGustsKmh: Number(maxGustsKmh.toFixed(1)),
      avgCloudCoverPct,
      maxFireRiskScore,
      nodes,
    };
  });

  // Compute live & forecast wildfire susceptibility for 10 ecological/operational zones in Falcón
  const fireRiskZones: FireRiskZone[] = FIRE_RISK_ZONE_SPECS.map((spec) => {
    const info = stationEntryById.get(spec.stationId) ?? stationEntryById.get('central');
    const curNode =
      weatherTimeline[0]?.nodes.find((n) => n.id === spec.stationId) ?? weatherTimeline[0]?.nodes[0];

    const temperatureC = curNode?.temperatureC ?? 30;
    const humidityPct = curNode?.humidityPct ?? 60;
    const windGustsKmh = curNode?.windGustsKmh ?? 24;
    const vpdKpa = curNode?.vpdKpa ?? 1.5;
    const rain24hMm = info?.rain24hMm ?? 0;

    const currentFire = computeFireRiskScore({
      temperatureC,
      humidityPct,
      windGustsKmh,
      vpdKpa,
      rain24hMm,
      fuelBonus: spec.fuelBonus,
    });

    const hourlyScores = weatherTimeline.map((frame, fIdx) => {
      const node = frame.nodes.find((n) => n.id === spec.stationId) ?? frame.nodes[0];
      if (!node) return currentFire.score;
      return computeFireRiskScore({
        temperatureC: node.temperatureC,
        humidityPct: node.humidityPct,
        windGustsKmh: node.windGustsKmh,
        vpdKpa: node.vpdKpa,
        rain24hMm: fIdx === 0 ? rain24hMm : Math.max(node.precipitationMm * 2.5, rain24hMm * 0.5),
        fuelBonus: spec.fuelBonus,
      }).score;
    });

    return {
      id: spec.id,
      name: spec.name,
      shortName: spec.shortName,
      municipio: spec.municipio,
      eje: spec.eje,
      biome: spec.biome,
      lat: spec.lat,
      lng: spec.lng,
      radiusKm: spec.radiusKm,
      score: currentFire.score,
      level: currentFire.level,
      temperatureC,
      humidityPct,
      windGustsKmh,
      vpdKpa,
      rain24hMm,
      advisory: buildFireAdvisory(currentFire.level, temperatureC, humidityPct, windGustsKmh),
      hourlyScores,
    };
  }).sort((a, b) => b.score - a.score);

  return {
    weather: primaryStations,
    weatherTimeline,
    fireRiskZones,
  };
}

async function fetchRainViewerFrames(): Promise<{
  satelliteFrames: SatelliteRadarFrame[];
  radarFrames: SatelliteRadarFrame[];
}> {
  const raw = (await fetchJsonWithTimeout(
    'https://api.rainviewer.com/public/weather-maps.json',
    4500
  )) as {
    satellite?: { infrared?: Array<{ time?: number }> };
    radar?: { past?: Array<{ time?: number }>; nowcast?: Array<{ time?: number }> };
  };

  const formatTimeEs = (sec: number): string => {
    try {
      return new Date(sec * 1000).toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Caracas',
      });
    } catch {
      return new Date(sec * 1000).toISOString().slice(11, 16);
    }
  };

  const irRaw = Array.isArray(raw?.satellite?.infrared) ? raw.satellite!.infrared! : [];
  const satelliteFrames: SatelliteRadarFrame[] = irRaw
    .map((f) => (typeof f?.time === 'number' && Number.isFinite(f.time) ? Math.floor(f.time) : 0))
    .filter((t) => /^\d{10}$/.test(String(t)))
    .slice(-6)
    .map((timeSec) => ({
      ts: String(timeSec),
      timeSec,
      label: `Satélite IR · ${formatTimeEs(timeSec)} HLV`,
      type: 'satellite_ir' as const,
    }));

  const radarPast = Array.isArray(raw?.radar?.past) ? raw.radar!.past! : [];
  const radarNowcast = Array.isArray(raw?.radar?.nowcast) ? raw.radar!.nowcast! : [];
  const radarFrames: SatelliteRadarFrame[] = [...radarPast.slice(-4), ...radarNowcast.slice(0, 2)]
    .map((f) => (typeof f?.time === 'number' && Number.isFinite(f.time) ? Math.floor(f.time) : 0))
    .filter((t) => /^\d{10}$/.test(String(t)))
    .map((timeSec) => ({
      ts: String(timeSec),
      timeSec,
      label: `Radar · ${formatTimeEs(timeSec)} HLV`,
      type: 'radar' as const,
    }));

  return { satelliteFrames, radarFrames };
}

async function fetchMarineStations(): Promise<MarineCoastStation[]> {
  const lats = MARINE_STATIONS.map((s) => s.lat).join(',');
  const lngs = MARINE_STATIONS.map((s) => s.lng).join(',');
  const url =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${lngs}` +
    `&current=wave_height,wave_period,wave_direction,swell_wave_height,sea_surface_temperature` +
    `&daily=wave_height_max&forecast_days=1&timezone=America%2FCaracas`;

  const raw = await fetchJsonWithTimeout(url, 6500);
  const arr = Array.isArray(raw) ? raw : [raw];

  return MARINE_STATIONS.map((st, idx) => {
    const entry = (arr[idx] ?? {}) as {
      current?: Record<string, number>;
      daily?: Record<string, number[]>;
    };
    const cur = entry.current ?? {};
    const daily = entry.daily ?? {};
    const wave = Number.isFinite(cur.wave_height) ? Number(cur.wave_height.toFixed(2)) : 0.8;
    const period = Number.isFinite(cur.wave_period) ? Number(cur.wave_period.toFixed(1)) : 5.0;
    const dir = Number.isFinite(cur.wave_direction) ? Math.round(cur.wave_direction) : 70;
    const swell = Number.isFinite(cur.swell_wave_height)
      ? Number(cur.swell_wave_height.toFixed(2))
      : 0.4;
    const seaTemp = Number.isFinite(cur.sea_surface_temperature)
      ? Number(cur.sea_surface_temperature.toFixed(1))
      : null;
    const waveMax = Number.isFinite(daily.wave_height_max?.[0])
      ? Number(daily.wave_height_max[0].toFixed(2))
      : null;

    let status: 'APTO ZARPE' | 'PRECAUCION' | 'ALERTA MARITIMA' = 'APTO ZARPE';
    let advisory = 'Mar leve · navegación costera estable';
    if (wave >= 2.2 || (waveMax !== null && waveMax >= 2.6)) {
      status = 'ALERTA MARITIMA';
      advisory = 'Mar gruesa · precaución extrema embarcaciones menores';
    } else if (wave >= 1.35 || (waveMax !== null && waveMax >= 1.8)) {
      status = 'PRECAUCION';
      advisory = 'Oleaje moderado · monitorear zarpes artesanales';
    }

    return {
      id: st.id,
      zone: st.zone,
      eje: st.eje,
      lat: st.lat,
      lng: st.lng,
      waveHeightM: wave,
      waveMaxM: waveMax,
      wavePeriodS: period,
      waveDirectionDeg: dir,
      waveCompass: degToCompass(dir),
      swellHeightM: swell,
      seaTempC: seaTemp,
      status,
      advisory,
    };
  });
}

async function fetchEarthquakes(): Promise<SeismicEventItem[]> {
  const startIso = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  // Bounding box: Estado Falcón + Golfo de Venezuela + Mar Caribe Sur + estados limítrofes (Lara, Zulia, Yaracuy, Carabobo)
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${startIso}&minlatitude=9.2&maxlatitude=13.5&minlongitude=-72.5&maxlongitude=-66.5` +
    `&minmagnitude=2.0&orderby=time&limit=15`;

  const raw = (await fetchJsonWithTimeout(url, 6500)) as {
    features?: Array<{
      id?: string;
      properties?: { mag?: number; place?: string; time?: number; url?: string };
      geometry?: { coordinates?: [number, number, number] };
    }>;
  };

  const features = Array.isArray(raw?.features) ? raw.features : [];
  const results: SeismicEventItem[] = [];

  for (const f of features) {
    const coords = f.geometry?.coordinates;
    if (!coords || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) continue;
    const lng = Number(coords[0].toFixed(4));
    const lat = Number(coords[1].toFixed(4));
    const depthKm = Number.isFinite(coords[2]) ? Number(coords[2].toFixed(1)) : 10;
    const mag = Number.isFinite(f.properties?.mag) ? Number((f.properties!.mag!).toFixed(1)) : 2.0;
    const ts = Number.isFinite(f.properties?.time) ? f.properties!.time! : Date.now();
    const distCoro = haversineKm(11.4045, -69.6734, lat, lng);
    const inFalconDirect = lat >= 10.35 && lat <= 12.25 && lng >= -71.35 && lng <= -68.15;

    const severity: 'critica' | 'alta' | 'media' | 'baja' =
      mag >= 5.0 || (mag >= 4.2 && inFalconDirect)
        ? 'critica'
        : mag >= 4.0 || (mag >= 3.3 && inFalconDirect)
          ? 'alta'
          : mag >= 3.0
            ? 'media'
            : 'baja';

    results.push({
      id: f.id || `quake_${ts}`,
      magnitude: mag,
      depthKm,
      place: (f.properties?.place || 'Zona Falcón / Caribe Sur').slice(0, 90),
      lat,
      lng,
      timestampMs: ts,
      relativeTime: formatRelativeTimeEs(ts),
      distanceCoroKm: distCoro,
      inFalconDirect,
      severity,
      detailUrl: sanitizeHttpUrl(f.properties?.url),
    });
  }

  return results.sort((a, b) => b.timestampMs - a.timestampMs);
}

async function fetchStrategicInfraReports(): Promise<RawInfraRssItem[]> {
  const cutoffMs = Date.now() - 7 * 86400_000;
  const infraQuery =
    '("Refinería Amuay" OR "Refinería Cardón" OR "Complejo Refinador Paraguaná" OR "PDVSA Paraguaná" OR "Josefa Camejo" OR "Hidrofalcón" OR "Corpoelec Falcón" OR "El Isiro") when:7d';
  const feeds: Array<{ url: string; source: string; stripDash: boolean }> = [
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(infraQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`,
      source: 'OSINT Infraestructura Falcón',
      stripDash: true,
    },
    { url: 'https://notifalcon.com/feed/', source: 'NotiFalcón', stripDash: false },
    { url: 'https://nuevodia.com.ve/feed/', source: 'Nuevo Día', stripDash: false },
    { url: 'https://cactus24.com.ve/feed/', source: 'Cactus24', stripDash: false },
    { url: 'https://lamananadigital.com/feed/', source: 'La Mañana Digital', stripDash: false },
  ];

  const settled = await Promise.allSettled(
    feeds.map((f) =>
      fetchTextWithTimeout(f.url, 5000).then((xml) => parseInfraRss(xml, f.source, f.stripDash))
    )
  );

  const all: RawInfraRssItem[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled') all.push(...res.value);
  }

  const seen = new Set<string>();
  return all
    .filter((it) => it.timestampMs >= cutoffMs)
    .filter((it) => {
      const k = it.headline.toLowerCase().slice(0, 48);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => b.timestampMs - a.timestampMs);
}

interface TelemetryCacheEntry {
  payload: FalconTelemetryPayload;
  expiresAt: number;
}
let telemetryCache: TelemetryCacheEntry | null = null;

export async function getFalconTelemetryPayload(
  body: Record<string, unknown> = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const forceRefresh = body?.forceRefresh === true;
  if (!forceRefresh && telemetryCache && telemetryCache.expiresAt > Date.now()) {
    return { status: 200, body: telemetryCache.payload as unknown as Record<string, unknown> };
  }

  try {
    const [weatherRes, marineRes, quakesRes, infraRes, rainViewerRes] = await Promise.allSettled([
      fetchWeatherBundle(),
      fetchMarineStations(),
      fetchEarthquakes(),
      fetchStrategicInfraReports(),
      fetchRainViewerFrames(),
    ]);

    const weather =
      weatherRes.status === 'fulfilled'
        ? weatherRes.value.weather
        : (telemetryCache?.payload.weather ?? []);
    const weatherTimeline =
      weatherRes.status === 'fulfilled'
        ? weatherRes.value.weatherTimeline
        : (telemetryCache?.payload.weatherTimeline ?? []);
    const fireRiskZones =
      weatherRes.status === 'fulfilled'
        ? weatherRes.value.fireRiskZones
        : (telemetryCache?.payload.fireRiskZones ?? []);
    const satelliteFrames =
      rainViewerRes.status === 'fulfilled'
        ? rainViewerRes.value.satelliteFrames
        : (telemetryCache?.payload.satelliteFrames ?? []);
    const radarFrames =
      rainViewerRes.status === 'fulfilled'
        ? rainViewerRes.value.radarFrames
        : (telemetryCache?.payload.radarFrames ?? []);
    const marine =
      marineRes.status === 'fulfilled'
        ? marineRes.value
        : (telemetryCache?.payload.marine ?? []);
    const earthquakes =
      quakesRes.status === 'fulfilled'
        ? quakesRes.value
        : (telemetryCache?.payload.earthquakes ?? []);
    const infraRss = infraRes.status === 'fulfilled' ? infraRes.value : [];

    const nowMs = Date.now();
    const quakes7d = earthquakes.filter((q) => nowMs - q.timestampMs <= 7 * 86400_000);
    const quakes72h = earthquakes.filter((q) => nowMs - q.timestampMs <= 72 * 3600_000);
    const maxMag30d =
      earthquakes.length > 0 ? Math.max(...earthquakes.map((q) => q.magnitude)) : null;

    let seismicStatus: 'ESTABLE' | 'ACTIVIDAD RECIENTE' | 'ALERTA SISMICA' = 'ESTABLE';
    let seismicLabel = 'Sin sismos ≥ M2.0 en Falcón / zona de influencia (30 días)';
    if (quakes72h.some((q) => q.magnitude >= 4.5 || (q.magnitude >= 3.8 && q.inFalconDirect))) {
      seismicStatus = 'ALERTA SISMICA';
      const top = quakes72h[0];
      seismicLabel = `Sismo relevante M${top.magnitude} (${top.relativeTime}) · ${top.place}`;
    } else if (quakes7d.length > 0) {
      seismicStatus = 'ACTIVIDAD RECIENTE';
      const top = quakes7d[0];
      seismicLabel = `${quakes7d.length} sismo(s) últimos 7 días · último M${top.magnitude} (${top.relativeTime})`;
    } else if (earthquakes.length > 0) {
      const top = earthquakes[0];
      seismicLabel = `${earthquakes.length} registro(s) en 30d · último M${top.magnitude} (${top.relativeTime})`;
    }

    const criticalInfraRe =
      /\b(explosion|incendio|fuga|derrame|parada total|paralizacion|emergencia|colapso|apagon masivo|sabotaje|protesta|tranca)\b/i;
    const highInfraRe =
      /\b(falla|corte|rotura|averia|mantenimiento|reclamo|exigen|sin agua|sin luz|escasez|cola|reparacion)\b/i;

    const facilities: StrategicFacilityStatus[] = STRATEGIC_FACILITIES.map((fac) => {
      const matched = infraRss
        .filter((it) => fac.keywords.test(`${it.headline} ${it.summary}`))
        .slice(0, 3)
        .map((it) => {
          const text = `${it.headline} ${it.summary}`;
          const severity: 'critica' | 'alta' | 'media' = criticalInfraRe.test(text)
            ? 'critica'
            : highInfraRe.test(text)
              ? 'alta'
              : 'media';
          return {
            headline: it.headline,
            sourceName: it.sourceName,
            sourceUrl: it.sourceUrl,
            publishedLabel: formatRelativeTimeEs(it.timestampMs),
            timestampMs: it.timestampMs,
            severity,
          };
        });

      const localWeather = weather.find((w) => w.id === fac.weatherStationId);
      const hasCritical = matched.some((r) => r.severity === 'critica');
      const hasHigh = matched.some((r) => r.severity === 'alta');

      let status: 'OPERACION NORMAL' | 'ATENCION OSINT' | 'ALERTA INCIDENTE' = 'OPERACION NORMAL';
      let statusSummary =
        fac.type === 'refineria'
          ? 'Sin incidencias públicas reportadas en medios/redes (últimos 7d)'
          : 'Sin reportes críticos recientes en prensa regional (últimos 7d)';

      if (hasCritical) {
        status = 'ALERTA INCIDENTE';
        statusSummary = matched.find((r) => r.severity === 'critica')?.headline || statusSummary;
      } else if (hasHigh || matched.length > 0) {
        status = 'ATENCION OSINT';
        statusSummary = matched[0]?.headline || statusSummary;
      }

      return {
        id: fac.id,
        name: fac.name,
        shortName: fac.shortName,
        type: fac.type,
        municipio: fac.municipio,
        eje: fac.eje,
        lat: fac.lat,
        lng: fac.lng,
        status,
        statusSummary,
        telemetryNote:
          fac.type === 'refineria'
            ? 'Monitoreo vía OSINT público + clima local (telemetría interna PDVSA no pública)'
            : 'Monitoreo vía prensa regional + redes + clima local',
        localTempC: localWeather?.temperatureC ?? null,
        localWindGustsKmh: localWeather?.windGustsKmh ?? null,
        recentReports: matched,
      };
    });

    const payload: FalconTelemetryPayload = {
      weather,
      weatherTimeline,
      satelliteFrames,
      radarFrames,
      fireRiskZones,
      marine,
      earthquakes,
      seismicSummary: {
        status: seismicStatus,
        count30d: earthquakes.length,
        count7d: quakes7d.length,
        maxMag30d,
        label: seismicLabel,
      },
      facilities,
      updatedAt: new Date().toISOString(),
      scope: 'Estado Falcón, Venezuela',
    };

    telemetryCache = {
      payload,
      expiresAt: Date.now() + 3 * 60_000,
    };

    return { status: 200, body: payload as unknown as Record<string, unknown> };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'No se pudo consultar la telemetría ambiental de Falcón.';
    return {
      status: 502,
      body: { error: `Error obteniendo telemetría en vivo de Falcón: ${message}` },
    };
  }
}
