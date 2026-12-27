import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Radar,
  Plane,
  Ship,
  Play,
  Pause,
  Search,
  Anchor,
  Layers,
  Radio,
  ShieldAlert,
  Crosshair,
  Maximize2,
  Minimize2,
  RefreshCw,
  AlertTriangle,
  X,
  BookmarkPlus,
  Trash2,
  Lock,
  Eye,
  Compass,
  Navigation,
  MapPin,
} from 'lucide-react';
import {
  AEROMAR_CATEGORY_LABELS,
  AEROMAR_GEOFENCES,
  INITIAL_SIMULATED_AIRCRAFT,
  INITIAL_SIMULATED_SHIPS,
  advanceSimulatedTrack,
  extrapolateLiveTrack,
  mergeLiveOpenSkyTracks,
  type AeroMarCaptureRecord,
  type AeroMarCategory,
  type AeroMarDomain,
  type AeroMarSource,
  type AeroMarTrack,
} from '../data/aeromarData';
import type { PhotoCacheEntry } from '../lib/aeromarMedia';
import { fetchOpenSky, type OpenSkySyncReport } from '../lib/openskyClient';
import { fetchLiveAis, type AisSyncReport } from '../lib/aisClient';
import {
  AeroMarLightboxModal,
  AeroMarModelPhotoCard,
  AeroMarOpenSkyModal,
} from './AeroMarModelModal';

type BaseLayerKey = 'oscuro' | 'estandar' | 'satelite';
type RadarDataMode = 'live' | 'simulado';
type FilterMode =
  | 'todos'
  | 'aereo'
  | 'maritimo'
  | 'geocerca'
  | AeroMarCategory;

interface AeroMarMonitorViewProps {
  isCommandAdmin: boolean;
  officerLabel: string;
  captures: AeroMarCaptureRecord[];
  onSaveCapture?: (payload: {
    trackId: string;
    domain: 'aereo' | 'maritimo';
    callsign: string;
    identifier: string;
    modelName: string;
    geofenceId: string;
    geofenceName: string;
    severity: 'informativa' | 'atencion' | 'alerta';
    lat: number;
    lng: number;
    headingDeg: number;
    speedKts: number;
    altitudeFt: number;
    source: 'simulado' | 'opensky_live';
    observacion: string;
  }) => Promise<void>;
  onDeleteCapture?: (captureId: string) => Promise<void>;
  onLocateOnMainMap?: (lat: number, lng: number, zoom?: number) => void;
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTrackAccentColor(track: AeroMarTrack): string {
  if (track.domain === 'maritimo') {
    if (track.category === 'tanquero') return '#ef4444';
    if (track.category === 'guardacostas') return '#10b981';
    if (track.category === 'carguero') return '#38bdf8';
    return '#22d3ee';
  }
  if (track.source === 'opensky_live') return '#fbbf24';
  if (track.category === 'militar_osc') return '#f43f5e';
  if (track.category === 'privado') return '#c084fc';
  return '#f59e0b';
}

function createTrackDivIcon(track: AeroMarTrack, selected: boolean): L.DivIcon {
  const color = getTrackAccentColor(track);
  const rot = Number.isFinite(track.headingDeg) ? track.headingDeg : 0;
  const safeCallsign = escapeHtml(track.callsign);
  const isStationaryLiveShip =
    track.domain === 'maritimo' && track.source === 'ais_live' && track.speedKts < 1;
  const showLabel = selected || track.domain === 'aereo' || !isStationaryLiveShip;
  const ring = selected
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;border:2px solid #ffffff;box-shadow:0 0 12px ${color};pointer-events:none;"></span>`
    : '';

  const svgIcon =
    track.domain === 'maritimo'
      ? isStationaryLiveShip
        ? `<svg width="16" height="16" viewBox="0 0 16 16" style="filter:drop-shadow(0 0 4px ${color}aa);">
            <circle cx="8" cy="8" r="5.2" fill="${color}" stroke="#041017" stroke-width="1.8"/>
          </svg>`
        : `<svg width="24" height="24" viewBox="0 0 26 26" style="transform:rotate(${rot}deg);filter:drop-shadow(0 0 5px ${color}88);">
            <path d="M13 2 L20 19 L13 23 L6 19 Z" fill="${color}" stroke="#041017" stroke-width="1.6"/>
            <circle cx="13" cy="12" r="2.2" fill="#e0f2fe"/>
          </svg>`
      : track.svgVariant === 'helicopter'
        ? `<svg width="26" height="26" viewBox="0 0 26 26" style="transform:rotate(${rot}deg);filter:drop-shadow(0 0 5px ${color}88);">
            <line x1="4" y1="13" x2="22" y2="13" stroke="#e2e8f0" stroke-width="1.8"/>
            <line x1="13" y1="4" x2="13" y2="22" stroke="#e2e8f0" stroke-width="1.8"/>
            <circle cx="13" cy="13" r="4.8" fill="${color}" stroke="#041017" stroke-width="1.4"/>
          </svg>`
        : `<svg width="26" height="26" viewBox="0 0 26 26" style="transform:rotate(${rot}deg);filter:drop-shadow(0 0 5px ${color}88);">
            <path d="M13 2 L15.4 9.5 L23.5 13.5 L23.5 15.8 L15.4 14.1 L15.1 20.2 L18.4 22.3 L18.4 24 L13 22.4 L7.6 24 L7.6 22.3 L10.9 20.2 L10.6 14.1 L2.5 15.8 L2.5 13.5 L10.6 9.5 Z" fill="${color}" stroke="#041017" stroke-width="1.2"/>
          </svg>`;

  const labelHtml = showLabel
    ? `<span style="margin-top:1px;padding:1px 5px;border-radius:4px;background:rgba(4,10,16,0.88);border:1px solid ${selected ? '#ffffff' : `${color}70`};color:#f8fafc;font-size:9px;font-weight:700;font-family:ui-monospace,monospace;white-space:nowrap;letter-spacing:0.02em;line-height:1.25;">
        ${safeCallsign}
      </span>`
    : '';

  const boxSize = isStationaryLiveShip ? 18 : 26;
  const html = `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
      <div style="position:relative;width:${boxSize}px;height:${boxSize}px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        ${svgIcon}
      </div>
      ${labelHtml}
    </div>
  `;

  return L.divIcon({
    html,
    className: 'aeromar-track-marker',
    iconSize: isStationaryLiveShip && !selected ? [18, 18] : [28, 38],
    iconAnchor: isStationaryLiveShip && !selected ? [9, 9] : [14, 14],
  });
}

export const AeroMarMonitorView: React.FC<AeroMarMonitorViewProps> = ({
  isCommandAdmin,
  officerLabel,
  captures,
  onSaveCapture,
  onDeleteCapture,
  onLocateOnMainMap,
}) => {
  // Data mode: default strictly to LIVE REAL feeds (ADS-B + AIS); Tactical Simulation is an explicit separate mode
  const [radarMode, setRadarMode] = useState<RadarDataMode>('live');

  // Simulation & live ADS-B + AIS track states
  const [simTracks, setSimTracks] = useState<AeroMarTrack[]>(() => [
    ...INITIAL_SIMULATED_SHIPS,
    ...INITIAL_SIMULATED_AIRCRAFT,
  ]);
  const [liveAircraft, setLiveAircraft] = useState<AeroMarTrack[]>([]);
  const [liveVessels, setLiveVessels] = useState<AeroMarTrack[]>([]);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 5 | 10>(1);
  const [paused, setPaused] = useState(false);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterMode>('todos');
  const [baseLayerKey, setBaseLayerKey] = useState<BaseLayerKey>('oscuro');
  const [showAircraftLayer, setShowAircraftLayer] = useState(true);
  const [showShipsLayer, setShowShipsLayer] = useState(true);
  const [showTrailsLayer, setShowTrailsLayer] = useState(true);
  const [showGeofenceLayer, setShowGeofenceLayer] = useState(true);

  // Selection, panels & modals
  const [selectedTrackId, setSelectedTrackId] = useState<string>('');
  const [rightTab, setRightTab] = useState<'ficha' | 'capturas'>('ficha');
  const [expandedMap, setExpandedMap] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoCacheEntry | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [openSkyModalOpen, setOpenSkyModalOpen] = useState(false);

  // Live ADS-B & AIS sync diagnostics
  const [openSkyReport, setOpenSkyReport] = useState<OpenSkySyncReport | null>(null);
  const [aisReport, setAisReport] = useState<AisSyncReport | null>(null);
  const [feedsSyncing, setFeedsSyncing] = useState(false);
  const [lastSuccessfulSyncIso, setLastSuccessfulSyncIso] = useState<string | null>(null);
  const [lastSuccessfulAisSyncIso, setLastSuccessfulAisSyncIso] = useState<string | null>(null);

  // Admin geofence capture form
  const [captureSeverity, setCaptureSeverity] = useState<'informativa' | 'atencion' | 'alerta'>('atencion');
  const [captureNote, setCaptureNote] = useState('');
  const [savingCapture, setSavingCapture] = useState(false);
  const [deletingCaptureId, setDeletingCaptureId] = useState<string | null>(null);

  // Global non-intrusive error banner
  const [radarError, setRadarError] = useState<string | null>(null);

  // Live radar sweep clock
  const [lastTickTimeStr, setLastTickTimeStr] = useState<string>(() =>
    new Date().toLocaleTimeString('es-VE', { hour12: false })
  );

  // Imperative Leaflet refs (hardened architecture + persistent in-place marker registry)
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<Record<BaseLayerKey, L.Layer> | null>(null);
  const aircraftLayerRef = useRef<L.LayerGroup | null>(null);
  const shipsLayerRef = useRef<L.LayerGroup | null>(null);
  const trailLayerRef = useRef<L.LayerGroup | null>(null);
  const geofenceLayerRef = useRef<L.LayerGroup | null>(null);
  const markersRegistryRef = useRef<
    Map<
      string,
      {
        marker: L.Marker;
        domain: AeroMarDomain;
        headingDeg: number;
        selected: boolean;
        callsign: string;
        source: AeroMarSource;
      }
    >
  >(new Map());
  const trailsRegistryRef = useRef<Map<string, L.Polyline>>(new Map());

  // Track dataset: strictly real live telemetry in 'live' mode; strictly local simulation in 'simulado' mode
  const allTracks = useMemo(() => {
    if (radarMode === 'simulado') return simTracks;
    return [...liveAircraft, ...liveVessels];
  }, [radarMode, simTracks, liveAircraft, liveVessels]);

  // Exact counts for filters
  const counts = useMemo(() => {
    const c = {
      todos: allTracks.length,
      aereo: 0,
      maritimo: 0,
      geocerca: 0,
      comercial: 0,
      militar_osc: 0,
      privado: 0,
      tanquero: 0,
      carguero: 0,
      guardacostas: 0,
      pesquero_remolcador: 0,
    };
    for (const t of allTracks) {
      if (t.domain === 'aereo') c.aereo += 1;
      else c.maritimo += 1;
      if (t.geofenceIds.length > 0) c.geocerca += 1;
      c[t.category] += 1;
    }
    return c;
  }, [allTracks]);

  // Filtered tracks for list & map
  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTracks.filter((t) => {
      if (activeFilter === 'aereo' && t.domain !== 'aereo') return false;
      if (activeFilter === 'maritimo' && t.domain !== 'maritimo') return false;
      if (activeFilter === 'geocerca' && t.geofenceIds.length === 0) return false;
      if (
        activeFilter !== 'todos' &&
        activeFilter !== 'aereo' &&
        activeFilter !== 'maritimo' &&
        activeFilter !== 'geocerca' &&
        t.category !== activeFilter
      ) {
        return false;
      }

      if (!q) return true;
      return (
        t.callsign.toLowerCase().includes(q) ||
        t.modelName.toLowerCase().includes(q) ||
        t.operator.toLowerCase().includes(q) ||
        t.identifier.toLowerCase().includes(q) ||
        t.routeLabel.toLowerCase().includes(q) ||
        t.flag.toLowerCase().includes(q)
      );
    });
  }, [allTracks, activeFilter, searchQuery]);

  const selectedTrack = useMemo(() => {
    return allTracks.find((t) => t.id === selectedTrackId) ?? filteredTracks[0] ?? null;
  }, [allTracks, selectedTrackId, filteredTracks]);

  // Safe invalidateSize helper
  const safeInvalidateMapSize = useCallback(() => {
    try {
      const m = mapRef.current;
      if (m) {
        m.invalidateSize({ animate: false });
      }
    } catch (err) {
      console.warn('[AeroMar] invalidateSize warning:', err);
    }
  }, []);

  // Sync live ADS-B aircraft (/api/opensky + direct OpenSky merge)
  const handleSyncOpenSky = useCallback(async () => {
    try {
      const report = await fetchOpenSky();
      setOpenSkyReport(report);
      if (report.ok) {
        setLiveAircraft((prev) => mergeLiveOpenSkyTracks(prev, report.tracks));
        if (report.syncedAtIso) {
          setLastSuccessfulSyncIso(report.syncedAtIso);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al consultar ADS-B';
      setRadarError(`Enlace ADS-B interrumpido (${msg}).`);
    }
  }, []);

  // Sync live AIS maritime vessels (/api/ais · OpenWaters AIS)
  const handleSyncAis = useCallback(async () => {
    try {
      const report = await fetchLiveAis();
      setAisReport(report);
      if (report.ok) {
        setLiveVessels((prev) => mergeLiveOpenSkyTracks(prev, report.tracks));
        if (report.syncedAtIso) {
          setLastSuccessfulAisSyncIso(report.syncedAtIso);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al consultar AIS';
      setRadarError(`Enlace AIS interrumpido (${msg}).`);
    }
  }, []);

  const handleSyncAllFeeds = useCallback(async () => {
    setFeedsSyncing(true);
    try {
      await Promise.all([handleSyncOpenSky(), handleSyncAis()]);
    } finally {
      setFeedsSyncing(false);
    }
  }, [handleSyncOpenSky, handleSyncAis]);

  // Initial fetch for both ADS-B & AIS + periodic refresh (15s ADS-B, 30s AIS)
  useEffect(() => {
    void handleSyncAllFeeds();
    const adsbInterval = window.setInterval(() => {
      void handleSyncOpenSky();
    }, 15_000);
    const aisInterval = window.setInterval(() => {
      void handleSyncAis();
    }, 30_000);
    return () => {
      window.clearInterval(adsbInterval);
      window.clearInterval(aisInterval);
    };
  }, [handleSyncAllFeeds, handleSyncOpenSky, handleSyncAis]);

  // Continuous 500ms radar sweep: advances simulated routes in simulation mode, and dead-reckons moving live targets
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      try {
        if (radarMode === 'simulado') {
          setSimTracks((prev) =>
            prev.map((track) => advanceSimulatedTrack(track, 0.5, speedMultiplier))
          );
        } else {
          setLiveAircraft((prev) =>
            prev.length === 0 ? prev : prev.map((track) => extrapolateLiveTrack(track, 0.5))
          );
          setLiveVessels((prev) =>
            prev.length === 0 ? prev : prev.map((track) => extrapolateLiveTrack(track, 0.5))
          );
        }
        setLastTickTimeStr(new Date().toLocaleTimeString('es-VE', { hour12: false }));
      } catch (err) {
        setRadarError(
          `Advertencia en motor de actualización radar: ${err instanceof Error ? err.message : 'error interno'}`
        );
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [paused, speedMultiplier, radarMode]);

  // Initialize hardened Leaflet map with explicit layers, shipsPane (zIndex: 650), and resize guards
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    let map: L.Map | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let rafId = 0;
    let timeoutId = 0;

    try {
      map = L.map(container, {
        center: [11.35, -70.65],
        zoom: 6,
        minZoom: 4,
        maxZoom: 16,
        zoomControl: false,
        preferCanvas: true,
        attributionControl: true,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // Explicit baseLayers via same-origin tile proxy (zero CORS / zero CARTO watermark errors)
      const darkBase = L.layerGroup([
        L.tileLayer('/api/map-tiles?v=2&provider=dark&z={z}&x={x}&y={y}', {
          maxZoom: 18,
          attribution: '&copy; OSM / Carto Dark (Proxy SSC)',
        }),
        L.tileLayer('/api/map-tiles?v=2&provider=dark_labels&z={z}&x={x}&y={y}', {
          maxZoom: 18,
          opacity: 0.9,
        }),
      ]);

      const standardBase = L.tileLayer(
        '/api/map-tiles?v=2&provider=osm_standard&z={z}&x={x}&y={y}',
        {
          maxZoom: 18,
          attribution: '&copy; OpenStreetMap Contributors',
        }
      );

      const satelliteBase = L.layerGroup([
        L.tileLayer('/api/map-tiles?v=2&provider=satellite&z={z}&x={x}&y={y}', {
          maxZoom: 18,
          attribution: '&copy; Esri World Imagery',
        }),
        L.tileLayer('/api/map-tiles?v=2&provider=sat_labels&z={z}&x={x}&y={y}', {
          maxZoom: 18,
          opacity: 0.88,
        }),
      ]);

      const baseLayers: Record<BaseLayerKey, L.Layer> = {
        oscuro: darkBase,
        estandar: standardBase,
        satelite: satelliteBase,
      };
      baseLayers.oscuro.addTo(map);
      baseLayersRef.current = baseLayers;

      // Dedicated shipsPane (zIndex 650) and aircraftPane (zIndex 680) so aircraft always remain crisp above ships/geofences
      const shipsPane = map.createPane('shipsPane');
      shipsPane.style.zIndex = '650';
      const aircraftPane = map.createPane('aircraftPane');
      aircraftPane.style.zIndex = '680';

      // Explicit tactical layers
      const geofenceLayer = L.layerGroup().addTo(map);
      const trailLayer = L.layerGroup().addTo(map);
      const shipsLayer = L.layerGroup().addTo(map);
      const aircraftLayer = L.layerGroup().addTo(map);

      geofenceLayerRef.current = geofenceLayer;
      trailLayerRef.current = trailLayer;
      shipsLayerRef.current = shipsLayer;
      aircraftLayerRef.current = aircraftLayer;
      mapRef.current = map;

      // Render static geofence polygons right away
      for (const gf of AEROMAR_GEOFENCES) {
        const poly = L.polygon(gf.polygon, {
          color: gf.color,
          fillColor: gf.fillColor,
          fillOpacity: 0.11,
          weight: 2,
          dashArray: gf.id === 'fir_maiquetia' ? '8 6' : '4 4',
        });
        poly.bindTooltip(
          `${escapeHtml(gf.shortName)} — ${escapeHtml(gf.description)}`,
          { sticky: true, direction: 'top' }
        );
        poly.addTo(geofenceLayer);
      }

      // Mandatory invalidateSize on mount, post-render, window resize, and ResizeObserver
      rafId = window.requestAnimationFrame(() => safeInvalidateMapSize());
      timeoutId = window.setTimeout(() => safeInvalidateMapSize(), 260);

      const handleResize = () => safeInvalidateMapSize();
      window.addEventListener('resize', handleResize);

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => safeInvalidateMapSize());
        resizeObserver.observe(container);
      }

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timeoutId);
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        try {
          map?.remove();
        } catch {
          // ignore cleanup race
        }
        mapRef.current = null;
        baseLayersRef.current = null;
        geofenceLayerRef.current = null;
        trailLayerRef.current = null;
        shipsLayerRef.current = null;
        aircraftLayerRef.current = null;
        markersRegistryRef.current.clear();
        trailsRegistryRef.current.clear();
      };
    } catch (err) {
      setRadarError(
        `No se pudo inicializar el motor cartográfico Leaflet: ${
          err instanceof Error ? err.message : 'error desconocido'
        }`
      );
      return undefined;
    }
  }, [safeInvalidateMapSize]);

  // Switch active base layer cleanly
  useEffect(() => {
    try {
      const map = mapRef.current;
      const layers = baseLayersRef.current;
      if (!map || !layers) return;

      (Object.keys(layers) as BaseLayerKey[]).forEach((key) => {
        const layer = layers[key];
        if (key === baseLayerKey) {
          if (!map.hasLayer(layer)) layer.addTo(map);
        } else if (map.hasLayer(layer)) {
          map.removeLayer(layer);
        }
      });
      safeInvalidateMapSize();
    } catch (err) {
      setRadarError(
        `Error al cambiar mapa base: ${err instanceof Error ? err.message : 'desconocido'}`
      );
    }
  }, [baseLayerKey, safeInvalidateMapSize]);

  // Toggle geofence layer visibility
  useEffect(() => {
    try {
      const map = mapRef.current;
      const gfLayer = geofenceLayerRef.current;
      if (!map || !gfLayer) return;
      if (showGeofenceLayer) {
        if (!map.hasLayer(gfLayer)) gfLayer.addTo(map);
      } else if (map.hasLayer(gfLayer)) {
        map.removeLayer(gfLayer);
      }
    } catch (err) {
      setRadarError(
        `Error al alternar geocercas: ${err instanceof Error ? err.message : 'desconocido'}`
      );
    }
  }, [showGeofenceLayer]);

  // Invalidate map dimensions whenever expanded layout toggles
  useEffect(() => {
    const id = window.setTimeout(() => safeInvalidateMapSize(), 120);
    return () => window.clearTimeout(id);
  }, [expandedMap, safeInvalidateMapSize]);

  // Synchronize aircraftLayer, shipsLayer (in shipsPane), and trailLayer smoothly IN-PLACE (zero flicker)
  useEffect(() => {
    try {
      const map = mapRef.current;
      const aircraftLayer = aircraftLayerRef.current;
      const shipsLayer = shipsLayerRef.current;
      const trailLayer = trailLayerRef.current;
      if (!map || !aircraftLayer || !shipsLayer || !trailLayer) return;

      const markersRegistry = markersRegistryRef.current;
      const trailsRegistry = trailsRegistryRef.current;
      const visibleIds = new Set<string>();

      for (const track of filteredTracks) {
        const isShip = track.domain === 'maritimo';
        if (isShip && !showShipsLayer) continue;
        if (!isShip && !showAircraftLayer) continue;

        visibleIds.add(track.id);
        const isSelected = selectedTrack?.id === track.id;
        const accent = getTrackAccentColor(track);

        // Smooth in-place trail update
        const existingTrail = trailsRegistry.get(track.id);
        if (showTrailsLayer && track.trail.length >= 2) {
          const coords = track.trail.map((pt) => [pt.lat, pt.lng] as [number, number]);
          if (existingTrail) {
            existingTrail.setLatLngs(coords);
            existingTrail.setStyle({
              color: accent,
              weight: isSelected ? 3 : 1.7,
              opacity: isSelected ? 0.92 : 0.45,
            });
          } else {
            const poly = L.polyline(coords, {
              color: accent,
              weight: isSelected ? 3 : 1.7,
              opacity: isSelected ? 0.92 : 0.45,
              dashArray: isShip ? '4 5' : undefined,
            }).addTo(trailLayer);
            trailsRegistry.set(track.id, poly);
          }
        } else if (existingTrail) {
          trailLayer.removeLayer(existingTrail);
          trailsRegistry.delete(track.id);
        }

        // Smooth in-place marker update (ships explicitly in shipsPane zIndex: 650)
        const tooltipText = isShip
          ? `${escapeHtml(track.callsign)} · ${track.speedKts} kts · Rumbo ${track.headingDeg}°`
          : `${escapeHtml(track.callsign)} · ${track.altitudeFt.toLocaleString('es-VE')} ft · ${track.speedKts} kts`;

        const existingEntry = markersRegistry.get(track.id);
        if (existingEntry && existingEntry.domain === track.domain) {
          existingEntry.marker.setLatLng([track.lat, track.lng]);
          existingEntry.marker.setZIndexOffset(isSelected ? 1000 : isShip ? 200 : 100);
          existingEntry.marker.setTooltipContent(tooltipText);

          if (
            Math.abs(existingEntry.headingDeg - track.headingDeg) >= 2 ||
            existingEntry.selected !== isSelected ||
            existingEntry.callsign !== track.callsign ||
            existingEntry.source !== track.source
          ) {
            existingEntry.marker.setIcon(createTrackDivIcon(track, isSelected));
            existingEntry.headingDeg = track.headingDeg;
            existingEntry.selected = isSelected;
            existingEntry.callsign = track.callsign;
            existingEntry.source = track.source;
          }
        } else {
          if (existingEntry) {
            aircraftLayer.removeLayer(existingEntry.marker);
            shipsLayer.removeLayer(existingEntry.marker);
          }
          const marker = L.marker([track.lat, track.lng], {
            icon: createTrackDivIcon(track, isSelected),
            pane: isShip ? 'shipsPane' : 'aircraftPane',
            zIndexOffset: isSelected ? 1000 : isShip ? 200 : 400,
          });

          marker.on('click', () => {
            setSelectedTrackId(track.id);
            setRightTab('ficha');
          });

          marker.bindTooltip(tooltipText, {
            direction: 'top',
            offset: [0, -14],
          });

          if (isShip) {
            marker.addTo(shipsLayer);
          } else {
            marker.addTo(aircraftLayer);
          }

          markersRegistry.set(track.id, {
            marker,
            domain: track.domain,
            headingDeg: track.headingDeg,
            selected: isSelected,
            callsign: track.callsign,
            source: track.source,
          });
        }
      }

      // Remove markers & trails that are no longer visible under active filters
      for (const [id, entry] of markersRegistry.entries()) {
        if (!visibleIds.has(id)) {
          aircraftLayer.removeLayer(entry.marker);
          shipsLayer.removeLayer(entry.marker);
          markersRegistry.delete(id);
        }
      }
      for (const [id, poly] of trailsRegistry.entries()) {
        if (!visibleIds.has(id)) {
          trailLayer.removeLayer(poly);
          trailsRegistry.delete(id);
        }
      }
    } catch (err) {
      setRadarError(
        `Error al actualizar capas tácticas: ${err instanceof Error ? err.message : 'desconocido'}`
      );
    }
  }, [
    filteredTracks,
    selectedTrack?.id,
    showAircraftLayer,
    showShipsLayer,
    showTrailsLayer,
  ]);

  // "Ver Aviones" quick button: focus aviation filter + fit map bounds to all currently detected aircraft
  const handleFocusAircraft = useCallback(() => {
    try {
      setActiveFilter('aereo');
      setShowAircraftLayer(true);
      const aircraftList = allTracks.filter((t) => t.domain === 'aereo');
      if (aircraftList.length > 0) {
        setSelectedTrackId(aircraftList[0].id);
      }
      const map = mapRef.current;
      if (map) {
        if (aircraftList.length > 0) {
          const pts: Array<[number, number]> = aircraftList.map((a) => [a.lat, a.lng]);
          // Include Falcón center as reference anchor when fitting bounds if aircraft are within regional corridor
          pts.push([11.41, -69.68]);
          map.fitBounds(pts, { padding: [36, 36], maxZoom: 8, animate: true });
        } else {
          map.setView([11.35, -70.65], 6, { animate: true });
        }
      }
    } catch (err) {
      setRadarError(
        `No se pudo enfocar el tráfico aéreo: ${err instanceof Error ? err.message : 'error'}`
      );
    }
  }, [allTracks]);

  // "Ver Barcos" quick button: focus maritime filter + fit bounds over Paraguaná, Aruba, Curaçao & Gulf
  const handleFocusShips = useCallback(() => {
    try {
      setActiveFilter('maritimo');
      setShowShipsLayer(true);
      const firstShip = allTracks.find((t) => t.domain === 'maritimo');
      if (firstShip) {
        setSelectedTrackId(firstShip.id);
      }
      const map = mapRef.current;
      if (map) {
        const bounds: L.LatLngBoundsExpression =
          radarMode === 'live'
            ? [
                [11.2, -70.65],
                [12.75, -68.55],
              ]
            : [
                [9.32, -71.75],
                [12.42, -68.02],
              ];
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 9, animate: true });
      }
    } catch (err) {
      setRadarError(
        `No se pudo enfocar el corredor marítimo: ${err instanceof Error ? err.message : 'error'}`
      );
    }
  }, [allTracks, radarMode]);

  const handleCenterTrack = useCallback((track: AeroMarTrack) => {
    try {
      setSelectedTrackId(track.id);
      const map = mapRef.current;
      if (map) {
        map.setView([track.lat, track.lng], track.domain === 'maritimo' ? 9 : 8, {
          animate: true,
        });
      }
    } catch (err) {
      setRadarError(
        `Error al centrar pista: ${err instanceof Error ? err.message : 'error'}`
      );
    }
  }, []);

  const handleSaveGeofenceCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCommandAdmin || !onSaveCapture || !selectedTrack) return;
    setSavingCapture(true);
    try {
      const primaryGf =
        AEROMAR_GEOFENCES.find((g) => selectedTrack.geofenceIds.includes(g.id)) ??
        AEROMAR_GEOFENCES[1];
      await onSaveCapture({
        trackId: selectedTrack.id,
        domain: selectedTrack.domain,
        callsign: selectedTrack.callsign,
        identifier: selectedTrack.identifier,
        modelName: selectedTrack.modelName,
        geofenceId: primaryGf.id,
        geofenceName:
          selectedTrack.geofenceIds.length > 0
            ? primaryGf.name
            : 'Seguimiento General AeroMar (Fuera de Geocerca)',
        severity: captureSeverity,
        lat: selectedTrack.lat,
        lng: selectedTrack.lng,
        headingDeg: selectedTrack.headingDeg,
        speedKts: selectedTrack.speedKts,
        altitudeFt: selectedTrack.altitudeFt,
        source: selectedTrack.source === 'simulado' ? 'simulado' : 'opensky_live',
        observacion:
          captureNote.trim() ||
          `Captura táctica de ${selectedTrack.callsign} (${selectedTrack.modelName}) en ruta ${selectedTrack.routeLabel}.`,
      });
      setCaptureNote('');
      setRightTab('capturas');
    } catch (err) {
      setRadarError(
        `No se pudo guardar la captura en Firestore: ${err instanceof Error ? err.message : 'error'}`
      );
    } finally {
      setSavingCapture(false);
    }
  };

  const handleDeleteCaptureClick = async (captureId: string) => {
    if (!isCommandAdmin || !onDeleteCapture) return;
    setDeletingCaptureId(captureId);
    try {
      await onDeleteCapture(captureId);
    } catch (err) {
      setRadarError(
        `No se pudo eliminar la captura: ${err instanceof Error ? err.message : 'error'}`
      );
    } finally {
      setDeletingCaptureId(null);
    }
  };

  const filterChips: Array<{ id: FilterMode; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: counts.todos },
    { id: 'aereo', label: 'Aeronaves', count: counts.aereo },
    { id: 'maritimo', label: 'Barcos', count: counts.maritimo },
    { id: 'geocerca', label: 'En Geocerca', count: counts.geocerca },
    { id: 'comercial', label: 'Comercial', count: counts.comercial },
    { id: 'militar_osc', label: 'Militar/OSC', count: counts.militar_osc },
    { id: 'tanquero', label: 'Tanqueros', count: counts.tanquero },
    { id: 'carguero', label: 'Cargueros', count: counts.carguero },
    { id: 'guardacostas', label: 'Guardacostas', count: counts.guardacostas },
  ];

  const openSkyBadgeColor =
    openSkyReport?.ok || aisReport?.ok
      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
      : 'bg-amber-500/15 border-amber-500/40 text-amber-300';

  return (
    <div className="space-y-4">
      {/* Non-intrusive dismissible global error banner */}
      {radarError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-950/75 border border-amber-500/50 text-amber-200 text-xs shadow-lg"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">{radarError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRadarError(null)}
            className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-300 shrink-0"
            aria-label="Ocultar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Module Header & Primary Command Bar */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#08121c] p-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-300 shrink-0">
              <Radar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  AeroMar Monitor
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  Radar Aéreo &amp; Marítimo
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700/80 text-[10px] font-mono text-cyan-300">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      paused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                    }`}
                  />
                  {paused ? 'PAUSA' : `BARRIDO ${lastTickTimeStr}`}
                </span>
                {!isCommandAdmin && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold">
                    <Eye className="w-3 h-3 text-sky-400" />
                    Modo Operador · Solo lectura
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Vigilancia integrada FIR Maiquetía, Lago de Maracaibo (Puerto de La Ceiba), Golfo de Venezuela y Mar Caribe · {officerLabel}
              </p>
            </div>
          </div>

          {/* Right action controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Explicit Mode Toggle: En Vivo (Real) vs Simulación Táctica */}
            <div className="inline-flex items-center rounded-xl bg-slate-900/95 border border-slate-700/90 p-1 gap-0.5">
              <button
                type="button"
                onClick={() => setRadarMode('live')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  radarMode === 'live'
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Mostrar únicamente aeronaves ADS-B y buques AIS reales recibidos en vivo"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    radarMode === 'live' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                  }`}
                />
                En Vivo (Real)
              </button>
              <button
                type="button"
                onClick={() => setRadarMode('simulado')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  radarMode === 'simulado'
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Cambiar a escenario de simulación táctica local (1x/5x/10x)"
              >
                Simulación
              </button>
            </div>

            {/* Speed 1x / 5x / 10x + Pause (Simulation controls or Live freeze) */}
            <div className="inline-flex items-center rounded-xl bg-slate-900/90 border border-slate-800 p-1 gap-0.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  paused
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
                title={paused ? 'Reanudar barrido' : 'Pausar barrido'}
              >
                {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {paused ? 'Pausado' : 'Activo'}
              </button>
              {radarMode === 'simulado' &&
                ([1, 5, 10] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeedMultiplier(spd)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                      speedMultiplier === spd
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-500/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
            </div>

            {/* Ver Aviones quick button */}
            <button
              type="button"
              onClick={handleFocusAircraft}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-semibold transition-colors"
            >
              <Plane className="w-3.5 h-3.5" />
              Ver Aviones ({counts.aereo})
            </button>

            {/* Ver Barcos quick button */}
            <button
              type="button"
              onClick={handleFocusShips}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 text-xs font-semibold transition-colors"
            >
              <Anchor className="w-3.5 h-3.5" />
              Ver Barcos ({counts.maritimo})
            </button>

            {/* Live ADS-B & AIS feeds diagnostics modal trigger */}
            <button
              type="button"
              onClick={() => setOpenSkyModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${openSkyBadgeColor}`}
            >
              <Radio className={`w-3.5 h-3.5 ${feedsSyncing ? 'animate-pulse' : ''}`} />
              <span>
                ADS-B: {liveAircraft.length} · AIS: {liveVessels.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleSyncAllFeeds()}
              disabled={feedsSyncing}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold disabled:opacity-50"
              title="Actualizar señales ADS-B y AIS en vivo"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${feedsSyncing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Search & Exact-Count Filter Bar */}
        <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div className="relative w-full xl:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar indicativo, MMSI, ICAO, modelo, ruta..."
              className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 flex-1">
            {filterChips.map((chip) => {
              const active = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setActiveFilter(chip.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                      active ? 'bg-emerald-500/30 text-emerald-100' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Radar Workspace: Left Track List + Hardened Leaflet Map + Right Model/Captures Panel */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          expandedMap ? 'xl:grid-cols-1' : 'xl:grid-cols-12'
        }`}
      >
        {/* Left Track List */}
        {!expandedMap && (
          <div className="xl:col-span-3 rounded-2xl border border-slate-800/90 bg-[#08121c] flex flex-col h-[560px] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between bg-[#0a1622]">
              <div className="text-xs font-bold text-slate-200">
                Pistas Detectadas ({filteredTracks.length})
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="text-amber-300">✈ {counts.aereo}</span>
                <span className="text-cyan-300">⚓ {counts.maritimo}</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              {filteredTracks.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No hay aeronaves ni embarcaciones que coincidan con el filtro actual.
                </div>
              ) : (
                filteredTracks.map((track) => {
                  const isSel = selectedTrack?.id === track.id;
                  const isShip = track.domain === 'maritimo';
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleCenterTrack(track)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors hover:bg-slate-900/75 ${
                        isSel ? 'bg-cyan-950/40 border-l-2 border-l-cyan-400' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {isShip ? (
                            <Ship className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          ) : (
                            <Plane className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {track.callsign}
                          </span>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                            track.source === 'opensky_live'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : track.source === 'ais_live'
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                          }`}
                        >
                          {track.source === 'opensky_live'
                            ? 'ADS-B'
                            : track.source === 'ais_live'
                              ? 'AIS'
                              : 'SIM'}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {track.modelName}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>{track.speedKts} kts · {String(track.headingDeg).padStart(3, '0')}°</span>
                        <span>
                          {isShip
                            ? `Calado ${track.draftM ?? '—'}m`
                            : `${track.altitudeFt.toLocaleString('es-VE')} ft`}
                        </span>
                      </div>

                      {track.geofenceIds.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {track.geofenceIds.map((gid) => {
                            const gf = AEROMAR_GEOFENCES.find((g) => g.id === gid);
                            if (!gf) return null;
                            return (
                              <span
                                key={gid}
                                className="px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/35 text-[9px] font-semibold text-amber-300"
                              >
                                {gf.shortName}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Center Hardened Leaflet Map */}
        <div
          className={`${
            expandedMap ? 'xl:col-span-1 h-[680px]' : 'xl:col-span-6 h-[560px]'
          } rounded-2xl border border-slate-800/90 bg-[#060d14] relative overflow-hidden shadow-2xl`}
        >
          {/* Floating Map Controls: Base Layers + Layer Toggles */}
          <div className="absolute top-3 left-3 right-3 z-[800] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            {/* Base layer selector */}
            <div className="pointer-events-auto inline-flex items-center rounded-xl bg-[#07111b]/92 backdrop-blur-md border border-slate-700/80 p-1 gap-0.5 shadow-lg">
              <Layers className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
              {(
                [
                  { id: 'oscuro', label: 'OSM Oscuro' },
                  { id: 'estandar', label: 'Estándar' },
                  { id: 'satelite', label: 'Satélite' },
                ] as const
              ).map((bl) => (
                <button
                  key={bl.id}
                  type="button"
                  onClick={() => setBaseLayerKey(bl.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    baseLayerKey === bl.id
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/40'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {bl.label}
                </button>
              ))}
            </div>

            {/* Overlay layer toggles & expand */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl bg-[#07111b]/92 backdrop-blur-md border border-slate-700/80 p-1 shadow-lg">
              <button
                type="button"
                onClick={() => setShowAircraftLayer((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  showAircraftLayer
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Aeronaves
              </button>
              <button
                type="button"
                onClick={() => setShowShipsLayer((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  showShipsLayer
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Barcos
              </button>
              <button
                type="button"
                onClick={() => setShowTrailsLayer((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  showTrailsLayer
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Estelas
              </button>
              <button
                type="button"
                onClick={() => setShowGeofenceLayer((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  showGeofenceLayer
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Geocercas
              </button>
              <button
                type="button"
                onClick={() => setExpandedMap((e) => !e)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                title={expandedMap ? 'Restaurar paneles laterales' : 'Ampliar mapa radar'}
              >
                {expandedMap ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Map Canvas */}
          <div ref={mapContainerRef} className="w-full h-full z-10" />

          {/* Bottom-left tactical legend */}
          <div className="absolute bottom-3 left-3 z-[800] pointer-events-none flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#07111b]/90 backdrop-blur-md border border-slate-800 text-[10px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              {radarMode === 'live' ? 'Aéreo ADS-B Vivo' : 'Aéreo Simulado'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" /> Tanqueros AIS
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400" /> Buques / Embarcaciones
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Guardacostas
            </span>
          </div>
        </div>

        {/* Right Telemetry, Model Photo Card & Geofence Captures Panel */}
        {!expandedMap && (
          <div className="xl:col-span-3 rounded-2xl border border-slate-800/90 bg-[#08121c] flex flex-col h-[560px] overflow-hidden">
            <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0a1622]">
              <button
                type="button"
                onClick={() => setRightTab('ficha')}
                className={`py-2.5 text-xs font-bold border-b-2 transition-colors ${
                  rightTab === 'ficha'
                    ? 'border-cyan-400 text-cyan-300 bg-cyan-950/20'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Ficha &amp; Modelo
              </button>
              <button
                type="button"
                onClick={() => setRightTab('capturas')}
                className={`py-2.5 text-xs font-bold border-b-2 transition-colors ${
                  rightTab === 'capturas'
                    ? 'border-amber-400 text-amber-300 bg-amber-950/20'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Capturas ({captures.length})
              </button>
            </div>

            {rightTab === 'ficha' ? (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {selectedTrack ? (
                  <>
                    {/* Track header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {selectedTrack.callsign}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {selectedTrack.identifier}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {selectedTrack.operator} · {selectedTrack.flag}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCenterTrack(selectedTrack)}
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300"
                        title="Centrar en radar"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Dynamic Model Photo Card with in-memory cache & SVG fallback */}
                    <AeroMarModelPhotoCard
                      track={selectedTrack}
                      onOpenLightbox={(photo) => {
                        setLightboxPhoto(photo);
                        setLightboxOpen(true);
                      }}
                    />

                    {/* Key Telemetry Grid */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-slate-900/75 border border-slate-800">
                        <div className="text-[9px] uppercase text-slate-400">Velocidad</div>
                        <div className="font-mono font-bold text-cyan-300">
                          {selectedTrack.speedKts} kts
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/75 border border-slate-800">
                        <div className="text-[9px] uppercase text-slate-400 flex items-center gap-1">
                          <Compass className="w-3 h-3" /> Rumbo
                        </div>
                        <div className="font-mono font-bold text-amber-300">
                          {String(selectedTrack.headingDeg).padStart(3, '0')}°
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/75 border border-slate-800">
                        <div className="text-[9px] uppercase text-slate-400 flex items-center gap-1">
                          <Navigation className="w-3 h-3" />
                          {selectedTrack.domain === 'maritimo' ? 'Calado' : 'Altitud'}
                        </div>
                        <div className="font-mono font-bold text-emerald-300">
                          {selectedTrack.domain === 'maritimo'
                            ? `${selectedTrack.draftM ?? '—'} m`
                            : `${selectedTrack.altitudeFt.toLocaleString('es-VE')} ft`}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/75 border border-slate-800">
                        <div className="text-[9px] uppercase text-slate-400">Categoría</div>
                        <div className="font-semibold text-slate-200 truncate">
                          {AEROMAR_CATEGORY_LABELS[selectedTrack.category]}
                        </div>
                      </div>
                    </div>

                    {/* Route & Coordinates */}
                    <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1 text-[11px]">
                      <div className="text-slate-300 font-medium">{selectedTrack.routeLabel}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        GPS: {selectedTrack.lat.toFixed(4)}°, {selectedTrack.lng.toFixed(4)}° ·{' '}
                        {selectedTrack.statusLabel}
                      </div>
                      {selectedTrack.geofenceIds.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-1">
                          {selectedTrack.geofenceIds.map((gid) => {
                            const gf = AEROMAR_GEOFENCES.find((g) => g.id === gid);
                            if (!gf) return null;
                            return (
                              <span
                                key={gid}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-semibold"
                              >
                                <ShieldAlert className="w-3 h-3" />
                                {gf.shortName}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {onLocateOnMainMap && (
                      <button
                        type="button"
                        onClick={() =>
                          onLocateOnMainMap(selectedTrack.lat, selectedTrack.lng, 10)
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        Ver coordenadas en Mapa Situacional
                      </button>
                    )}

                    {/* RBAC Protected Admin-Only Capture Form */}
                    {isCommandAdmin && onSaveCapture ? (
                      <form
                        onSubmit={handleSaveGeofenceCapture}
                        className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300">
                          <span className="inline-flex items-center gap-1.5">
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            Registrar Captura Táctica (Mando)
                          </span>
                        </div>
                        <select
                          value={captureSeverity}
                          onChange={(e) =>
                            setCaptureSeverity(
                              e.target.value as 'informativa' | 'atencion' | 'alerta'
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                        >
                          <option value="informativa">Nivel: Informativa</option>
                          <option value="atencion">Nivel: Atención / Seguimiento</option>
                          <option value="alerta">Nivel: Alerta Geocerca</option>
                        </select>
                        <textarea
                          rows={2}
                          value={captureNote}
                          onChange={(e) => setCaptureNote(e.target.value)}
                          maxLength={500}
                          placeholder="Observación breve de mando (opcional)..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 resize-none"
                        />
                        <button
                          type="submit"
                          disabled={savingCapture}
                          className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                        >
                          {savingCapture ? 'Guardando captura...' : 'Guardar Captura en Bitácora'}
                        </button>
                      </form>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          Acceso de Operador en modo <strong>solo lectura</strong>. El registro de capturas y gestión está reservado al Mando Superior.
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-slate-500 text-center py-10">
                    Selecciona una aeronave o embarcación en el radar para ver su ficha táctica.
                  </div>
                )}
              </div>
            ) : (
              /* Geofence Captures List (read-only for Operador, delete enabled ONLY for Admin) */
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {captures.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-500">
                    Aún no hay capturas tácticas registradas en AeroMar Monitor.
                  </div>
                ) : (
                  captures.map((cap) => (
                    <div
                      key={cap.id}
                      className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            {cap.domain === 'maritimo' ? (
                              <Ship className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                              <Plane className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            <span className="truncate">{cap.callsign}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {cap.geofenceName}
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            cap.severity === 'alerta'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : cap.severity === 'atencion'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          }`}
                        >
                          {cap.severity}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-snug">
                        {cap.observacion}
                      </p>

                      <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 font-mono">
                        <span>
                          {cap.lat.toFixed(3)}°, {cap.lng.toFixed(3)}° · {cap.speedKts} kts
                        </span>
                        {isCommandAdmin && onDeleteCapture && (
                          <button
                            type="button"
                            disabled={deletingCaptureId === cap.id}
                            onClick={() => void handleDeleteCaptureClick(cap.id)}
                            className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 disabled:opacity-50"
                            title="Eliminar captura"
                          >
                            <Trash2 className="w-3 h-3" />
                            Eliminar
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Enlarged Lightbox Modal */}
      <AeroMarLightboxModal
        track={lightboxOpen ? selectedTrack : null}
        photo={lightboxPhoto}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Live ADS-B & AIS Connection Diagnostics Modal */}
      <AeroMarOpenSkyModal
        open={openSkyModalOpen}
        syncing={feedsSyncing}
        report={openSkyReport}
        aisReport={aisReport}
        lastSuccessfulSyncIso={lastSuccessfulSyncIso}
        lastSuccessfulAisSyncIso={lastSuccessfulAisSyncIso}
        onSyncNow={() => void handleSyncAllFeeds()}
        onClose={() => setOpenSkyModalOpen(false)}
      />
    </div>
  );
};
