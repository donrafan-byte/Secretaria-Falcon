import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Compass,
  Mountain,
  RotateCcw,
  RotateCw,
  AlertTriangle,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITY_BOUNDARIES,
  FALCON_STATE_BOUNDARY,
  type MunicipalityBoundary,
} from '../data/trujilloBoundaries';
import { getDestacamentoMeta } from '../types/operations';
import type {
  FalconMonitorAxis,
  FalconMonitorFeedItem,
} from './FalconMonitorView';
import type { FalconTelemetryData } from './FalconTelemetryPanel';
import {
  FalconWeatherCanvasOverlay,
  type MapProjectionAdapter,
} from './FalconWeatherCanvasOverlay';
import {
  buildFireZonesGeoJson,
  getActiveForecastFrame,
  getFireRiskColor,
  resolveFireZoneScoreForFrame,
} from '../lib/weatherFieldMath';

export type MonitorBaseMapStyle = '2d' | 'satellite' | 'terrain';

interface FalconMonitor3DMapProps {
  mapStyle: MonitorBaseMapStyle;
  selectedAxis: FalconMonitorAxis;
  selectedMuniId: string | null;
  selectedItem: FalconMonitorFeedItem | null;
  mapMarkers: FalconMonitorFeedItem[];
  telemetryData: FalconTelemetryData | null;
  showMunicipalities: boolean;
  showStrategicInfra: boolean;
  showSeismic: boolean;
  showWeatherStations: boolean;
  showPrecipitation: boolean;
  showWind: boolean;
  showFireRisk: boolean;
  activeSatelliteTs?: string;
  activeForecastIndex: number;
  cameraTarget: { lat: number; lng: number; zoom: number; seq: number } | null;
  zoomAction: { delta: number; seq: number } | null;
  onSelectMunicipality: (muni: MunicipalityBoundary) => void;
  onSelectItem: (item: FalconMonitorFeedItem) => void;
  onSwitchTo2D: () => void;
}

interface CameraPreset {
  id: string;
  label: string;
  center: [number, number]; // [lng, lat]
  zoom: number;
  pitch: number;
  bearing: number;
}

const FALCON_3D_PRESETS: CameraPreset[] = [
  {
    id: 'falcon',
    label: 'Falcón 3D',
    center: [-69.62, 11.22],
    zoom: 7.9,
    pitch: 54,
    bearing: -12,
  },
  {
    id: 'coro_sierra',
    label: 'Coro / Sierra',
    center: [-69.66, 11.26],
    zoom: 10.2,
    pitch: 64,
    bearing: 168,
  },
  {
    id: 'paraguana',
    label: 'Paraguaná / CRP',
    center: [-70.05, 11.82],
    zoom: 10.1,
    pitch: 62,
    bearing: 24,
  },
  {
    id: 'costa',
    label: 'Costa Oriental',
    center: [-68.38, 10.82],
    zoom: 10.1,
    pitch: 58,
    bearing: -32,
  },
];

const FALCON_TILE_BOUNDS: [number, number, number, number] = [-72.2, 9.4, -67.2, 13.2];

function getSameOriginTileUrl(
  provider:
    | 'dark'
    | 'dark_labels'
    | 'satellite'
    | 'sat_labels'
    | 'terrain'
    | 'dem'
    | 'rainviewer_ir',
  ts?: string
): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const tsPart = ts ? `&ts=${encodeURIComponent(ts)}` : '';
  return `${origin}/api/map-tiles?v=2&provider=${provider}${tsPart}&z={z}&x={x}&y={y}`;
}

function getRasterTilesForStyle(style: MonitorBaseMapStyle): string[] {
  if (style === 'satellite') {
    return [getSameOriginTileUrl('satellite')];
  }
  if (style === 'terrain') {
    return [getSameOriginTileUrl('terrain')];
  }
  return [getSameOriginTileUrl('dark')];
}

function closeRing(coords: Array<[number, number]>): Array<[number, number]> {
  if (coords.length === 0) return coords;
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    return [...coords, first];
  }
  return coords;
}

function buildStateBoundaryGeoJson(): GeoJSON.FeatureCollection {
  const ring = closeRing(
    FALCON_STATE_BOUNDARY.map((p) => [p.lng, p.lat] as [number, number])
  );
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Estado Falcón' },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

function buildMunicipalitiesGeoJson(
  selectedAxis: FalconMonitorAxis,
  selectedMuniId: string | null
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: FALCON_MUNICIPALITY_BOUNDARIES.map((muni) => {
      const axisLabel = getDestacamentoMeta(muni.destacamento).shortLabel;
      const inAxis = selectedAxis === 'Todos' || axisLabel === selectedAxis;
      const isFocused = selectedMuniId === muni.id;
      const rings =
        muni.polygons && muni.polygons.length > 0
          ? muni.polygons.map((r) =>
              closeRing(r.map((p) => [p.lng, p.lat] as [number, number]))
            )
          : [closeRing(muni.polygon.map((p) => [p.lng, p.lat] as [number, number]))];

      const geometry: GeoJSON.Geometry =
        rings.length > 1
          ? {
              type: 'MultiPolygon',
              coordinates: rings.map((r) => [r]),
            }
          : {
              type: 'Polygon',
              coordinates: rings,
            };

      return {
        type: 'Feature',
        properties: {
          id: muni.id,
          nombre: muni.nombre,
          inAxis: inAxis ? 1 : 0,
          isFocused: isFocused ? 1 : 0,
        },
        geometry,
      };
    }),
  };
}

function buildInitialStyle(mapStyle: MonitorBaseMapStyle): StyleSpecification {
  return {
    version: 8,
    sources: {
      basemap_dark: {
        type: 'raster',
        tiles: getRasterTilesForStyle('2d'),
        tileSize: 256,
        minzoom: 5,
        maxzoom: 16,
        bounds: FALCON_TILE_BOUNDS,
        attribution: '© Esri Dark Gray Canvas',
      },
      basemap_dark_labels: {
        type: 'raster',
        tiles: [getSameOriginTileUrl('dark_labels')],
        tileSize: 256,
        minzoom: 5,
        maxzoom: 16,
        bounds: FALCON_TILE_BOUNDS,
      },
      basemap_satellite: {
        type: 'raster',
        tiles: getRasterTilesForStyle('satellite'),
        tileSize: 256,
        minzoom: 5,
        maxzoom: 17,
        bounds: FALCON_TILE_BOUNDS,
        attribution: '© Esri World Imagery',
      },
      basemap_sat_labels: {
        type: 'raster',
        tiles: [getSameOriginTileUrl('sat_labels')],
        tileSize: 256,
        minzoom: 5,
        maxzoom: 17,
        bounds: FALCON_TILE_BOUNDS,
      },
      basemap_terrain: {
        type: 'raster',
        tiles: getRasterTilesForStyle('terrain'),
        tileSize: 256,
        minzoom: 5,
        maxzoom: 16,
        bounds: FALCON_TILE_BOUNDS,
        attribution: '© Esri World Topo',
      },
      // Separate DEM sources for 3D terrain mesh vs hillshade shading (MapLibre best practice)
      falcon_dem_terrain: {
        type: 'raster-dem',
        tiles: [getSameOriginTileUrl('dem')],
        encoding: 'terrarium',
        tileSize: 256,
        minzoom: 5,
        maxzoom: 14,
        bounds: FALCON_TILE_BOUNDS,
      },
      falcon_dem_hillshade: {
        type: 'raster-dem',
        tiles: [getSameOriginTileUrl('dem')],
        encoding: 'terrarium',
        tileSize: 256,
        minzoom: 5,
        maxzoom: 14,
        bounds: FALCON_TILE_BOUNDS,
      },
      falcon_state: {
        type: 'geojson',
        data: buildStateBoundaryGeoJson(),
      },
      falcon_munis: {
        type: 'geojson',
        data: buildMunicipalitiesGeoJson('Todos', null),
      },
      falcon_fire_zones: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
    },
    layers: [
      {
        id: 'layer-bg',
        type: 'background',
        paint: { 'background-color': '#040B08' },
      },
      {
        id: 'basemap-dark-layer',
        type: 'raster',
        source: 'basemap_dark',
        layout: { visibility: mapStyle === '2d' ? 'visible' : 'none' },
        paint: {
          'raster-brightness-max': 0.92,
          'raster-contrast': 0.14,
        },
      },
      {
        id: 'basemap-satellite-layer',
        type: 'raster',
        source: 'basemap_satellite',
        layout: { visibility: mapStyle === 'satellite' ? 'visible' : 'none' },
      },
      {
        id: 'basemap-terrain-layer',
        type: 'raster',
        source: 'basemap_terrain',
        layout: { visibility: mapStyle === 'terrain' ? 'visible' : 'none' },
      },
      {
        id: 'falcon-hillshade',
        type: 'hillshade',
        source: 'falcon_dem_hillshade',
        paint: {
          'hillshade-exaggeration': 0.55,
          'hillshade-shadow-color': '#020617',
          'hillshade-highlight-color': '#34d399',
          'hillshade-accent-color': '#0f172a',
        },
      },
      {
        id: 'basemap-dark-labels-layer',
        type: 'raster',
        source: 'basemap_dark_labels',
        layout: { visibility: mapStyle === '2d' ? 'visible' : 'none' },
      },
      {
        id: 'basemap-sat-labels-layer',
        type: 'raster',
        source: 'basemap_sat_labels',
        layout: { visibility: mapStyle === 'satellite' ? 'visible' : 'none' },
      },
      {
        id: 'falcon-state-fill',
        type: 'fill',
        source: 'falcon_state',
        paint: {
          'fill-color': '#065f46',
          'fill-opacity': mapStyle === '2d' ? 0.2 : 0.08,
        },
      },
      {
        id: 'falcon-munis-fill',
        type: 'fill',
        source: 'falcon_munis',
        paint: {
          'fill-color': [
            'case',
            ['==', ['get', 'isFocused'], 1],
            '#10b981',
            '#065f46',
          ],
          'fill-opacity': [
            'case',
            ['==', ['get', 'isFocused'], 1],
            0.34,
            ['==', ['get', 'inAxis'], 1],
            0.12,
            0.03,
          ],
        },
      },
      {
        id: 'falcon-munis-line',
        type: 'line',
        source: 'falcon_munis',
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'isFocused'], 1],
            '#4ade80',
            ['==', ['get', 'inAxis'], 1],
            '#34d399',
            '#475569',
          ],
          'line-width': [
            'case',
            ['==', ['get', 'isFocused'], 1],
            2.6,
            ['==', ['get', 'inAxis'], 1],
            1.35,
            0.7,
          ],
          'line-opacity': [
            'case',
            ['==', ['get', 'isFocused'], 1],
            0.98,
            ['==', ['get', 'inAxis'], 1],
            0.75,
            0.3,
          ],
        },
      },
      {
        id: 'falcon-fire-fill',
        type: 'fill',
        source: 'falcon_fire_zones',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': ['get', 'fillColor'],
          'fill-opacity': ['get', 'fillOpacity'],
        },
      },
      {
        id: 'falcon-fire-line',
        type: 'line',
        source: 'falcon_fire_zones',
        layout: { visibility: 'none' },
        paint: {
          'line-color': ['get', 'strokeColor'],
          'line-width': 2,
          'line-dasharray': [2, 2],
          'line-opacity': 0.9,
        },
      },
      {
        id: 'falcon-state-glow',
        type: 'line',
        source: 'falcon_state',
        paint: {
          'line-color': '#10b981',
          'line-width': 7,
          'line-opacity': 0.24,
          'line-blur': 3,
        },
      },
      {
        id: 'falcon-state-line',
        type: 'line',
        source: 'falcon_state',
        paint: {
          'line-color': '#4ade80',
          'line-width': 2.8,
          'line-opacity': 0.96,
        },
      },
    ],
  };
}

export const FalconMonitor3DMap: React.FC<FalconMonitor3DMapProps> = ({
  mapStyle,
  selectedAxis,
  selectedMuniId,
  selectedItem,
  mapMarkers,
  telemetryData,
  showMunicipalities,
  showStrategicInfra,
  showSeismic,
  showWeatherStations,
  showPrecipitation,
  showWind,
  showFireRisk,
  activeSatelliteTs,
  activeForecastIndex,
  cameraTarget,
  zoomAction,
  onSelectMunicipality,
  onSelectItem,
  onSwitchTo2D,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const onSelectMuniRef = useRef(onSelectMunicipality);
  const onSelectItemRef = useRef(onSelectItem);

  const [mapReady, setMapReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [terrainEnabled, setTerrainEnabled] = useState(true);
  const [pitchDeg, setPitchDeg] = useState(54);
  const [bearingDeg, setBearingDeg] = useState(-12);
  const [activePresetId, setActivePresetId] = useState<string>('falcon');

  useEffect(() => {
    onSelectMuniRef.current = onSelectMunicipality;
  }, [onSelectMunicipality]);

  useEffect(() => {
    onSelectItemRef.current = onSelectItem;
  }, [onSelectItem]);

  const muniById = useMemo(() => {
    const m = new Map<string, MunicipalityBoundary>();
    FALCON_MUNICIPALITY_BOUNDARIES.forEach((b) => m.set(b.id, b));
    return m;
  }, []);

  // Initialize MapLibre GL instance
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: buildInitialStyle(mapStyle),
        center: [-69.62, 11.22],
        zoom: 7.9,
        minZoom: 6.5,
        maxZoom: 16.5,
        pitch: 54,
        bearing: -12,
        maxPitch: 75,
        maxBounds: [
          [-72.0, 9.6],
          [-67.4, 13.0],
        ],
        attributionControl: false,
        transformRequest: (url) => {
          if (
            typeof window !== 'undefined' &&
            window.location?.origin &&
            url.startsWith(`${window.location.origin}/api/map-tiles`)
          ) {
            return { url, credentials: 'include' };
          }
          return { url };
        },
      });
    } catch {
      setWebglError(
        'Tu navegador no permite WebGL para la vista 3D en perspectiva.'
      );
      return;
    }

    mapRef.current = map;

    let initialized = false;
    const handleStyleReady = () => {
      if (initialized) return;
      initialized = true;
      try {
        map.setTerrain({ source: 'falcon_dem_terrain', exaggeration: 2.5 });
      } catch {
        // Ignore terrain error if tile source blocked
      }
      try {
        const mapWithSky = map as maplibregl.Map & {
          setSky?: (sky: Record<string, unknown>) => void;
        };
        mapWithSky.setSky?.({
          'sky-color': '#06131c',
          'sky-horizon-blend': 0.55,
          'horizon-color': '#0b2520',
          'horizon-fog-blend': 0.7,
          'fog-color': '#040b08',
          'fog-ground-blend': 0.35,
        });
      } catch {
        // Sky is optional across GPU drivers
      }
      setMapReady(true);
    };

    const handleMove = () => {
      setPitchDeg(Math.round(map.getPitch()));
      setBearingDeg(Math.round(map.getBearing()));
    };

    const handleMuniClick = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === 'string') {
        const found = muniById.get(id);
        if (found) onSelectMuniRef.current(found);
      }
    };

    const handleMouseEnterMuni = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const handleMouseLeaveMuni = () => {
      map.getCanvas().style.cursor = '';
    };

    const handleMapError = (evt: { error?: { message?: string } }) => {
      const msg = String(evt?.error?.message ?? '');
      // Surface fatal WebGL context loss; gracefully swallow transient aborted tile fetches during pan/zoom
      if (/webgl|context/i.test(msg)) {
        setWebglError('Se interrumpió el contexto gráfico WebGL 3D. Puedes volver a 2D Plano.');
      }
    };

    map.on('error', handleMapError);
    map.on('style.load', handleStyleReady);
    map.on('load', handleStyleReady);
    map.on('move', handleMove);
    map.on('click', 'falcon-munis-fill', handleMuniClick);
    map.on('mouseenter', 'falcon-munis-fill', handleMouseEnterMuni);
    map.on('mouseleave', 'falcon-munis-fill', handleMouseLeaveMuni);

    const resizeObserver = new ResizeObserver(() => {
      try {
        map.resize();
      } catch {
        // ignore resize errors on unmount
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      markersRef.current.forEach((mk) => mk.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync base map layer visibility when switching Oscuro / Satélite / Topográfico
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      map.setLayoutProperty(
        'basemap-dark-layer',
        'visibility',
        mapStyle === '2d' ? 'visible' : 'none'
      );
      map.setLayoutProperty(
        'basemap-dark-labels-layer',
        'visibility',
        mapStyle === '2d' ? 'visible' : 'none'
      );
      map.setLayoutProperty(
        'basemap-satellite-layer',
        'visibility',
        mapStyle === 'satellite' ? 'visible' : 'none'
      );
      map.setLayoutProperty(
        'basemap-sat-labels-layer',
        'visibility',
        mapStyle === 'satellite' ? 'visible' : 'none'
      );
      map.setLayoutProperty(
        'basemap-terrain-layer',
        'visibility',
        mapStyle === 'terrain' ? 'visible' : 'none'
      );
      map.setPaintProperty(
        'falcon-state-fill',
        'fill-opacity',
        mapStyle === '2d' ? 0.2 : 0.08
      );
    } catch {
      // ignore if style not yet ready
    }
  }, [mapStyle, mapReady]);

  // Sync 3D DEM terrain & hillshade toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (terrainEnabled) {
        map.setTerrain({ source: 'falcon_dem_terrain', exaggeration: 2.5 });
        map.setLayoutProperty('falcon-hillshade', 'visibility', 'visible');
      } else {
        map.setTerrain(null);
        map.setLayoutProperty('falcon-hillshade', 'visibility', 'none');
      }
    } catch {
      // ignore
    }
  }, [terrainEnabled, mapReady]);

  // Sync Municipality GeoJSON styling & visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      const src = map.getSource('falcon_munis') as
        | maplibregl.GeoJSONSource
        | undefined;
      src?.setData(buildMunicipalitiesGeoJson(selectedAxis, selectedMuniId));
      const vis = showMunicipalities ? 'visible' : 'none';
      map.setLayoutProperty('falcon-munis-fill', 'visibility', vis);
      map.setLayoutProperty('falcon-munis-line', 'visibility', vis);
    } catch {
      // ignore
    }
  }, [selectedAxis, selectedMuniId, showMunicipalities, mapReady]);

  // Sync live RainViewer Satellite IR tile overlay in 3D view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const layerId = 'falcon-rainviewer-ir-layer';
    const sourceId = 'falcon_rainviewer_ir_src';

    try {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);

      if (showPrecipitation && activeSatelliteTs) {
        map.addSource(sourceId, {
          type: 'raster',
          tiles: [getSameOriginTileUrl('rainviewer_ir', activeSatelliteTs)],
          tileSize: 256,
          minzoom: 2,
          maxzoom: 7,
          bounds: FALCON_TILE_BOUNDS,
        });
        map.addLayer(
          {
            id: layerId,
            type: 'raster',
            source: sourceId,
            paint: {
              'raster-opacity': 0.58,
              'raster-fade-duration': 150,
            },
          },
          'falcon-state-fill'
        );
      }
    } catch {
      // Ignore transient style state errors during unmount
    }
  }, [showPrecipitation, activeSatelliteTs, mapReady]);

  // Sync Wildfire Susceptibility GeoJSON polygons in 3D view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      const src = map.getSource('falcon_fire_zones') as
        | maplibregl.GeoJSONSource
        | undefined;
      const zones = telemetryData?.fireRiskZones ?? [];
      src?.setData(
        showFireRisk && zones.length > 0
          ? buildFireZonesGeoJson(zones, activeForecastIndex)
          : { type: 'FeatureCollection', features: [] }
      );
      const vis = showFireRisk ? 'visible' : 'none';
      map.setLayoutProperty('falcon-fire-fill', 'visibility', vis);
      map.setLayoutProperty('falcon-fire-line', 'visibility', vis);
    } catch {
      // ignore
    }
  }, [showFireRisk, telemetryData?.fireRiskZones, activeForecastIndex, mapReady]);

  const projectionAdapter = useMemo<MapProjectionAdapter | null>(() => {
    if (!mapReady || !mapRef.current) return null;
    const map = mapRef.current;
    return {
      project: (lat, lng) => {
        try {
          const p = map.project([lng, lat]);
          return { x: p.x, y: p.y };
        } catch {
          return null;
        }
      },
      unproject: (x, y) => {
        try {
          const ll = map.unproject([x, y]);
          if (
            !Number.isFinite(ll.lat) ||
            !Number.isFinite(ll.lng) ||
            ll.lat < -85 ||
            ll.lat > 85
          ) {
            return null;
          }
          return { lat: ll.lat, lng: ll.lng };
        } catch {
          return null;
        }
      },
      getSize: () => {
        const el = map.getContainer();
        return { width: el.clientWidth, height: el.clientHeight };
      },
      subscribeMove: (callback) => {
        map.on('move', callback);
        map.on('resize', callback);
        return () => {
          map.off('move', callback);
          map.off('resize', callback);
        };
      },
    };
  }, [mapReady]);

  const activeFrame = useMemo(
    () => getActiveForecastFrame(telemetryData?.weatherTimeline, activeForecastIndex),
    [telemetryData?.weatherTimeline, activeForecastIndex]
  );

  // Sync external cameraTarget flyTo (search, municipality selection, telemetry "Ubicar")
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cameraTarget) return;
    setActivePresetId('');
    map.flyTo({
      center: [cameraTarget.lng, cameraTarget.lat],
      zoom: Math.max(8.2, Math.min(15.5, cameraTarget.zoom)),
      pitch: Math.max(48, map.getPitch()),
      duration: 950,
      essential: true,
    });
  }, [cameraTarget, mapReady]);

  // Sync external + / - zoom buttons
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !zoomAction) return;
    const nextZoom = Math.max(6.5, Math.min(16.5, map.getZoom() + zoomAction.delta));
    map.easeTo({ zoom: nextZoom, duration: 280 });
  }, [zoomAction, mapReady]);

  // Render interactive 3D Markers (Weather, Marine, OSINT/Incidents, Facilities, Quakes)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((mk) => mk.remove());
    markersRef.current = [];

    const addMarker = (
      lng: number,
      lat: number,
      el: HTMLElement,
      onClick: () => void
    ) => {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick();
      });
      const mk = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([lng, lat])
        .addTo(map);
      markersRef.current.push(mk);
    };

    // 1. Live HydroMeteo Weather Stations (Elevated 3D tactical badges)
    if (showWeatherStations && telemetryData?.weather) {
      for (const st of telemetryData.weather) {
        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.alignItems = 'center';
        wrapper.style.cursor = 'pointer';
        wrapper.title = `${st.city} (${st.municipio}) · ${Math.round(st.temperatureC)}°C · Lluvia ${st.precipitationMm.toFixed(1)} mm · Viento ${Math.round(st.windGustsKmh)} km/h`;

        const pill = document.createElement('div');
        const borderCol =
          st.status === 'ALERTA'
            ? '#f87171'
            : st.status === 'PRECAUCION'
              ? '#fbbf24'
              : '#34d399';
        const bgCol =
          st.status === 'ALERTA'
            ? 'rgba(69,10,10,0.94)'
            : st.status === 'PRECAUCION'
              ? 'rgba(69,26,3,0.94)'
              : 'rgba(6,28,22,0.92)';

        pill.style.background = bgCol;
        pill.style.border = `1px solid ${borderCol}`;
        pill.style.borderRadius = '6px';
        pill.style.padding = '3px 6px';
        pill.style.color = '#f8fafc';
        pill.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
        pill.style.fontSize = '10px';
        pill.style.fontWeight = '700';
        pill.style.whiteSpace = 'nowrap';
        pill.style.boxShadow = '0 6px 16px rgba(0,0,0,0.6)';

        const rainSuffix =
          st.precipitationMm > 0 ? ` · ${st.precipitationMm.toFixed(1)}mm` : '';
        pill.textContent = `${st.city} ${Math.round(st.temperatureC)}°C${rainSuffix}`;

        const stem = document.createElement('div');
        stem.style.width = '2px';
        stem.style.height = '18px';
        stem.style.background = `linear-gradient(to bottom, ${borderCol}, rgba(16,185,129,0.15))`;

        const baseDot = document.createElement('div');
        baseDot.style.width = '7px';
        baseDot.style.height = '7px';
        baseDot.style.borderRadius = '9999px';
        baseDot.style.background = borderCol;
        baseDot.style.boxShadow = `0 0 10px ${borderCol}`;

        wrapper.appendChild(pill);
        wrapper.appendChild(stem);
        wrapper.appendChild(baseDot);

        addMarker(st.lng, st.lat, wrapper, () => {
          onSelectItemRef.current({
            id: `weather_${st.id}`,
            origin: 'osint',
            headline: `Estación HidroMeteo ${st.city} · ${st.status}`,
            summary: `${st.weatherLabel}. Temp: ${st.temperatureC.toFixed(1)}°C (sensación ${st.apparentTemperatureC.toFixed(1)}°C) · Humedad: ${st.humidityPct}% · Precipitación: ${st.precipitationMm.toFixed(1)} mm · Ráfagas: ${Math.round(st.windGustsKmh)} km/h.${st.alertReason ? ` Alerta: ${st.alertReason}` : ''}`,
            sourceName: 'TELEMETRÍA HIDROMETEOROLÓGICA EN VIVO',
            credibility: 98,
            corroboration: 'VERIFICADO',
            category: 'clima',
            severity:
              st.status === 'ALERTA'
                ? 'critica'
                : st.status === 'PRECAUCION'
                  ? 'alta'
                  : 'baja',
            isAlert: st.status !== 'NORMAL',
            municipio: st.municipio,
            eje: st.eje,
            sector: st.city,
            lat: st.lat,
            lng: st.lng,
            publishedLabel: 'ESTACIÓN EN VIVO',
            timestampMs: Date.now(),
          });
        });
      }
    }

    // 2. Live Marine Coastal Stations (Wave height + zarpe status)
    if (showWeatherStations && telemetryData?.marine) {
      for (const m of telemetryData.marine) {
        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.alignItems = 'center';
        wrapper.style.cursor = 'pointer';
        wrapper.title = `${m.zone} · Oleaje ${m.waveHeightM.toFixed(1)}m (${m.status})`;

        const borderCol =
          m.status === 'ALERTA MARITIMA'
            ? '#f87171'
            : m.status === 'PRECAUCION'
              ? '#fbbf24'
              : '#38bdf8';

        const pill = document.createElement('div');
        pill.style.background = 'rgba(8,26,42,0.92)';
        pill.style.border = `1px solid ${borderCol}`;
        pill.style.borderRadius = '6px';
        pill.style.padding = '2px 6px';
        pill.style.color = '#e0f2fe';
        pill.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
        pill.style.fontSize = '9.5px';
        pill.style.fontWeight = '700';
        pill.style.whiteSpace = 'nowrap';
        pill.style.boxShadow = '0 4px 12px rgba(0,0,0,0.55)';
        pill.textContent = `Ola ${m.waveHeightM.toFixed(1)}m · ${m.waveCompass}`;

        const stem = document.createElement('div');
        stem.style.width = '1.5px';
        stem.style.height = '12px';
        stem.style.background = borderCol;

        const baseDot = document.createElement('div');
        baseDot.style.width = '6px';
        baseDot.style.height = '6px';
        baseDot.style.borderRadius = '9999px';
        baseDot.style.background = borderCol;

        wrapper.appendChild(pill);
        wrapper.appendChild(stem);
        wrapper.appendChild(baseDot);

        addMarker(m.lng, m.lat, wrapper, () => {
          onSelectItemRef.current({
            id: `marine_${m.id}`,
            origin: 'osint',
            headline: `Monitor Costero ${m.zone} · ${m.status}`,
            summary: `Altura de ola: ${m.waveHeightM.toFixed(1)} m (máx. ${m.waveMaxM !== null ? `${m.waveMaxM.toFixed(1)} m` : '—'}) · Período: ${m.wavePeriodS.toFixed(0)} s · Dirección: ${m.waveCompass}. ${m.advisory}`,
            sourceName: 'TELEMETRÍA MARÍTIMA COSTAS DE FALCÓN',
            credibility: 96,
            corroboration: 'VERIFICADO',
            category: 'clima',
            severity:
              m.status === 'ALERTA MARITIMA'
                ? 'critica'
                : m.status === 'PRECAUCION'
                  ? 'alta'
                  : 'baja',
            isAlert: m.status !== 'APTO ZARPE',
            municipio: m.zone,
            eje: m.eje,
            sector: m.zone,
            lat: m.lat,
            lng: m.lng,
            publishedLabel: 'OLEAJE EN VIVO',
            timestampMs: Date.now(),
          });
        });
      }
    }

    // 3. OSINT / Social / SSC Incidents / GEDO / Drones markers (with 3D elevation stem)
    for (const item of mapMarkers) {
      const isSelected = selectedItem?.id === item.id;
      const viralCount = item.viralCount ?? 1;
      const isViral = viralCount > 1;
      const color =
        item.severity === 'critica'
          ? '#ef4444'
          : item.sourceChannel && item.sourceChannel !== 'prensa'
            ? '#ec4899'
            : item.severity === 'alta'
              ? '#f59e0b'
              : item.origin === 'ssc_drone'
                ? '#8b5cf6'
                : '#34d399';

      const wrapper = document.createElement('div');
      wrapper.style.display = 'flex';
      wrapper.style.flexDirection = 'column';
      wrapper.style.alignItems = 'center';
      wrapper.style.cursor = 'pointer';
      wrapper.style.zIndex = isSelected ? '60' : item.severity === 'critica' ? '45' : '30';
      wrapper.title = `${item.municipio}: ${item.headline}`;

      const head = document.createElement('div');
      head.style.width = isSelected ? '18px' : isViral ? '16px' : '13px';
      head.style.height = isSelected ? '18px' : isViral ? '16px' : '13px';
      head.style.borderRadius = '9999px';
      head.style.background = color;
      head.style.border = '2px solid #ffffff';
      head.style.boxShadow = `0 0 14px ${color}`;
      head.style.position = 'relative';

      if (isViral) {
        const badge = document.createElement('span');
        badge.textContent = `×${viralCount}`;
        badge.style.position = 'absolute';
        badge.style.top = '-9px';
        badge.style.right = '-12px';
        badge.style.background = '#f97316';
        badge.style.color = '#0f172a';
        badge.style.fontSize = '9px';
        badge.style.fontWeight = '800';
        badge.style.fontFamily = 'ui-monospace, monospace';
        badge.style.padding = '0 4px';
        badge.style.borderRadius = '9999px';
        badge.style.border = '1px solid #fde68a';
        head.appendChild(badge);
      }

      const stem = document.createElement('div');
      stem.style.width = '2px';
      stem.style.height = item.severity === 'critica' ? '26px' : '16px';
      stem.style.background = `linear-gradient(to bottom, ${color}, rgba(255,255,255,0.1))`;

      const foot = document.createElement('div');
      foot.style.width = '5px';
      foot.style.height = '5px';
      foot.style.borderRadius = '9999px';
      foot.style.background = color;

      wrapper.appendChild(head);
      wrapper.appendChild(stem);
      wrapper.appendChild(foot);

      addMarker(item.lng, item.lat, wrapper, () => onSelectItemRef.current(item));
    }

    // 4. Strategic Infrastructure & CRP Refineries
    if (showStrategicInfra && telemetryData?.facilities) {
      for (const fac of telemetryData.facilities) {
        const isAlert = fac.status === 'ALERTA INCIDENTE';
        const isWatch = fac.status === 'ATENCION OSINT';
        const col = isAlert ? '#f87171' : isWatch ? '#fbbf24' : '#a78bfa';

        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.alignItems = 'center';
        wrapper.style.cursor = 'pointer';
        wrapper.title = `${fac.name} (${fac.status})`;

        const label = document.createElement('div');
        label.style.background = 'rgba(24,16,44,0.92)';
        label.style.border = `1px solid ${col}`;
        label.style.borderRadius = '5px';
        label.style.padding = '2px 5px';
        label.style.color = '#f5f3ff';
        label.style.fontFamily = 'ui-monospace, monospace';
        label.style.fontSize = '9.5px';
        label.style.fontWeight = '700';
        label.style.whiteSpace = 'nowrap';
        label.textContent = fac.shortName;

        const stem = document.createElement('div');
        stem.style.width = '2px';
        stem.style.height = '14px';
        stem.style.background = col;

        const diamond = document.createElement('div');
        diamond.style.width = '10px';
        diamond.style.height = '10px';
        diamond.style.transform = 'rotate(45deg)';
        diamond.style.background = col;
        diamond.style.border = '1.5px solid #ffffff';

        wrapper.appendChild(label);
        wrapper.appendChild(stem);
        wrapper.appendChild(diamond);

        addMarker(fac.lng, fac.lat, wrapper, () => {
          onSelectItemRef.current({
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
          });
        });
      }
    }

    // 5. Live USGS Earthquakes
    if (showSeismic && telemetryData?.earthquakes) {
      for (const q of telemetryData.earthquakes.slice(0, 8)) {
        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.alignItems = 'center';
        wrapper.style.cursor = 'pointer';
        wrapper.title = `Sismo M${q.magnitude.toFixed(1)} · ${q.place}`;

        const badge = document.createElement('div');
        badge.style.background = 'rgba(67,20,7,0.95)';
        badge.style.border = '1.5px solid #fb923c';
        badge.style.borderRadius = '9999px';
        badge.style.padding = '2px 6px';
        badge.style.color = '#fed7aa';
        badge.style.fontFamily = 'ui-monospace, monospace';
        badge.style.fontSize = '10px';
        badge.style.fontWeight = '800';
        badge.style.boxShadow = '0 0 14px rgba(251,146,60,0.85)';
        badge.textContent = `M${q.magnitude.toFixed(1)}`;

        wrapper.appendChild(badge);

        addMarker(q.lng, q.lat, wrapper, () => {
          onSelectItemRef.current({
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
          });
        });
      }
    }

    // 6. Wildfire Susceptibility Zone Badges (interactive click-to-inspect)
    if (showFireRisk && telemetryData?.fireRiskZones) {
      for (const zone of telemetryData.fireRiskZones) {
        const { score, level } = resolveFireZoneScoreForFrame(zone, activeForecastIndex);
        const colors = getFireRiskColor(level);

        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.alignItems = 'center';
        wrapper.style.cursor = 'pointer';
        wrapper.title = `${zone.name}: Riesgo de incendio ${level} (${score}/100)`;

        const badge = document.createElement('div');
        badge.style.background =
          level === 'EXTREMO'
            ? 'rgba(127,29,29,0.94)'
            : level === 'ALTO'
              ? 'rgba(124,45,18,0.94)'
              : level === 'MODERADO'
                ? 'rgba(120,53,15,0.92)'
                : 'rgba(6,78,59,0.9)';
        badge.style.border = `1.5px solid ${colors.stroke}`;
        badge.style.borderRadius = '9999px';
        badge.style.padding = '2px 7px';
        badge.style.color = '#fff7ed';
        badge.style.fontFamily = 'ui-monospace, monospace';
        badge.style.fontSize = '9.5px';
        badge.style.fontWeight = '800';
        badge.style.whiteSpace = 'nowrap';
        badge.style.boxShadow = `0 0 12px ${colors.stroke}99`;
        badge.textContent = `🔥 ${zone.shortName} · ${score}`;

        wrapper.appendChild(badge);

        addMarker(zone.lng, zone.lat, wrapper, () => {
          onSelectItemRef.current({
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
        });
      }
    }
  }, [
    mapReady,
    mapMarkers,
    selectedItem?.id,
    telemetryData,
    showStrategicInfra,
    showSeismic,
    showWeatherStations,
    showFireRisk,
    activeForecastIndex,
  ]);

  const applyPreset = (preset: CameraPreset) => {
    const map = mapRef.current;
    if (!map) return;
    setActivePresetId(preset.id);
    map.flyTo({
      center: preset.center,
      zoom: preset.zoom,
      pitch: preset.pitch,
      bearing: preset.bearing,
      duration: 1050,
      essential: true,
    });
  };

  const setPitchPreset = (targetPitch: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: targetPitch, duration: 420 });
  };

  const rotateBy = (deltaDeg: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: map.getBearing() + deltaDeg, duration: 380 });
  };

  const resetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: 0, duration: 420 });
  };

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#040B08] p-6 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-400" />
        <p className="text-xs text-slate-300 max-w-md">{webglError}</p>
        <button
          type="button"
          onClick={onSwitchTo2D}
          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
        >
          Volver a Vista 2D
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#040B08]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Animated Wind Streamlines & Precipitation Forecast Canvas synced to 3D Camera */}
      <FalconWeatherCanvasOverlay
        projection={projectionAdapter}
        nodes={activeFrame?.nodes ?? []}
        showPrecipitation={showPrecipitation}
        showWind={showWind}
        isSatelliteLiveFrame={Boolean(activeSatelliteTs)}
        zIndexClass="z-[410]"
      />

      {/* Top-Left 3D Tactical Camera Presets */}
      <div className="absolute top-2.5 left-2.5 z-[430] flex flex-wrap items-center gap-1 max-w-[65%]">
        <div className="inline-flex items-center flex-wrap gap-0.5 bg-[#09120F]/92 border border-emerald-500/35 rounded-md p-0.5 shadow-lg">
          {FALCON_3D_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`px-2 py-1 rounded text-[10px] font-mono font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activePresetId === preset.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Right 3D Tilt (Pitch), Orbit (Bearing) & DEM Relief Controls */}
      <div className="absolute top-2.5 right-2.5 z-[430] flex flex-wrap items-center justify-end gap-1.5">
        {/* Pitch / Tilt Presets */}
        <div
          role="group"
          aria-label="Ángulo de perspectiva 3D"
          className="inline-flex items-center bg-[#09120F]/92 border border-emerald-500/35 rounded-md p-0.5 font-mono text-[10px] shadow-lg"
        >
          <span className="px-1.5 text-slate-400 select-none">Incl.</span>
          {[30, 55, 70].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setPitchPreset(deg)}
              className={`px-1.5 py-1 rounded font-bold cursor-pointer transition-colors ${
                Math.abs(pitchDeg - deg) <= 8
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={`Inclinar cámara a ${deg}°`}
            >
              {deg}°
            </button>
          ))}
        </div>

        {/* Bearing / Compass Rotation */}
        <div
          role="group"
          aria-label="Rotar mapa 3D"
          className="inline-flex items-center bg-[#09120F]/92 border border-emerald-500/35 rounded-md p-0.5 shadow-lg"
        >
          <button
            type="button"
            onClick={() => rotateBy(-30)}
            title="Rotar cámara 30° a la izquierda (o arrastra con clic derecho)"
            className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetNorth}
            title="Orientar al Norte (0°)"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-emerald-300 hover:bg-slate-800/80 cursor-pointer"
          >
            <Compass className="w-3 h-3" />
            <span>{bearingDeg}°</span>
          </button>
          <button
            type="button"
            onClick={() => rotateBy(30)}
            title="Rotar cámara 30° a la derecha"
            className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3D Terrain DEM Toggle */}
        <button
          type="button"
          onClick={() => setTerrainEnabled((v) => !v)}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border font-mono text-[10px] font-bold shadow-lg cursor-pointer transition-colors whitespace-nowrap ${
            terrainEnabled
              ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
              : 'bg-[#09120F]/92 border-slate-700 text-slate-400 hover:text-white'
          }`}
          title="Activar o desactivar elevación 3D de montañas (Sierra de San Luis y Cerro Santa Ana)"
        >
          <Mountain className="w-3.5 h-3.5" />
          <span>Relieve 3D</span>
        </button>
      </div>

      {/* Subtle Bottom Hint for Desktop 3D Orbiting */}
      <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-12 left-2.5 z-[420] px-2 py-1 rounded bg-[#07110D]/80 border border-emerald-500/20 text-[10px] font-mono text-slate-400">
        <span>Vista 3D · Inclinación {pitchDeg}°</span>
        <span aria-hidden="true">·</span>
        <span>Clic derecho o Ctrl + arrastrar para rotar e inclinar</span>
      </div>
    </div>
  );
};
