import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import {
  Circle as LeafletCircle,
  MapContainer as LeafletMap,
  Marker as RawLeafletMarker,
  Polygon as LeafletPolygon,
  TileLayer,
  useMap as useLeafletMap,
} from 'react-leaflet';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Copy,
  Download,
  ExternalLink,
  Factory,
  Flame,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  FalconTelemetryPanel,
  type FalconTelemetryData,
} from './FalconTelemetryPanel';
import { FalconMonitor3DMap } from './FalconMonitor3DMap';
import {
  FalconWeatherCanvasOverlay,
  type MapProjectionAdapter,
} from './FalconWeatherCanvasOverlay';
import {
  buildUnifiedWeatherSteps,
  FalconWeatherTimelineBar,
} from './FalconWeatherTimelineBar';
import {
  getActiveForecastFrame,
  getFireRiskColor,
  resolveFireZoneScoreForFrame,
} from '../lib/weatherFieldMath';
import { OsintMonitorView } from './OsintMonitorView';
import {
  FALCON_MUNICIPALITY_BOUNDARIES,
  FALCON_STATE_BOUNDARY,
  type MunicipalityBoundary,
} from '../data/trujilloBoundaries';
import {
  INCIDENT_TYPE_LABELS,
  getDestacamentoMeta,
  isEnvironmentalIncidentType,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  type Commission,
  type GangZone,
  type Incident,
  type OsintAlert,
  type OsintVerificationStatus,
  type PatrolPoint,
} from '../types/operations';

export type FalconMonitorAxis =
  | 'Todos'
  | 'Eje Central'
  | 'Eje Península'
  | 'Eje Oriental'
  | 'Eje Occidental'
  | 'Eje La Sierra';

export type FalconMonitorCategory =
  | 'todos'
  | 'alertas'
  | 'redes'
  | 'instagram'
  | 'gerardo_moron'
  | 'notivelita'
  | 'x'
  | 'facebook'
  | 'youtube'
  | 'tiktok'
  | 'telegram'
  | 'seguridad'
  | 'inteligencia'
  | 'vialidad'
  | 'servicios'
  | 'clima';

export type SocialChannelId = 'instagram' | 'x' | 'facebook' | 'youtube' | 'tiktok' | 'telegram';

export interface FalconMonitorFeedItem {
  id: string;
  origin: 'osint' | 'ssc_incident' | 'ssc_gedo' | 'ssc_commission' | 'ssc_drone';
  sourceChannel?: 'prensa' | SocialChannelId;
  sourceAccount?: string;
  viralCount?: number;
  relatedSources?: string[];
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  credibility: number;
  corroboration: 'VERIFICADO' | 'MULTI-FUENTE' | 'UN SOLO MEDIO';
  category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima';
  severity: 'critica' | 'alta' | 'media' | 'baja';
  isAlert: boolean;
  municipio: string;
  eje: string;
  sector: string;
  lat: number;
  lng: number;
  publishedLabel: string;
  timestampMs?: number;
}

interface GroundingSource {
  title: string;
  uri: string;
}

interface AnalystSynthesis {
  threatLevel: 'BAJO' | 'MODERADO' | 'ELEVADO' | 'CRITICO';
  headline: string;
  executiveSummary: string;
  axisAssessments: Array<{
    eje: string;
    status: 'ESTABLE' | 'VIGILANCIA' | 'ALERTA';
    summary: string;
  }>;
  keyRisks: string[];
  recommendations: string[];
  sources: GroundingSource[];
  axis: string;
  generatedAt: string;
}

interface FalconMonitorViewProps {
  incidents: Incident[];
  liveIncidents24h: Incident[];
  commissions: Commission[];
  gangZones: GangZone[];
  patrolPoints: PatrolPoint[];
  osintAlerts?: OsintAlert[];
  canUseGeminiAi?: boolean;
  canOperateOsint?: boolean;
  canEditOsintAlert?: (alert: OsintAlert) => boolean;
  canDeleteOsintAlert?: (alert: OsintAlert) => boolean;
  canVerifyOsint?: (alert: OsintAlert) => boolean;
  canEscalateOsint?: boolean;
  onLocateOnMainMap: (lat: number, lng: number, zoom?: number) => void;
  onOpenCreateOsint?: () => void;
  onEditOsintAlert?: (alert: OsintAlert) => void;
  onDeleteOsintAlert?: (alert: OsintAlert) => void;
  onUpdateOsintVerification?: (
    alert: OsintAlert,
    nextStatus: OsintVerificationStatus
  ) => Promise<void>;
  onEscalateOsintToIncident?: (alert: OsintAlert) => void;
  onFocusOsintOnMap?: (alert: OsintAlert) => void;
  onOpenOsintMapLayer?: () => void;
  onRegisterLiveOsintItem?: (item: FalconMonitorFeedItem) => Promise<void>;
  onSyncLiveOsintBatch?: (items: FalconMonitorFeedItem[]) => Promise<number>;
}

const FALCON_CENTER: [number, number] = [11.22, -69.68];
const FALCON_MAX_BOUNDS: [[number, number], [number, number]] = [
  [10.25, -71.55],
  [12.4, -67.95],
];

const AXIS_FOCUS_CONFIG: Record<
  FalconMonitorAxis,
  { center: [number, number]; zoom: number; destacamento?: string; label: string }
> = {
  Todos: { center: [11.22, -69.68], zoom: 8, label: 'Principal' },
  'Eje Central': {
    center: [11.43, -69.53],
    zoom: 10,
    destacamento: 'REG-CENTRAL',
    label: 'Eje Central',
  },
  'Eje Península': {
    center: [11.82, -70.06],
    zoom: 10,
    destacamento: 'REG-PARAGUANA',
    label: 'Eje Península',
  },
  'Eje Oriental': {
    center: [10.95, -68.58],
    zoom: 9,
    destacamento: 'REG-COSTA-ORIENTAL',
    label: 'Eje Oriental',
  },
  'Eje Occidental': {
    center: [10.96, -70.64],
    zoom: 9,
    destacamento: 'REG-OCCIDENTE',
    label: 'Eje Occidental',
  },
  'Eje La Sierra': {
    center: [10.96, -69.56],
    zoom: 10,
    destacamento: 'REG-SIERRA',
    label: 'Eje La Sierra',
  },
};

const CATEGORY_LABELS: Record<FalconMonitorFeedItem['category'], string> = {
  seguridad: 'SEGURIDAD',
  inteligencia: 'INTELIGENCIA',
  vialidad: 'VIALIDAD',
  servicios: 'SERVICIOS',
  clima: 'CLIMA / COSTAS',
};

const CATEGORY_BADGE_CLASSES: Record<FalconMonitorFeedItem['category'], string> = {
  seguridad: 'bg-red-950/90 border-red-500/60 text-red-200',
  inteligencia: 'bg-violet-950/90 border-violet-400/60 text-violet-200',
  vialidad: 'bg-sky-950/90 border-sky-400/60 text-sky-200',
  servicios: 'bg-amber-950/90 border-amber-400/60 text-amber-200',
  clima: 'bg-teal-950/90 border-teal-400/60 text-teal-200',
};

const SOCIAL_CHANNEL_META: Record<
  SocialChannelId,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string; barClass: string }
> = {
  instagram: {
    label: 'INSTAGRAM',
    shortLabel: 'Instagram',
    badgeClass: 'bg-pink-950/90 border-pink-500/55 text-pink-200',
    dotClass: 'bg-pink-400',
    barClass: 'border-l-pink-500',
  },
  x: {
    label: 'X / TWITTER',
    shortLabel: 'X / Twitter',
    badgeClass: 'bg-slate-900 border-sky-400/55 text-sky-200',
    dotClass: 'bg-sky-400',
    barClass: 'border-l-sky-400',
  },
  facebook: {
    label: 'FACEBOOK',
    shortLabel: 'Facebook',
    badgeClass: 'bg-blue-950/90 border-blue-400/55 text-blue-200',
    dotClass: 'bg-blue-400',
    barClass: 'border-l-blue-500',
  },
  youtube: {
    label: 'YOUTUBE',
    shortLabel: 'YouTube',
    badgeClass: 'bg-rose-950/90 border-rose-500/55 text-rose-200',
    dotClass: 'bg-rose-400',
    barClass: 'border-l-rose-500',
  },
  tiktok: {
    label: 'TIKTOK',
    shortLabel: 'TikTok',
    badgeClass: 'bg-cyan-950/90 border-cyan-400/55 text-cyan-200',
    dotClass: 'bg-cyan-300',
    barClass: 'border-l-cyan-400',
  },
  telegram: {
    label: 'TELEGRAM',
    shortLabel: 'Telegram',
    badgeClass: 'bg-sky-950/90 border-sky-400/55 text-sky-200',
    dotClass: 'bg-sky-300',
    barClass: 'border-l-sky-500',
  },
};

function isSocialChannel(channel?: FalconMonitorFeedItem['sourceChannel']): channel is SocialChannelId {
  return Boolean(channel && channel !== 'prensa');
}

function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function formatRelativeTimeEs(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} ${diffHr === 1 ? 'hora' : 'horas'}`;
  const diffDays = Math.floor(diffHr / 24);
  return `hace ${diffDays} ${diffDays === 1 ? 'día' : 'días'}`;
}

function normalizeSearchText(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function resolveAxisFromMunicipality(muniName?: string): string {
  const norm = normalizeSearchText(muniName || '');
  const found = FALCON_MUNICIPALITY_BOUNDARIES.find(
    (m) =>
      normalizeSearchText(m.nombre) === norm ||
      norm.includes(normalizeSearchText(m.nombre)) ||
      norm.includes(normalizeSearchText(m.capital))
  );
  if (!found) return 'Eje Central';
  return getDestacamentoMeta(found.destacamento).shortLabel;
}

function MonitorMapController({
  cameraTarget,
  zoomAction,
}: {
  cameraTarget: { lat: number; lng: number; zoom: number; seq: number } | null;
  zoomAction: { delta: number; seq: number } | null;
}) {
  const map = useLeafletMap();
  const lastCamSeq = useRef<number>(0);
  const lastZoomSeq = useRef<number>(0);

  useEffect(() => {
    if (!map) return;
    const container = map.getContainer();
    const timer = window.setTimeout(() => map.invalidateSize({ pan: false }), 160);
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!map || !cameraTarget || lastCamSeq.current === cameraTarget.seq) return;
    lastCamSeq.current = cameraTarget.seq;
    map.flyTo([cameraTarget.lat, cameraTarget.lng], cameraTarget.zoom, { duration: 0.55 });
  }, [map, cameraTarget]);

  useEffect(() => {
    if (!map || !zoomAction || lastZoomSeq.current === zoomAction.seq) return;
    lastZoomSeq.current = zoomAction.seq;
    const nextZoom = Math.max(7, Math.min(16, map.getZoom() + zoomAction.delta));
    map.setZoom(nextZoom, { animate: true });
  }, [map, zoomAction]);

  return null;
}

function RadarMarker({
  position,
  children,
  onClick,
  zIndex = 20,
  title,
}: {
  position: [number, number];
  children: React.ReactNode;
  onClick?: () => void;
  zIndex?: number;
  title?: string;
}) {
  const iconCacheRef = useRef<{ html: string; icon: L.DivIcon } | null>(null);
  const html = `<div style="display:inline-block;transform:translate(-50%,-50%);cursor:pointer;">${renderToStaticMarkup(
    <>{children}</>
  )}</div>`;

  if (!iconCacheRef.current || iconCacheRef.current.html !== html) {
    iconCacheRef.current = {
      html,
      icon: L.divIcon({
        html,
        className: 'ssc-leaflet-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    };
  }

  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  const eventHandlers = useMemo(
    () =>
      onClick
        ? {
            click: (e: L.LeafletMouseEvent) => {
              L.DomEvent.stopPropagation(e);
              onClickRef.current?.();
            },
          }
        : undefined,
    [Boolean(onClick)]
  );

  return (
    <RawLeafletMarker
      position={position}
      icon={iconCacheRef.current.icon}
      zIndexOffset={zIndex * 10}
      title={title}
      eventHandlers={eventHandlers}
    />
  );
}

function LeafletWeatherCanvasBridge({
  onAdapterReady,
}: {
  onAdapterReady: (adapter: MapProjectionAdapter | null) => void;
}) {
  const map = useLeafletMap();

  useEffect(() => {
    const adapter: MapProjectionAdapter = {
      project: (lat, lng) => {
        try {
          const p = map.latLngToContainerPoint([lat, lng]);
          return { x: p.x, y: p.y };
        } catch {
          return null;
        }
      },
      unproject: (x, y) => {
        try {
          const ll = map.containerPointToLatLng([x, y]);
          if (!Number.isFinite(ll.lat) || !Number.isFinite(ll.lng)) return null;
          return { lat: ll.lat, lng: ll.lng };
        } catch {
          return null;
        }
      },
      getSize: () => {
        const s = map.getSize();
        return { width: s.x, height: s.y };
      },
      subscribeMove: (callback) => {
        map.on('move zoom viewreset resize', callback);
        return () => {
          map.off('move zoom viewreset resize', callback);
        };
      },
    };
    onAdapterReady(adapter);
    return () => onAdapterReady(null);
  }, [map, onAdapterReady]);

  return null;
}

export const FalconMonitorView: React.FC<FalconMonitorViewProps> = ({
  incidents,
  liveIncidents24h,
  commissions,
  gangZones,
  patrolPoints,
  osintAlerts = [],
  canOperateOsint = false,
  canEditOsintAlert,
  canDeleteOsintAlert,
  canVerifyOsint,
  canEscalateOsint = false,
  onLocateOnMainMap,
  onOpenCreateOsint,
  onEditOsintAlert,
  onDeleteOsintAlert,
  onUpdateOsintVerification,
  onEscalateOsintToIncident,
  onFocusOsintOnMap,
  onOpenOsintMapLayer,
  onRegisterLiveOsintItem,
  onSyncLiveOsintBatch,
}) => {
  const [monitorSubTab, setMonitorSubTab] = useState<'live' | 'alerts'>('live');
  const [registeringFeedId, setRegisteringFeedId] = useState<string | null>(null);
  const [showTopAiBanner, setShowTopAiBanner] = useState(true);
  const [selectedAxis, setSelectedAxis] = useState<FalconMonitorAxis>('Todos');
  const [selectedCategory, setSelectedCategory] = useState<FalconMonitorCategory>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);

  // Map UI controls matching World Monitor
  const [mapCollapsed, setMapCollapsed] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapStyle, setMapStyle] = useState<'2d' | 'satellite' | 'terrain'>('2d');
  const [mapViewMode, setMapViewMode] = useState<'2d' | '3d'>('3d');
  const [layersPopoverOpen, setLayersPopoverOpen] = useState(false);
  const [legendPopoverOpen, setLegendPopoverOpen] = useState(false);
  const [monitorLayers, setMonitorLayers] = useState({
    osintNews: true,
    socialNews: true,
    sscIncidents: true,
    gedoZones: true,
    commissions: true,
    drones: true,
    strategicInfra: true,
    seismic: true,
    weatherStations: true,
    satelliteRain: true,
    windFlow: true,
    fireRiskZones: true,
    municipalities: true,
  });
  const [weatherStepIndex, setWeatherStepIndex] = useState(0);
  const [weatherPlaying, setWeatherPlaying] = useState(false);
  const [weatherPlaybackSpeed, setWeatherPlaybackSpeed] = useState<1 | 2>(1);
  const [leafletProjection, setLeafletProjection] = useState<MapProjectionAdapter | null>(null);
  const hasInitWeatherStepRef = useRef(false);
  const [cameraTarget, setCameraTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    seq: number;
  } | null>(null);
  const [zoomAction, setZoomAction] = useState<{ delta: number; seq: number } | null>(null);
  const [selectedItem, setSelectedItem] = useState<FalconMonitorFeedItem | null>(null);
  const [selectedMuniId, setSelectedMuniId] = useState<string | null>(null);

  // Live OSINT Feed state + 2-minute visibility-aware auto-refresh (zero AI quota)
  const [osintItems, setOsintItems] = useState<FalconMonitorFeedItem[]>([]);
  const [osintSources, setOsintSources] = useState<GroundingSource[]>([]);
  const [osintUpdatedAt, setOsintUpdatedAt] = useState<string | null>(null);
  const [osintLoading, setOsintLoading] = useState(false);
  const [osintError, setOsintError] = useState<string | null>(null);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
  const [maxAgeHours, setMaxAgeHours] = useState<24 | 48 | 168>(48);

  // Live Environmental, Marine, Seismic & CRP Strategic Telemetry (zero cost / zero AI quota)
  const [telemetryData, setTelemetryData] = useState<FalconTelemetryData | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  // AI Analyst Synthesis state
  const [analystOpen, setAnalystOpen] = useState(false);
  const [analystLoading, setAnalystLoading] = useState(false);
  const [analystError, setAnalystError] = useState<string | null>(null);
  const [analystData, setAnalystData] = useState<AnalystSynthesis | null>(null);
  const [analystQuestion, setAnalystQuestion] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  const hasAutoLoadedOsintRef = useRef(false);

  // Unified satellite IR + Open-Meteo 24h forecast timeline steps
  const weatherSteps = useMemo(
    () =>
      buildUnifiedWeatherSteps(
        telemetryData?.satelliteFrames,
        telemetryData?.weatherTimeline
      ),
    [telemetryData?.satelliteFrames, telemetryData?.weatherTimeline]
  );

  // Position initial scrubber on the latest live satellite/current frame when telemetry arrives
  useEffect(() => {
    if (weatherSteps.length === 0) return;
    if (!hasInitWeatherStepRef.current) {
      hasInitWeatherStepRef.current = true;
      const nowIdx = weatherSteps.findIndex((s) => s.kind === 'forecast' && s.forecastIndex === 0);
      setWeatherStepIndex(nowIdx >= 0 ? nowIdx : 0);
    } else if (weatherStepIndex >= weatherSteps.length) {
      setWeatherStepIndex(0);
    }
  }, [weatherSteps, weatherStepIndex]);

  // Smooth playback loop when "Animar" is active
  useEffect(() => {
    if (!weatherPlaying || weatherSteps.length <= 1) return;
    const intervalMs = weatherPlaybackSpeed === 2 ? 700 : 1350;
    const timer = window.setInterval(() => {
      setWeatherStepIndex((prev) => (prev + 1) % weatherSteps.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [weatherPlaying, weatherPlaybackSpeed, weatherSteps.length]);

  const activeWeatherStep =
    weatherSteps.length > 0
      ? weatherSteps[Math.max(0, Math.min(weatherSteps.length - 1, weatherStepIndex))]
      : null;
  const activeForecastIndex = activeWeatherStep?.forecastIndex ?? 0;
  const activeSatelliteTs = activeWeatherStep?.satelliteTs;
  const activeWeatherFrame = useMemo(
    () => getActiveForecastFrame(telemetryData?.weatherTimeline, activeForecastIndex),
    [telemetryData?.weatherTimeline, activeForecastIndex]
  );
  const anyAtmosphericLayerActive =
    monitorLayers.satelliteRain || monitorLayers.windFlow || monitorLayers.fireRiskZones;

  // Map internal SSC Falcón operational data into unified Monitor feed items
  const internalFeedItems = useMemo<FalconMonitorFeedItem[]>(() => {
    const items: FalconMonitorFeedItem[] = [];
    const live24hIds = new Set(liveIncidents24h.map((i) => i.id));

    const cutoffMs = Date.now() - maxAgeHours * 3600_000;
    const recentIncidentsList = [...incidents]
      .filter((inc) => {
        if (!Number.isFinite(inc.lat) || !Number.isFinite(inc.lng)) return false;
        const ts = inc.createdAt?.toMillis?.() ?? 0;
        return ts >= cutoffMs || live24hIds.has(inc.id);
      })
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
      .slice(0, 20);

    for (const inc of recentIncidentsList) {
      const isTraffic = isTrafficIncidentType(inc.tipo);
      const isEnv = isEnvironmentalIncidentType(inc.tipo);
      const isPubOrder = isPublicOrderIncidentType(inc.tipo);
      const cat: FalconMonitorFeedItem['category'] = isTraffic
        ? 'vialidad'
        : isEnv
          ? 'clima'
          : isPubOrder
            ? 'servicios'
            : 'seguridad';
      const tsMs = inc.createdAt?.toMillis?.() ?? Date.now();
      const muni = inc.municipio || 'Miranda';
      const isRecent24h = live24hIds.has(inc.id);
      items.push({
        id: `ssc_inc_${inc.id}`,
        origin: 'ssc_incident',
        headline: inc.titulo || INCIDENT_TYPE_LABELS[inc.tipo],
        summary: `${INCIDENT_TYPE_LABELS[inc.tipo]} en ${inc.sector || muni}. ${inc.descripcion || ''}`.trim().slice(0, 220),
        sourceName: isRecent24h ? 'SSC FALCÓN · 24H' : 'SSC FALCÓN · REGISTRO',
        credibility: 99,
        corroboration: 'VERIFICADO',
        category: cat,
        severity: inc.severidad,
        isAlert:
          isRecent24h &&
          (inc.severidad === 'critica' || inc.severidad === 'alta' || isPubOrder),
        municipio: muni,
        eje: resolveAxisFromMunicipality(muni),
        sector: inc.sector || muni,
        lat: inc.lat,
        lng: inc.lng,
        publishedLabel: formatRelativeTimeEs(tsMs),
        timestampMs: tsMs,
      });
    }

    for (const z of gangZones) {
      if (!z.activa || !Number.isFinite(z.lat) || !Number.isFinite(z.lng)) continue;
      const muni = z.sector || 'Falcón';
      const delitosText =
        Array.isArray(z.delitos) && z.delitos.length > 0
          ? z.delitos.join(', ')
          : 'Foco de vigilancia criminal activa';
      items.push({
        id: `ssc_gedo_${z.id}`,
        origin: 'ssc_gedo',
        headline: `Alerta GEDO: ${z.alias || z.nombre} (${muni})`,
        summary: `${delitosText}. ${z.recomendacionTactica || `Sector: ${z.sector}.`}`.trim().slice(0, 220),
        sourceName: 'INTELIGENCIA SSC FALCÓN',
        credibility: 96,
        corroboration: 'VERIFICADO',
        category: 'inteligencia',
        severity:
          z.nivelAmenaza === 'critico'
            ? 'critica'
            : z.nivelAmenaza === 'alto'
              ? 'alta'
              : 'media',
        isAlert: z.nivelAmenaza === 'critico' || z.nivelAmenaza === 'alto',
        municipio: muni,
        eje: resolveAxisFromMunicipality(muni),
        sector: z.sector || muni,
        lat: z.lat,
        lng: z.lng,
        publishedLabel: 'Vigilancia activa',
        timestampMs: Date.now() - 3600_000,
      });
    }

    for (const comm of commissions) {
      if (comm.estado === 'finalizada' || !Number.isFinite(comm.lat) || !Number.isFinite(comm.lng)) {
        continue;
      }
      const isSos = comm.alertaApoyo || comm.estado === 'apoyo_requerido';
      const muni = comm.sector || 'Falcón';
      const commAxis = comm.destacamento
        ? getDestacamentoMeta(comm.destacamento).shortLabel
        : resolveAxisFromMunicipality(muni);
      items.push({
        id: `ssc_comm_${comm.id}`,
        origin: 'ssc_commission',
        headline: isSos
          ? `SOLICITUD DE APOYO S.O.S · Comisión ${comm.codigo}`
          : `Comisión Activa ${comm.codigo} · ${comm.nombre}`,
        summary: isSos
          ? `${comm.nombre} (${comm.jefeGrado} ${comm.jefeNombre}) en ${comm.sector || muni}. ${comm.motivoAlerta || 'Requiere refuerzo inmediato.'}`
          : `Despliegue activo en ${comm.sector || muni} al mando de ${comm.jefeGrado} ${comm.jefeNombre}.`,
        sourceName: isSos ? 'COMANDO POLIFALCÓN · S.O.S' : 'DESPLIEGUE POLIFALCÓN',
        credibility: 100,
        corroboration: 'VERIFICADO',
        category: 'seguridad',
        severity: isSos ? 'critica' : 'media',
        isAlert: isSos,
        municipio: muni,
        eje: commAxis,
        sector: comm.sector || muni,
        lat: comm.lat,
        lng: comm.lng,
        publishedLabel: 'EN VIVO',
        timestampMs: Date.now(),
      });
    }

    for (const pt of patrolPoints) {
      if (pt.modalidad !== 'aereo_dron' || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) {
        continue;
      }
      const tsMs = pt.createdAt?.toMillis?.() ?? Date.now() - 7200_000;
      if (tsMs < cutoffMs) continue;
      const muni = pt.municipio || 'Miranda';
      items.push({
        id: `ssc_drone_${pt.id}`,
        origin: 'ssc_drone',
        headline: `Vuelo No Tripulado (VANT): ${pt.titulo}`,
        summary: `Patrullaje aéreo en ${pt.sector || muni}. ${pt.caracteristicasVistas || 'Reconocimiento táctico aéreo registrado.'}`.slice(0, 210),
        sourceName: 'UNIDAD DRON VANT · SSC',
        credibility: 98,
        corroboration: 'VERIFICADO',
        category: 'inteligencia',
        severity: pt.condicionSector === 'riesgo_alto' ? 'alta' : 'baja',
        isAlert:
          pt.condicionSector === 'riesgo_alto' || pt.condicionSector === 'presencia_irregular',
        municipio: muni,
        eje: resolveAxisFromMunicipality(muni),
        sector: pt.sector || muni,
        lat: pt.lat,
        lng: pt.lng,
        publishedLabel: formatRelativeTimeEs(tsMs),
        timestampMs: tsMs,
      });
    }

    for (const alert of osintAlerts) {
      if (
        alert.verificacion === 'falso_descartado' ||
        !Number.isFinite(alert.lat) ||
        !Number.isFinite(alert.lng)
      ) {
        continue;
      }
      const tsMs = alert.createdAt?.toMillis?.() ?? Date.now();
      const muni = alert.municipio || 'Miranda';
      const mappedCategory: FalconMonitorFeedItem['category'] =
        alert.categoria === 'servicios_publicos' || alert.categoria === 'orden_publico'
          ? 'servicios'
          : alert.categoria === 'emergencias_clima'
            ? 'clima'
            : alert.categoria === 'sucesos_seguridad'
              ? 'seguridad'
              : 'inteligencia';
      items.push({
        id: `ssc_osint_${alert.id}`,
        origin: 'osint',
        sourceChannel:
          alert.fuenteCategoria === 'redes_sociales' ? 'instagram' : 'prensa',
        headline: alert.titular,
        summary: alert.resumen || `Reporte OSINT registrado en ${alert.sector || muni}.`,
        sourceName: alert.medioFuente || 'OSINT SSC FALCÓN',
        sourceUrl: alert.urlFuente || undefined,
        credibility: alert.verificacion === 'confirmado_osc' ? 98 : 78,
        corroboration:
          alert.verificacion === 'confirmado_osc' ? 'VERIFICADO' : 'UN SOLO MEDIO',
        category: mappedCategory,
        severity:
          alert.categoria === 'sucesos_seguridad' || alert.categoria === 'orden_publico'
            ? 'alta'
            : 'media',
        isAlert: true,
        municipio: muni,
        eje: resolveAxisFromMunicipality(muni),
        sector: alert.sector || muni,
        lat: alert.lat,
        lng: alert.lng,
        publishedLabel: formatRelativeTimeEs(tsMs),
        timestampMs: tsMs,
      });
    }

    return items;
  }, [incidents, liveIncidents24h, gangZones, commissions, patrolPoints, osintAlerts, maxAgeHours]);

  const safeParseJsonResponse = async <T extends { error?: string }>(
    resp: Response,
    endpointLabel: string
  ): Promise<{ ok: boolean; status: number; data: T | null; isMissingApi: boolean }> => {
    const rawText = await resp.text();
    const trimmed = rawText.trim();
    let parsed: T | null = null;
    if (trimmed) {
      try {
        parsed = JSON.parse(trimmed) as T;
      } catch {
        parsed = null;
      }
    }
    const isMissingApi =
      resp.status === 404 ||
      (!parsed && (/^(the page could not be found|not found|<!doctype|<html)/i.test(trimmed)));
    if (!resp.ok && !parsed) {
      if (isMissingApi) {
        throw new Error(
          `El servicio ${endpointLabel} no está activo en este despliegue (HTTP ${resp.status}). Asegúrate de publicar la carpeta /api en tu servidor (Vercel o Node) y volver a desplegar.`
        );
      }
      throw new Error(`El servidor respondió con un error inesperado (HTTP ${resp.status}).`);
    }
    if (!parsed) {
      throw new Error(
        `Respuesta inválida del servicio ${endpointLabel}. Verifica que las rutas /api estén desplegadas en el servidor.`
      );
    }
    return { ok: resp.ok, status: resp.status, data: parsed, isMissingApi };
  };

  const fetchOsintFeed = useCallback(
    async (opts?: {
      axis?: FalconMonitorAxis;
      category?: FalconMonitorCategory;
      query?: string;
      maxAgeHours?: 24 | 48 | 168;
      forceRefresh?: boolean;
    }) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setOsintError('Inicia sesión para consultar el monitor OSINT en tiempo real.');
        return;
      }
      setOsintLoading(true);
      setOsintError(null);
      try {
        const idToken = await currentUser.getIdToken();
        const resp = await fetch('/api/falcon-monitor/feed', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            axis: opts?.axis ?? selectedAxis,
            category: opts?.category ?? selectedCategory,
            query: opts?.query ?? searchTerm.trim(),
            maxAgeHours: opts?.maxAgeHours ?? maxAgeHours,
            forceRefresh: opts?.forceRefresh === true,
          }),
        });
        const { ok, status, data } = await safeParseJsonResponse<{
          items?: FalconMonitorFeedItem[];
          sources?: GroundingSource[];
          updatedAt?: string;
          error?: string;
        }>(resp, 'de noticias OSINT Falcón');
        if (!ok || !data) {
          throw new Error(data?.error || `Error del servidor (${status})`);
        }
        setOsintItems(Array.isArray(data.items) ? data.items : []);
        setOsintSources(Array.isArray(data.sources) ? data.sources : []);
        setOsintUpdatedAt(data.updatedAt || new Date().toISOString());
      } catch (err) {
        setOsintError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el monitoreo de noticias del Estado Falcón.'
        );
      } finally {
        setOsintLoading(false);
      }
    },
    [selectedAxis, selectedCategory, searchTerm, maxAgeHours]
  );

  const fetchTelemetry = useCallback(async (forceRefresh = false) => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    setTelemetryLoading(true);
    setTelemetryError(null);
    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch('/api/falcon-monitor/telemetry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ forceRefresh }),
      });
      const { ok, status, data } = await safeParseJsonResponse<
        FalconTelemetryData & { error?: string }
      >(resp, 'de telemetría ambiental y CRP Falcón');
      if (!ok || !data) {
        throw new Error(data?.error || `Error del servidor (${status})`);
      }
      setTelemetryData(data);
    } catch (err) {
      setTelemetryError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la telemetría de clima, oleaje, sismos y CRP.'
      );
    } finally {
      setTelemetryLoading(false);
    }
  }, []);

  // Auto-load OSINT news + environmental/CRP telemetry once auth is ready when opening Monitor Falcón
  useEffect(() => {
    if (hasAutoLoadedOsintRef.current) return;
    if (!auth.currentUser) return;
    hasAutoLoadedOsintRef.current = true;
    void fetchOsintFeed({ axis: 'Todos', category: 'todos', query: '', maxAgeHours: 48 });
    void fetchTelemetry(false);
  }, [fetchOsintFeed, fetchTelemetry]);

  // If user opens "Alertas OSINT Registradas" and live feed is empty & idle, trigger a live fetch immediately
  useEffect(() => {
    if (monitorSubTab === 'alerts' && osintItems.length === 0 && !osintLoading && auth.currentUser) {
      void fetchOsintFeed({ axis: 'Todos', category: 'todos', query: '', maxAgeHours: 48 });
    }
  }, [monitorSubTab, osintItems.length, osintLoading, fetchOsintFeed]);

  const registeredOsintLookup = useMemo(() => {
    const urls = new Set<string>();
    const titles = new Set<string>();
    for (const a of osintAlerts) {
      if (a.urlFuente?.trim()) urls.add(a.urlFuente.trim().toLowerCase());
      if (a.titular?.trim()) {
        titles.add(
          a.titular
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim()
            .slice(0, 72)
        );
      }
    }
    return { urls, titles };
  }, [osintAlerts]);

  const isFeedItemRegisteredAsAlert = useCallback(
    (item: FalconMonitorFeedItem) => {
      const urlKey = item.sourceUrl?.trim().toLowerCase();
      if (urlKey && registeredOsintLookup.urls.has(urlKey)) return true;
      const titleKey = item.headline
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .slice(0, 72);
      return Boolean(titleKey && registeredOsintLookup.titles.has(titleKey));
    },
    [registeredOsintLookup]
  );

  // Automatic 2-minute background refresh while tab is visible (zero AI quota, zero Firestore reads)
  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchOsintFeed({ forceRefresh: true });
        void fetchTelemetry(false);
      }
    }, 2 * 60_000);
    return () => window.clearInterval(intervalId);
  }, [autoRefreshEnabled, fetchOsintFeed, fetchTelemetry]);

  // Real-time automatic situational briefing computed directly from live SSC Falcón data + OSINT news (zero AI quota / zero cost)
  const buildAutomaticBriefing = useCallback(
    (focusQueryRaw?: string): AnalystSynthesis => {
      const focusQuery = (focusQueryRaw ?? analystQuestion).trim();
      const focusNorm = normalizeSearchText(focusQuery);
      const allUnified = [...osintItems, ...internalFeedItems];

      const scopedItems = allUnified.filter((item) => {
        if (selectedAxis !== 'Todos' && item.eje !== selectedAxis) return false;
        if (focusNorm) {
          const hay = normalizeSearchText(
            `${item.headline} ${item.summary} ${item.municipio} ${item.eje} ${item.sector} ${item.category} ${item.sourceName}`
          );
          if (!hay.includes(focusNorm)) return false;
        }
        return true;
      });

      const activeComms = commissions.filter((c) => c.estado !== 'finalizada');
      const sosComms = activeComms.filter(
        (c) => c.alertaApoyo || c.estado === 'apoyo_requerido'
      );
      const activeGed = gangZones.filter((g) => g.activa);
      const highGed = activeGed.filter(
        (g) => g.nivelAmenaza === 'critico' || g.nivelAmenaza === 'alto'
      );
      const droneCount = patrolPoints.filter((p) => p.modalidad === 'aereo_dron').length;

      const scopedOsint = scopedItems.filter((i) => i.origin === 'osint');
      const scopedAlerts = scopedItems.filter((i) => i.isAlert || i.severity === 'critica');
      const criticalItems = scopedItems.filter((i) => i.severity === 'critica');
      const highItems = scopedItems.filter((i) => i.severity === 'alta');
      const pubOrderAlerts = liveIncidents24h.filter(
        (i) => isPublicOrderIncidentType(i.tipo) && i.estado !== 'cerrada'
      );

      const threatLevel: AnalystSynthesis['threatLevel'] =
        sosComms.length > 0 || criticalItems.length >= 2 || pubOrderAlerts.length >= 2
          ? 'CRITICO'
          : criticalItems.length >= 1 || highItems.length >= 3 || highGed.length >= 2
            ? 'ELEVADO'
            : scopedAlerts.length >= 1 || scopedOsint.length >= 3 || activeComms.length > 0
              ? 'MODERADO'
              : 'BAJO';

      // Per-axis factual breakdown across all 5 Falcón ejes
      const axesOrder: Array<Exclude<FalconMonitorAxis, 'Todos'>> = [
        'Eje Central',
        'Eje Península',
        'Eje Oriental',
        'Eje Occidental',
        'Eje La Sierra',
      ];

      const axisAssessments = axesOrder.map((eje) => {
        const axItems = allUnified.filter((it) => {
          if (it.eje !== eje) return false;
          if (!focusNorm) return true;
          const hay = normalizeSearchText(
            `${it.headline} ${it.summary} ${it.municipio} ${it.sector} ${it.category}`
          );
          return hay.includes(focusNorm);
        });
        const axNews = axItems.filter((it) => it.origin === 'osint');
        const axSsc = axItems.filter((it) => it.origin !== 'osint');
        const axAlerts = axItems.filter((it) => it.isAlert || it.severity === 'critica');
        const status: 'ESTABLE' | 'VIGILANCIA' | 'ALERTA' =
          axAlerts.some((it) => it.severity === 'critica') || axAlerts.length >= 2
            ? 'ALERTA'
            : axItems.length > 0
              ? 'VIGILANCIA'
              : 'ESTABLE';

        const topItem = [...axItems].sort((a, b) => {
          const rank = (s: FalconMonitorFeedItem['severity']) =>
            s === 'critica' ? 4 : s === 'alta' ? 3 : s === 'media' ? 2 : 1;
          return rank(b.severity) - rank(a.severity);
        })[0];

        const summary = topItem
          ? `${axNews.length} OSINT · ${axSsc.length} SSC. Foco en ${topItem.municipio}: ${topItem.headline.slice(0, 95)}.`
          : 'Sin alertas activas ni reportes críticos registrados en este eje.';

        return { eje, status, summary };
      });

      // Top municipalities by event density
      const muniCounts = new Map<string, number>();
      for (const item of scopedItems) {
        muniCounts.set(item.municipio, (muniCounts.get(item.municipio) || 0) + 1);
      }
      const topMunis = Array.from(muniCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, cnt]) => `${name} (${cnt})`);

      const alertAxes = axisAssessments.filter((a) => a.status === 'ALERTA').map((a) => a.eje);
      const scopeTitle = focusQuery
        ? `Enfoque "${focusQuery}" en ${selectedAxis === 'Todos' ? 'Estado Falcón' : selectedAxis}`
        : selectedAxis === 'Todos'
          ? 'Estado Falcón (5 Ejes · 25 Municipios)'
          : `${selectedAxis} · Estado Falcón`;

      const headline =
        sosComms.length > 0
          ? `ATENCIÓN INMEDIATA: ${sosComms.length} comisión(es) en solicitud S.O.S · ${scopeTitle}`
          : scopedAlerts.length > 0
            ? `${scopedAlerts.length} alerta(s) activa(s) y ${scopedOsint.length} reportes OSINT — ${scopeTitle}`
            : `Monitoreo estable en ${scopeTitle} (${scopedItems.length} eventos en seguimiento)`;

      const executiveSummaryParts: string[] = [
        `Consolidado situacional en vivo para ${scopeTitle}: ${scopedOsint.length} noticias regionales OSINT, ${liveIncidents24h.length} novedades SSC en las últimas 24h (${incidents.length} totales en historial), ${activeComms.length} comisiones operativas desplegadas, ${activeGed.length} zonas GEDO bajo vigilancia y ${droneCount} vuelos VANT registrados.`,
      ];
      if (topMunis.length > 0) {
        executiveSummaryParts.push(
          `Mayor concentración de reportes en: ${topMunis.join(', ')}.`
        );
      }
      if (alertAxes.length > 0) {
        executiveSummaryParts.push(
          `Ejes en estado de ALERTA prioritaria: ${alertAxes.join(', ')}.`
        );
      } else {
        executiveSummaryParts.push(
          'Sin escalamiento crítico simultáneo en los ejes territoriales; mantener patrullaje preventivo habitual.'
        );
      }
      if (telemetryData) {
        const wAlerts = telemetryData.weather.filter((w) => w.status !== 'NORMAL');
        const mAlerts = telemetryData.marine.filter((m) => m.status !== 'APTO ZARPE');
        const crpAlerts = telemetryData.facilities.filter((f) => f.status !== 'OPERACION NORMAL');
        const envNotes: string[] = [];
        if (wAlerts.length > 0) {
          envNotes.push(
            `Clima: aviso en ${wAlerts.map((w) => `${w.eje} (${w.alertReason || `${w.temperatureC}°C`})`).join(', ')}`
          );
        }
        if (mAlerts.length > 0) {
          envNotes.push(
            `Oleaje: ${mAlerts.map((m) => `${m.zone} ${m.waveHeightM}m`).join(', ')}`
          );
        }
        envNotes.push(`Sismos: ${telemetryData.seismicSummary.label}`);
        if (crpAlerts.length > 0) {
          envNotes.push(
            `Infraestructura CRP/Servicios con atención: ${crpAlerts.map((f) => f.shortName).join(', ')}`
          );
        }
        executiveSummaryParts.push(`Telemetría estratégica en vivo — ${envNotes.join(' · ')}.`);
      }

      // Priority Risks from real highest-severity events
      const prioritizedItems = [...scopedItems]
        .sort((a, b) => {
          const rank = (x: FalconMonitorFeedItem) =>
            (x.origin === 'ssc_commission' && x.isAlert ? 100 : 0) +
            (x.severity === 'critica' ? 40 : x.severity === 'alta' ? 30 : x.severity === 'media' ? 20 : 10) +
            (x.isAlert ? 12 : 0);
          return rank(b) - rank(a);
        })
        .slice(0, 5);

      const keyRisks =
        prioritizedItems.length > 0
          ? prioritizedItems.map(
              (it) =>
                `[${CATEGORY_LABELS[it.category]} · ${it.municipio}] ${it.headline} (${it.sourceName})`
            )
          : [
              focusQuery
                ? `No se detectaron alertas activas que coincidan con "${focusQuery}" en el corte actual.`
                : 'Sin focos críticos registrados en el corte actual para el ámbito seleccionado.',
            ];

      // Actionable tactical recommendations derived from real signals
      const recommendations: string[] = [];
      if (sosComms.length > 0) {
        recommendations.push(
          `Despachar refuerzo inmediato a las ${sosComms.length} comisión(es) con alerta S.O.S activa (${sosComms.map((c) => c.codigo).join(', ')}).`
        );
      }
      if (alertAxes.length > 0) {
        recommendations.push(
          `Reforzar presencia preventiva de Polifalcón y Cuadrantes de Paz en ${alertAxes.join(' y ')}.`
        );
      }
      if (scopedItems.some((i) => i.category === 'vialidad')) {
        recommendations.push(
          'Activar control vial y puntos de prevención en troncales (Morón-Coro, Coro-Punto Fijo y Falcón-Zulia) ante incidencias viales reportadas.'
        );
      }
      if (scopedItems.some((i) => i.category === 'servicios') || pubOrderAlerts.length > 0) {
        recommendations.push(
          'Mantener monitoreo de orden público y coordinación con organismos de servicios básicos (agua/electricidad) en sectores con reportes.'
        );
      }
      if (scopedItems.some((i) => i.category === 'clima')) {
        recommendations.push(
          'Coordinar con Protección Civil Falcón seguimiento de zonas costeras, cauces y vías susceptibles a lluvias.'
        );
      }
      if (highGed.length > 0) {
        recommendations.push(
          `Sostener vigilancia táctica y reconocimiento aéreo VANT en las ${highGed.length} zonas GEDO de amenaza alta/crítica.`
        );
      }
      if (recommendations.length === 0) {
        recommendations.push(
          'Mantener el despliegue ordinario de patrullaje, puntos de atención al ciudadano (PAC) y actualización periódica del feed OSINT.'
        );
      }

      return {
        threatLevel,
        headline,
        executiveSummary: executiveSummaryParts.join(' '),
        axisAssessments,
        keyRisks,
        recommendations: recommendations.slice(0, 5),
        sources: osintSources.slice(0, 8),
        axis: selectedAxis,
        generatedAt: new Date().toISOString(),
      };
    },
    [
      analystQuestion,
      osintItems,
      internalFeedItems,
      selectedAxis,
      commissions,
      gangZones,
      patrolPoints,
      liveIncidents24h,
      incidents,
      osintSources,
      telemetryData,
    ]
  );

  const handleRunAnalyst = useCallback(
    (customPrompt?: string) => {
      setAnalystOpen(true);
      setAnalystError(null);
      setAnalystLoading(false);
      setAnalystData(buildAutomaticBriefing(customPrompt));
    },
    [buildAutomaticBriefing]
  );

  // Keep the situational briefing live-synced while the panel is open
  useEffect(() => {
    if (!analystOpen) return;
    setAnalystData(buildAutomaticBriefing());
  }, [analystOpen, buildAutomaticBriefing]);

  // Unified filtered feed (OSINT + Live SSC Falcón operational alerts)
  const combinedFeed = useMemo(() => {
    const all = [...osintItems, ...internalFeedItems];
    const qNorm = normalizeSearchText(searchTerm.trim());

    return all
      .filter((item) => {
        if (selectedAxis !== 'Todos' && item.eje !== selectedAxis) return false;
        if (selectedCategory === 'alertas' && !item.isAlert) return false;
        if (selectedCategory === 'redes' && !isSocialChannel(item.sourceChannel)) return false;
        if (
          (selectedCategory === 'gerardo_moron' || selectedCategory === 'notivelita') &&
          item.sourceAccount !== selectedCategory
        ) {
          return false;
        }
        if (
          (selectedCategory === 'instagram' ||
            selectedCategory === 'x' ||
            selectedCategory === 'facebook' ||
            selectedCategory === 'youtube' ||
            selectedCategory === 'tiktok' ||
            selectedCategory === 'telegram') &&
          item.sourceChannel !== selectedCategory
        ) {
          return false;
        }
        if (
          selectedCategory !== 'todos' &&
          selectedCategory !== 'alertas' &&
          selectedCategory !== 'redes' &&
          selectedCategory !== 'instagram' &&
          selectedCategory !== 'gerardo_moron' &&
          selectedCategory !== 'notivelita' &&
          selectedCategory !== 'x' &&
          selectedCategory !== 'facebook' &&
          selectedCategory !== 'youtube' &&
          selectedCategory !== 'tiktok' &&
          selectedCategory !== 'telegram' &&
          item.category !== selectedCategory
        ) {
          return false;
        }
        if (qNorm) {
          const hay = normalizeSearchText(
            `${item.headline} ${item.summary} ${item.municipio} ${item.sector} ${item.eje} ${item.sourceName}`
          );
          if (!hay.includes(qNorm)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Pin active S.O.S commissions above everything else
        const aSos = a.origin === 'ssc_commission' && a.isAlert ? 1 : 0;
        const bSos = b.origin === 'ssc_commission' && b.isAlert ? 1 : 0;
        if (aSos !== bSos) return bSos - aSos;

        // Keep persistent GEDO reference cards below real-time chronological news & incidents
        const aPassive = a.origin === 'ssc_gedo' ? 1 : 0;
        const bPassive = b.origin === 'ssc_gedo' ? 1 : 0;
        if (aPassive !== bPassive) return aPassive - bPassive;

        // Strict newest-first real-time chronological order
        const timeDiff = (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
        if (timeDiff !== 0) return timeDiff;

        const sevScore = (x: FalconMonitorFeedItem) =>
          x.severity === 'critica' ? 4 : x.severity === 'alta' ? 3 : x.severity === 'media' ? 2 : 1;
        return sevScore(b) - sevScore(a);
      });
  }, [osintItems, internalFeedItems, selectedAxis, selectedCategory, searchTerm]);

  const mapMarkers = useMemo(() => {
    const visible = combinedFeed.filter((item) => {
      if (item.origin === 'osint' && isSocialChannel(item.sourceChannel) && !monitorLayers.socialNews) {
        return false;
      }
      if (item.origin === 'osint' && !isSocialChannel(item.sourceChannel) && !monitorLayers.osintNews) {
        return false;
      }
      if (item.origin === 'ssc_incident' && !monitorLayers.sscIncidents) return false;
      if (item.origin === 'ssc_gedo' && !monitorLayers.gedoZones) return false;
      if (item.origin === 'ssc_commission' && !monitorLayers.commissions) return false;
      if (item.origin === 'ssc_drone' && !monitorLayers.drones) return false;
      return Number.isFinite(item.lat) && Number.isFinite(item.lng);
    });

    // Group similar news/alert stories on the tactical map so only the most viral marker appears per topic
    const stopWords = new Set([
      'para', 'sobre', 'entre', 'desde', 'hasta', 'contra', 'tras', 'esta', 'este', 'como', 'pero',
      'estado', 'falcon', 'venezuela', 'municipio', 'sector', 'ciudad', 'coro', 'punto', 'fijo',
      'reportan', 'informan', 'denuncia', 'denuncio', 'traves', 'segun', 'parte', 'medio', 'medios',
      'ultima', 'hora', 'horas', 'ayer', 'noche', 'tarde', 'manana', 'local', 'nacional', 'regional',
      'habitantes', 'personas', 'funcionarios', 'autoridades', 'instagram', 'facebook', 'repost',
    ]);
    const topicTokens = (item: FalconMonitorFeedItem) => {
      const words = normalizeSearchText(`${item.headline} ${item.summary.slice(0, 100)}`)
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/);
      const set = new Set<string>();
      for (const w of words) {
        if (w.length < 4 || /^\d+$/.test(w) || stopWords.has(w)) continue;
        let canon = w;
        if (/^(fallec|muert|muer|homicidi|asesin)/.test(w)) canon = 'muerte';
        else if (/^(reclus|preso|carcel|penitenci)/.test(w)) canon = 'carcel';
        else if (/^(incendi|conat|llamas|fuego)/.test(w)) canon = 'incendio';
        else if (/^(tranc|cierr|cerrad|cerrar)/.test(w)) canon = 'tranca';
        else if (/^(protest|manifest|exig)/.test(w)) canon = 'protesta';
        else if (/^(choqu|colision|acciden|volcami|arroll|desliz)/.test(w)) canon = 'accidente';
        else if (/^(saneam|servid|cloac|hidroven|hidrofalc)/.test(w)) canon = 'hidroven';
        else if (/^(electric|corpoel)/.test(w)) canon = 'corpoelec';
        else if (/^(deten|aprehen|captur)/.test(w)) canon = 'detenido';
        else if (/^(tirot|dispar|tiros|atentad|armad)/.test(w)) canon = 'tiroteo';
        else if (w.length > 7) canon = w.slice(0, 7);
        set.add(canon);
      }
      return set;
    };

    const preservedFixed: FalconMonitorFeedItem[] = [];
    const groupedNews: Array<{ item: FalconMonitorFeedItem; tokens: Set<string> }> = [];

    for (const item of visible) {
      // Keep active commissions, GEDO zones, and drone flights individually visible on the tactical map
      if (
        item.origin === 'ssc_commission' ||
        item.origin === 'ssc_gedo' ||
        item.origin === 'ssc_drone'
      ) {
        preservedFixed.push(item);
        continue;
      }

      const tokens = topicTokens(item);
      let matchIdx = -1;
      for (let i = 0; i < groupedNews.length; i++) {
        const peer = groupedNews[i];
        let overlap = 0;
        for (const t of tokens) {
          if (peer.tokens.has(t)) overlap++;
        }
        const sameMuni =
          normalizeSearchText(peer.item.municipio) === normalizeSearchText(item.municipio);
        const minSize = Math.max(1, Math.min(tokens.size, peer.tokens.size));
        if ((sameMuni && overlap >= 2 && overlap / minSize >= 0.3) || overlap >= 3) {
          matchIdx = i;
          break;
        }
      }

      if (matchIdx === -1) {
        groupedNews.push({ item, tokens });
      } else {
        const current = groupedNews[matchIdx].item;
        const currViral = current.viralCount ?? 1;
        const nextViral = item.viralCount ?? 1;
        const combinedViral = currViral + nextViral;
        const mergedSources = Array.from(
          new Set([
            ...(current.relatedSources ?? []),
            ...(item.relatedSources ?? []),
            current.sourceName,
            item.sourceName,
          ])
        );
        // Keep the most viral / highest-credibility representative on the tactical map
        const currScore =
          currViral * 25 +
          (current.severity === 'critica' ? 20 : current.severity === 'alta' ? 12 : 4) +
          current.credibility * 0.4;
        const nextScore =
          nextViral * 25 +
          (item.severity === 'critica' ? 20 : item.severity === 'alta' ? 12 : 4) +
          item.credibility * 0.4;
        const winner = nextScore > currScore ? item : current;
        const otherSources = mergedSources
          .filter((s) => s && s !== winner.sourceName)
          .slice(0, 4);
        groupedNews[matchIdx].item = {
          ...winner,
          viralCount: combinedViral,
          corroboration:
            winner.corroboration === 'VERIFICADO' ? 'VERIFICADO' : 'MULTI-FUENTE',
          relatedSources: otherSources,
          timestampMs: Math.max(current.timestampMs ?? 0, item.timestampMs ?? 0),
        };
        for (const t of tokens) groupedNews[matchIdx].tokens.add(t);
      }
    }

    return [...preservedFixed, ...groupedNews.map((g) => g.item)];
  }, [combinedFeed, monitorLayers]);

  const matchingMunicipalities = useMemo(() => {
    const q = normalizeSearchText(searchTerm.trim());
    if (!q) return FALCON_MUNICIPALITY_BOUNDARIES.slice(0, 8);
    return FALCON_MUNICIPALITY_BOUNDARIES.filter(
      (m) =>
        normalizeSearchText(m.nombre).includes(q) ||
        normalizeSearchText(m.capital).includes(q) ||
        normalizeSearchText(getDestacamentoMeta(m.destacamento).shortLabel).includes(q)
    ).slice(0, 8);
  }, [searchTerm]);

  // Live situational overview per Falcón axis (always live from RSS OSINT + Firestore, zero AI quota)
  const liveAxisOverview = useMemo(() => {
    const axes: Array<Exclude<FalconMonitorAxis, 'Todos'>> = [
      'Eje Central',
      'Eje Península',
      'Eje Oriental',
      'Eje Occidental',
      'Eje La Sierra',
    ];
    const allItems = [...osintItems, ...internalFeedItems];
    return axes.map((eje) => {
      const axisItems = allItems.filter((it) => it.eje === eje);
      const newsCount = axisItems.filter((it) => it.origin === 'osint').length;
      const sscCount = axisItems.filter((it) => it.origin !== 'osint').length;
      const alertItems = axisItems.filter((it) => it.isAlert || it.severity === 'critica');
      const status: 'ALERTA' | 'VIGILANCIA' | 'ESTABLE' =
        alertItems.some((it) => it.severity === 'critica') || alertItems.length >= 2
          ? 'ALERTA'
          : axisItems.length > 0
            ? 'VIGILANCIA'
            : 'ESTABLE';
      return {
        eje,
        newsCount,
        sscCount,
        alertCount: alertItems.length,
        status,
      };
    });
  }, [osintItems, internalFeedItems]);

  const handleSelectAxis = (axis: FalconMonitorAxis) => {
    setSelectedAxis(axis);
    setSelectedMuniId(null);
    const cfg = AXIS_FOCUS_CONFIG[axis];
    setCameraTarget({
      lat: cfg.center[0],
      lng: cfg.center[1],
      zoom: cfg.zoom,
      seq: Date.now(),
    });
    void fetchOsintFeed({
      axis,
      category: selectedCategory,
      query: searchTerm.trim(),
    });
  };

  const handleSelectMunicipality = (muni: MunicipalityBoundary) => {
    setSelectedMuniId(muni.id);
    setSearchTerm(muni.nombre);
    setSearchDropdownOpen(false);
    setCameraTarget({
      lat: muni.center.lat,
      lng: muni.center.lng,
      zoom: 11,
      seq: Date.now(),
    });
  };

  const buildBriefingText = useCallback(() => {
    const lines: string[] = [
      '═══════════════════════════════════════════',
      'FALCÓN MONITOR — SECRETARÍA DE SEGURIDAD CIUDADANA',
      `Alcance: Estado Falcón, Venezuela (${selectedAxis})`,
      `Fecha/Hora: ${new Date().toLocaleString('es-VE')}`,
      '═══════════════════════════════════════════',
      '',
    ];
    if (analystData) {
      lines.push(`NIVEL DE ALERTA SITUACIONAL: ${analystData.threatLevel}`);
      lines.push(`TITULAR: ${analystData.headline}`);
      lines.push('');
      lines.push('SÍNTESIS EJECUTIVA:');
      lines.push(analystData.executiveSummary);
      lines.push('');
      if (analystData.keyRisks.length > 0) {
        lines.push('RIESGOS PRIORITARIOS EN FALCÓN:');
        analystData.keyRisks.forEach((r, i) => lines.push(`  ${i + 1}. ${r}`));
        lines.push('');
      }
      if (analystData.recommendations.length > 0) {
        lines.push('RECOMENDACIONES TÁCTICAS:');
        analystData.recommendations.forEach((r, i) => lines.push(`  ${i + 1}. ${r}`));
        lines.push('');
      }
    }
    lines.push(`NOTICIAS Y ALERTAS ACTIVAS (${combinedFeed.length}):`);
    combinedFeed.slice(0, 12).forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${CATEGORY_LABELS[item.category]} · ${item.municipio}] ${item.headline} (${item.sourceName} · CRED ${item.credibility})`
      );
      if (item.summary) lines.push(`   ${item.summary}`);
    });
    return lines.join('\n');
  }, [analystData, combinedFeed, selectedAxis]);

  const handleDownloadBriefing = () => {
    const content = buildBriefingText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `falcon-monitor-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyBriefing = async () => {
    try {
      await navigator.clipboard.writeText(buildBriefingText());
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      // ignore clipboard error
    }
  };

  const tileUrl =
    mapStyle === 'satellite'
      ? '/api/map-tiles?v=2&provider=satellite&z={z}&x={x}&y={y}'
      : mapStyle === 'terrain'
        ? '/api/map-tiles?v=2&provider=terrain&z={z}&x={x}&y={y}'
        : '/api/map-tiles?v=2&provider=dark&z={z}&x={x}&y={y}';
  const labelTileUrl =
    mapStyle === 'satellite'
      ? '/api/map-tiles?v=2&provider=sat_labels&z={z}&x={x}&y={y}'
      : mapStyle === '2d'
        ? '/api/map-tiles?v=2&provider=dark_labels&z={z}&x={x}&y={y}'
        : null;

  const axisScopedAll = [...osintItems, ...internalFeedItems].filter(
    (i) => selectedAxis === 'Todos' || i.eje === selectedAxis
  );
  const alertCount = axisScopedAll.filter((i) => i.isAlert).length;
  const socialCounts = {
    total: axisScopedAll.filter((i) => isSocialChannel(i.sourceChannel)).length,
    instagram: axisScopedAll.filter((i) => i.sourceChannel === 'instagram').length,
    gerardo_moron: axisScopedAll.filter((i) => i.sourceAccount === 'gerardo_moron').length,
    notivelita: axisScopedAll.filter((i) => i.sourceAccount === 'notivelita').length,
    x: axisScopedAll.filter((i) => i.sourceChannel === 'x').length,
    facebook: axisScopedAll.filter((i) => i.sourceChannel === 'facebook').length,
    youtube: axisScopedAll.filter((i) => i.sourceChannel === 'youtube').length,
    tiktok: axisScopedAll.filter((i) => i.sourceChannel === 'tiktok').length,
    telegram: axisScopedAll.filter((i) => i.sourceChannel === 'telegram').length,
  };

  return (
    <div className="w-full min-h-full bg-[#060B09] text-slate-100 pb-10">
      {/* Top World-Monitor-Style Daily AI Summary Banner */}
      {showTopAiBanner && (
        <div className="bg-[#0B1612] border-b border-emerald-500/25 px-3 sm:px-5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <p className="text-[11px] sm:text-xs font-medium text-emerald-100 truncate">
              Monitoreo OSINT en vivo y Parte Situacional — Exclusivo Estado Falcón (25 municipios)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleRunAnalyst()}
              className="px-2.5 py-1 rounded-md bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-[11px] font-extrabold tracking-tight transition-colors cursor-pointer whitespace-nowrap"
            >
              Parte Situacional →
            </button>
            <button
              type="button"
              onClick={() => setShowTopAiBanner(false)}
              aria-label="Cerrar aviso"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="w-full px-3 sm:px-5 lg:px-6 pt-3 space-y-3">
        {/* Header Row: Falcón Monitor Brand + Municipality Search + Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Radar className="w-4.5 h-4.5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-mono text-base sm:text-lg font-bold tracking-tight text-white">
                  Monitor HidroMeteo & OSINT
                </h1>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">
                  EN VIVO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                Telemetría Ambiental, Prensa en Vivo y Alertas OSINT · Estado Falcón ({osintAlerts.length} alertas registradas)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-[240px]">
            {/* Municipality / Keyword Search */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onFocus={() => setSearchDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchDropdownOpen(false), 180)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchDropdownOpen(false);
                    void fetchOsintFeed({ query: searchTerm.trim(), forceRefresh: true });
                  }
                }}
                placeholder="Buscar municipio o sector..."
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#0D1512] border border-slate-700/90 focus:border-emerald-400 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none font-mono"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedMuniId(null);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {searchDropdownOpen && matchingMunicipalities.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-[#0C1411] border border-emerald-500/35 rounded-lg shadow-2xl z-30 max-h-56 overflow-y-auto divide-y divide-slate-800/80">
                  {matchingMunicipalities.map((muni) => (
                    <button
                      key={muni.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectMunicipality(muni);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-emerald-950/60 flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-slate-100">
                        {muni.nombre}{' '}
                        <span className="text-slate-400 font-normal">({muni.capital})</span>
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                        {getDestacamentoMeta(muni.destacamento).shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Time Window Selector: 24h / 48h / 7d */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-700/90 bg-[#0D1512] p-0.5 font-mono text-[11px] shrink-0"
              role="group"
              aria-label="Ventana de tiempo de noticias"
            >
              {([
                { hours: 24, label: '24h' },
                { hours: 48, label: '48h' },
                { hours: 168, label: '7d' },
              ] as const).map((opt) => {
                const active = maxAgeHours === opt.hours;
                return (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => {
                      if (maxAgeHours === opt.hours) return;
                      setMaxAgeHours(opt.hours);
                      void fetchOsintFeed({ maxAgeHours: opt.hours, forceRefresh: true });
                    }}
                    className={`px-2 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                    title={`Mostrar noticias y eventos de las últimas ${opt.label}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAutoRefreshEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                autoRefreshEnabled
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
                  : 'bg-[#0D1512] border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title={
                autoRefreshEnabled
                  ? 'Auto-actualización cada 2 min activa (clic para pausar)'
                  : 'Auto-actualización pausada (clic para activar cada 2 min)'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  autoRefreshEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span>Auto 2m</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void fetchOsintFeed({ forceRefresh: true });
                void fetchTelemetry(true);
              }}
              disabled={osintLoading && telemetryLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-mono text-xs font-extrabold transition-colors cursor-pointer shrink-0"
              title="Actualizar noticias, redes sociales y telemetría en vivo del Estado Falcón"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${osintLoading || telemetryLoading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>
        </div>

        {/* Unified Sub-Tab Switcher: Live HidroMeteo/Press vs Registered OSINT Alerts */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0A130F] p-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setMonitorSubTab('live')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                monitorSubTab === 'live'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Radar className="w-3.5 h-3.5" />
              <span>Monitor en Vivo (HidroMeteo & Prensa)</span>
            </button>
            <button
              type="button"
              onClick={() => setMonitorSubTab('alerts')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                monitorSubTab === 'alerts'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Alertas OSINT Registradas</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold ${
                  monitorSubTab === 'alerts'
                    ? 'bg-slate-950/25 text-slate-950'
                    : 'bg-slate-800 text-sky-300'
                }`}
              >
                {osintAlerts.length}
              </span>
            </button>
          </div>

          {canOperateOsint && onOpenCreateOsint && (
            <button
              type="button"
              onClick={onOpenCreateOsint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 font-mono text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Alerta OSINT</span>
            </button>
          )}
        </div>

        {monitorSubTab === 'alerts' ? (
          <div className="rounded-xl border border-slate-800 bg-[#0B1117] overflow-hidden">
            <OsintMonitorView
              alerts={osintAlerts}
              liveNewsItems={osintItems}
              liveNewsLoading={osintLoading}
              liveNewsError={osintError}
              liveNewsUpdatedAt={osintUpdatedAt}
              canOperate={canOperateOsint}
              canEditAlert={canEditOsintAlert ?? (() => false)}
              canDeleteAlert={canDeleteOsintAlert ?? (() => false)}
              canVerifyOsint={canVerifyOsint}
              canEscalateOsint={canEscalateOsint}
              onRefreshLiveNews={() =>
                fetchOsintFeed({ axis: 'Todos', category: 'todos', query: '', forceRefresh: true })
              }
              onRegisterLiveNewsItem={onRegisterLiveOsintItem}
              onSyncLiveNewsBatch={onSyncLiveOsintBatch}
              onLocateLiveCoords={(lat, lng, zoom) => onLocateOnMainMap(lat, lng, zoom ?? 13)}
              onOpenCreate={onOpenCreateOsint ?? (() => {})}
              onEditAlert={onEditOsintAlert ?? (() => {})}
              onDeleteAlert={onDeleteOsintAlert ?? (() => {})}
              onUpdateVerification={
                onUpdateOsintVerification ?? (async () => {})
              }
              onEscalateToIncident={onEscalateOsintToIncident ?? (() => {})}
              onFocusOnMap={
                onFocusOsintOnMap ??
                ((alert) => onLocateOnMainMap(alert.lat, alert.lng, 14))
              }
              onOpenOsintMapLayer={
                onOpenOsintMapLayer ??
                (() => onLocateOnMainMap(FALCON_CENTER[0], FALCON_CENTER[1], 9))
              }
            />
          </div>
        ) : (
        <>
        {/* Axis Focus Tabs ("Principal" + 5 Falcón Ejes) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 border-b border-slate-800/80">
          {(Object.keys(AXIS_FOCUS_CONFIG) as FalconMonitorAxis[]).map((axis) => {
            const active = selectedAxis === axis;
            return (
              <button
                key={axis}
                type="button"
                onClick={() => handleSelectAxis(axis)}
                className={`px-3 py-1.5 rounded-t-md font-mono text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-400'
                    : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                {AXIS_FOCUS_CONFIG[axis].label}
              </button>
            );
          })}
        </div>

        {/* Collapsible Tactical Dark-Grid Map of Estado Falcón */}
        <section className="rounded-xl border border-emerald-900/60 bg-[#070E0B] overflow-hidden shadow-2xl">
          {/* Map Top Controls Bar (Ocultar mapa | 2D / Satélite / Relieve | Expand) */}
          <div className="px-3 py-2 bg-[#0A130F] border-b border-emerald-900/50 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setMapCollapsed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0E1A15] border border-slate-700/80 hover:border-emerald-500/60 text-xs font-mono text-slate-200 cursor-pointer"
            >
              {mapCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>{mapCollapsed ? 'Mostrar mapa' : 'Ocultar mapa'}</span>
            </button>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Atmospheric Quick-Toggle Controls (Satélite/Lluvia · Viento · Incendios) */}
              <div
                className="inline-flex items-center gap-0.5 bg-[#060C09] border border-slate-800 rounded-md p-0.5 font-mono text-[10.5px]"
                role="group"
                aria-label="Capas meteorológicas y de riesgo"
              >
                <button
                  type="button"
                  onClick={() =>
                    setMonitorLayers((prev) => ({ ...prev, satelliteRain: !prev.satelliteRain }))
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    monitorLayers.satelliteRain
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                  title="Animación satelital IR y previsión de precipitaciones (+24h)"
                >
                  <CloudRain className="w-3 h-3" />
                  <span>Satélite / Lluvia</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMonitorLayers((prev) => ({ ...prev, windFlow: !prev.windFlow }))
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    monitorLayers.windFlow
                      ? 'bg-teal-500/25 text-teal-200 border border-teal-400/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                  title="Flujo animado de velocidad y dirección del viento (km/h)"
                >
                  <Wind className="w-3 h-3" />
                  <span>Viento</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMonitorLayers((prev) => ({ ...prev, fireRiskZones: !prev.fireRiskZones }))
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    monitorLayers.fireRiskZones
                      ? 'bg-orange-500/25 text-orange-200 border border-orange-400/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                  title="Áreas susceptibles a incendios forestales y de vegetación en Falcón"
                >
                  <Flame className="w-3 h-3" />
                  <span>Incendios</span>
                </button>
              </div>

              {/* 2D vs 3D Perspectiva Projection Switcher */}
              <div
                className="inline-flex items-center bg-[#060C09] border border-emerald-500/35 rounded-md p-0.5 font-mono text-[11px]"
                role="group"
                aria-label="Modo de proyección del mapa"
              >
                <button
                  type="button"
                  onClick={() => setMapViewMode('2d')}
                  className={`px-2.5 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mapViewMode === '2d'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  2D Plano
                </button>
                <button
                  type="button"
                  onClick={() => setMapViewMode('3d')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mapViewMode === '3d'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  <span>3D Perspectiva</span>
                </button>
              </div>

              {/* Base Map Layer Selector (compatible with both 2D and 3D) */}
              <div className="inline-flex items-center bg-[#060C09] border border-slate-800 rounded-md p-0.5 font-mono text-[11px]">
                {(
                  [
                    { id: '2d', label: 'Oscuro' },
                    { id: 'satellite', label: 'Satélite' },
                    { id: 'terrain', label: 'Topográfico' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setMapStyle(mode.id)}
                    className={`px-2.5 py-1 rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      mapStyle === mode.id
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setMapExpanded((v) => !v)}
                className="p-1.5 rounded-md bg-[#0E1A15] border border-slate-700/80 hover:border-emerald-500/60 text-slate-300 hover:text-white cursor-pointer shrink-0"
                title={mapExpanded ? 'Reducir mapa' : 'Ampliar mapa'}
                aria-label={mapExpanded ? 'Reducir mapa' : 'Ampliar mapa'}
              >
                {mapExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {!mapCollapsed && (
            <div
              className={`relative w-full transition-all ${
                mapExpanded
                  ? 'h-[66vh] min-h-[460px]'
                  : mapViewMode === '3d'
                    ? 'h-[350px] sm:h-[430px]'
                    : 'h-[290px] sm:h-[360px]'
              } bg-[#040B08]`}
            >
              {mapViewMode === '3d' ? (
                <FalconMonitor3DMap
                  mapStyle={mapStyle}
                  selectedAxis={selectedAxis}
                  selectedMuniId={selectedMuniId}
                  selectedItem={selectedItem}
                  mapMarkers={mapMarkers}
                  telemetryData={telemetryData}
                  showMunicipalities={monitorLayers.municipalities}
                  showStrategicInfra={monitorLayers.strategicInfra}
                  showSeismic={monitorLayers.seismic}
                  showWeatherStations={monitorLayers.weatherStations}
                  showPrecipitation={monitorLayers.satelliteRain}
                  showWind={monitorLayers.windFlow}
                  showFireRisk={monitorLayers.fireRiskZones}
                  activeSatelliteTs={activeSatelliteTs}
                  activeForecastIndex={activeForecastIndex}
                  cameraTarget={cameraTarget}
                  zoomAction={zoomAction}
                  onSelectMunicipality={handleSelectMunicipality}
                  onSelectItem={setSelectedItem}
                  onSwitchTo2D={() => setMapViewMode('2d')}
                />
              ) : (
                <>
                  <LeafletMap
                    center={FALCON_CENTER}
                    zoom={8}
                    minZoom={7}
                    maxZoom={16}
                    maxBounds={FALCON_MAX_BOUNDS}
                    maxBoundsViscosity={0.9}
                    zoomControl={false}
                    style={{ height: '100%', width: '100%', background: '#040B08' }}
                  >
                    <TileLayer url={tileUrl} attribution="&copy; Esri / OpenTopoMap" />
                    {labelTileUrl && <TileLayer url={labelTileUrl} />}
                    {monitorLayers.satelliteRain && activeSatelliteTs && (
                      <TileLayer
                        key={`rv_ir_2d_${activeSatelliteTs}`}
                        url={`/api/map-tiles?v=2&provider=rainviewer_ir&ts=${encodeURIComponent(activeSatelliteTs)}&z={z}&x={x}&y={y}`}
                        opacity={0.58}
                        maxNativeZoom={7}
                        maxZoom={16}
                        zIndex={260}
                      />
                    )}
                    <MonitorMapController cameraTarget={cameraTarget} zoomAction={zoomAction} />
                    <LeafletWeatherCanvasBridge onAdapterReady={setLeafletProjection} />

                {/* Estado Falcón Outer Tactical Perimeter */}
                <LeafletPolygon
                  positions={FALCON_STATE_BOUNDARY.map((p) => [p.lat, p.lng] as [number, number])}
                  pathOptions={{
                    color: '#22c55e',
                    weight: 2.2,
                    opacity: 0.9,
                    fillColor: '#064e3b',
                    fillOpacity: mapStyle === '2d' ? 0.16 : 0.06,
                  }}
                />

                {/* 25 Falcón Municipality Boundaries */}
                {monitorLayers.municipalities &&
                  FALCON_MUNICIPALITY_BOUNDARIES.map((muni) => {
                    const axisLabel = getDestacamentoMeta(muni.destacamento).shortLabel;
                    const inAxis = selectedAxis === 'Todos' || axisLabel === selectedAxis;
                    const isFocused = selectedMuniId === muni.id;
                    const rings =
                      muni.polygons && muni.polygons.length > 0
                        ? muni.polygons.map((ring) => ring.map((p) => [p.lat, p.lng] as [number, number]))
                        : [muni.polygon.map((p) => [p.lat, p.lng] as [number, number])];
                    return (
                      <LeafletPolygon
                        key={muni.id}
                        positions={rings}
                        pathOptions={{
                          color: isFocused ? '#4ade80' : inAxis ? '#10b981' : '#1e293b',
                          weight: isFocused ? 2.2 : inAxis ? 1 : 0.6,
                          opacity: isFocused ? 0.95 : inAxis ? 0.55 : 0.25,
                          fillColor: isFocused ? '#10b981' : '#065f46',
                          fillOpacity: isFocused ? 0.28 : inAxis && mapStyle === '2d' ? 0.12 : 0.03,
                        }}
                        eventHandlers={{
                          click: () => handleSelectMunicipality(muni),
                        }}
                      />
                    );
                  })}

                {/* Glowing Radar Markers for Alerts, OSINT News & GEDO (1 marker per unique event; viral stories highlighted) */}
                {mapMarkers.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  const isTriangle = item.origin === 'ssc_gedo' || item.severity === 'critica';
                  const viralCount = item.viralCount ?? 1;
                  const isViral = viralCount > 1;
                  const dotClasses =
                    item.severity === 'critica'
                      ? 'bg-red-500 border-red-200 shadow-[0_0_16px_rgba(239,68,68,0.95)]'
                      : isSocialChannel(item.sourceChannel)
                        ? 'bg-pink-500 border-pink-200 shadow-[0_0_14px_rgba(236,72,153,0.9)]'
                        : item.severity === 'alta'
                          ? 'bg-amber-500 border-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.9)]'
                          : item.origin === 'ssc_drone'
                            ? 'bg-violet-500 border-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.9)]'
                            : 'bg-emerald-400 border-emerald-100 shadow-[0_0_12px_rgba(52,211,153,0.85)]';

                  const viralBoost = isViral ? Math.min(24, viralCount * 5) : 0;

                  return (
                    <RadarMarker
                      key={item.id}
                      position={[item.lat, item.lng]}
                      zIndex={isSelected ? 95 : (item.severity === 'critica' ? 60 : 35) + viralBoost}
                      title={`${item.municipio}${isViral ? ` (Viral · ${viralCount} reportes)` : ''}: ${item.headline}`}
                      onClick={() => setSelectedItem(item)}
                    >
                      {isTriangle ? (
                        <div
                          className={`relative flex items-center justify-center transition-transform ${
                            isSelected ? 'scale-125' : 'hover:scale-115'
                          }`}
                        >
                          <span className="absolute w-7 h-7 rounded-full bg-red-500/30 animate-ping" />
                          <div className="w-6 h-6 rounded-full bg-red-950/90 border border-red-400 flex items-center justify-center shadow-[0_0_14px_rgba(239,68,68,0.9)]">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                          </div>
                          {isViral && (
                            <span className="absolute -top-2 -right-2.5 px-1 rounded-full bg-orange-500 border border-amber-200 text-[9px] font-mono font-extrabold text-slate-950 leading-tight shadow">
                              ×{viralCount}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div
                          className={`relative flex items-center justify-center transition-transform ${
                            isSelected ? 'scale-130' : 'hover:scale-115'
                          }`}
                        >
                          {(item.isAlert || isViral) && (
                            <span
                              className={`absolute rounded-full animate-pulse ${
                                isViral
                                  ? 'w-7 h-7 bg-orange-400/30'
                                  : 'w-6 h-6 bg-amber-400/25'
                              }`}
                            />
                          )}
                          <span
                            className={`${isViral ? 'w-4.5 h-4.5' : 'w-4 h-4'} rounded-full border-2 block ${dotClasses}`}
                          />
                          {isViral && (
                            <span className="absolute -top-2 -right-2.5 px-1 rounded-full bg-orange-500 border border-amber-200 text-[9px] font-mono font-extrabold text-slate-950 leading-tight shadow">
                              ×{viralCount}
                            </span>
                          )}
                        </div>
                      )}
                    </RadarMarker>
                  );
                })}

                {/* Strategic Infrastructure & CRP Refineries Markers (Amuay, Cardón, Josefa Camejo, El Isiro) */}
                {monitorLayers.strategicInfra &&
                  (telemetryData?.facilities ?? []).map((fac) => {
                    const isAlert = fac.status === 'ALERTA INCIDENTE';
                    const isWatch = fac.status === 'ATENCION OSINT';
                    const ringColor = isAlert
                      ? 'bg-red-950/95 border-red-400 text-red-200 shadow-[0_0_16px_rgba(239,68,68,0.9)]'
                      : isWatch
                        ? 'bg-amber-950/95 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.85)]'
                        : 'bg-violet-950/95 border-violet-400 text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.8)]';
                    return (
                      <RadarMarker
                        key={`fac_${fac.id}`}
                        position={[fac.lat, fac.lng]}
                        zIndex={isAlert ? 78 : 52}
                        title={`${fac.name} (${fac.status}): ${fac.statusSummary}`}
                        onClick={() =>
                          setSelectedItem({
                            id: `fac_${fac.id}`,
                            origin: 'osint',
                            headline: `${fac.name} · ${fac.status}`,
                            summary: `${fac.statusSummary}. Clima local: ${fac.localTempC ?? '—'}°C, ráfagas ${fac.localWindGustsKmh ?? '—'} km/h. ${fac.telemetryNote}.`,
                            sourceName: 'VIGILANCIA ESTRATÉGICA CRP / SERVICIOS',
                            sourceUrl: fac.recentReports[0]?.sourceUrl,
                            credibility: 92,
                            corroboration: 'VERIFICADO',
                            category: 'servicios',
                            severity: isAlert ? 'critica' : isWatch ? 'alta' : 'baja',
                            isAlert: isAlert || isWatch,
                            municipio: fac.municipio,
                            eje: fac.eje,
                            sector: fac.shortName,
                            lat: fac.lat,
                            lng: fac.lng,
                            publishedLabel: 'TELEMETRÍA EN VIVO',
                            timestampMs: Date.now(),
                          })
                        }
                      >
                        <div className="relative flex items-center justify-center hover:scale-115 transition-transform">
                          <div
                            className={`w-6 h-6 rounded-md rotate-45 border flex items-center justify-center ${ringColor}`}
                          >
                            <Factory className="w-3.5 h-3.5 -rotate-45" />
                          </div>
                        </div>
                      </RadarMarker>
                    );
                  })}

                {/* Live USGS Earthquake Epicenters in Falcón & Gulf of Venezuela */}
                {monitorLayers.seismic &&
                  (telemetryData?.earthquakes ?? []).slice(0, 8).map((q) => (
                    <RadarMarker
                      key={`quake_${q.id}`}
                      position={[q.lat, q.lng]}
                      zIndex={q.severity === 'critica' ? 88 : 68}
                      title={`Sismo M${q.magnitude.toFixed(1)} · ${q.place} (${q.relativeTime})`}
                      onClick={() =>
                        setSelectedItem({
                          id: `quake_${q.id}`,
                          origin: 'osint',
                          headline: `Sismo M${q.magnitude.toFixed(1)} · ${q.place}`,
                          summary: `Profundidad: ${q.depthKm} km · Distancia a Coro: ${q.distanceCoroKm} km · Registrado ${q.relativeTime} por Red Sísmica USGS.`,
                          sourceName: 'RED SÍSMICA USGS',
                          sourceUrl: q.detailUrl,
                          credibility: 99,
                          corroboration: 'VERIFICADO',
                          category: 'clima',
                          severity: q.severity,
                          isAlert: q.magnitude >= 3.5,
                          municipio: q.inFalconDirect ? 'Estado Falcón' : 'Zona de Influencia',
                          eje: 'Eje Central',
                          sector: q.place,
                          lat: q.lat,
                          lng: q.lng,
                          publishedLabel: q.relativeTime,
                          timestampMs: q.timestampMs,
                        })
                      }
                    >
                      <div className="relative flex items-center justify-center hover:scale-115 transition-transform">
                        <span className="absolute w-9 h-9 rounded-full border border-orange-400/70 animate-ping" />
                        <div className="px-1.5 py-0.5 rounded-full bg-orange-950/95 border border-orange-400 text-orange-200 font-mono text-[9px] font-extrabold shadow-[0_0_14px_rgba(251,146,60,0.9)] flex items-center gap-0.5">
                          <Activity className="w-2.5 h-2.5" />
                          <span>M{q.magnitude.toFixed(1)}</span>
                        </div>
                      </div>
                    </RadarMarker>
                  ))}
                {/* HydroMeteo Live Weather & Coastal Wave Stations in 2D mode */}
                {monitorLayers.weatherStations &&
                  (telemetryData?.weather ?? []).map((w) => {
                    const isAlert = w.status === 'ALERTA';
                    const isWatch = w.status === 'PRECAUCION';
                    const badgeColor = isAlert
                      ? 'bg-red-950/95 border-red-400 text-red-100'
                      : isWatch
                        ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                        : 'bg-sky-950/95 border-sky-400/80 text-sky-100';
                    return (
                      <RadarMarker
                        key={`wx2d_${w.id}`}
                        position={[w.lat, w.lng]}
                        zIndex={isAlert ? 72 : 45}
                        title={`${w.city} (${w.status}): ${w.temperatureC}°C · Lluvia ${w.precipitationMm} mm`}
                        onClick={() =>
                          setSelectedItem({
                            id: `wx_${w.id}`,
                            origin: 'osint',
                            headline: `HidroMeteo ${w.city} · ${w.temperatureC}°C (${w.weatherLabel})`,
                            summary: `Estado: ${w.status}${w.alertReason ? ` (${w.alertReason})` : ''} · Precipitación: ${w.precipitationMm} mm · Viento: ${w.windSpeedKmh} km/h (ráfagas ${w.windGustsKmh} km/h) · Humedad: ${w.humidityPct}%.`,
                            sourceName: 'ESTACIÓN HIDROMETEO FALCÓN',
                            credibility: 98,
                            corroboration: 'VERIFICADO',
                            category: 'clima',
                            severity: isAlert ? 'critica' : isWatch ? 'alta' : 'baja',
                            isAlert: isAlert || isWatch,
                            municipio: w.municipio,
                            eje: w.eje,
                            sector: w.city,
                            lat: w.lat,
                            lng: w.lng,
                            publishedLabel: 'HIDROMETEO EN VIVO',
                            timestampMs: Date.now(),
                          })
                        }
                      >
                        <div
                          className={`px-1.5 py-0.5 rounded-full border font-mono text-[9px] font-bold shadow-md whitespace-nowrap flex items-center gap-1 ${badgeColor}`}
                        >
                          <CloudRain className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            {w.city.split(' ')[0]} {Math.round(w.temperatureC)}°
                          </span>
                        </div>
                      </RadarMarker>
                    );
                  })}

                {monitorLayers.weatherStations &&
                  (telemetryData?.marine ?? []).map((m) => (
                    <RadarMarker
                      key={`mar2d_${m.id}`}
                      position={[m.lat, m.lng]}
                      zIndex={m.status === 'ALERTA MARITIMA' ? 70 : 42}
                      title={`${m.zone}: Oleaje ${m.waveHeightM.toFixed(1)} m (${m.status})`}
                      onClick={() =>
                        setSelectedItem({
                          id: `mar_${m.id}`,
                          origin: 'osint',
                          headline: `Oleaje Costero ${m.zone} · ${m.waveHeightM.toFixed(1)} m (${m.status})`,
                          summary: `Altura de ola: ${m.waveHeightM.toFixed(1)} m · Período: ${m.wavePeriodS.toFixed(0)} s · Dirección: ${m.waveCompass} · Mar de fondo: ${m.swellHeightM.toFixed(1)} m. ${m.advisory}`,
                          sourceName: 'MONITOR MARÍTIMO FALCÓN',
                          credibility: 98,
                          corroboration: 'VERIFICADO',
                          category: 'clima',
                          severity:
                            m.status === 'ALERTA MARITIMA'
                              ? 'alta'
                              : m.status === 'PRECAUCION'
                                ? 'media'
                                : 'baja',
                          isAlert: m.status === 'ALERTA MARITIMA',
                          municipio: m.zone,
                          eje: m.eje,
                          sector: 'Litoral Falconiano',
                          lat: m.lat,
                          lng: m.lng,
                          publishedLabel: 'BOYA VIRTUAL EN VIVO',
                          timestampMs: Date.now(),
                        })
                      }
                    >
                      <div className="px-1.5 py-0.5 rounded-full bg-cyan-950/95 border border-cyan-400/80 text-cyan-100 font-mono text-[9px] font-bold shadow-md whitespace-nowrap flex items-center gap-1">
                        <Waves className="w-2.5 h-2.5 shrink-0" />
                        <span>{m.waveHeightM.toFixed(1)}m</span>
                      </div>
                    </RadarMarker>
                  ))}

                {/* Wildfire Susceptibility Zones in 2D mode */}
                {monitorLayers.fireRiskZones &&
                  (telemetryData?.fireRiskZones ?? []).map((zone) => {
                    const { score, level } = resolveFireZoneScoreForFrame(
                      zone,
                      activeForecastIndex
                    );
                    const colors = getFireRiskColor(level);
                    const handleSelectFireZone = () =>
                      setSelectedItem({
                        id: `fire_${zone.id}`,
                        origin: 'osint',
                        headline: `Riesgo Incendio ${level} (${score}/100) · ${zone.name}`,
                        summary: `${zone.biome}. Temp: ${zone.temperatureC}°C · Humedad: ${zone.humidityPct}% · Ráfagas: ${zone.windGustsKmh} km/h · Déficit VPD: ${zone.vpdKpa} kPa · Lluvia 24h: ${zone.rain24hMm} mm. ${zone.advisory}`,
                        sourceName: 'ÍNDICE FORESTAL HIDROMETEO FALCÓN',
                        credibility: 96,
                        corroboration: 'VERIFICADO',
                        category: 'clima',
                        severity:
                          level === 'EXTREMO'
                            ? 'critica'
                            : level === 'ALTO'
                              ? 'alta'
                              : level === 'MODERADO'
                                ? 'media'
                                : 'baja',
                        isAlert: level === 'EXTREMO' || level === 'ALTO',
                        municipio: zone.municipio,
                        eje: zone.eje,
                        sector: zone.shortName,
                        lat: zone.lat,
                        lng: zone.lng,
                        publishedLabel: 'MODELO INCENDIOS EN VIVO',
                        timestampMs: Date.now(),
                      });

                    return (
                      <React.Fragment key={`fire2d_${zone.id}`}>
                        <LeafletCircle
                          center={[zone.lat, zone.lng]}
                          radius={zone.radiusKm * 1000}
                          pathOptions={{
                            color: colors.stroke,
                            weight: level === 'EXTREMO' || level === 'ALTO' ? 2 : 1.3,
                            dashArray: '5 5',
                            opacity: 0.85,
                            fillColor: colors.fill,
                            fillOpacity:
                              level === 'EXTREMO'
                                ? 0.34
                                : level === 'ALTO'
                                  ? 0.25
                                  : level === 'MODERADO'
                                    ? 0.17
                                    : 0.11,
                          }}
                          eventHandlers={{
                            click: handleSelectFireZone,
                          }}
                        />
                        <RadarMarker
                          position={[zone.lat, zone.lng]}
                          zIndex={level === 'EXTREMO' ? 75 : level === 'ALTO' ? 62 : 46}
                          title={`${zone.name}: Riesgo de incendio ${level} (${score}/100)`}
                          onClick={handleSelectFireZone}
                        >
                          <div
                            className={`px-1.5 py-0.5 rounded-full border font-mono text-[9px] font-extrabold shadow-md whitespace-nowrap flex items-center gap-1 ${colors.badgeClass}`}
                          >
                            <Flame className="w-2.5 h-2.5 shrink-0" />
                            <span>
                              {zone.shortName} · {score}
                            </span>
                          </div>
                        </RadarMarker>
                      </React.Fragment>
                    );
                  })}
                  </LeafletMap>

                  {/* Animated Wind Streamlines & Precipitation Forecast Canvas Overlay in 2D mode */}
                  <FalconWeatherCanvasOverlay
                    projection={leafletProjection}
                    nodes={activeWeatherFrame?.nodes ?? []}
                    showPrecipitation={monitorLayers.satelliteRain}
                    showWind={monitorLayers.windFlow}
                    isSatelliteLiveFrame={Boolean(activeSatelliteTs)}
                    zIndexClass="z-[408]"
                  />

                  {/* Subtle World Monitor Tactical Emerald Grid Overlay in 2D dark mode */}
                  {mapStyle === '2d' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-[405] opacity-20"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(16,185,129,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.35) 1px, transparent 1px)',
                        backgroundSize: '36px 36px',
                      }}
                    />
                  )}
                </>
              )}

              {/* Right-Side Large Tactile Zoom Buttons (+ / -) matching World Monitor */}
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 z-[430] flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomAction({ delta: 1, seq: Date.now() })}
                  aria-label="Acercar zoom"
                  className="w-9 h-9 rounded-md bg-[#09120F]/90 hover:bg-[#11231C] border border-emerald-500/35 text-slate-100 flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomAction({ delta: -1, seq: Date.now() })}
                  aria-label="Alejar zoom"
                  className="w-9 h-9 rounded-md bg-[#09120F]/90 hover:bg-[#11231C] border border-emerald-500/35 text-slate-100 flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>

              {/* Bottom-Left "capas ▸" & Bottom-Center "LEYENDA ▸" Controls */}
              <div className="absolute bottom-2.5 left-2.5 right-14 z-[430] flex items-center gap-2 pointer-events-none">
                <div className="relative pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setLayersPopoverOpen((v) => !v);
                      setLegendPopoverOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09120F]/92 border border-emerald-500/35 text-slate-200 hover:text-white font-mono text-[11px] font-semibold shadow-lg cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-emerald-400" />
                    <span>capas ▸</span>
                  </button>
                  {layersPopoverOpen && (
                    <div className="absolute bottom-10 left-0 w-56 rounded-lg bg-[#0A130F]/98 border border-emerald-500/40 p-2.5 shadow-2xl space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300 uppercase pb-1 border-b border-slate-800">
                        <span>Capas Falcón Monitor</span>
                        <button
                          type="button"
                          onClick={() => setLayersPopoverOpen(false)}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {(
                        [
                          { key: 'satelliteRain', label: 'Satélite IR y Lluvias (+24h)' },
                          { key: 'windFlow', label: 'Flujo y Velocidad del Viento' },
                          { key: 'fireRiskZones', label: 'Áreas Susceptibles a Incendios' },
                          { key: 'osintNews', label: 'Prensa Regional Falcón' },
                          { key: 'socialNews', label: 'Redes Sociales Falcón' },
                          { key: 'sscIncidents', label: 'Novedades SSC' },
                          { key: 'gedoZones', label: 'Alertas GEDO' },
                          { key: 'commissions', label: 'Comisiones Activas / S.O.S' },
                          { key: 'drones', label: 'Vuelos Dron (VANT)' },
                          { key: 'strategicInfra', label: 'Refinerías CRP y Servicios' },
                          { key: 'weatherStations', label: 'Clima y Oleaje (HidroMeteo)' },
                          { key: 'seismic', label: 'Sismos en Vivo (USGS)' },
                          { key: 'municipalities', label: '25 Municipios' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setMonitorLayers((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                          }
                          className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-emerald-950/60 text-xs text-slate-200 cursor-pointer"
                        >
                          <span>{opt.label}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              monitorLayers[opt.key]
                                ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                                : 'border-slate-600'
                            }`}
                          >
                            {monitorLayers[opt.key] && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setLegendPopoverOpen((v) => !v);
                      setLayersPopoverOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09120F]/92 border border-emerald-500/35 text-slate-200 hover:text-white font-mono text-[11px] font-semibold shadow-lg cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    <span>LEYENDA ▸</span>
                  </button>
                  {legendPopoverOpen && (
                    <div className="absolute bottom-10 left-0 w-64 rounded-lg bg-[#0A130F]/98 border border-emerald-500/40 p-3 shadow-2xl space-y-2 text-[11px]">
                      <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300 uppercase pb-1 border-b border-slate-800">
                        <span>Simbología Falcón</span>
                        <button
                          type="button"
                          onClick={() => setLegendPopoverOpen(false)}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Alerta Crítica / GEDO / S.O.S</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <span className="w-3 h-3 rounded-full bg-pink-500 border border-pink-200 shrink-0" />
                        <span>Redes Sociales (IG / X / FB / YT / TT / TG)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <span className="w-3 h-3 rounded-full bg-amber-500 border border-amber-200 shrink-0" />
                        <span>Prensa Regional / Novedad Alta</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <span className="w-3 h-3 rounded-full bg-emerald-400 border border-emerald-100 shrink-0" />
                        <span>Reporte Situacional / Preventivo</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <span className="w-3 h-3 rounded-full bg-violet-500 border border-violet-200 shrink-0" />
                        <span>Patrullaje Aéreo Dron (VANT)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <Factory className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                        <span>Refinerías CRP (Amuay/Cardón) y Servicios</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span>Satélite IR y Previsión de Lluvia (mm/h)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <Wind className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                        <span>Líneas de Flujo y Velocidad del Viento (km/h)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span>Susceptibilidad Incendios (Bajo → Extremo)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <Waves className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span>Oleaje Litoral Costero (m)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-200">
                        <Activity className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                        <span>Epicentro Sísmico en Vivo (USGS)</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Unified Satellite IR + 24h Forecast Animation Player */}
          {!mapCollapsed && anyAtmosphericLayerActive && weatherSteps.length > 0 && (
            <FalconWeatherTimelineBar
              steps={weatherSteps}
              activeStepIndex={weatherStepIndex}
              isPlaying={weatherPlaying}
              playbackSpeed={weatherPlaybackSpeed}
              showPrecipitation={monitorLayers.satelliteRain}
              showWind={monitorLayers.windFlow}
              showFireRisk={monitorLayers.fireRiskZones}
              onTogglePlay={() => setWeatherPlaying((v) => !v)}
              onStepChange={(nextIdx) => {
                setWeatherPlaying(false);
                setWeatherStepIndex(nextIdx);
              }}
              onToggleSpeed={() =>
                setWeatherPlaybackSpeed((s) => (s === 1 ? 2 : 1))
              }
            />
          )}

          {/* Selected Radar Hotspot Quick Detail Bar */}
          {selectedItem && (
            <div className="px-3.5 py-2.5 bg-[#0B1712] border-t border-emerald-500/35 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${
                      CATEGORY_BADGE_CLASSES[selectedItem.category]
                    }`}
                  >
                    {CATEGORY_LABELS[selectedItem.category]}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-300 font-semibold">
                    {selectedItem.municipio} · {selectedItem.eje}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {selectedItem.sourceName} · CRED {selectedItem.credibility}
                  </span>
                  {selectedItem.viralCount && selectedItem.viralCount > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-950/90 border border-orange-400/60 text-orange-200 font-mono text-[10px] font-bold">
                      VIRAL · {selectedItem.viralCount} reportes
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-white mt-1">
                  {selectedItem.headline}
                </p>
                {selectedItem.summary && (
                  <p className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                    {selectedItem.summary}
                  </p>
                )}
                {selectedItem.relatedSources && selectedItem.relatedSources.length > 0 && (
                  <p className="text-[10px] font-mono text-amber-300/90 mt-0.5 truncate">
                    También reportado en: {selectedItem.relatedSources.join(' · ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLocateOnMainMap(selectedItem.lat, selectedItem.lng, 13)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Mapa Operativo
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-md bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
                  aria-label="Cerrar detalle"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Golden "PARTE SITUACIONAL · FALCÓN" Command Bar (100% live automatic synthesis, zero API quota) */}
        <section className="rounded-xl border border-amber-500/45 bg-gradient-to-r from-[#1A1408] via-[#151109] to-[#111510] overflow-hidden shadow-lg">
          <div className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-mono text-[11px] font-extrabold tracking-wider text-amber-400 uppercase">
                  PARTE SITUACIONAL · FALCÓN
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-mono text-[9px] font-bold">
                  AUTOMÁTICO · EN VIVO
                </span>
              </div>
              <p className="text-xs sm:text-sm text-amber-50/95 font-mono mt-0.5">
                Consolida alertas, novedades SSC y prensa regional de hoy en los 5 ejes de Falcón...
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (analystOpen) {
                    setAnalystOpen(false);
                  } else {
                    handleRunAnalyst();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-extrabold transition-colors cursor-pointer"
              >
                <span>{analystOpen ? 'Ocultar' : 'Abrir →'}</span>
                {analystOpen && <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Expandable Live Situational Synthesis Panel */}
          {analystOpen && (
            <div className="px-3.5 pb-4 pt-2 border-t border-amber-500/25 bg-[#0C0F0D]/90 space-y-3">
              {/* Optional Topic / Municipality Focus Filter */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  type="text"
                  value={analystQuestion}
                  onChange={(e) => setAnalystQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleRunAnalyst();
                    }
                  }}
                  placeholder="Filtrar parte por municipio o tema (ej: Punto Fijo, vialidad, agua, Morrocoy)..."
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#070C0A] border border-slate-700 focus:border-amber-400 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRunAnalyst()}
                  disabled={analystLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-mono text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {analystLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Actualizar Parte</span>
                </button>
              </div>

              {analystError && (
                <div className="rounded-lg border border-amber-500/50 bg-amber-950/40 px-3 py-2.5 text-xs text-amber-100 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{analystError}</span>
                </div>
              )}

              {analystData && (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] font-extrabold border ${
                          analystData.threatLevel === 'CRITICO'
                            ? 'bg-red-600 border-red-300 text-white'
                            : analystData.threatLevel === 'ELEVADO'
                              ? 'bg-orange-600 border-orange-300 text-white'
                              : analystData.threatLevel === 'MODERADO'
                                ? 'bg-amber-600 border-amber-300 text-white'
                                : 'bg-emerald-700 border-emerald-400 text-white'
                        }`}
                      >
                        NIVEL: {analystData.threatLevel}
                      </span>
                      <h3 className="text-sm font-bold text-white">{analystData.headline}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyBriefing()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedNotice ? 'Copiado' : 'Copiar'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadBriefing}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        TXT
                      </button>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#08100C] border border-slate-800 rounded-lg p-3">
                    {analystData.executiveSummary}
                  </p>

                  {analystData.axisAssessments.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                      {analystData.axisAssessments.map((ax) => (
                        <div
                          key={ax.eje}
                          className="rounded-lg bg-[#08100C] border border-slate-800 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[11px] font-bold text-white truncate">
                              {ax.eje}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                                ax.status === 'ALERTA'
                                  ? 'bg-red-900/90 text-red-200'
                                  : ax.status === 'VIGILANCIA'
                                    ? 'bg-amber-900/90 text-amber-200'
                                    : 'bg-emerald-900/90 text-emerald-200'
                              }`}
                            >
                              {ax.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug">{ax.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {analystData.keyRisks.length > 0 && (
                      <div className="rounded-lg bg-red-950/20 border border-red-500/30 p-3 space-y-1.5">
                        <h4 className="font-mono text-[11px] font-bold uppercase text-red-300 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Riesgos Prioritarios en Falcón
                        </h4>
                        <ul className="space-y-1 text-xs text-slate-200 list-disc list-inside">
                          {analystData.keyRisks.map((risk, idx) => (
                            <li key={idx}>{risk}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analystData.recommendations.length > 0 && (
                      <div className="rounded-lg bg-emerald-950/20 border border-emerald-500/30 p-3 space-y-1.5">
                        <h4 className="font-mono text-[11px] font-bold uppercase text-emerald-300 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          Recomendaciones Tácticas SSC / Polifalcón
                        </h4>
                        <ul className="space-y-1 text-xs text-slate-200 list-disc list-inside">
                          {analystData.recommendations.map((rec, idx) => (
                            <li key={idx}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {analystData.sources.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-mono text-slate-400">Fuentes consultadas:</span>
                      {analystData.sources.map((src, i) => {
                        const safe = sanitizeExternalUrl(src.uri);
                        if (!safe) return null;
                        return (
                          <a
                            key={i}
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-emerald-400 text-emerald-300 hover:text-emerald-200 transition-colors"
                          >
                            <span className="max-w-[160px] truncate">{src.title}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Live Environmental, Marine Wave, USGS Seismic & CRP Refineries Telemetry (Zero Quota / Free) */}
        <FalconTelemetryPanel
          data={telemetryData}
          loading={telemetryLoading}
          error={telemetryError}
          onRefresh={() => void fetchTelemetry(true)}
          onFocusMap={(lat, lng, zoom) => {
            setMapCollapsed(false);
            setCameraTarget({ lat, lng, zoom: zoom ?? 11, seq: Date.now() });
          }}
        />

        {/* Live Per-Axis Situational Strip (Real-time RSS + SSC Falcón counts, zero AI quota) */}
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {liveAxisOverview.map((ax) => {
            const isSelected = selectedAxis === ax.eje;
            const statusClasses =
              ax.status === 'ALERTA'
                ? 'bg-red-950/90 border-red-500/50 text-red-200'
                : ax.status === 'VIGILANCIA'
                  ? 'bg-amber-950/80 border-amber-500/45 text-amber-200'
                  : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300';
            return (
              <button
                key={ax.eje}
                type="button"
                onClick={() => handleSelectAxis(ax.eje)}
                className={`text-left rounded-lg border px-2.5 py-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-950/55 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                    : 'bg-[#09110E] border-slate-800/90 hover:border-emerald-600/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-slate-100 truncate">
                    {ax.eje}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-extrabold shrink-0 ${statusClasses}`}
                  >
                    {ax.status}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] text-slate-400">
                  <span>{ax.newsCount} OSINT</span>
                  <span>·</span>
                  <span>{ax.sscCount} SSC</span>
                  {ax.alertCount > 0 && (
                    <span className="text-amber-300 font-bold ml-auto">
                      ⚡ {ax.alertCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </section>

        {/* World Monitor Style Horizontal Category & Social Network Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'alertas', label: `⚡ Alertas (${alertCount})`, tone: 'amber' },
              { id: 'redes', label: `Redes Sociales (${socialCounts.total})`, tone: 'pink' },
              { id: 'instagram', label: `Instagram (${socialCounts.instagram})`, tone: 'pink' },
              { id: 'gerardo_moron', label: `@version_moron_gerardo (${socialCounts.gerardo_moron})`, tone: 'pink' },
              { id: 'notivelita', label: `@notivelita (${socialCounts.notivelita})`, tone: 'pink' },
              { id: 'x', label: `X (${socialCounts.x})`, tone: 'sky' },
              { id: 'facebook', label: `Facebook (${socialCounts.facebook})`, tone: 'blue' },
              { id: 'youtube', label: `YouTube (${socialCounts.youtube})`, tone: 'rose' },
              { id: 'tiktok', label: `TikTok (${socialCounts.tiktok})`, tone: 'cyan' },
              { id: 'telegram', label: `Telegram (${socialCounts.telegram})`, tone: 'sky' },
              { id: 'seguridad', label: 'Seguridad' },
              { id: 'inteligencia', label: 'Inteligencia' },
              { id: 'vialidad', label: 'Vialidad' },
              { id: 'servicios', label: 'Servicios' },
              { id: 'clima', label: 'Clima / Costas' },
            ] as const
          ).map((pill) => {
            const active = selectedCategory === pill.id;
            const tone = 'tone' in pill ? pill.tone : undefined;
            const socialPillCount =
              pill.id === 'redes'
                ? socialCounts.total
                : pill.id === 'instagram'
                  ? socialCounts.instagram
                  : pill.id === 'gerardo_moron'
                    ? socialCounts.gerardo_moron
                    : pill.id === 'notivelita'
                      ? socialCounts.notivelita
                      : pill.id === 'x'
                        ? socialCounts.x
                        : pill.id === 'facebook'
                          ? socialCounts.facebook
                          : pill.id === 'youtube'
                            ? socialCounts.youtube
                            : pill.id === 'tiktok'
                              ? socialCounts.tiktok
                              : pill.id === 'telegram'
                                ? socialCounts.telegram
                                : null;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(pill.id);
                  if (socialPillCount === 0) {
                    void fetchOsintFeed({
                      axis: selectedAxis,
                      category: pill.id,
                      query: searchTerm.trim(),
                    });
                  }
                }}
                className={`px-3.5 py-1.5 rounded-full font-mono text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950 border-white shadow-sm'
                    : tone === 'amber'
                      ? 'bg-amber-950/40 text-amber-300 border-amber-500/60 hover:bg-amber-900/50'
                      : tone === 'pink'
                        ? 'bg-pink-950/40 text-pink-200 border-pink-500/55 hover:bg-pink-900/50'
                        : tone === 'sky'
                          ? 'bg-sky-950/40 text-sky-200 border-sky-500/50 hover:bg-sky-900/50'
                          : tone === 'blue'
                            ? 'bg-blue-950/40 text-blue-200 border-blue-500/50 hover:bg-blue-900/50'
                            : tone === 'rose'
                              ? 'bg-rose-950/40 text-rose-200 border-rose-500/50 hover:bg-rose-900/50'
                              : tone === 'cyan'
                                ? 'bg-cyan-950/40 text-cyan-200 border-cyan-500/50 hover:bg-cyan-900/50'
                                : 'bg-[#0C1310] text-slate-300 border-slate-700/80 hover:border-slate-500 hover:text-white'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Live Intelligence & Regional News Feed ("NOTICIAS DE FALCÓN") */}
        <section className="rounded-xl border border-slate-800/90 bg-[#0A100E] overflow-hidden shadow-xl">
          <div className="px-4 py-3 border-b border-slate-800/90 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-xs sm:text-sm font-bold tracking-widest uppercase text-slate-100">
                NOTICIAS Y ALERTAS DE FALCÓN
              </h2>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono text-[11px] text-slate-400">
                ({combinedFeed.length})
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {osintUpdatedAt && (
                <span className="hidden sm:inline font-mono text-[10px] text-slate-400 mr-1">
                  OSINT: {new Date(osintUpdatedAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
              <button
                type="button"
                onClick={handleDownloadBriefing}
                className="p-1.5 rounded-md bg-[#111C18] border border-slate-700/80 hover:border-emerald-400 text-slate-300 hover:text-white cursor-pointer"
                title="Descargar boletín situacional (.txt)"
                aria-label="Descargar boletín situacional"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleRunAnalyst()}
                className="p-1.5 rounded-md bg-amber-950/60 border border-amber-500/50 hover:bg-amber-900/70 text-amber-300 cursor-pointer"
                title="Abrir Parte Situacional Automático"
                aria-label="Abrir Parte Situacional Automático"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void fetchOsintFeed({ forceRefresh: true })}
                disabled={osintLoading}
                className="p-1.5 rounded-md bg-[#111C18] border border-slate-700/80 hover:border-emerald-400 text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                title="Refrescar noticias en vivo de Falcón"
                aria-label="Refrescar noticias en vivo de Falcón"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${osintLoading ? 'animate-spin text-emerald-400' : ''}`} />
              </button>
            </div>
          </div>

          {osintError && (
            <div className="mx-4 mt-3 rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
              <span>{osintError}</span>
              <button
                type="button"
                onClick={() => void fetchOsintFeed({ forceRefresh: true })}
                className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 font-semibold cursor-pointer shrink-0"
              >
                Reintentar
              </button>
            </div>
          )}

          {osintLoading && combinedFeed.length === 0 ? (
            <div className="py-12 px-4 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <p className="font-mono text-xs">
                Rastreando medios regionales y alertas en los 25 municipios del Estado Falcón...
              </p>
            </div>
          ) : combinedFeed.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2">
              <p className="font-mono text-xs text-slate-400">
                No hay alertas ni noticias que coincidan con el filtro actual en Falcón.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedAxis('Todos');
                  setSelectedCategory('todos');
                  setSearchTerm('');
                  void fetchOsintFeed({ axis: 'Todos', category: 'todos', query: '', forceRefresh: true });
                }}
                className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-semibold cursor-pointer"
              >
                Ver todo el Estado Falcón
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {combinedFeed.map((item) => {
                const safeLink = sanitizeExternalUrl(item.sourceUrl);
                const socialMeta = isSocialChannel(item.sourceChannel)
                  ? SOCIAL_CHANNEL_META[item.sourceChannel]
                  : null;
                const leftBarColor =
                  item.severity === 'critica'
                    ? 'border-l-red-500'
                    : socialMeta
                      ? socialMeta.barClass
                      : item.severity === 'alta'
                        ? 'border-l-amber-500'
                        : item.origin === 'ssc_drone'
                          ? 'border-l-violet-500'
                          : 'border-l-emerald-500';
                return (
                  <article
                    key={item.id}
                    className={`border-l-[3px] ${leftBarColor} px-4 py-3.5 hover:bg-[#0F1915] transition-colors space-y-1.5`}
                  >
                    {/* Metadata Row matching World Monitor card anatomy */}
                    <div className="flex items-center flex-wrap gap-1.5 text-[10px] font-mono">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          socialMeta ? socialMeta.dotClass : 'bg-slate-200'
                        }`}
                      />
                      <span className="font-bold text-slate-300 uppercase tracking-wide">
                        {item.sourceName}
                      </span>
                      {socialMeta && (
                        <span
                          className={`px-1.5 py-0.5 rounded border font-bold ${socialMeta.badgeClass}`}
                        >
                          {socialMeta.label}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 font-bold">
                        CRED {item.credibility}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                        {item.corroboration}
                      </span>
                      {item.viralCount && item.viralCount > 1 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-orange-950/90 border border-orange-400/60 text-orange-200 font-bold"
                          title={
                            item.relatedSources?.length
                              ? `También en: ${item.relatedSources.join(', ')}`
                              : `${item.viralCount} publicaciones agrupadas de esta noticia`
                          }
                        >
                          VIRAL · {item.viralCount} reportes
                        </span>
                      )}
                      {item.isAlert && (
                        <span className="px-1.5 py-0.5 rounded bg-red-950/90 border border-red-500/60 text-red-300 font-bold">
                          ALERTA
                        </span>
                      )}
                    </div>

                    {/* Category + Municipality Pills */}
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold ${
                          CATEGORY_BADGE_CLASSES[item.category]
                        }`}
                      >
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#0E1B16] border border-emerald-800/70 font-mono text-[10px] text-emerald-300">
                        {item.municipio} · {item.eje}
                      </span>
                    </div>

                    {/* Headline & Summary */}
                    <h3 className="text-sm sm:text-[15px] font-bold text-white leading-snug">
                      {item.headline}
                    </h3>
                    {item.summary && (
                      <p className="text-xs text-slate-300 leading-relaxed">{item.summary}</p>
                    )}

                    {/* Card Footer: Actions & Timestamp */}
                    <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItem(item);
                            setMapCollapsed(false);
                            setCameraTarget({
                              lat: item.lat,
                              lng: item.lng,
                              zoom: 12,
                              seq: Date.now(),
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#12201A] hover:bg-emerald-900/60 border border-emerald-700/60 text-[11px] font-mono text-emerald-200 cursor-pointer"
                        >
                          <Radar className="w-3 h-3" />
                          Ubicar
                        </button>
                        <button
                          type="button"
                          onClick={() => onLocateOnMainMap(item.lat, item.lng, 13)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-200 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3 text-sky-400" />
                          Mapa Operativo
                        </button>
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-sky-300 hover:text-sky-200"
                          >
                            <span>Fuente</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {item.origin === 'osint' && canOperateOsint && onRegisterLiveOsintItem && (
                          isFeedItemRegisteredAsAlert(item) ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-950/70 border border-emerald-500/45 text-[11px] font-mono font-bold text-emerald-300">
                              <Check className="w-3 h-3" />
                              En Alertas OSINT
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={registeringFeedId === item.id}
                              onClick={async () => {
                                try {
                                  setRegisteringFeedId(item.id);
                                  await onRegisterLiveOsintItem(item);
                                } finally {
                                  setRegisteringFeedId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-600/90 hover:bg-sky-500 disabled:opacity-60 border border-sky-400/50 text-[11px] font-mono font-bold text-white cursor-pointer"
                              title="Registrar esta noticia en Alertas OSINT Registradas para verificación y seguimiento en mapa"
                            >
                              {registeringFeedId === item.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Plus className="w-3 h-3" />
                              )}
                              Registrar Alerta OSINT
                            </button>
                          )
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {item.origin === 'ssc_commission' || item.origin === 'ssc_gedo'
                          ? item.publishedLabel
                          : item.timestampMs
                            ? formatRelativeTimeEs(item.timestampMs)
                            : item.publishedLabel}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Grounded Web Sources Footer */}
          {osintSources.length > 0 && (
            <div className="px-4 py-2.5 bg-[#070C0A] border-t border-slate-800/90 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-400">
              <span className="text-emerald-400 font-bold">Fuentes OSINT verificadas:</span>
              {osintSources.slice(0, 8).map((src, idx) => {
                const safe = sanitizeExternalUrl(src.uri);
                if (!safe) return null;
                return (
                  <a
                    key={idx}
                    href={safe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 hover:border-emerald-500/60 text-slate-300 hover:text-emerald-200"
                  >
                    <span className="max-w-[140px] truncate">{src.title}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                );
              })}
            </div>
          )}
        </section>
        </>
        )}
      </div>
    </div>
  );
};
