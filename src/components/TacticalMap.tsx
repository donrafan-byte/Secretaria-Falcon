import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import {
  MapContainer as LeafletMap,
  Marker as RawLeafletMarker,
  Popup as LeafletPopup,
  useMap as useLeafletMap,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

function LeafletMarker({
  position,
  children,
  onClick,
  onDragEnd,
  draggable = false,
  zIndex = 0,
  title,
  clickable = true,
}: {
  position: { lat: number; lng: number } | [number, number];
  children?: React.ReactNode;
  onClick?: () => void;
  onDragEnd?: (coords: { lat: number; lng: number }) => void;
  draggable?: boolean;
  zIndex?: number;
  title?: string;
  clickable?: boolean;
}) {
  const lat = Array.isArray(position) ? position[0] : position.lat;
  const lng = Array.isArray(position) ? position[1] : position.lng;
  const isValidCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const stablePosition = useMemo<[number, number]>(
    () => [isValidCoords ? lat : 0, isValidCoords ? lng : 0],
    [isValidCoords, lat, lng]
  );

  const markerRef = useRef<L.Marker | null>(null);
  const iconCacheRef = useRef<{ html: string; icon: L.DivIcon } | null>(null);
  const isInteractiveNow = clickable || draggable;
  const html = children
    ? `<div style="display:inline-block;transform:translate(-50%,-50%);${
        draggable ? 'cursor:grab;' : clickable ? 'cursor:pointer;' : 'pointer-events:none;'
      }">${renderToStaticMarkup(<>{children}</>)}</div>`
    : '';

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
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;
  const clickableRef = useRef(clickable);
  clickableRef.current = clickable;
  const lastDragEndAtRef = useRef(0);
  const hasOnClick = Boolean(onClick);
  const hasOnDragEnd = Boolean(onDragEnd);

  // Keep Leaflet's internal options.draggable, dragging handler, and DOM pointerEvents strictly
  // synchronized across icon swaps (setIcon recreates _icon and reads options.draggable).
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    marker.options.interactive = true;
    marker.options.draggable = draggable;

    const el = marker.getElement();
    if (el) {
      el.style.pointerEvents = isInteractiveNow ? 'auto' : 'none';
      if (isInteractiveNow) {
        el.classList.add('leaflet-interactive');
      } else {
        el.classList.remove('leaflet-interactive');
      }
    }

    if (marker.dragging) {
      if (draggable) {
        marker.dragging.enable();
      } else {
        marker.dragging.disable();
      }
    }
  }, [draggable, isInteractiveNow, html, stablePosition]);

  const eventHandlers = useMemo(
    () =>
      hasOnClick || hasOnDragEnd
        ? {
            ...(hasOnClick
              ? {
                  click: (e: L.LeafletMouseEvent) => {
                    if (!clickableRef.current) return;
                    // Ignore phantom click synthesized right after dragend
                    if (Date.now() - lastDragEndAtRef.current < 260) return;
                    L.DomEvent.stopPropagation(e);
                    onClickRef.current?.();
                  },
                }
              : {}),
            ...(hasOnDragEnd
              ? {
                  dragend: (e: L.DragEndEvent) => {
                    lastDragEndAtRef.current = Date.now();
                    const marker = e.target as L.Marker;
                    const ll = marker.getLatLng();
                    onDragEndRef.current?.({
                      lat: Number(ll.lat.toFixed(6)),
                      lng: Number(ll.lng.toFixed(6)),
                    });
                  },
                }
              : {}),
          }
        : undefined,
    [hasOnClick, hasOnDragEnd]
  );

  if (!isValidCoords) return null;

  return (
    <RawLeafletMarker
      ref={markerRef}
      position={stablePosition}
      icon={iconCacheRef.current.icon}
      zIndexOffset={zIndex * 10}
      title={title}
      draggable={draggable}
      interactive={true}
      eventHandlers={eventHandlers}
    />
  );
}

function SafeLeafletPopup({
  popupKey,
  lat,
  lng,
  onClose,
  children,
}: {
  popupKey: string;
  lat: number;
  lng: number;
  onClose: (closedKey: string) => void;
  children: React.ReactNode;
}) {
  const position = useMemo<[number, number]>(() => [lat, lng], [lat, lng]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const eventHandlers = useMemo(
    () => ({
      remove: () => {
        onCloseRef.current(popupKey);
      },
    }),
    [popupKey]
  );

  return (
    <LeafletPopup
      position={position}
      maxWidth={310}
      className="ssc-leaflet-popup"
      eventHandlers={eventHandlers}
    >
      {children}
    </LeafletPopup>
  );
}
import {
  AlertTriangle,
  Anchor,
  BookOpen,
  Camera,
  Car,
  Check,
  ClipboardCheck,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Crosshair,
  Edit3,
  ExternalLink,
  Flame,
  HeartPulse,
  Landmark,
  Layers,
  Leaf,
  LifeBuoy,
  Lock,
  MapPin,
  Maximize2,
  Megaphone,
  Minimize2,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Star,
  Sun,
  Tag,
  TrafficCone,
  Trash2,
  Truck,
  Unlock,
  Video,
  Wind,
  X,
} from 'lucide-react';
import { DroneIcon } from './DroneIcon';
import {
  MapSearchAndRoutePanel,
  RoutePolylineOverlay,
  type ComputedRouteSummary,
  type MapPlacePoint,
  type RouteTravelMode,
} from './MapSearchAndRoutePanel';
import {
  formatOscDisplayBadge,
  formatUnitCommander,
  resolveZoneUnitOsc,
  supportsDetaineeCustody,
} from '../data/oscCatalog';
import {
  AGENCY_GROUP_ORDER,
  AGENCY_GROUP_SHORT_LABELS,
  AGENCY_SHORT_LABELS,
  AGENCY_STYLES,
  COMMISSION_STATUS_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  LIGHTING_CONDITION_LABELS,
  OPERATION_MODE_LABELS,
  OSINT_EVENT_CATEGORY_SHORT_LABELS,
  OSINT_VERIFICATION_SHORT_LABELS,
  OVS_CRIME_LABELS,
  OVS_CRIME_ORDER,
  PAC_TYPE_LABELS,
  PATROL_CONDITION_LABELS,
  PLAN_CANDADO_EVENT_LABELS,
  PREVENTION_ACTIVITY_TYPE_LABELS,
  PREVENTION_ACTIVITY_TYPE_META,
  PREVENTION_ACTIVITY_TYPE_SHORT_LABELS,
  ROAD_ACCESS_STATUS_LABELS,
  ROAD_CORRIDOR_LABELS,
  ROAD_TRAFFIC_STATUS_LABELS,
  ROAD_TRAFFIC_STATUS_SHORT_LABELS,
  TRAFFIC_FLOW_LABELS,
  TRUJILLO_SECTORS,
  ZONE_UNIT_LEVEL_LABELS,
  ZONE_UNIT_STATUS_LABELS,
  getDestacamentoMeta,
  getFriendlyAgencyGroup,
  isEnvironmentalIncidentType,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  isViolentIncidentType,
  type Commission,
  type FriendlyAgency,
  type FriendlyAgencyGroup,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type IncidentCategoryGroup,
  type IncidentType,
  type LiveLocation,
  type OsintAlert,
  type OsintVerificationStatus,
  type OvsMetricFilterKey,
  type OvsMunicipalityRow,
  type OvsWeeklyReport,
  type PacCheckpoint,
  type PatrolPoint,
  type PlanCandadoAlert,
  type PreventionActivity,
  type RoadTrafficStatus,
  type ZoneUnit,
} from '../types/operations';
import {
  FALCON_ROAD_CORRIDORS,
  ROAD_STATUS_BADGE_STYLES,
  evaluatePlanCandadoScope,
} from '../data/roadControlData';
import {
  isSafeExternalHttpUrl,
  osintAlertToHeatmapIncident,
} from '../data/osintSeedData';
import {
  HYDRO_RISK_STYLES,
  getWmoConditionKind,
  resolveNearestPcOrBomberosUnit,
  type HydroMeteoNodeReading,
} from '../lib/hydroMeteo';
import {
  IncidentHeatmapOverlay,
  HEATMAP_ANALYTICAL_CATEGORY_LABELS,
  HEATMAP_ANALYTICAL_CATEGORY_SHORT_LABELS,
  HEATMAP_TIME_RANGE_LABELS,
  HEATMAP_TIME_SLOT_LABELS,
  HEATMAP_TIME_SLOT_SHORT_LABELS,
  filterIncidentsForHeatmap,
  type HeatmapAnalyticalCategory,
  type HeatmapTimeRange,
  type HeatmapTimeSlot,
  type IncidentWaveBurst,
} from './IncidentHeatmapOverlay';
import { BASELINE_HEATMAP_INCIDENTS } from '../data/fleetSeed';
import {
  CUADRANTE_TYPE_LABELS,
  CUADRANTE_TYPE_STYLES,
  TRUJILLO_CUADRANTES_PAZ,
  findResponsibleUnitForCuadrante,
  getCuadranteByCode,
  getCuadranteShortCode,
  type CuadrantePaz,
} from '../data/trujilloCuadrantes';
import {
  TRUJILLO_MUNICIPALITY_BOUNDARIES,
  TRUJILLO_STATE_BOUNDARY,
  type MunicipalityBoundary,
} from '../data/trujilloBoundaries';
import {
  clampTrujilloCoords,
  evaluateCommissionDeviation,
  formatCoords,
  sanitizePhoneForTel,
  type CommissionDeviationInfo,
} from '../lib/geo';
import { formatTraceabilityLine } from '../lib/rbac';

type TacticalBaseMapStyle = 'roadmap' | 'terrain' | 'hybrid';

function MapClickHandler({
  onClick,
}: {
  onClick: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(e) {
      onClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export type TacticalMapMode =
  | 'inspect'
  | 'mark_incident'
  | 'mark_patrol'
  | 'mark_drone'
  | 'relocate_any'
  | 'relocate_commission'
  | 'relocate_unit'
  | 'relocate_incident'
  | 'relocate_cuadrante'
  | 'relocate_friendly'
  | 'relocate_gang'
  | 'relocate_patrol'
  | 'relocate_municipality'
  | 'create_unit'
  | 'create_cuadrante'
  | 'create_friendly'
  | 'create_gang'
  | 'create_osint';

export interface MapLayerVisibility {
  boundaries: boolean;
  ovsChoropleth: boolean;
  commissions: boolean;
  zoneUnits: boolean;
  cuadrantesPaz: boolean;
  sectorGeofence: boolean;
  incidents: boolean;
  heatmap: boolean;
  patrolPoints: boolean;
  preventionActivities: boolean;
  dronePatrols: boolean;
  liveUsers: boolean;
  crimeZones: boolean;
  gangZones: boolean;
  friendlyForces: boolean;
  fanbForces: boolean;
  roadControl: boolean;
  osintAlerts: boolean;
  weatherRisk: boolean;
}

interface TacticalMapProps {
  commissions: Commission[];
  zoneUnits: ZoneUnit[];
  cuadrantes?: CuadrantePaz[];
  incidents: Incident[];
  patrolPoints: PatrolPoint[];
  liveLocations: LiveLocation[];
  gangZones: GangZone[];
  friendlyForces: FriendlyForce[];
  currentUserUid: string;
  myLiveGpsActive: boolean;
  selectedCommissionId: string | null;
  patrolRadiusKm: number;
  onChangePatrolRadiusKm: (km: number) => void;
  focusTarget: { lat: number; lng: number; zoom?: number; seq: number } | null;
  mapMode: TacticalMapMode;
  layers: MapLayerVisibility;
  onToggleLayer: (layer: keyof MapLayerVisibility) => void;
  onResetLayers?: () => void;
  onOpenCreateCommission?: () => void;
  onSelectCommission: (id: string) => void;
  onMapModeChange: (mode: TacticalMapMode) => void;
  onToggleMyLiveGps: () => void;
  onMapClickForIncident: (coords: { lat: number; lng: number }, defaultTipo?: IncidentType, cuadrante?: CuadrantePaz) => void;
  onMapClickForPatrol: (coords: { lat: number; lng: number }, cuadrante?: CuadrantePaz) => void;
  onMapClickForDronePatrol?: (coords: { lat: number; lng: number }, cuadrante?: CuadrantePaz) => void;
  onMapClickForRelocate: (coords: { lat: number; lng: number }, commissionOverride?: Commission) => void;
  onStartRelocateCommission?: (commission: Commission) => void;
  relocatingUnit?: ZoneUnit | null;
  onMapClickForRelocateUnit?: (coords: { lat: number; lng: number }, unitOverride?: ZoneUnit) => void;
  relocatingIncident?: Incident | null;
  onMapClickForRelocateIncident?: (coords: { lat: number; lng: number }, incidentOverride?: Incident) => void;
  relocatingCuadrante?: CuadrantePaz | null;
  onStartRelocateCuadrante?: (cuadrante: CuadrantePaz) => void;
  onMapClickForRelocateCuadrante?: (coords: { lat: number; lng: number }, cuadranteOverride?: CuadrantePaz) => void;
  relocatingFriendly?: FriendlyForce | null;
  onStartRelocateFriendlyForce?: (force: FriendlyForce) => void;
  onMapClickForRelocateFriendly?: (coords: { lat: number; lng: number }, forceOverride?: FriendlyForce) => void;
  relocatingGang?: GangZone | null;
  onStartRelocateGangZone?: (zone: GangZone) => void;
  onMapClickForRelocateGang?: (coords: { lat: number; lng: number }, gangOverride?: GangZone) => void;
  relocatingPatrol?: PatrolPoint | null;
  onStartRelocatePatrolPoint?: (point: PatrolPoint) => void;
  onMapClickForRelocatePatrol?: (coords: { lat: number; lng: number }, patrolOverride?: PatrolPoint) => void;
  onMapClickForCreateUnit?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateCuadrante?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateFriendly?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateGang?: (coords: { lat: number; lng: number }) => void;
  onEditCuadrante?: (cuadrante: CuadrantePaz) => void;
  onEditPatrolPoint?: (point: PatrolPoint) => void;
  onOpenPatrolMedia?: (point: PatrolPoint) => void;
  onEditGangZone?: (zone: GangZone) => void;
  onEditFriendlyForce?: (force: FriendlyForce) => void;
  onEditZoneUnit?: (unit: ZoneUnit) => void;
  onStartRelocateZoneUnit?: (unit: ZoneUnit) => void;
  onDeleteZoneUnit?: (unit: ZoneUnit) => void;
  onDeployCommissionAtUnit?: (unit: ZoneUnit) => void;
  onEditIncident?: (incident: Incident) => void;
  onStartRelocateIncident?: (incident: Incident) => void;
  onOpenPublicOrderReport?: (incident: Incident) => void;
  canOperate?: boolean;
  canModerateIntelligence?: boolean;
  canConfigureStructure?: boolean;
  isCommandAdmin?: boolean;
  isRestrictedOperator?: boolean;
  allowSituationalIncidents?: boolean;
  showLeftPanel?: boolean;
  showRightPanel?: boolean;
  onToggleLeftPanel?: () => void;
  onToggleRightPanel?: () => void;
  onToggleWideMap?: () => void;
  heatmapTimeRange?: HeatmapTimeRange;
  onChangeHeatmapTimeRange?: (range: HeatmapTimeRange) => void;
  heatmapCategoryFilter?: 'all' | IncidentCategoryGroup;
  heatmapTimelineCutoffMs?: number | null;
  heatmapRadiusScale?: number;
  recentHeatmapBurst?: IncidentWaveBurst | null;
  hideHeatmapRangePills?: boolean;
  activeOvsReport?: OvsWeeklyReport | null;
  ovsMetric?: OvsMetricFilterKey;
  onChangeOvsMetric?: (metric: OvsMetricFilterKey) => void;
  allIncidentsForHeatmap?: Incident[];
  liveIncidentsWindowHours?: number;
  archivedIncidentsCount?: number;
  onOpenIncidentHistory?: () => void;
  pacCheckpoints?: PacCheckpoint[];
  planCandadoAlerts?: PlanCandadoAlert[];
  onQuickPacRoadStatus?: (pac: PacCheckpoint, nextStatus: RoadTrafficStatus) => Promise<void>;
  onEditPacCheckpoint?: (pac: PacCheckpoint) => void;
  onLiftPlanCandado?: (alert: PlanCandadoAlert) => void;
  osintAlerts?: OsintAlert[];
  onMapClickForOsint?: (coords: { lat: number; lng: number }) => void;
  onEscalateOsintAlert?: (alert: OsintAlert) => void;
  onUpdateOsintVerification?: (
    alert: OsintAlert,
    nextStatus: OsintVerificationStatus
  ) => Promise<void>;
  onEditOsintAlert?: (alert: OsintAlert) => void;
  hydroMeteoNodes?: HydroMeteoNodeReading[];
  hydroMeteoLoading?: boolean;
  hydroMeteoError?: string | null;
  hydroMeteoUpdatedAtMs?: number | null;
  onRefreshHydroMeteo?: () => void;
  onDeployHydroPreventive?: (reading: HydroMeteoNodeReading) => void;
  canEditIncidentRecord?: (incident: Incident) => boolean;
  canEditPatrolRecord?: (point: PatrolPoint) => boolean;
  canEditZoneUnitRecord?: (unit: ZoneUnit) => boolean;
  canDeleteZoneUnitRecord?: (unit: ZoneUnit) => boolean;
  canEditPacRecord?: (pac: PacCheckpoint) => boolean;
  canQuickPacStatusRecord?: (pac: PacCheckpoint) => boolean;
  canEditOsintRecord?: (alert: OsintAlert) => boolean;
  canVerifyOsintRecord?: (alert: OsintAlert) => boolean;
  canEscalateOsint?: boolean;
  canLiftPlanCandadoRecord?: (alert: PlanCandadoAlert) => boolean;
  preventionActivities?: PreventionActivity[];
  onOpenCreatePrevention?: () => void;
  onEditPreventionActivity?: (activity: PreventionActivity) => void;
  onDeletePreventionActivity?: (activity: PreventionActivity) => void;
  canManagePrevention?: boolean;
}

const DEFAULT_CENTER = { lat: 11.24, lng: -69.72 };
const DEFAULT_CENTER_TUPLE: [number, number] = [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng];
const DEFAULT_ZOOM = 8;

const OPERATOR_HIDDEN_LAYERS: ReadonlySet<keyof MapLayerVisibility> = new Set([
  'ovsChoropleth',
  'commissions',
  'sectorGeofence',
  'incidents',
  'heatmap',
  'crimeZones',
]);

type ActivePopup =
  | { kind: 'commission'; item: Commission }
  | { kind: 'zone_unit'; item: ZoneUnit }
  | { kind: 'cuadrante'; item: CuadrantePaz }
  | { kind: 'municipality'; item: MunicipalityBoundary & { lat: number; lng: number } }
  | { kind: 'incident'; item: Incident }
  | { kind: 'patrol'; item: PatrolPoint }
  | { kind: 'prevention'; item: PreventionActivity }
  | { kind: 'live_user'; item: LiveLocation }
  | { kind: 'gang'; item: GangZone }
  | { kind: 'friendly'; item: FriendlyForce }
  | { kind: 'pac'; item: PacCheckpoint }
  | { kind: 'plan_candado'; item: PlanCandadoAlert }
  | { kind: 'osint'; item: OsintAlert }
  | {
      kind: 'weather_node';
      item: { reading: HydroMeteoNodeReading; lat: number; lng: number };
    }
  | { kind: 'search_place'; item: MapPlacePoint }
  | null;

function getActivePopupKey(popup: Exclude<ActivePopup, null>): string {
  switch (popup.kind) {
    case 'cuadrante':
      return `cuadrante:${popup.item.codigo}`;
    case 'weather_node':
      return `weather:${popup.item.reading.station.id}`;
    case 'search_place':
      return `search_place:${popup.item.label}:${popup.item.lat}:${popup.item.lng}`;
    default:
      return `${popup.kind}:${popup.item.id}`;
  }
}

const SEVERITY_RADIUS_M: Record<Incident['severidad'], number> = {
  baja: 1600,
  media: 2600,
  alta: 3900,
  critica: 5400,
};

const SEVERITY_COLORS: Record<Incident['severidad'], { stroke: string; fill: string }> = {
  baja: { stroke: '#38BDF8', fill: '#0284C7' },
  media: { stroke: '#FBBF24', fill: '#D97706' },
  alta: { stroke: '#FB923C', fill: '#EA580C' },
  critica: { stroke: '#F87171', fill: '#DC2626' },
};

function CameraController({
  focusTarget,
  fitAllSeq,
  commissions,
  liveLocations,
  onZoomChange,
}: {
  focusTarget: { lat: number; lng: number; zoom?: number; seq: number } | null;
  fitAllSeq: number;
  commissions: Commission[];
  liveLocations: LiveLocation[];
  onZoomChange?: (zoom: number) => void;
}) {
  const map = useLeafletMap();
  const lastHandledFocusSeqRef = useRef<number | null>(null);
  const lastHandledFitSeqRef = useRef<number>(0);
  const commissionsRef = useRef<Commission[]>(commissions);
  commissionsRef.current = commissions;
  const liveLocationsRef = useRef<LiveLocation[]>(liveLocations);
  liveLocationsRef.current = liveLocations;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  useEffect(() => {
    if (!map) return;
    onZoomChangeRef.current?.(map.getZoom());
    const handleZoom = () => {
      onZoomChangeRef.current?.(map.getZoom());
    };
    map.on('zoomend', handleZoom);
    return () => {
      map.off('zoomend', handleZoom);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    const container = map.getContainer();
    const timer = setTimeout(() => map.invalidateSize({ pan: false }), 200);
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    observer.observe(container);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!map || !focusTarget) return;
    if (lastHandledFocusSeqRef.current === focusTarget.seq) return;
    lastHandledFocusSeqRef.current = focusTarget.seq;
    if (focusTarget.zoom) {
      map.setView([focusTarget.lat, focusTarget.lng], focusTarget.zoom, { animate: true });
    } else {
      map.panTo([focusTarget.lat, focusTarget.lng], { animate: true });
    }
  }, [map, focusTarget]);

  useEffect(() => {
    if (!map || fitAllSeq === 0 || lastHandledFitSeqRef.current === fitAllSeq) return;
    lastHandledFitSeqRef.current = fitAllSeq;
    const active = commissionsRef.current.filter((c) => c.estado !== 'finalizada');
    const activeUsers = liveLocationsRef.current.filter((l) => l.enComision);
    const totalPoints = active.length + activeUsers.length;

    if (totalPoints === 0) {
      map.setView(DEFAULT_CENTER_TUPLE, DEFAULT_ZOOM, { animate: true });
      return;
    }
    if (totalPoints === 1) {
      const only = active[0] || activeUsers[0];
      map.setView([only.lat, only.lng], 13, { animate: true });
      return;
    }
    const pts: L.LatLngExpression[] = [];
    active.forEach((c) => pts.push([c.lat, c.lng]));
    activeUsers.forEach((u) => pts.push([u.lat, u.lng]));
    map.fitBounds(L.latLngBounds(pts), { padding: [64, 64], maxZoom: 15 });
  }, [map, fitAllSeq]);

  return null;
}

function getOvsChoroplethColors(value: number, maxValue: number): {
  fill: string;
  stroke: string;
  fillOpacity: number;
} {
  if (value <= 0 || maxValue <= 0) {
    return { fill: '#1E293B', stroke: '#64748B', fillOpacity: 0.24 };
  }
  const ratio = value / maxValue;
  if (ratio >= 0.72) {
    return { fill: '#DC2626', stroke: '#FCA5A5', fillOpacity: 0.58 };
  }
  if (ratio >= 0.42) {
    return { fill: '#EA580C', stroke: '#FDBA74', fillOpacity: 0.5 };
  }
  if (ratio >= 0.18) {
    return { fill: '#D97706', stroke: '#FDE68A', fillOpacity: 0.42 };
  }
  return { fill: '#0D9488', stroke: '#5EEAD4', fillOpacity: 0.34 };
}

function getOvsMetricCount(row: OvsMunicipalityRow | undefined, metric: OvsMetricFilterKey): number {
  if (!row) return 0;
  return metric === 'total' ? row.total : (row[metric] ?? 0);
}

function TrujilloBoundariesOverlay({
  visible,
  clickable,
  selectedMunicipalityId,
  onSelectMunicipality,
  ovsChoroplethActive,
  ovsValuesByMuniId,
  ovsMaxVal,
}: {
  visible: boolean;
  clickable: boolean;
  selectedMunicipalityId: string | null;
  onSelectMunicipality: (muni: MunicipalityBoundary, coords: { lat: number; lng: number }) => void;
  ovsChoroplethActive: boolean;
  ovsValuesByMuniId: Map<string, number>;
  ovsMaxVal: number;
}) {
  const map = useLeafletMap();
  const polygonsRef = useRef<L.Polygon[]>([]);
  const onSelectRef = useRef(onSelectMunicipality);
  onSelectRef.current = onSelectMunicipality;

  useEffect(() => {
    polygonsRef.current.forEach((p) => p.remove());
    polygonsRef.current = [];

    if (!map || !visible) return;

    const nextPolygons: L.Polygon[] = [];

    TRUJILLO_MUNICIPALITY_BOUNDARIES.forEach((muni) => {
      const isSelected = muni.id === selectedMunicipalityId;
      const ovsVal = ovsValuesByMuniId.get(muni.id) ?? 0;
      const choro = ovsChoroplethActive ? getOvsChoroplethColors(ovsVal, ovsMaxVal) : null;
      const baseStroke = choro ? choro.stroke : muni.strokeColor;
      const baseFill = choro ? choro.fill : muni.fillColor;
      const baseFillOpacity = choro
        ? isSelected
          ? Math.min(0.75, choro.fillOpacity + 0.14)
          : choro.fillOpacity
        : isSelected
          ? 0.3
          : 0.14;
      const baseWeight = isSelected ? 2.6 : ovsChoroplethActive ? 1.8 : 1.5;
      const baseStrokeOpacity = isSelected ? 0.98 : ovsChoroplethActive ? 0.92 : 0.86;

      const rings = muni.polygons ?? [muni.polygon];
      const latLngs: L.LatLngExpression[][] = rings.map((ring) =>
        ring.map((pt) => [pt.lat, pt.lng] as L.LatLngExpression)
      );
      const poly = L.polygon(latLngs, {
        interactive: clickable,
        color: baseStroke,
        opacity: baseStrokeOpacity,
        weight: baseWeight,
        fillColor: baseFill,
        fillOpacity: baseFillOpacity,
      }).addTo(map);

      if (clickable) {
        poly.on('mouseover', () => {
          poly.setStyle({
            fillOpacity: Math.min(0.78, baseFillOpacity + 0.12),
            weight: 2.5,
            opacity: 0.98,
          });
        });
        poly.on('mouseout', () => {
          poly.setStyle({
            fillOpacity: baseFillOpacity,
            weight: baseWeight,
            opacity: baseStrokeOpacity,
          });
        });
        poly.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          const clickLat = e.latlng ? e.latlng.lat : muni.center.lat;
          const clickLng = e.latlng ? e.latlng.lng : muni.center.lng;
          onSelectRef.current(muni, { lat: clickLat, lng: clickLng });
        });
      }

      nextPolygons.push(poly);
    });

    const stateLatLngs: L.LatLngExpression[] = TRUJILLO_STATE_BOUNDARY.map((pt) => [
      pt.lat,
      pt.lng,
    ]);
    const stateCasing = L.polygon(stateLatLngs, {
      interactive: false,
      color: '#0B1117',
      opacity: 0.72,
      weight: 4.8,
      fill: false,
    }).addTo(map);
    const stateBorder = L.polygon(stateLatLngs, {
      interactive: false,
      color: '#F8FAFC',
      opacity: 0.96,
      weight: 2.6,
      fill: false,
    }).addTo(map);
    nextPolygons.push(stateCasing, stateBorder);

    polygonsRef.current = nextPolygons;

    return () => {
      nextPolygons.forEach((p) => p.remove());
      polygonsRef.current = [];
    };
  }, [
    map,
    visible,
    clickable,
    selectedMunicipalityId,
    ovsChoroplethActive,
    ovsValuesByMuniId,
    ovsMaxVal,
  ]);

  return null;
}

function TacticalCirclesOverlay({
  incidents,
  gangZones,
  liveLocations,
  deviations,
  cuadrantes,
  dronePatrols,
  selectedCommissionId,
  showCrimeZones,
  showGangZones,
  showLiveUsers,
  showSectorGeofence,
  showCuadrantesPaz,
  showDroneCoverage,
}: {
  incidents: Incident[];
  gangZones: GangZone[];
  liveLocations: LiveLocation[];
  deviations: CommissionDeviationInfo[];
  cuadrantes: CuadrantePaz[];
  dronePatrols: PatrolPoint[];
  selectedCommissionId: string | null;
  showCrimeZones: boolean;
  showGangZones: boolean;
  showLiveUsers: boolean;
  showSectorGeofence: boolean;
  showCuadrantesPaz: boolean;
  showDroneCoverage: boolean;
}) {
  const map = useLeafletMap();
  const overlaysRef = useRef<Array<L.Circle | L.Polyline>>([]);

  useEffect(() => {
    overlaysRef.current.forEach((layer) => layer.remove());
    overlaysRef.current = [];
    if (!map) return;

    const layers: Array<L.Circle | L.Polyline> = [];

    if (showCuadrantesPaz) {
      cuadrantes.forEach((q) => {
        const st = CUADRANTE_TYPE_STYLES[q.tipo];
        const circle = L.circle([q.lat, q.lng], {
          radius: q.radioKm * 1000,
          interactive: false,
          color: st.stroke,
          opacity: 0.52,
          weight: 1.4,
          fillColor: st.fill,
          fillOpacity: 0.06,
        }).addTo(map);
        layers.push(circle);
      });
    }

    if (showSectorGeofence) {
      deviations.forEach((dev) => {
        const shouldDrawCircle =
          dev.isDeviated || dev.commission.id === selectedCommissionId;
        if (!shouldDrawCircle) return;

        const circle = L.circle([dev.sectorAnchor.lat, dev.sectorAnchor.lng], {
          radius: dev.maxRadiusKm * 1000,
          interactive: false,
          color: dev.isDeviated ? '#F97316' : '#10B981',
          opacity: dev.isDeviated ? 0.9 : 0.65,
          weight: dev.isDeviated ? 2.5 : 1.5,
          fillColor: dev.isDeviated ? '#EA580C' : '#10B981',
          fillOpacity: dev.isDeviated ? 0.11 : 0.06,
        }).addTo(map);
        layers.push(circle);

        if (dev.isDeviated) {
          const dashedLine = L.polyline(
            [
              [dev.sectorAnchor.lat, dev.sectorAnchor.lng],
              [dev.commission.lat, dev.commission.lng],
            ],
            {
              interactive: false,
              color: '#FB923C',
              opacity: 0.95,
              weight: 3,
              dashArray: '8 10',
            }
          ).addTo(map);
          layers.push(dashedLine);
        }
      });
    }

    if (showGangZones) {
      gangZones
        .filter((z) => z.activa)
        .forEach((zone) => {
          const isCritical = zone.nivelAmenaza === 'critico';
          const circle = L.circle([zone.lat, zone.lng], {
            radius: zone.radioKm * 1000,
            interactive: false,
            color: isCritical ? '#EF4444' : '#F59E0B',
            opacity: 0.75,
            weight: isCritical ? 2 : 1.5,
            fillColor: isCritical ? '#DC2626' : '#D97706',
            fillOpacity: isCritical ? 0.13 : 0.09,
          }).addTo(map);
          layers.push(circle);
        });
    }

    if (showCrimeZones) {
      incidents.forEach((inc) => {
        const isEnv = isEnvironmentalIncidentType(inc.tipo);
        const isTraffic = isTrafficIncidentType(inc.tipo);
        const isViolent = isViolentIncidentType(inc.tipo);
        const isPublicOrder = isPublicOrderIncidentType(inc.tipo);
        const colors = isPublicOrder
          ? { stroke: '#E879F9', fill: '#A21CAF' }
          : isEnv
            ? { stroke: '#84CC16', fill: '#16A34A' }
            : isTraffic
              ? { stroke: '#38BDF8', fill: '#0284C7' }
              : isViolent
                ? { stroke: '#F43F5E', fill: '#9F1239' }
                : SEVERITY_COLORS[inc.severidad];
        const circle = L.circle([inc.lat, inc.lng], {
          radius: SEVERITY_RADIUS_M[inc.severidad],
          interactive: false,
          color: colors.stroke,
          opacity: 0.62,
          weight: isPublicOrder ? 1.8 : 1.3,
          fillColor: colors.fill,
          fillOpacity:
            inc.severidad === 'critica' || isViolent || isPublicOrder ? 0.25 : 0.16,
        }).addTo(map);
        layers.push(circle);
      });
    }

    if (showLiveUsers) {
      liveLocations
        .filter((loc) => loc.enComision)
        .forEach((loc) => {
          const radius = Math.max(35, Math.min(loc.accuracyMeters || 60, 1200));
          const circle = L.circle([loc.lat, loc.lng], {
            radius,
            interactive: false,
            color: '#22D3EE',
            opacity: 0.75,
            weight: 1.5,
            fillColor: '#06B6D4',
            fillOpacity: 0.15,
          }).addTo(map);
          layers.push(circle);
        });
    }

    if (showDroneCoverage) {
      dronePatrols.forEach((pt) => {
        const radius = Math.max(120, Math.min(pt.dronRadioCoberturaM || 800, 25000));
        const circle = L.circle([pt.lat, pt.lng], {
          radius,
          interactive: false,
          color: '#A78BFA',
          opacity: 0.78,
          weight: 1.8,
          dashArray: '6 5',
          fillColor: '#7C3AED',
          fillOpacity: 0.12,
        }).addTo(map);
        layers.push(circle);
      });
    }

    overlaysRef.current = layers;

    return () => {
      layers.forEach((layer) => layer.remove());
      overlaysRef.current = [];
    };
  }, [
    map,
    incidents,
    gangZones,
    liveLocations,
    deviations,
    cuadrantes,
    dronePatrols,
    selectedCommissionId,
    showCrimeZones,
    showGangZones,
    showLiveUsers,
    showSectorGeofence,
    showCuadrantesPaz,
    showDroneCoverage,
  ]);

  return null;
}

function RoadControlOverlay({
  showCorridors,
  activeAlerts,
}: {
  showCorridors: boolean;
  activeAlerts: PlanCandadoAlert[];
}) {
  const map = useLeafletMap();
  const layersRef = useRef<Array<L.Polyline | L.Circle>>([]);

  useEffect(() => {
    layersRef.current.forEach((layer) => layer.remove());
    layersRef.current = [];
    if (!map) return;

    const layers: Array<L.Polyline | L.Circle> = [];
    const activeCorridorIds = new Set(activeAlerts.map((a) => a.corredor));

    if (showCorridors || activeAlerts.length > 0) {
      FALCON_ROAD_CORRIDORS.forEach((corridor) => {
        const isAlertedCorridor = activeCorridorIds.has(corridor.id);
        if (!showCorridors && !isAlertedCorridor) return;
        const latLngs: [number, number][] = corridor.coordinates.map((pt) => [pt.lat, pt.lng]);
        if (latLngs.length < 2) return;

        const casing = L.polyline(latLngs, {
          interactive: false,
          color: isAlertedCorridor ? '#4C0519' : '#020617',
          opacity: 0.78,
          weight: isAlertedCorridor ? 7 : 5.5,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(map);
        layers.push(casing);

        const core = L.polyline(latLngs, {
          interactive: false,
          color: isAlertedCorridor ? '#F43F5E' : corridor.strokeHex,
          opacity: isAlertedCorridor ? 0.96 : 0.85,
          weight: isAlertedCorridor ? 3.8 : 2.8,
          dashArray: isAlertedCorridor ? '10 7' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(map);
        layers.push(core);
      });
    }

    activeAlerts.forEach((alert) => {
      const radiusMeters = Math.max(5000, Math.min(100000, (alert.radioKm || 30) * 1000));
      const outer = L.circle([alert.lat, alert.lng], {
        radius: radiusMeters,
        interactive: false,
        color: '#F43F5E',
        opacity: 0.92,
        weight: 2.6,
        dashArray: '10 6',
        fillColor: '#E11D48',
        fillOpacity: 0.08,
      }).addTo(map);
      layers.push(outer);

      const inner = L.circle([alert.lat, alert.lng], {
        radius: Math.min(radiusMeters * 0.35, 9000),
        interactive: false,
        color: '#FB7185',
        opacity: 0.7,
        weight: 1.4,
        dashArray: '4 6',
        fillColor: '#BE123C',
        fillOpacity: 0.1,
      }).addTo(map);
      layers.push(inner);
    });

    layersRef.current = layers;
    return () => {
      layers.forEach((layer) => layer.remove());
      layersRef.current = [];
    };
  }, [map, showCorridors, activeAlerts]);

  return null;
}

function CommissionTrailOverlay({
  commission,
  visible,
}: {
  commission: Commission | null;
  visible: boolean;
}) {
  const map = useLeafletMap();
  const overlaysRef = useRef<Array<L.Polyline | L.Circle>>([]);

  useEffect(() => {
    overlaysRef.current.forEach((o) => o.remove());
    overlaysRef.current = [];

    if (!map || !visible || !commission?.gpsTrail || commission.gpsTrail.length < 2) {
      return;
    }

    const path: [number, number][] = commission.gpsTrail.map((pt) => [pt.lat, pt.lng]);
    const last = path[path.length - 1];
    if (
      Math.abs(last[0] - commission.lat) > 0.0001 ||
      Math.abs(last[1] - commission.lng) > 0.0001
    ) {
      path.push([commission.lat, commission.lng]);
    }

    const trailColor = commission.modalidad === 'lacustre' ? '#38BDF8' : '#22D3EE';

    const baseLine = L.polyline(path, {
      interactive: false,
      color: '#0C4A6E',
      opacity: 0.5,
      weight: 5,
    }).addTo(map);

    const dashedLine = L.polyline(path, {
      interactive: false,
      color: trailColor,
      opacity: 0.95,
      weight: 2.6,
      dashArray: '8 8',
    }).addTo(map);

    const originDot = L.circle(path[0], {
      radius: 45,
      interactive: false,
      color: '#FFFFFF',
      opacity: 0.95,
      weight: 1.5,
      fillColor: trailColor,
      fillOpacity: 0.9,
    }).addTo(map);

    overlaysRef.current = [baseLine, dashedLine, originDot];

    return () => {
      baseLine.remove();
      dashedLine.remove();
      originDot.remove();
      overlaysRef.current = [];
    };
  }, [map, visible, commission]);

  return null;
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  commissions,
  zoneUnits,
  cuadrantes = TRUJILLO_CUADRANTES_PAZ,
  incidents,
  patrolPoints,
  liveLocations,
  gangZones,
  friendlyForces,
  currentUserUid,
  myLiveGpsActive,
  selectedCommissionId,
  patrolRadiusKm,
  onChangePatrolRadiusKm,
  focusTarget,
  mapMode,
  layers,
  onToggleLayer,
  onResetLayers,
  onOpenCreateCommission,
  onSelectCommission,
  onMapModeChange,
  onToggleMyLiveGps,
  onMapClickForIncident,
  onMapClickForPatrol,
  onMapClickForDronePatrol,
  onMapClickForRelocate,
  onStartRelocateCommission,
  relocatingUnit = null,
  onMapClickForRelocateUnit,
  relocatingIncident = null,
  onMapClickForRelocateIncident,
  relocatingCuadrante = null,
  onStartRelocateCuadrante,
  onMapClickForRelocateCuadrante,
  relocatingFriendly = null,
  onStartRelocateFriendlyForce,
  onMapClickForRelocateFriendly,
  relocatingGang = null,
  onStartRelocateGangZone,
  onMapClickForRelocateGang,
  relocatingPatrol = null,
  onStartRelocatePatrolPoint,
  onMapClickForRelocatePatrol,
  onMapClickForCreateUnit,
  onMapClickForCreateCuadrante,
  onMapClickForCreateFriendly,
  onMapClickForCreateGang,
  onEditCuadrante,
  onEditPatrolPoint,
  onOpenPatrolMedia,
  onEditGangZone,
  onEditFriendlyForce,
  onEditZoneUnit,
  onStartRelocateZoneUnit,
  onDeleteZoneUnit,
  onDeployCommissionAtUnit,
  onEditIncident,
  onStartRelocateIncident,
  onOpenPublicOrderReport,
  canOperate = true,
  canModerateIntelligence = false,
  canConfigureStructure = true,
  isCommandAdmin = false,
  isRestrictedOperator = false,
  allowSituationalIncidents = false,
  showLeftPanel = true,
  showRightPanel = true,
  onToggleLeftPanel,
  onToggleRightPanel,
  onToggleWideMap,
  heatmapTimeRange,
  onChangeHeatmapTimeRange,
  heatmapCategoryFilter = 'all',
  heatmapTimelineCutoffMs = null,
  heatmapRadiusScale = 1,
  recentHeatmapBurst = null,
  hideHeatmapRangePills = false,
  activeOvsReport = null,
  ovsMetric = 'total',
  onChangeOvsMetric,
  allIncidentsForHeatmap,
  liveIncidentsWindowHours,
  archivedIncidentsCount = 0,
  onOpenIncidentHistory,
  pacCheckpoints = [],
  planCandadoAlerts = [],
  onQuickPacRoadStatus,
  onEditPacCheckpoint,
  onLiftPlanCandado,
  osintAlerts = [],
  onMapClickForOsint,
  onEscalateOsintAlert,
  onUpdateOsintVerification,
  onEditOsintAlert,
  hydroMeteoNodes = [],
  hydroMeteoLoading = false,
  hydroMeteoError = null,
  hydroMeteoUpdatedAtMs = null,
  onRefreshHydroMeteo,
  onDeployHydroPreventive,
  canEditIncidentRecord,
  canEditPatrolRecord,
  canEditZoneUnitRecord,
  canDeleteZoneUnitRecord,
  canEditPacRecord,
  canQuickPacStatusRecord,
  canEditOsintRecord,
  canVerifyOsintRecord,
  canEscalateOsint,
  canLiftPlanCandadoRecord,
  preventionActivities = [],
  onOpenCreatePrevention,
  onEditPreventionActivity,
  onDeletePreventionActivity,
  canManagePrevention = false,
}) => {
  const [mapTypeId, setMapTypeId] = useState<TacticalBaseMapStyle>('roadmap');
  const [activePopup, setActivePopup] = useState<ActivePopup>(null);
  const activePopupKey = activePopup ? getActivePopupKey(activePopup) : '';
  const handleClosePopupKey = useCallback((closedKey: string) => {
    setActivePopup((prev) => (prev && getActivePopupKey(prev) === closedKey ? null : prev));
  }, []);
  const [deviationBannerCollapsed, setDeviationBannerCollapsed] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [mobileFabOpen, setMobileFabOpen] = useState(false);
  const [localHeatmapRange, setLocalHeatmapRange] = useState<HeatmapTimeRange>('all');
  const [localOvsMetric, setLocalOvsMetric] = useState<OvsMetricFilterKey>('total');
  const [agencyGroupFilter, setAgencyGroupFilter] = useState<'all' | FriendlyAgencyGroup>('all');
  const [muniLabelCoords, setMuniLabelCoords] = useState<
    Record<string, { lat: number; lng: number }>
  >(() => {
    try {
      const raw = window.localStorage.getItem('sscfalcon_muni_label_coords_v1');
      return raw ? (JSON.parse(raw) as Record<string, { lat: number; lng: number }>) : {};
    } catch {
      return {};
    }
  });
  const [relocatingMuni, setRelocatingMuni] = useState<MunicipalityBoundary | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(DEFAULT_ZOOM);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [labelDensityMode, setLabelDensityMode] = useState<'auto' | 'compact' | 'full'>(() => {
    try {
      const saved = window.localStorage.getItem('sscfalcon_label_density_v1');
      if (saved === 'auto' || saved === 'compact' || saved === 'full') return saved;
    } catch {
      // ignore
    }
    return 'auto';
  });

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleSetLabelDensityMode = useCallback((mode: 'auto' | 'compact' | 'full') => {
    setLabelDensityMode(mode);
    try {
      window.localStorage.setItem('sscfalcon_label_density_v1', mode);
    } catch {
      // ignore
    }
  }, []);

  const handleCycleLabelDensityMode = useCallback(() => {
    setLabelDensityMode((prev) => {
      const next = prev === 'auto' ? 'compact' : prev === 'compact' ? 'full' : 'auto';
      try {
        window.localStorage.setItem('sscfalcon_label_density_v1', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSaveMuniLabelCoords = useCallback(
    (muniId: string, coords: { lat: number; lng: number } | null) => {
      setMuniLabelCoords((prev) => {
        const next = { ...prev };
        if (coords) {
          next[muniId] = coords;
        } else {
          delete next[muniId];
        }
        try {
          window.localStorage.setItem('sscfalcon_muni_label_coords_v1', JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const effectiveOvsMetric = onChangeOvsMetric ? ovsMetric : localOvsMetric;
  const handleOvsMetricChange = (next: OvsMetricFilterKey) => {
    if (onChangeOvsMetric) onChangeOvsMetric(next);
    else setLocalOvsMetric(next);
  };

  const ovsByMuniId = useMemo(() => {
    const map = new Map<string, OvsMunicipalityRow>();
    if (activeOvsReport) {
      for (const row of activeOvsReport.municipalities) {
        map.set(row.municipioId, row);
      }
    }
    return map;
  }, [activeOvsReport]);

  const { ovsValuesByMuniId, ovsMaxVal } = useMemo(() => {
    const vals = new Map<string, number>();
    let maxVal = 0;
    if (activeOvsReport) {
      for (const row of activeOvsReport.municipalities) {
        const v = getOvsMetricCount(row, effectiveOvsMetric);
        vals.set(row.municipioId, v);
        if (v > maxVal) maxVal = v;
      }
    }
    return { ovsValuesByMuniId: vals, ovsMaxVal: maxVal };
  }, [activeOvsReport, effectiveOvsMetric]);

  const canManageMapEntities = canOperate && !isRestrictedOperator;
  const canSeeSituationalIncidents = !isRestrictedOperator || allowSituationalIncidents;
  const isLayerHiddenForRole = useCallback(
    (key: keyof MapLayerVisibility) =>
      isRestrictedOperator &&
      OPERATOR_HIDDEN_LAYERS.has(key) &&
      !(allowSituationalIncidents && (key === 'incidents' || key === 'heatmap')),
    [isRestrictedOperator, allowSituationalIncidents]
  );
  const ovsChoroplethActive = !isRestrictedOperator && Boolean(layers.ovsChoropleth && activeOvsReport);

  const isRelocatingAnyLabel = mapMode.startsWith('relocate_');
  const showMunicipalityTextLabels =
    isRelocatingAnyLabel ||
    ovsChoroplethActive ||
    labelDensityMode === 'full' ||
    (labelDensityMode === 'auto' && (isMobileViewport ? currentZoom >= 10 : currentZoom >= 9));
  const useCompactUnitPins =
    !isRelocatingAnyLabel &&
    (labelDensityMode === 'compact' ||
      (labelDensityMode === 'auto' &&
        (isMobileViewport ? currentZoom < 11 : currentZoom < 10)));
  const useCompactForcePins =
    !isRelocatingAnyLabel &&
    (labelDensityMode === 'compact' ||
      (labelDensityMode === 'auto' &&
        (isMobileViewport ? currentZoom < 12 : currentZoom < 10)));
  const useCompactFieldPins =
    !isRelocatingAnyLabel &&
    (labelDensityMode === 'compact' ||
      (labelDensityMode === 'auto' &&
        (isMobileViewport ? currentZoom < 11 : currentZoom < 10)));

  useEffect(() => {
    if (agencyGroupFilter === 'fanb' && !layers.fanbForces) {
      setAgencyGroupFilter('all');
    } else if (
      agencyGroupFilter !== 'all' &&
      agencyGroupFilter !== 'fanb' &&
      !layers.friendlyForces
    ) {
      setAgencyGroupFilter('all');
    }
  }, [agencyGroupFilter, layers.friendlyForces, layers.fanbForces]);

  const activeLayerForces = useMemo(() => {
    return friendlyForces.filter((f) => {
      const isFanb = getFriendlyAgencyGroup(f.organismo) === 'fanb';
      return isFanb ? layers.fanbForces : layers.friendlyForces;
    });
  }, [friendlyForces, layers.friendlyForces, layers.fanbForces]);

  const visibleFriendlyForces = useMemo(() => {
    if (agencyGroupFilter === 'all') return activeLayerForces;
    return activeLayerForces.filter(
      (f) => getFriendlyAgencyGroup(f.organismo) === agencyGroupFilter
    );
  }, [activeLayerForces, agencyGroupFilter]);

  const activePlanCandadoAlerts = useMemo(
    () => planCandadoAlerts.filter((a) => a.estado === 'activo'),
    [planCandadoAlerts]
  );

  const planCandadoHighlightSets = useMemo(() => {
    const pacIds = new Set<string>();
    const unitIds = new Set<string>();
    const commissionIds = new Set<string>();
    for (const alert of activePlanCandadoAlerts) {
      const sc = evaluatePlanCandadoScope(alert, pacCheckpoints, zoneUnits, commissions);
      sc.impactedPacIds.forEach((id) => pacIds.add(id));
      sc.impactedUnitIds.forEach((id) => unitIds.add(id));
      sc.impactedCommissionIds.forEach((id) => commissionIds.add(id));
    }
    return { pacIds, unitIds, commissionIds };
  }, [activePlanCandadoAlerts, pacCheckpoints, zoneUnits, commissions]);

  const visiblePacCheckpoints = useMemo(() => {
    if (layers.roadControl) return pacCheckpoints.filter((p) => p.activo);
    if (activePlanCandadoAlerts.length > 0) {
      return pacCheckpoints.filter(
        (p) => p.activo && planCandadoHighlightSets.pacIds.has(p.id)
      );
    }
    return [];
  }, [layers.roadControl, pacCheckpoints, activePlanCandadoAlerts.length, planCandadoHighlightSets.pacIds]);

  const agencyGroupCounts = useMemo(() => {
    const counts: Record<FriendlyAgencyGroup, number> = {
      seguridad: 0,
      fanb: 0,
      emergencias: 0,
      salud: 0,
      gobierno: 0,
    };
    for (const f of activeLayerForces) {
      counts[getFriendlyAgencyGroup(f.organismo)] += 1;
    }
    return counts;
  }, [activeLayerForces]);

  const renderAgencyIcon = (agency: FriendlyAgency, className: string) => {
    switch (agency) {
      case 'ZODI':
      case 'EJERCITO':
      case 'MILICIA':
        return <Star className={className} />;
      case 'BOMBEROS':
        return <Flame className={className} />;
      case 'PROTECCION_CIVIL':
        return <LifeBuoy className={className} />;
      case 'HOSPITAL':
      case 'CENTRO_SALUD':
        return <HeartPulse className={className} />;
      case 'GOBERNACION':
      case 'ALCALDIA':
        return <Landmark className={className} />;
      case 'GUARDACOSTAS':
        return <Anchor className={className} />;
      default:
        return <Shield className={className} />;
    }
  };

  const renderWeatherConditionIcon = (
    weatherCode: number,
    windGustsKmh: number,
    className: string
  ) => {
    const kind = getWmoConditionKind(weatherCode, windGustsKmh);
    switch (kind) {
      case 'storm':
        return <CloudLightning className={className} />;
      case 'rain':
        return <CloudRain className={className} />;
      case 'wind':
        return <Wind className={className} />;
      case 'cloudy':
        return weatherCode === 2 ? (
          <CloudSun className={className} />
        ) : (
          <Cloud className={className} />
        );
      default:
        return <Sun className={className} />;
    }
  };

  const hydroAlertCount = useMemo(
    () => hydroMeteoNodes.filter((n) => n.riskLevel !== 'verde').length,
    [hydroMeteoNodes]
  );

  const [heatmapAnalyticalCategory, setHeatmapAnalyticalCategory] =
    useState<HeatmapAnalyticalCategory>('all');
  const [heatmapTimeSlot, setHeatmapTimeSlot] = useState<HeatmapTimeSlot>('all');
  const [heatmapIncludeBaseline, setHeatmapIncludeBaseline] = useState<boolean>(false);
  const [heatmapIncludeOsint, setHeatmapIncludeOsint] = useState<boolean>(false);

  const activeHeatmapRange = heatmapTimeRange ?? localHeatmapRange;
  const handleSetHeatmapRange = useCallback(
    (next: HeatmapTimeRange) => {
      if (onChangeHeatmapTimeRange) {
        onChangeHeatmapTimeRange(next);
      } else {
        setLocalHeatmapRange(next);
      }
    },
    [onChangeHeatmapTimeRange]
  );

  const sourceHeatmapPool = useMemo(() => {
    const liveList = allIncidentsForHeatmap ?? incidents;
    const seen = new Set(liveList.map((i) => i.id));
    const merged = [...liveList];
    if (heatmapIncludeBaseline) {
      for (const refInc of BASELINE_HEATMAP_INCIDENTS) {
        if (!seen.has(refInc.id)) {
          merged.push(refInc);
          seen.add(refInc.id);
        }
      }
    }
    if (heatmapIncludeOsint) {
      for (const alert of osintAlerts) {
        if (alert.verificacion === 'falso_descartado') continue;
        const synthetic = osintAlertToHeatmapIncident(alert);
        if (!seen.has(synthetic.id)) {
          merged.push(synthetic);
          seen.add(synthetic.id);
        }
      }
    }
    return merged;
  }, [allIncidentsForHeatmap, incidents, heatmapIncludeBaseline, heatmapIncludeOsint, osintAlerts]);

  const heatmapIncidents = useMemo(
    () =>
      filterIncidentsForHeatmap(
        sourceHeatmapPool,
        activeHeatmapRange,
        heatmapCategoryFilter,
        heatmapTimelineCutoffMs,
        heatmapAnalyticalCategory,
        heatmapTimeSlot
      ),
    [
      sourceHeatmapPool,
      activeHeatmapRange,
      heatmapCategoryFilter,
      heatmapTimelineCutoffMs,
      heatmapAnalyticalCategory,
      heatmapTimeSlot,
    ]
  );

  const heatmapHotspotMunicipalities = useMemo(() => {
    const map = new Map<
      string,
      { municipio: string; count: number; critical: number; latSum: number; lngSum: number }
    >();
    for (const inc of heatmapIncidents) {
      const key = (inc.municipio || 'Estado Falcón').trim() || 'Estado Falcón';
      const entry = map.get(key) ?? {
        municipio: key,
        count: 0,
        critical: 0,
        latSum: 0,
        lngSum: 0,
      };
      entry.count += 1;
      if (inc.severidad === 'critica' || inc.severidad === 'alta') {
        entry.critical += 1;
      }
      entry.latSum += inc.lat;
      entry.lngSum += inc.lng;
      map.set(key, entry);
    }

    return Array.from(map.values())
      .map((entry) => {
        const boundary = TRUJILLO_MUNICIPALITY_BOUNDARIES.find(
          (b) => b.nombre.toLowerCase() === entry.municipio.toLowerCase()
        );
        return {
          municipio: entry.municipio,
          count: entry.count,
          critical: entry.critical,
          lat: boundary ? boundary.center.lat : entry.latSum / entry.count,
          lng: boundary ? boundary.center.lng : entry.lngSum / entry.count,
        };
      })
      .sort((a, b) => b.count - a.count || b.critical - a.critical)
      .slice(0, 6);
  }, [heatmapIncidents]);

  const commissionDeviations = useMemo(() => {
    const list: CommissionDeviationInfo[] = [];
    for (const c of commissions) {
      const info = evaluateCommissionDeviation(c, patrolRadiusKm, cuadrantes);
      if (info) list.push(info);
    }
    return list;
  }, [commissions, patrolRadiusKm, cuadrantes]);

  const deviationByCommissionId = useMemo(() => {
    const map = new Map<string, CommissionDeviationInfo>();
    for (const d of commissionDeviations) {
      map.set(d.commission.id, d);
    }
    return map;
  }, [commissionDeviations]);

  const deviatedCommissions = useMemo(
    () =>
      commissionDeviations
        .filter((d) => d.isDeviated)
        .sort((a, b) => b.excessKm - a.excessKm),
    [commissionDeviations]
  );

  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    title: string;
    coords: string;
  } | null>(null);
  const [fitAllSeq, setFitAllSeq] = useState(0);
  const [sectorJumpTarget, setSectorJumpTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  const [searchPanelOpen, setSearchPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [routeModeActive, setRouteModeActive] = useState(false);
  const [searchedPlace, setSearchedPlace] = useState<MapPlacePoint | null>(null);
  const [routeOrigin, setRouteOrigin] = useState<MapPlacePoint | null>(null);
  const [routeDestination, setRouteDestination] = useState<MapPlacePoint | null>(null);
  const [travelMode, setTravelMode] = useState<RouteTravelMode>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<ComputedRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const handleSelectMunicipality = useCallback(
    (muni: MunicipalityBoundary, coords: { lat: number; lng: number }) => {
      setActivePopup({
        kind: 'municipality',
        item: { ...muni, lat: coords.lat, lng: coords.lng },
      });
    },
    []
  );

  const selectedCommission =
    commissions.find((c) => c.id === selectedCommissionId) ?? null;
  const myLiveLocationDoc = liveLocations.find(
    (l) => l.uid === currentUserUid && l.enComision
  );
  const myLiveCoords = myLiveLocationDoc
    ? { lat: myLiveLocationDoc.lat, lng: myLiveLocationDoc.lng }
    : null;

  const startRouteTo = useCallback(
    (dest: MapPlacePoint, preferLacustre = false) => {
      setRouteOrigin((prev) => {
        if (prev) return prev;
        if (myLiveCoords) {
          return {
            label: 'Mi Posición GPS Actual',
            address: formatCoords(myLiveCoords.lat, myLiveCoords.lng),
            lat: myLiveCoords.lat,
            lng: myLiveCoords.lng,
          };
        }
        if (selectedCommission) {
          return {
            label: `${selectedCommission.codigo} — ${selectedCommission.sector}`,
            address: `${selectedCommission.jefeGrado} ${selectedCommission.jefeNombre}`,
            lat: selectedCommission.lat,
            lng: selectedCommission.lng,
          };
        }
        return {
          label: 'Sede Secretaría de Seguridad Ciudadana Falcón (Coro)',
          address: 'Santa Ana de Coro, Municipio Miranda, Estado Falcón',
          lat: 11.4045,
          lng: -69.6734,
        };
      });
      setRouteDestination(dest);
      setTravelMode(preferLacustre ? 'LACUSTRE' : 'DRIVING');
      setRouteModeActive(true);
      setSearchPanelOpen(true);
      setActivePopup(null);
    },
    [myLiveCoords, selectedCommission]
  );

  const handleClearRoute = useCallback(() => {
    setRouteOrigin(null);
    setRouteDestination(null);
    setRouteSummary(null);
    setRouteError(null);
  }, []);

  const handleSwapEndpoints = useCallback(() => {
    setRouteOrigin(routeDestination);
    setRouteDestination(routeOrigin);
  }, [routeOrigin, routeDestination]);

  const effectiveFocus =
    sectorJumpTarget && (!focusTarget || sectorJumpTarget.seq > focusTarget.seq)
      ? sectorJumpTarget
      : focusTarget;

  const handleMapClick = useCallback(
    (latLng: { lat: number; lng: number }) => {
      if (mapMode === 'mark_incident') {
        onMapClickForIncident({
          lat: Number(latLng.lat.toFixed(6)),
          lng: Number(latLng.lng.toFixed(6)),
        });
        return;
      }

      if (mapMode === 'mark_patrol') {
        onMapClickForPatrol({
          lat: Number(latLng.lat.toFixed(6)),
          lng: Number(latLng.lng.toFixed(6)),
        });
        return;
      }

      if (mapMode === 'mark_drone') {
        const coords = {
          lat: Number(latLng.lat.toFixed(6)),
          lng: Number(latLng.lng.toFixed(6)),
        };
        if (onMapClickForDronePatrol) {
          onMapClickForDronePatrol(coords);
        } else {
          onMapClickForPatrol(coords);
        }
        return;
      }

      if (mapMode === 'relocate_commission' && !isRestrictedOperator) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForRelocate(clamped);
        return;
      }

      if (mapMode === 'relocate_unit' && !isRestrictedOperator && onMapClickForRelocateUnit) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForRelocateUnit(clamped);
        return;
      }

      if (mapMode === 'relocate_incident' && canSeeSituationalIncidents && onMapClickForRelocateIncident) {
        onMapClickForRelocateIncident({
          lat: Number(latLng.lat.toFixed(6)),
          lng: Number(latLng.lng.toFixed(6)),
        });
        return;
      }

      if (mapMode === 'relocate_cuadrante' && !isRestrictedOperator && onMapClickForRelocateCuadrante) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForRelocateCuadrante(clamped);
        return;
      }

      if (mapMode === 'relocate_friendly' && !isRestrictedOperator && onMapClickForRelocateFriendly) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForRelocateFriendly(clamped);
        return;
      }

      if (mapMode === 'relocate_gang' && !isRestrictedOperator && onMapClickForRelocateGang) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForRelocateGang(clamped);
        return;
      }

      if (mapMode === 'relocate_patrol' && onMapClickForRelocatePatrol) {
        onMapClickForRelocatePatrol({
          lat: Number(latLng.lat.toFixed(6)),
          lng: Number(latLng.lng.toFixed(6)),
        });
        return;
      }

      if (mapMode === 'relocate_municipality' && !isRestrictedOperator && relocatingMuni) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        handleSaveMuniLabelCoords(relocatingMuni.id, clamped);
        setRelocatingMuni(null);
        onMapModeChange('inspect');
        return;
      }

      if (mapMode === 'create_unit' && !isRestrictedOperator && onMapClickForCreateUnit) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForCreateUnit(clamped);
        return;
      }

      if (mapMode === 'create_cuadrante' && !isRestrictedOperator && onMapClickForCreateCuadrante) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForCreateCuadrante(clamped);
        return;
      }

      if (mapMode === 'create_friendly' && !isRestrictedOperator && onMapClickForCreateFriendly) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForCreateFriendly(clamped);
        return;
      }

      if (mapMode === 'create_gang' && !isRestrictedOperator && onMapClickForCreateGang) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForCreateGang(clamped);
        return;
      }

      if (mapMode === 'create_osint' && onMapClickForOsint) {
        const clamped = clampTrujilloCoords(latLng.lat, latLng.lng);
        onMapClickForOsint(clamped);
        return;
      }

      setActivePopup(null);
    },
    [
      mapMode,
      isRestrictedOperator,
      canSeeSituationalIncidents,
      relocatingMuni,
      handleSaveMuniLabelCoords,
      onMapModeChange,
      onMapClickForIncident,
      onMapClickForPatrol,
      onMapClickForDronePatrol,
      onMapClickForRelocate,
      onMapClickForRelocateUnit,
      onMapClickForRelocateIncident,
      onMapClickForRelocateCuadrante,
      onMapClickForRelocateFriendly,
      onMapClickForRelocateGang,
      onMapClickForRelocatePatrol,
      onMapClickForCreateUnit,
      onMapClickForCreateCuadrante,
      onMapClickForCreateFriendly,
      onMapClickForCreateGang,
      onMapClickForOsint,
    ]
  );

  const handleJumpSector = (lat: number, lng: number) => {
    setSectorJumpTarget({ lat, lng, zoom: 13, seq: Date.now() });
  };

  const activeLiveLocations = useMemo(
    () =>
      liveLocations.filter(
        (l) => l.enComision && (!isRestrictedOperator || l.uid === currentUserUid)
      ),
    [liveLocations, isRestrictedOperator, currentUserUid]
  );
  const activeLayerCount = (Object.keys(layers) as (keyof MapLayerVisibility)[]).filter(
    (k) => layers[k] && !isLayerHiddenForRole(k)
  ).length;
  const isOnlyStateBoundaryActive = activeLayerCount === 1 && layers.boundaries;

  const baseMapCycleOrder: TacticalBaseMapStyle[] = ['roadmap', 'terrain', 'hybrid'];
  const baseMapLabels: Record<TacticalBaseMapStyle, string> = {
    roadmap: 'OSM Vial',
    terrain: 'Relieve',
    hybrid: 'Satélite',
  };
  const handleCycleBaseMap = () => {
    const idx = baseMapCycleOrder.indexOf(mapTypeId);
    setMapTypeId(baseMapCycleOrder[(idx + 1) % baseMapCycleOrder.length]);
  };

  const handleResetToStateBoundary = () => {
    if (onResetLayers) {
      onResetLayers();
      return;
    }
    (Object.keys(layers) as (keyof MapLayerVisibility)[]).forEach((k) => {
      const shouldBeOn = k === 'boundaries';
      if (layers[k] !== shouldBeOn) onToggleLayer(k);
    });
  };

  const tileLayerUrl =
    mapTypeId === 'hybrid'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : mapTypeId === 'terrain'
        ? 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="relative w-full h-full min-h-0 bg-[#0B1117] overflow-hidden flex flex-col">
      {/* Desktop Map Action & Layer Toolbar */}
      <div className="hidden md:flex shrink-0 bg-[#111822] border-b border-slate-800/90 px-3 py-2 flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-1.5 shrink-0 md:shrink md:flex-wrap">
          <button
            type="button"
            onClick={() => setSearchPanelOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              searchPanelOpen || routeSummary
                ? 'bg-emerald-600 text-white'
                : 'bg-[#192332] text-emerald-200 hover:bg-[#223044] border border-slate-700/80'
            }`}
            title="Buscar sitio o trazar ruta en el mapa"
          >
            {routeSummary ? (
              <RouteIcon className="w-3.5 h-3.5" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            {routeSummary ? `Ruta (${routeSummary.distanceText})` : 'Buscar / Ruta'}
          </button>

          {canOperate && (
            <>
              <button
                type="button"
                onClick={() =>
                  onMapModeChange(mapMode === 'mark_incident' ? 'inspect' : 'mark_incident')
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mapMode === 'mark_incident'
                    ? 'bg-amber-600 text-white'
                    : 'bg-[#192332] text-amber-200 hover:bg-[#223044] border border-slate-700/80'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {mapMode === 'mark_incident' ? 'Cancelar Novedad' : 'Novedad'}
              </button>

              <button
                type="button"
                onClick={() =>
                  onMapModeChange(mapMode === 'mark_patrol' ? 'inspect' : 'mark_patrol')
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mapMode === 'mark_patrol'
                    ? 'bg-teal-600 text-white'
                    : 'bg-[#192332] text-teal-200 hover:bg-[#223044] border border-slate-700/80'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                {mapMode === 'mark_patrol' ? 'Cancelar Patrullaje' : 'Punto Patrullado'}
              </button>

              {onOpenCreatePrevention && (
                <button
                  type="button"
                  onClick={onOpenCreatePrevention}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-lime-950/85 text-lime-200 hover:bg-lime-900/90 border border-lime-500/50"
                  title="Registrar actividad preventiva (despliegue, patrullaje, jornada de prevención, charla o dispositivo vial)"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-lime-300" />
                  + Prevención
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onMapModeChange(mapMode === 'mark_drone' ? 'inspect' : 'mark_drone')
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mapMode === 'mark_drone'
                    ? 'bg-violet-600 text-white ring-2 ring-violet-300/70'
                    : 'bg-[#192332] text-violet-200 hover:bg-[#223044] border border-violet-500/40'
                }`}
                title="Toca el mapa para registrar un Patrullaje de Vuelo No Tripulado (Dron / VANT) con carga de videos o fotos"
              >
                <DroneIcon className="w-3.5 h-3.5" />
                {mapMode === 'mark_drone' ? 'Cancelar Vuelo Dron' : 'Vuelo Dron'}
              </button>

              {!isRestrictedOperator && (
                <button
                  type="button"
                  onClick={() =>
                    onMapModeChange(mapMode === 'create_unit' ? 'inspect' : 'create_unit')
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mapMode === 'create_unit'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[#192332] text-indigo-200 hover:bg-[#223044] border border-slate-700/80'
                  }`}
                  title="Toca el mapa para registrar una nueva Unidad o Puesto de los Órganos de Seguridad Ciudadana (OSC)"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {mapMode === 'create_unit' ? 'Cancelar Unidad' : 'Unidad OSC'}
                </button>
              )}

              {!isRestrictedOperator && (isCommandAdmin || canModerateIntelligence) && (
                <>
                  {onMapClickForCreateCuadrante && (
                    <button
                      type="button"
                      onClick={() =>
                        onMapModeChange(
                          mapMode === 'create_cuadrante' ? 'inspect' : 'create_cuadrante'
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mapMode === 'create_cuadrante'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#192332] text-emerald-200 hover:bg-[#223044] border border-slate-700/80'
                      }`}
                      title="Toca el mapa para crear un nuevo Cuadrante de Paz"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {mapMode === 'create_cuadrante' ? 'Cancelar Cuadrante' : 'Cuadrante'}
                    </button>
                  )}

                  {onMapClickForCreateFriendly && (
                    <button
                      type="button"
                      onClick={() =>
                        onMapModeChange(
                          mapMode === 'create_friendly' ? 'inspect' : 'create_friendly'
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mapMode === 'create_friendly'
                          ? 'bg-sky-600 text-white'
                          : 'bg-[#192332] text-sky-200 hover:bg-[#223044] border border-slate-700/80'
                      }`}
                      title="Toca el mapa para agregar un Organismo de Seguridad Ciudadana (OSC)"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {mapMode === 'create_friendly' ? 'Cancelar OSC' : 'OSC'}
                    </button>
                  )}

                  {onMapClickForCreateGang && (
                    <button
                      type="button"
                      onClick={() =>
                        onMapModeChange(mapMode === 'create_gang' ? 'inspect' : 'create_gang')
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mapMode === 'create_gang'
                          ? 'bg-red-600 text-white'
                          : 'bg-[#192332] text-rose-200 hover:bg-[#223044] border border-slate-700/80'
                      }`}
                      title="Toca el mapa para agregar una Zona de Banda / GEDO"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {mapMode === 'create_gang' ? 'Cancelar Banda' : 'Banda'}
                    </button>
                  )}
                </>
              )}

              {!isRestrictedOperator && (
                <button
                  type="button"
                  onClick={() => {
                    if (mapMode.startsWith('relocate_')) {
                      setRelocatingMuni(null);
                      onMapModeChange('inspect');
                    } else {
                      setActivePopup(null);
                      onMapModeChange('relocate_any');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mapMode.startsWith('relocate_')
                      ? 'bg-violet-600 text-white ring-2 ring-violet-300/70'
                      : 'bg-[#192332] text-violet-200 hover:bg-[#223044] border border-slate-700/80'
                  }`}
                  title="Reubicar cualquier etiqueta mal ubicada de las capas activas (toca o arrastra la etiqueta)"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {mapMode.startsWith('relocate_') ? 'Salir de Reubicar' : 'Reubicar Etiqueta'}
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMyLiveGps}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  myLiveGpsActive
                    ? 'bg-cyan-700/90 border-cyan-300 text-white'
                    : 'bg-[#192332] border-slate-700/80 text-cyan-200 hover:bg-[#223044]'
                }`}
                title="Transmitir tu posición GPS en tiempo real mientras estás de comisión"
              >
                <Navigation className="w-3.5 h-3.5" />
                {myLiveGpsActive ? 'GPS Activo' : 'Mi GPS'}
              </button>
            </>
          )}

          {!isRestrictedOperator && (
            <button
              type="button"
              onClick={() => setFitAllSeq((s) => s + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#192332] text-slate-200 hover:bg-[#223044] border border-slate-700/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Encuadrar todas las comisiones activas simultáneamente"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Ver Todas ({commissions.filter((c) => c.estado !== 'finalizada').length})
            </button>
          )}

          <select
            aria-label="Ir a sector del Estado Falcón"
            defaultValue=""
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (!Number.isNaN(idx) && TRUJILLO_SECTORS[idx]) {
                handleJumpSector(TRUJILLO_SECTORS[idx].lat, TRUJILLO_SECTORS[idx].lng);
              }
              e.target.value = '';
            }}
            className="bg-[#192332] text-slate-200 text-xs font-medium border border-slate-700/80 rounded-md px-2 py-1.5 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="" disabled>
              Sector Falcón...
            </option>
            {TRUJILLO_SECTORS.map((sec, idx) => (
              <option key={sec.label} value={idx}>
                {sec.modalidad === 'lacustre' ? '[Costero] ' : ''}
                {sec.label}
              </option>
            ))}
          </select>
        </div>

        {/* Layer Toggles & Map Type */}
        <div className="flex items-center gap-1.5 shrink flex-wrap">
          <div className="flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5 flex-wrap">
            {(
              [
                { key: 'boundaries', label: 'Delimitación Edo.' },
                { key: 'ovsChoropleth', label: 'OVS Municipal' },
                { key: 'commissions', label: 'Comisiones' },
                { key: 'zoneUnits', label: 'Despliegue OSC' },
                { key: 'roadControl', label: 'Vías / PAC' },
                {
                  key: 'osintAlerts',
                  label:
                    osintAlerts.length > 0
                      ? `Capa OSINT / Medios (${osintAlerts.length})`
                      : 'Capa OSINT / Medios',
                },
                {
                  key: 'weatherRisk',
                  label:
                    hydroAlertCount > 0
                      ? `Capa Meteorológica / Riesgo PC (${hydroAlertCount})`
                      : 'Capa Meteorológica / Riesgo PC',
                },
                { key: 'cuadrantesPaz', label: 'Cuadrantes' },
                { key: 'sectorGeofence', label: 'Geocerca' },
                { key: 'liveUsers', label: isRestrictedOperator ? 'Mi GPS' : 'GPS Vivo' },
                { key: 'patrolPoints', label: 'Patrullaje' },
                {
                  key: 'preventionActivities',
                  label:
                    preventionActivities.length > 0
                      ? `Prevención (${preventionActivities.length})`
                      : 'Prevención',
                },
                { key: 'dronePatrols', label: 'Drones (VANT)' },
                {
                  key: 'incidents',
                  label: liveIncidentsWindowHours
                    ? `Novedades ${liveIncidentsWindowHours}h (${incidents.length})`
                    : 'Novedades',
                },
                { key: 'heatmap', label: 'Mapa de Calor (Incidencias)' },
                { key: 'crimeZones', label: 'Criminalidad' },
                { key: 'gangZones', label: 'Amenazas GEDO' },
                { key: 'friendlyForces', label: 'Salud y Auxilio Cívico' },
                { key: 'fanbForces', label: 'Bases FANB' },
              ] as const
            )
              .filter((item) => !isLayerHiddenForRole(item.key))
              .map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleLayer(item.key)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layers[item.key]
                    ? item.key === 'sectorGeofence' && deviatedCommissions.length > 0
                      ? 'bg-orange-900/80 text-orange-100'
                      : item.key === 'weatherRisk'
                        ? hydroMeteoNodes.some((n) => n.riskLevel === 'rojo')
                          ? 'bg-red-700 text-white'
                          : hydroAlertCount > 0
                            ? 'bg-amber-600 text-white'
                            : 'bg-teal-700 text-white'
                        : item.key === 'osintAlerts'
                        ? 'bg-gradient-to-r from-cyan-600 to-purple-600 text-white'
                        : item.key === 'preventionActivities'
                          ? 'bg-lime-700/90 text-lime-50'
                          : item.key === 'roadControl'
                          ? 'bg-sky-700/90 text-white'
                          : item.key === 'heatmap'
                            ? 'bg-orange-600/90 text-white'
                            : item.key === 'ovsChoropleth'
                              ? 'bg-rose-700/90 text-white'
                              : item.key === 'dronePatrols'
                                ? 'bg-violet-700/90 text-violet-50'
                                : item.key === 'boundaries'
                                  ? 'bg-indigo-700/80 text-indigo-50'
                                  : item.key === 'friendlyForces'
                                    ? 'bg-sky-700/85 text-sky-50'
                                    : item.key === 'fanbForces'
                                      ? 'bg-amber-700/85 text-amber-50'
                                      : 'bg-[#1F2D40] text-slate-100'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {item.label}
                {item.key === 'sectorGeofence' && deviatedCommissions.length > 0
                  ? ` (${deviatedCommissions.length})`
                  : ''}
              </button>
            ))}
            {!isOnlyStateBoundaryActive && (
              <button
                type="button"
                onClick={handleResetToStateBoundary}
                className="ml-0.5 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Dejar activa solo la delimitación del Estado Falcón"
              >
                <RotateCcw className="w-3 h-3" />
                Solo Estado
              </button>
            )}
          </div>

          {!isRestrictedOperator && (
            <div
              className="flex items-center gap-1 bg-[#0B1117] border border-slate-800 rounded-md px-2 py-0.5 text-[11px]"
              title={
                canConfigureStructure
                  ? 'Radio máximo permitido desde el sector asignado antes de activar alerta visual de desvío'
                  : 'Radio de desvío configurado por el Administrador'
              }
            >
              <span className="text-slate-400 whitespace-nowrap">Radio:</span>
              {canConfigureStructure ? (
                <select
                  aria-label="Radio permitido del sector asignado"
                  value={patrolRadiusKm}
                  onChange={(e) => onChangePatrolRadiusKm(Number(e.target.value))}
                  className="bg-transparent text-orange-300 font-mono-tabular font-semibold focus:outline-none cursor-pointer py-0.5"
                >
                  {[2, 5, 10, 15, 20].map((km) => (
                    <option key={km} value={km} className="bg-[#0B1117] text-white">
                      {km} km
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-orange-300 font-mono-tabular font-semibold py-0.5">
                  {patrolRadiusKm} km
                </span>
              )}
            </div>
          )}

          <div className="flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
            <Layers className="w-3.5 h-3.5 text-slate-500 mx-1.5 shrink-0" />
            {(
              [
                { id: 'roadmap', label: 'OSM Vial' },
                { id: 'terrain', label: 'Relieve' },
                { id: 'hybrid', label: 'Satélite' },
              ] as const
            ).map((mt) => (
              <button
                key={mt.id}
                type="button"
                onClick={() => setMapTypeId(mt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mapTypeId === mt.id
                    ? 'bg-emerald-700/80 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCycleLabelDensityMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              labelDensityMode === 'compact'
                ? 'bg-emerald-700/90 border-emerald-400/70 text-white'
                : labelDensityMode === 'full'
                  ? 'bg-indigo-700/90 border-indigo-400/70 text-white'
                  : 'bg-[#192332] border-slate-700/80 text-slate-200 hover:bg-[#223044]'
            }`}
            title="Alternar densidad de etiquetas en el mapa (Auto según zoom / Pines limpios / Texto completo)"
          >
            <Tag className="w-3.5 h-3.5" />
            {labelDensityMode === 'auto'
              ? 'Etiquetas: Auto'
              : labelDensityMode === 'compact'
                ? 'Etiquetas: Pines'
                : 'Etiquetas: Texto'}
          </button>

          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showLegend
                ? 'bg-sky-700/90 border-sky-400/70 text-white'
                : 'bg-[#192332] border-slate-700/80 text-slate-200 hover:bg-[#223044]'
            }`}
            title={showLegend ? 'Ocultar leyenda del mapa' : 'Mostrar leyenda del mapa'}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Leyenda
          </button>

          {(onToggleLeftPanel || onToggleRightPanel || onToggleWideMap) && (
            <div className="hidden lg:flex items-center bg-[#0B1117] border border-slate-800 rounded-md p-0.5 gap-0.5">
              {onToggleLeftPanel && (
                <button
                  type="button"
                  onClick={onToggleLeftPanel}
                  className={`inline-flex items-center justify-center p-1.5 rounded transition-colors cursor-pointer ${
                    showLeftPanel
                      ? 'text-slate-300 hover:text-white hover:bg-[#192332]'
                      : 'bg-emerald-700/80 text-white'
                  }`}
                  title={
                    showLeftPanel
                      ? 'Ocultar columna izquierda (Comisiones)'
                      : 'Mostrar columna izquierda (Comisiones)'
                  }
                  aria-label={
                    showLeftPanel
                      ? 'Ocultar columna izquierda'
                      : 'Mostrar columna izquierda'
                  }
                >
                  {showLeftPanel ? (
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelLeftOpen className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {onToggleWideMap && (
                <button
                  type="button"
                  onClick={onToggleWideMap}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !showLeftPanel && !showRightPanel
                      ? 'bg-emerald-700/90 text-white'
                      : 'text-slate-200 hover:bg-[#192332]'
                  }`}
                  title={
                    !showLeftPanel && !showRightPanel
                      ? 'Mostrar nuevamente las columnas laterales'
                      : 'Ocultar ambas columnas laterales para ampliar el mapa'
                  }
                >
                  {!showLeftPanel && !showRightPanel ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      Restaurar
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      Ampliar
                    </>
                  )}
                </button>
              )}

              {onToggleRightPanel && (
                <button
                  type="button"
                  onClick={onToggleRightPanel}
                  className={`inline-flex items-center justify-center p-1.5 rounded transition-colors cursor-pointer ${
                    showRightPanel
                      ? 'text-slate-300 hover:text-white hover:bg-[#192332]'
                      : 'bg-emerald-700/80 text-white'
                  }`}
                  title={
                    showRightPanel
                      ? 'Ocultar columna derecha (Detalle)'
                      : 'Mostrar columna derecha (Detalle)'
                  }
                  aria-label={
                    showRightPanel
                      ? 'Ocultar columna derecha'
                      : 'Mostrar columna derecha'
                  }
                >
                  {showRightPanel ? (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Institutional Category Filter Bar */}
      {(layers.friendlyForces || layers.fanbForces) && activeLayerForces.length > 0 && (
        <div className="shrink-0 px-2.5 md:px-3 py-1.5 bg-[#0D141F] border-b border-slate-800/90 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap shrink-0 mr-1">
            {layers.friendlyForces && layers.fanbForces
              ? 'OSC y FANB Falcón:'
              : layers.fanbForces
                ? 'FANB Estado Falcón:'
                : 'OSC Estado Falcón:'}
          </span>
          <button
            type="button"
            onClick={() => setAgencyGroupFilter('all')}
            className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              agencyGroupFilter === 'all'
                ? 'bg-sky-700/90 border-sky-400/70 text-white'
                : 'bg-[#111822] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Todos ({activeLayerForces.length})
          </button>
          {AGENCY_GROUP_ORDER.filter((grp) =>
            grp === 'fanb' ? layers.fanbForces : layers.friendlyForces
          ).map((grp) => {
            const active = agencyGroupFilter === grp;
            const grpAccent =
              grp === 'seguridad'
                ? 'bg-blue-800/90 border-blue-400/70 text-white'
                : grp === 'fanb'
                  ? 'bg-amber-800/90 border-amber-400/70 text-white'
                  : grp === 'emergencias'
                    ? 'bg-orange-700/90 border-orange-300/70 text-white'
                    : grp === 'salud'
                      ? 'bg-rose-700/90 border-rose-300/70 text-white'
                      : 'bg-purple-800/90 border-purple-300/70 text-white';
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setAgencyGroupFilter(grp)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? grpAccent
                    : 'bg-[#111822] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {AGENCY_GROUP_SHORT_LABELS[grp]} ({agencyGroupCounts[grp]})
              </button>
            );
          })}
        </div>
      )}

      {/* Heatmap Analytical Filter Strip (Categoría, Franja Horaria y Hotspots) */}
      {canSeeSituationalIncidents && layers.heatmap && (
        <div className="shrink-0 px-2.5 md:px-3 py-2 bg-[#101824] border-b border-orange-500/35 flex flex-col gap-1.5 z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-orange-300 whitespace-nowrap shrink-0 mr-0.5">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                Mapa de Calor (Incidencias):
              </span>
              {(
                ['all', 'propiedad', 'violencia', 'vial', 'emergencias'] as const
              ).map((cat) => {
                const active = heatmapAnalyticalCategory === cat;
                const activeStyle =
                  cat === 'all'
                    ? 'bg-orange-600/90 border-orange-400/80 text-white'
                    : cat === 'propiedad'
                      ? 'bg-amber-600/90 border-amber-300/80 text-white'
                      : cat === 'violencia'
                        ? 'bg-red-700/90 border-red-400/80 text-white'
                        : cat === 'vial'
                          ? 'bg-yellow-600/90 border-yellow-300/80 text-white'
                          : 'bg-cyan-700/90 border-cyan-300/80 text-white';
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHeatmapAnalyticalCategory(cat)}
                    title={HEATMAP_ANALYTICAL_CATEGORY_LABELS[cat]}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? activeStyle
                        : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {HEATMAP_ANALYTICAL_CATEGORY_SHORT_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2 py-0.5 rounded bg-orange-950/60 border border-orange-500/35 text-[10px] font-mono-tabular font-semibold text-orange-200">
                {heatmapIncidents.length} evento{heatmapIncidents.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => setHeatmapIncludeBaseline((v) => !v)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  heatmapIncludeBaseline
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                    : 'bg-[#0B1117] border-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Por defecto muestra solo novedades reales registradas. Activa esta opción si deseas superponer focos de referencia histórica de Falcón."
              >
                {heatmapIncludeBaseline ? 'Reales + Ref. Histórica' : 'Solo Novedades Reales'}
              </button>
              <button
                type="button"
                onClick={() => setHeatmapIncludeOsint((v) => !v)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  heatmapIncludeOsint
                    ? 'bg-cyan-950/80 border-cyan-400/60 text-cyan-200'
                    : 'bg-[#0B1117] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
                title="Incluir o separar los reportes OSINT/Medios respecto del Mapa de Calor oficial de incidencias"
              >
                {heatmapIncludeOsint ? '+ Alertas OSINT' : 'Sin OSINT'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap shrink-0 mr-0.5">
                <Clock className="w-3 h-3 text-slate-400" />
                Franja Horaria:
              </span>
              {(
                ['all', 'madrugada', 'manana', 'tarde', 'noche'] as const
              ).map((slot) => {
                const active = heatmapTimeSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setHeatmapTimeSlot(slot)}
                    title={HEATMAP_TIME_SLOT_LABELS[slot]}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-700/90 border-sky-400/80 text-white'
                        : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {HEATMAP_TIME_SLOT_SHORT_LABELS[slot]}
                  </button>
                );
              })}
            </div>

            {heatmapHotspotMunicipalities.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90 whitespace-nowrap shrink-0 mr-0.5">
                  Hotspots:
                </span>
                {heatmapHotspotMunicipalities.map((hs) => (
                  <button
                    key={hs.municipio}
                    type="button"
                    onClick={() =>
                      setSectorJumpTarget({
                        lat: hs.lat,
                        lng: hs.lng,
                        zoom: 12,
                        seq: Date.now(),
                      })
                    }
                    title={`Centrar patrullaje en ${hs.municipio} (${hs.count} eventos, ${hs.critical} críticos/altos)`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#0B1117] hover:bg-orange-950/60 border border-slate-700/90 hover:border-orange-400/60 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        hs.critical >= 2
                          ? 'bg-red-500'
                          : hs.count >= 3
                            ? 'bg-orange-400'
                            : 'bg-amber-300'
                      }`}
                    />
                    <span>{hs.municipio}</span>
                    <span className="font-mono-tabular text-orange-300">{hs.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Mode Guidance Banner */}
      {mapMode !== 'inspect' && (
        <div
          className={`px-4 py-2 text-xs font-medium flex items-center justify-between gap-3 border-b shrink-0 ${
            mapMode === 'mark_incident' || mapMode === 'relocate_incident'
              ? 'bg-amber-950/90 border-amber-500/40 text-amber-100'
              : mapMode === 'mark_patrol' ||
                  mapMode === 'create_cuadrante' ||
                  mapMode === 'relocate_cuadrante' ||
                  mapMode === 'relocate_patrol'
                ? 'bg-teal-950/90 border-teal-500/40 text-teal-100'
                : mapMode === 'mark_drone'
                  ? 'bg-violet-950/95 border-violet-400/60 text-violet-100'
                  : mapMode === 'create_gang' || mapMode === 'relocate_gang'
                    ? 'bg-red-950/90 border-red-500/40 text-red-100'
                    : mapMode === 'create_unit' ||
                        mapMode === 'relocate_unit' ||
                        mapMode === 'relocate_any' ||
                        mapMode === 'relocate_municipality'
                      ? 'bg-indigo-950/90 border-indigo-400/50 text-indigo-100'
                      : 'bg-sky-950/90 border-sky-500/40 text-sky-100'
          }`}
        >
          <span className="flex items-center gap-2">
            {mapMode === 'mark_drone' ? (
              <DroneIcon className="w-4 h-4 shrink-0 text-violet-300" />
            ) : mapMode === 'mark_patrol' ? (
              <ClipboardCheck className="w-4 h-4 shrink-0" />
            ) : mapMode === 'create_unit' ||
              mapMode === 'create_cuadrante' ||
              mapMode === 'create_friendly' ||
              mapMode === 'create_gang' ? (
              <Plus className="w-4 h-4 shrink-0" />
            ) : (
              <Crosshair className="w-4 h-4 shrink-0" />
            )}
            {mapMode === 'mark_incident'
              ? 'Toca cualquier punto del mapa para georreferenciar una nueva novedad criminal y adjuntar foto con coordenadas.'
              : mapMode === 'mark_drone'
                ? 'Modo Vuelo No Tripulado (Dron / VANT): toca el punto del mapa sobrevolado para registrar telemetría aérea y cargar videos o fotos.'
                : mapMode === 'relocate_any'
                  ? 'Modo Reubicar Etiquetas activo: toca cualquier etiqueta de las capas activas para seleccionarla y luego toca su nueva posición, o arrástrala directamente a su ubicación correcta.'
                  : mapMode === 'relocate_incident'
                    ? `Reubicando novedad "${relocatingIncident?.titulo ?? 'seleccionada'}": toca en el mapa el punto exacto donde ocurrió el hecho o arrastra la etiqueta.`
                    : mapMode === 'relocate_cuadrante'
                      ? `Reubicando Cuadrante ${relocatingCuadrante ? `${relocatingCuadrante.codigo} (${relocatingCuadrante.nombre})` : 'seleccionado'}: toca en el mapa su nueva ubicación exacta o arrastra la etiqueta.`
                      : mapMode === 'relocate_friendly'
                        ? `Reubicando organismo ${relocatingFriendly ? `${AGENCY_SHORT_LABELS[relocatingFriendly.organismo]} — ${relocatingFriendly.nombre}` : 'seleccionado'}: toca en el mapa su nueva ubicación exacta o arrastra la etiqueta.`
                        : mapMode === 'relocate_gang'
                          ? `Reubicando zona de amenaza "${relocatingGang?.nombre ?? 'seleccionada'}": toca en el mapa su nuevo foco o arrastra la etiqueta.`
                          : mapMode === 'relocate_patrol'
                            ? `Reubicando punto patrullado "${relocatingPatrol?.titulo ?? 'seleccionado'}": toca en el mapa su nueva posición exacta o arrastra la etiqueta.`
                            : mapMode === 'relocate_municipality'
                              ? `Reubicando etiqueta del Municipio ${relocatingMuni?.nombre ?? 'seleccionado'}: toca en el mapa donde deseas colocar la etiqueta.`
                              : mapMode === 'mark_patrol'
                                ? 'Toca cualquier punto del mapa para registrar un sector patrullado, lo observado y adjuntar fotos o videos del sitio.'
                              : mapMode === 'create_unit'
                                ? 'Toca el punto exacto del mapa donde deseas registrar la nueva Unidad, Estación o Puesto de los Órganos de Seguridad Ciudadana (OSC).'
                                : mapMode === 'create_cuadrante'
                                  ? 'Toca el centro geográfico en el mapa donde deseas crear el nuevo Cuadrante de Paz del Estado Falcón.'
                                  : mapMode === 'create_friendly'
                                    ? 'Toca en el mapa la ubicación exacta del nuevo Organismo de Seguridad Ciudadana (OSC / Sede).'
                                    : mapMode === 'create_gang'
                                      ? 'Toca en el mapa el foco de influencia donde deseas registrar la nueva Zona de Banda / GEDO.'
                                      : mapMode === 'create_osint'
                                        ? 'Modo Georreferenciación OSINT: toca el punto exacto del mapa en Falcón donde ocurre la noticia o reporte de redes sociales.'
                                        : mapMode === 'relocate_unit'
                                          ? `Reubicando ${relocatingUnit ? `${relocatingUnit.codigo} (${relocatingUnit.nombre})` : 'unidad seleccionada'}: toca la nueva posición exacta en el mapa o arrastra la etiqueta.`
                                          : 'Toca la nueva posición sobre el mapa o arrastra la etiqueta para actualizar en tiempo real las coordenadas de la comisión seleccionada.'}
          </span>
          <button
            type="button"
            onClick={() => {
              setRelocatingMuni(null);
              onMapModeChange('inspect');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-black/30 hover:bg-black/50 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>
      )}

      {/* Map Canvas */}
      <div
        className={`relative z-0 isolate flex-1 min-h-[220px] lg:min-h-[480px] w-full ${
          mapMode !== 'inspect' ? 'cursor-crosshair' : ''
        }`}
      >
        <LeafletMap
          center={DEFAULT_CENTER_TUPLE}
          zoom={DEFAULT_ZOOM}
          style={{ height: '100%', minHeight: '450px', width: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url={tileLayerUrl}
          />
          <MapClickHandler onClick={handleMapClick} />

          <CameraController
            focusTarget={effectiveFocus}
            fitAllSeq={fitAllSeq}
            commissions={commissions}
            liveLocations={activeLiveLocations}
            onZoomChange={setCurrentZoom}
          />

          <TrujilloBoundariesOverlay
            visible={layers.boundaries || ovsChoroplethActive}
            clickable={mapMode === 'inspect'}
            selectedMunicipalityId={
              activePopup?.kind === 'municipality' ? activePopup.item.id : null
            }
            onSelectMunicipality={handleSelectMunicipality}
            ovsChoroplethActive={ovsChoroplethActive}
            ovsValuesByMuniId={ovsValuesByMuniId}
            ovsMaxVal={ovsMaxVal}
          />

          {/* Subtle Translucent Municipality Name Labels (Zoom-Adaptive on Mobile) */}
          {(layers.boundaries || ovsChoroplethActive) &&
            showMunicipalityTextLabels &&
            TRUJILLO_MUNICIPALITY_BOUNDARIES.map((muni) => {
              const ovsVal = ovsChoroplethActive ? (ovsValuesByMuniId.get(muni.id) ?? 0) : null;
              const labelPos = muniLabelCoords[muni.id] ?? muni.center;
              const isRelocatingThis =
                mapMode === 'relocate_municipality' && relocatingMuni?.id === muni.id;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              return (
                <LeafletMarker
                  key={`muni_lbl_${muni.id}`}
                  position={labelPos}
                  zIndex={isRelocatingThis ? 86 : 5}
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canManageMapEntities && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    handleSaveMuniLabelCoords(muni.id, clampTrujilloCoords(coords.lat, coords.lng))
                  }
                  onClick={() => {
                    if (mapMode === 'relocate_any' && canManageMapEntities) {
                      setRelocatingMuni(muni);
                      onMapModeChange('relocate_municipality');
                      return;
                    }
                    handleSelectMunicipality(muni, labelPos);
                  }}
                  title={`Municipio ${muni.nombre} (${muni.capital})`}
                >
                  <div
                    className={`select-none inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950/75 backdrop-blur-[1px] border text-[9px] font-semibold tracking-wide text-slate-100/95 shadow whitespace-nowrap transition-transform ${
                      isRelocatingThis
                        ? 'ring-2 ring-fuchsia-400 scale-110 animate-pulse'
                        : mapMode === 'relocate_any' && canManageMapEntities
                          ? 'ring-1 ring-fuchsia-400/70 hover:scale-105 cursor-move'
                          : 'hover:scale-105'
                    }`}
                    style={{
                      borderColor: ovsChoroplethActive
                        ? `${getOvsChoroplethColors(ovsVal ?? 0, ovsMaxVal).stroke}`
                        : `${muni.strokeColor}99`,
                    }}
                  >
                    <span>{muni.nombre}</span>
                    {ovsVal !== null && (
                      <span className="font-mono font-bold text-amber-300">{ovsVal}</span>
                    )}
                  </div>
                </LeafletMarker>
              );
            })}

          <IncidentHeatmapOverlay
            incidents={canSeeSituationalIncidents ? heatmapIncidents : []}
            visible={canSeeSituationalIncidents && layers.heatmap}
            radiusScale={heatmapRadiusScale}
            recentBurst={canSeeSituationalIncidents ? recentHeatmapBurst : null}
          />

          <TacticalCirclesOverlay
            incidents={canSeeSituationalIncidents ? incidents : []}
            gangZones={gangZones}
            liveLocations={activeLiveLocations}
            deviations={isRestrictedOperator ? [] : commissionDeviations}
            cuadrantes={cuadrantes}
            dronePatrols={patrolPoints.filter((p) => p.modalidad === 'aereo_dron')}
            selectedCommissionId={isRestrictedOperator ? null : selectedCommissionId}
            showCrimeZones={!isRestrictedOperator && layers.crimeZones}
            showGangZones={layers.gangZones}
            showLiveUsers={layers.liveUsers}
            showSectorGeofence={!isRestrictedOperator && layers.sectorGeofence}
            showCuadrantesPaz={layers.cuadrantesPaz}
            showDroneCoverage={layers.dronePatrols || layers.patrolPoints}
          />

          <RoadControlOverlay
            showCorridors={layers.roadControl}
            activeAlerts={activePlanCandadoAlerts}
          />

          <CommissionTrailOverlay
            commission={isRestrictedOperator ? null : selectedCommission}
            visible={!isRestrictedOperator && layers.commissions}
          />

          <RoutePolylineOverlay
            origin={routeOrigin}
            destination={routeDestination}
            travelMode={travelMode}
            onRouteComputed={setRouteSummary}
            onRouteLoading={setRouteLoading}
            onRouteError={setRouteError}
          />

          {/* Searched Place Marker */}
          {searchedPlace && (
            <LeafletMarker
              position={{ lat: searchedPlace.lat, lng: searchedPlace.lng }}
              zIndex={96}
              onClick={() => setActivePopup({ kind: 'search_place', item: searchedPlace })}
              title={searchedPlace.label}
            >
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-700 border-2 border-white text-white shadow-xl">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-bold max-w-[140px] truncate whitespace-nowrap">
                  {searchedPlace.label}
                </span>
              </div>
            </LeafletMarker>
          )}

          {/* Route Origin (A) & Destination (B) Markers */}
          {routeOrigin && (
            <LeafletMarker
              position={{ lat: routeOrigin.lat, lng: routeOrigin.lng }}
              zIndex={97}
              title={`Origen: ${routeOrigin.label}`}
            >
              <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-600 border-2 border-white text-white shadow-xl">
                <span className="font-mono-tabular text-[11px] font-extrabold">A</span>
                <span className="text-[10px] font-semibold max-w-[110px] truncate whitespace-nowrap">
                  {routeOrigin.label}
                </span>
              </div>
            </LeafletMarker>
          )}

          {routeDestination && (
            <LeafletMarker
              position={{ lat: routeDestination.lat, lng: routeDestination.lng }}
              zIndex={98}
              title={`Destino: ${routeDestination.label}`}
            >
              <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-600 border-2 border-white text-white shadow-xl">
                <span className="font-mono-tabular text-[11px] font-extrabold">B</span>
                <span className="text-[10px] font-semibold max-w-[110px] truncate whitespace-nowrap">
                  {routeDestination.label}
                </span>
              </div>
            </LeafletMarker>
          )}

          {/* SSC Falcón & Multi-Agency OSC Units */}
          {layers.zoneUnits &&
            zoneUnits.map((unit) => {
              const meta = getDestacamentoMeta(unit.destacamento);
              const osc = resolveZoneUnitOsc(unit);
              const oscTag = formatOscDisplayBadge(osc.id, unit.adiDetalle);
              const isHq = unit.nivel === 'comando_zona' || unit.nivel === 'destacamento';
              const isCompania = unit.nivel === 'compania';
              const shortName = unit.nombre
                .replace(/^(Puesto|Estación\s+Policial|PAC)\s+(Polifalcón|GNB|Rural)?\s*/i, '')
                .replace(/^Sede\s+/i, '')
                .slice(0, 24);
              const canRelocateUnit =
                canManageMapEntities &&
                Boolean(onMapClickForRelocateUnit) &&
                (unit.nivel !== 'comando_zona' || isCommandAdmin) &&
                (isCommandAdmin || canModerateIntelligence || unit.ownerId === currentUserUid);
              const isRelocatingThis =
                mapMode === 'relocate_unit' && relocatingUnit?.id === unit.id;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const isSelectedPopup =
                activePopup?.kind === 'zone_unit' && activePopup.item.id === unit.id;
              const renderIconPinOnly =
                !isHq && !isRelocatingThis && !isSelectedPopup && useCompactUnitPins;
              const isCandadoImpacted = planCandadoHighlightSets.unitIds.has(unit.id);

              return (
                <LeafletMarker
                  key={unit.id}
                  position={{ lat: unit.lat, lng: unit.lng }}
                  zIndex={
                    isRelocatingThis
                      ? 88
                      : isCandadoImpacted
                        ? 74
                        : unit.nivel === 'comando_zona'
                          ? 65
                          : unit.nivel === 'destacamento'
                            ? 58
                            : isCompania
                              ? 28
                              : 24
                  }
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canRelocateUnit && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    onMapClickForRelocateUnit?.(clampTrujilloCoords(coords.lat, coords.lng), unit)
                  }
                  onClick={() => {
                    if (mapMode === 'relocate_any' && canRelocateUnit && onStartRelocateZoneUnit) {
                      onStartRelocateZoneUnit(unit);
                      return;
                    }
                    setActivePopup({ kind: 'zone_unit', item: unit });
                  }}
                  title={`${oscTag} · ${meta.shortLabel} · ${unit.codigo} — ${unit.nombre}${isCandadoImpacted ? ' [EN CIERRE PLAN CANDADO]' : ''}`}
                >
                  {renderIconPinOnly ? (
                    <div
                      className={`relative w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-lg transition-transform hover:scale-110 ${
                        osc.markerClass
                      } ${unit.estadoOperativo === 'inactivo' ? 'opacity-50 grayscale' : ''} ${
                        isCandadoImpacted
                          ? 'ring-4 ring-rose-500 animate-pulse'
                          : unit.estadoOperativo === 'alerta'
                            ? 'ring-2 ring-amber-400 animate-pulse'
                            : ''
                      }`}
                    >
                      <Shield className="w-3 h-3 shrink-0" />
                    </div>
                  ) : (
                    <div
                      className={`relative flex items-center gap-1 rounded border shadow-lg hover:scale-105 transition-transform ${
                        osc.markerClass
                      } ${
                        isHq
                          ? 'px-2 py-0.5 border-2 ring-1 ring-white/30 text-[10px]'
                          : isCompania
                            ? 'px-2 py-0.5 text-[10px]'
                            : 'px-1.5 py-0.5 text-[9px] opacity-95'
                      } ${unit.estadoOperativo === 'inactivo' ? 'opacity-50 grayscale' : ''} ${
                        isRelocatingThis
                          ? 'ring-4 ring-indigo-400 scale-110 animate-pulse'
                          : isCandadoImpacted
                            ? 'ring-3 ring-rose-500 shadow-rose-950/80 animate-pulse'
                            : mapMode === 'relocate_any' && canRelocateUnit
                              ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                              : unit.estadoOperativo === 'alerta'
                                ? 'ring-2 ring-amber-400 animate-pulse'
                                : ''
                      }`}
                    >
                      {unit.nivel === 'comando_zona' ? (
                        <Sun className="w-3.5 h-3.5 shrink-0 text-amber-300 fill-amber-300/35" />
                      ) : unit.nivel === 'destacamento' ? (
                        unit.destacamento === 'VIAL-FALCON' ? (
                          <Star className="w-3 h-3 shrink-0 fill-current text-amber-300" aria-hidden="true" />
                        ) : (
                          <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
                            <Star className="w-2.5 h-2.5 fill-current text-amber-300" />
                            <Star className="w-2.5 h-2.5 fill-current text-amber-300" />
                          </span>
                        )
                      ) : (
                        <Shield className="w-2.5 h-2.5 shrink-0" />
                      )}
                      <span className="font-mono-tabular font-bold tracking-tight whitespace-nowrap">
                        {unit.nivel === 'comando_zona'
                          ? osc.id === 'SSC_FALCON'
                            ? 'SSC FALCÓN'
                            : oscTag
                          : unit.nivel === 'destacamento'
                            ? useCompactUnitPins
                              ? oscTag
                              : `${oscTag} · ${meta.shortLabel.replace(/^Eje\s+/i, '')}`
                            : `${oscTag} · ${shortName}`}
                      </span>
                      {isCandadoImpacted && (
                        <span className="ml-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-extrabold">
                          CIERRE
                        </span>
                      )}
                    </div>
                  )}
                </LeafletMarker>
              );
            })}

          {/* Road Control PAC Checkpoints & Plan Candado Active Beacons */}
          {visiblePacCheckpoints.map((pac) => {
            const stStyle = ROAD_STATUS_BADGE_STYLES[pac.estatusVia];
            const isCandadoImpacted = planCandadoHighlightSets.pacIds.has(pac.id);
            const pacStatusBg =
              pac.estatusVia === 'cerrado'
                ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                : pac.estatusVia === 'restringido'
                  ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                  : 'bg-emerald-950/95 border-emerald-400 text-emerald-100';

            return (
              <LeafletMarker
                key={`pac-${pac.id}`}
                position={{ lat: pac.lat, lng: pac.lng }}
                zIndex={isCandadoImpacted ? 86 : 42}
                onClick={() => setActivePopup({ kind: 'pac', item: pac })}
                title={`${pac.codigo} · ${pac.nombre} (${ROAD_TRAFFIC_STATUS_SHORT_LABELS[pac.estatusVia]})`}
              >
                <div className="relative flex flex-col items-center">
                  {isCandadoImpacted && (
                    <span className="mb-0.5 px-1.5 py-0.5 rounded bg-rose-600 border border-rose-200 text-white text-[8px] font-extrabold tracking-wider uppercase animate-pulse shadow-lg whitespace-nowrap">
                      CIERRE CANDADO
                    </span>
                  )}
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded-md border-2 shadow-lg transition-transform hover:scale-105 ${pacStatusBg} ${
                      isCandadoImpacted ? 'ring-4 ring-rose-500/90 animate-pulse' : ''
                    }`}
                  >
                    <TrafficCone className="w-3 h-3 shrink-0" />
                    <span className="font-mono-tabular text-[10px] font-bold whitespace-nowrap">
                      {pac.codigo}
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${stStyle.dot}`} />
                  </div>
                </div>
              </LeafletMarker>
            );
          })}

          {activePlanCandadoAlerts.map((alert) => (
            <LeafletMarker
              key={`candado-${alert.id}`}
              position={{ lat: alert.lat, lng: alert.lng }}
              zIndex={99}
              onClick={() => setActivePopup({ kind: 'plan_candado', item: alert })}
              title={`PLAN CANDADO ACTIVO: ${alert.vehiculoDescripcion}`}
            >
              <div className="relative flex flex-col items-center">
                <span className="absolute -inset-2 rounded-full bg-rose-500/40 animate-ping pointer-events-none" />
                <div className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-600 border-2 border-white text-white shadow-2xl">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap">
                      CANDADO · {alert.placaSospechosa || alert.codigoEvento}
                    </span>
                    <span className="text-[9px] text-rose-100 whitespace-nowrap">
                      Radio {alert.radioKm} km · Cierre Vial
                    </span>
                  </div>
                </div>
              </div>
            </LeafletMarker>
          ))}

          {/* OSC & FANB Institutional Markers */}
          {(layers.friendlyForces || layers.fanbForces) &&
            visibleFriendlyForces.map((force) => {
              const style = AGENCY_STYLES[force.organismo];
              const grp = getFriendlyAgencyGroup(force.organismo);
              const zIdx = grp === 'fanb' ? 24 : grp === 'salud' || grp === 'emergencias' ? 22 : 21;
              const canRelocateForce =
                canManageMapEntities &&
                Boolean(onMapClickForRelocateFriendly) &&
                (isCommandAdmin || canModerateIntelligence || force.ownerId === currentUserUid);
              const isRelocatingThis =
                mapMode === 'relocate_friendly' && relocatingFriendly?.id === force.id;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const isSelectedPopup =
                activePopup?.kind === 'friendly' && activePopup.item.id === force.id;
              const renderPinOnly =
                !isRelocatingThis && !isSelectedPopup && useCompactForcePins;

              return (
                <LeafletMarker
                  key={force.id}
                  position={{ lat: force.lat, lng: force.lng }}
                  zIndex={isRelocatingThis ? 89 : zIdx}
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canRelocateForce && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    onMapClickForRelocateFriendly?.(clampTrujilloCoords(coords.lat, coords.lng), force)
                  }
                  onClick={() => {
                    if (
                      mapMode === 'relocate_any' &&
                      canRelocateForce &&
                      onStartRelocateFriendlyForce
                    ) {
                      onStartRelocateFriendlyForce(force);
                      return;
                    }
                    setActivePopup({ kind: 'friendly', item: force });
                  }}
                  title={`${AGENCY_SHORT_LABELS[force.organismo]} — ${force.nombre}`}
                >
                  {renderPinOnly ? (
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shadow-md hover:scale-110 transition-transform ${style.markerBg} ${
                        !force.disponible ? 'opacity-60' : ''
                      }`}
                    >
                      {renderAgencyIcon(force.organismo, `w-3 h-3 shrink-0 ${style.markerIcon}`)}
                    </div>
                  ) : (
                    <div
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded border shadow-md hover:scale-105 transition-transform ${style.markerBg} ${
                        !force.disponible ? 'opacity-60' : ''
                      } ${
                        isRelocatingThis
                          ? 'ring-4 ring-sky-400 scale-110 animate-pulse'
                          : mapMode === 'relocate_any' && canRelocateForce
                            ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                            : ''
                      }`}
                    >
                      {renderAgencyIcon(force.organismo, `w-3 h-3 shrink-0 ${style.markerIcon}`)}
                      <span className="font-mono-tabular text-[10px] font-bold tracking-tight whitespace-nowrap">
                        {AGENCY_SHORT_LABELS[force.organismo]}
                      </span>
                    </div>
                  )}
                </LeafletMarker>
              );
            })}

          {/* Gang Zone Center Markers */}
          {layers.gangZones &&
            gangZones
              .filter((z) => z.activa)
              .map((zone) => {
                const canRelocateGang =
                  canManageMapEntities &&
                  Boolean(onMapClickForRelocateGang) &&
                  (isCommandAdmin || canModerateIntelligence || zone.ownerId === currentUserUid);
                const isRelocatingThis =
                  mapMode === 'relocate_gang' && relocatingGang?.id === zone.id;
                const isSpecificRelocate =
                  mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
                const isSelectedPopup =
                  activePopup?.kind === 'gang' && activePopup.item.id === zone.id;
                const renderCompactGang =
                  !isRelocatingThis && !isSelectedPopup && useCompactFieldPins;
                return (
                  <LeafletMarker
                    key={zone.id}
                    position={{ lat: zone.lat, lng: zone.lng }}
                    zIndex={isRelocatingThis ? 89 : 15}
                    clickable={!isSpecificRelocate || isRelocatingThis}
                    draggable={canRelocateGang && (mapMode === 'relocate_any' || isRelocatingThis)}
                    onDragEnd={(coords) =>
                      onMapClickForRelocateGang?.(clampTrujilloCoords(coords.lat, coords.lng), zone)
                    }
                    onClick={() => {
                      if (
                        mapMode === 'relocate_any' &&
                        canRelocateGang &&
                        onStartRelocateGangZone
                      ) {
                        onStartRelocateGangZone(zone);
                        return;
                      }
                      setActivePopup({ kind: 'gang', item: zone });
                    }}
                    title={`Zona de Amenaza: ${zone.nombre}`}
                  >
                    {renderCompactGang ? (
                      <div
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shadow-md hover:scale-110 transition-transform ${
                          zone.nivelAmenaza === 'critico'
                            ? 'bg-red-950/95 border-red-400 text-red-200'
                            : 'bg-amber-950/95 border-amber-400 text-amber-200'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      </div>
                    ) : (
                      <div
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold shadow-md whitespace-nowrap transition-transform ${
                          zone.nivelAmenaza === 'critico'
                            ? 'bg-red-950/95 border-red-400/80 text-red-100'
                            : 'bg-amber-950/95 border-amber-400/80 text-amber-100'
                        } ${
                          isRelocatingThis
                            ? 'ring-4 ring-red-400 scale-110 animate-pulse'
                            : mapMode === 'relocate_any' && canRelocateGang
                              ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                              : ''
                        }`}
                      >
                        GEDO · {zone.alias || zone.nombre}
                      </div>
                    )}
                  </LeafletMarker>
                );
              })}

          {/* Patrolled Checkpoints & Unmanned Drone (VANT) Flight Markers */}
          {(layers.patrolPoints || layers.dronePatrols) &&
            patrolPoints
              .filter((pt) => {
                const isDronePt = pt.modalidad === 'aereo_dron';
                return isDronePt
                  ? layers.dronePatrols || layers.patrolPoints
                  : layers.patrolPoints;
              })
              .map((pt) => {
                const isDronePt = pt.modalidad === 'aereo_dron';
                const styleClass = isDronePt
                  ? 'bg-violet-950/95 border-violet-400 text-violet-100'
                  : pt.condicionSector === 'riesgo_alto' ||
                      pt.condicionSector === 'presencia_irregular'
                    ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                    : pt.condicionSector === 'actividad_sospechosa' ||
                        pt.condicionSector === 'via_obstruida'
                      ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                      : 'bg-teal-950/95 border-teal-400 text-teal-100';
                const canRelocatePatrol =
                  canOperate &&
                  Boolean(onMapClickForRelocatePatrol) &&
                  (isCommandAdmin || canModerateIntelligence || pt.ownerId === currentUserUid);
                const isRelocatingThis =
                  mapMode === 'relocate_patrol' && relocatingPatrol?.id === pt.id;
                const isSpecificRelocate =
                  mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
                const isSelectedPopup =
                  activePopup?.kind === 'patrol' && activePopup.item.id === pt.id;
                const renderPinOnly =
                  !isRelocatingThis && !isSelectedPopup && useCompactFieldPins;

                return (
                  <LeafletMarker
                    key={pt.id}
                    position={{ lat: pt.lat, lng: pt.lng }}
                    zIndex={isRelocatingThis ? 89 : isDronePt ? 34 : 30}
                    clickable={!isSpecificRelocate || isRelocatingThis}
                    draggable={canRelocatePatrol && (mapMode === 'relocate_any' || isRelocatingThis)}
                    onDragEnd={(coords) =>
                      onMapClickForRelocatePatrol?.(clampTrujilloCoords(coords.lat, coords.lng), pt)
                    }
                    onClick={() => {
                      if (
                        mapMode === 'relocate_any' &&
                        canRelocatePatrol &&
                        onStartRelocatePatrolPoint
                      ) {
                        onStartRelocatePatrolPoint(pt);
                        return;
                      }
                      setActivePopup({ kind: 'patrol', item: pt });
                    }}
                    title={
                      isDronePt
                        ? `Vuelo Dron (VANT): ${pt.titulo}`
                        : `Punto Patrullado: ${pt.titulo}`
                    }
                  >
                    {renderPinOnly ? (
                      <div
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shadow-md hover:scale-110 transition-transform ${styleClass}`}
                      >
                        {isDronePt ? (
                          <DroneIcon className="w-3.5 h-3.5 shrink-0 text-violet-300" />
                        ) : (
                          <ClipboardCheck className="w-3 h-3 shrink-0" />
                        )}
                      </div>
                    ) : (
                      <div
                        className={`flex items-center gap-1 px-2 py-1 rounded-md border shadow-md hover:scale-105 transition-transform ${styleClass} ${
                          isRelocatingThis
                            ? 'ring-4 ring-violet-300 scale-110 animate-pulse'
                            : mapMode === 'relocate_any' && canRelocatePatrol
                              ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                              : ''
                        }`}
                      >
                        {isDronePt ? (
                          <DroneIcon className="w-3.5 h-3.5 shrink-0 text-violet-300" />
                        ) : (
                          <ClipboardCheck className="w-3 h-3 shrink-0" />
                        )}
                        <span className="text-[10px] font-semibold whitespace-nowrap max-w-[115px] truncate">
                          {isDronePt ? `DRON · ${pt.sector || pt.titulo}` : pt.sector || pt.titulo}
                        </span>
                        {pt.hasVideo ? (
                          <Video className="w-2.5 h-2.5 shrink-0 text-fuchsia-300" />
                        ) : pt.fotoDataUrl || (pt.mediaCount ?? 0) > 0 ? (
                          <Camera className="w-2.5 h-2.5 shrink-0 opacity-90" />
                        ) : null}
                      </div>
                    )}
                  </LeafletMarker>
                );
              })}

          {/* Crime Prevention Activities Layer (Distinct Lime/Teal Shield Markers) */}
          {layers.preventionActivities &&
            preventionActivities.map((act) => {
              const isSelectedPopup =
                activePopup?.kind === 'prevention' && activePopup.item.id === act.id;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const meta = PREVENTION_ACTIVITY_TYPE_META[act.tipoActividad];
              const renderPinOnly = !isSelectedPopup && useCompactFieldPins;

              return (
                <LeafletMarker
                  key={`prev-${act.id}`}
                  position={{ lat: act.lat, lng: act.lng }}
                  zIndex={isSelectedPopup ? 85 : 36}
                  clickable={!isSpecificRelocate}
                  onClick={() => setActivePopup({ kind: 'prevention', item: act })}
                  title={`Prevención: ${PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad]} — ${act.municipio}`}
                >
                  {renderPinOnly ? (
                    <div className="w-7 h-7 rounded-xl rotate-45 bg-lime-950/95 border-2 border-lime-400 text-lime-200 flex items-center justify-center shadow-lg hover:scale-110 transition-transform">
                      <ShieldCheck className="w-3.5 h-3.5 -rotate-45 text-lime-300" />
                    </div>
                  ) : (
                    <div
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border-2 shadow-lg hover:scale-105 transition-transform bg-[#0C1D1A]/95 border-lime-400/90 text-lime-100 ${
                        isSelectedPopup ? 'ring-2 ring-lime-300 scale-105' : ''
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-lime-300" />
                      <span className="text-[10px] font-bold whitespace-nowrap max-w-[130px] truncate">
                        {PREVENTION_ACTIVITY_TYPE_SHORT_LABELS[act.tipoActividad]} · {act.municipio}
                      </span>
                    </div>
                  )}
                </LeafletMarker>
              );
            })}

          {/* Cuadrantes de Paz del Estado Falcón */}
          {layers.cuadrantesPaz &&
            cuadrantes.map((q) => {
              const st = CUADRANTE_TYPE_STYLES[q.tipo];
              const patrolsInQ = patrolPoints.filter((p) => p.cuadrantePaz === q.codigo).length;
              const canRelocateCuad =
                canManageMapEntities &&
                Boolean(onMapClickForRelocateCuadrante) &&
                (isCommandAdmin || canModerateIntelligence);
              const isRelocatingThis =
                mapMode === 'relocate_cuadrante' && relocatingCuadrante?.codigo === q.codigo;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const isSelectedPopup =
                activePopup?.kind === 'cuadrante' && activePopup.item.codigo === q.codigo;
              const renderCompactCuad =
                !isRelocatingThis && !isSelectedPopup && useCompactUnitPins;
              return (
                <LeafletMarker
                  key={q.codigo}
                  position={{ lat: q.lat, lng: q.lng }}
                  zIndex={isRelocatingThis ? 89 : 12}
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canRelocateCuad && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    onMapClickForRelocateCuadrante?.(clampTrujilloCoords(coords.lat, coords.lng), q)
                  }
                  onClick={() => {
                    if (
                      mapMode === 'relocate_any' &&
                      canRelocateCuad &&
                      onStartRelocateCuadrante
                    ) {
                      onStartRelocateCuadrante(q);
                      return;
                    }
                    setActivePopup({ kind: 'cuadrante', item: q });
                  }}
                  title={`${q.codigo} — ${q.nombre} (${q.municipio})`}
                >
                  <div
                    className={`inline-flex items-center gap-1 ${
                      renderCompactCuad ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
                    } rounded border font-mono-tabular font-bold shadow hover:scale-105 transition-transform whitespace-nowrap ${st.markerBg} ${
                      isRelocatingThis
                        ? 'ring-4 ring-emerald-300 scale-110 animate-pulse'
                        : mapMode === 'relocate_any' && canRelocateCuad
                          ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                          : ''
                    }`}
                  >
                    <span>
                      {renderCompactCuad
                        ? q.codigo.replace('CUPAZ-', '')
                        : q.codigo.replace('CUPAZ-', 'CP-')}
                    </span>
                    {!renderCompactCuad && patrolsInQ > 0 && (
                      <span className="px-1 rounded bg-black/40 text-emerald-300">
                        {patrolsInQ}✓
                      </span>
                    )}
                  </div>
                </LeafletMarker>
              );
            })}

          {/* Crime Map Incident Markers */}
          {canSeeSituationalIncidents && layers.incidents &&
            incidents.map((inc) => {
              const isCrit = inc.severidad === 'critica' || inc.severidad === 'alta';
              const isEnv = isEnvironmentalIncidentType(inc.tipo);
              const isTraffic = isTrafficIncidentType(inc.tipo);
              const isViolent = isViolentIncidentType(inc.tipo);
              const isPublicOrder = isPublicOrderIncidentType(inc.tipo);
              const shortLabel = INCIDENT_TYPE_LABELS[inc.tipo]
                .replace(/^(Ambiental|Tránsito|Seguridad Vial|Orden Público|Servicios Públicos):\s*/i, '')
                .split(' / ')[0];
              const canRelocateInc =
                Boolean(onMapClickForRelocateIncident) &&
                (canEditIncidentRecord
                  ? canEditIncidentRecord(inc)
                  : isCommandAdmin ||
                    (canOperate &&
                      inc.estado !== 'cerrada' &&
                      (canModerateIntelligence || inc.ownerId === currentUserUid)));
              const isRelocatingThis =
                mapMode === 'relocate_incident' && relocatingIncident?.id === inc.id;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const isSelectedPopup =
                activePopup?.kind === 'incident' && activePopup.item.id === inc.id;
              const renderPinOnly =
                !isRelocatingThis && !isSelectedPopup && useCompactFieldPins;
              const colorClass = isPublicOrder
                ? 'bg-red-900/95 border-red-300 text-white'
                : isTraffic
                  ? 'bg-sky-950/95 border-sky-300 text-sky-50'
                  : isViolent
                    ? 'bg-[#4C0519]/95 border-rose-300 text-rose-50'
                    : isEnv
                      ? 'bg-emerald-950/95 border-lime-400 text-lime-100'
                      : inc.severidad === 'critica'
                        ? 'bg-red-900/95 border-red-300 text-white'
                        : inc.severidad === 'alta'
                          ? 'bg-orange-900/95 border-orange-300 text-orange-50'
                          : 'bg-amber-950/95 border-amber-300 text-amber-50';

              return (
                <LeafletMarker
                  key={inc.id}
                  position={{ lat: inc.lat, lng: inc.lng }}
                  zIndex={isRelocatingThis ? 90 : isViolent || isPublicOrder ? 40 : isCrit ? 35 : 25}
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canRelocateInc && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    onMapClickForRelocateIncident?.(
                      {
                        lat: Number(coords.lat.toFixed(6)),
                        lng: Number(coords.lng.toFixed(6)),
                      },
                      inc
                    )
                  }
                  onClick={() => {
                    if (
                      mapMode === 'relocate_any' &&
                      canRelocateInc &&
                      onStartRelocateIncident
                    ) {
                      onStartRelocateIncident(inc);
                      return;
                    }
                    setActivePopup({ kind: 'incident', item: inc });
                  }}
                  title={`Novedad: ${inc.titulo}`}
                >
                  {renderPinOnly ? (
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shadow-lg hover:scale-110 transition-transform ${colorClass}`}
                    >
                      {isPublicOrder ? (
                        <Megaphone className="w-3 h-3 text-red-200 shrink-0" />
                      ) : isTraffic ? (
                        <Car className="w-3 h-3 text-sky-300 shrink-0" />
                      ) : isViolent ? (
                        <Skull className="w-3 h-3 text-rose-300 shrink-0" />
                      ) : isEnv ? (
                        <Leaf className="w-3 h-3 text-lime-400 shrink-0" />
                      ) : (
                        <Flame className="w-3 h-3 shrink-0" />
                      )}
                    </div>
                  ) : (
                    <div
                      className={`flex items-center gap-1 px-1.5 py-1 rounded-md border shadow-lg hover:scale-105 transition-transform ${
                        isRelocatingThis
                          ? 'ring-2 ring-amber-300 animate-pulse'
                          : mapMode === 'relocate_any' && canRelocateInc
                            ? 'ring-1 ring-fuchsia-400/80 cursor-move'
                            : ''
                      } ${colorClass}`}
                    >
                      {isPublicOrder ? (
                        <Megaphone className="w-3 h-3 text-red-200 shrink-0" />
                      ) : isTraffic ? (
                        <Car className="w-3 h-3 text-sky-300 shrink-0" />
                      ) : isViolent ? (
                        <Skull className="w-3 h-3 text-rose-300 shrink-0" />
                      ) : isEnv ? (
                        <Leaf className="w-3 h-3 text-lime-400 shrink-0" />
                      ) : (
                        <Flame className="w-3 h-3 shrink-0" />
                      )}
                      <span className="text-[10px] font-semibold whitespace-nowrap max-w-[115px] truncate">
                        {isPublicOrder && inc.pasoHabilitado === 'cerrado_total'
                          ? `CIERRE · ${shortLabel}`
                          : shortLabel}
                      </span>
                      {inc.fotoDataUrl && <Camera className="w-2.5 h-2.5 shrink-0 opacity-90" />}
                    </div>
                  )}
                </LeafletMarker>
              );
            })}

          {/* Assigned Sector Center Anchors for Deviated or Selected Commissions */}
          {!isRestrictedOperator && layers.sectorGeofence &&
            commissionDeviations
              .filter((d) => d.isDeviated || d.commission.id === selectedCommissionId)
              .map((dev) => (
                <LeafletMarker
                  key={`sector_anchor_${dev.commission.id}`}
                  position={{ lat: dev.sectorAnchor.lat, lng: dev.sectorAnchor.lng }}
                  zIndex={42}
                  title={`Sector asignado a ${dev.commission.codigo}: ${dev.sectorAnchor.label}`}
                  onClick={() => {
                    onSelectCommission(dev.commission.id);
                    setSectorJumpTarget({
                      lat: dev.commission.lat,
                      lng: dev.commission.lng,
                      zoom: 12,
                      seq: Date.now(),
                    });
                  }}
                >
                  <div
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold shadow-md whitespace-nowrap ${
                      dev.isDeviated
                        ? 'bg-orange-950/95 border-orange-400 text-orange-100'
                        : 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200'
                    }`}
                  >
                    Sector {dev.commission.codigo} (R {dev.maxRadiusKm} km)
                  </div>
                </LeafletMarker>
              ))}

          {/* Simultaneous Active Military/Police Commissions */}
          {!isRestrictedOperator && layers.commissions &&
            commissions.map((comm) => {
              const isSelected = comm.id === selectedCommissionId;
              const isSos = comm.alertaApoyo || comm.estado === 'apoyo_requerido';
              const isLacustre = comm.modalidad === 'lacustre';
              const isDroneComm = comm.modalidad === 'aereo_dron';
              const isDone = comm.estado === 'finalizada';
              const deviation = deviationByCommissionId.get(comm.id);
              const isDeviated = Boolean(layers.sectorGeofence && deviation?.isDeviated);
              const canRelocateComm =
                canOperate &&
                (isCommandAdmin || comm.estado !== 'finalizada') &&
                (isCommandAdmin || canModerateIntelligence || comm.ownerId === currentUserUid);
              const isRelocatingThis = mapMode === 'relocate_commission' && isSelected;
              const isSpecificRelocate =
                mapMode.startsWith('relocate_') && mapMode !== 'relocate_any';
              const renderCompactComm =
                !isSelected && !isSos && !isDeviated && !isRelocatingThis && useCompactFieldPins;

              const bgClass = isSos
                ? 'bg-red-600 border-white text-white ring-4 ring-red-500/60'
                : isDeviated
                  ? 'bg-orange-600 border-amber-200 text-white ring-4 ring-orange-500/65'
                  : isDone
                    ? 'bg-slate-800/90 border-slate-500 text-slate-300'
                    : isDroneComm
                      ? 'bg-violet-700 border-violet-200 text-white'
                      : isLacustre
                        ? 'bg-sky-600 border-sky-100 text-white'
                        : 'bg-emerald-600 border-emerald-100 text-white';

              return (
                <LeafletMarker
                  key={comm.id}
                  position={{ lat: comm.lat, lng: comm.lng }}
                  zIndex={isRelocatingThis ? 92 : isSos ? 90 : isDeviated ? 82 : isSelected ? 70 : 50}
                  clickable={!isSpecificRelocate || isRelocatingThis}
                  draggable={canRelocateComm && (mapMode === 'relocate_any' || isRelocatingThis)}
                  onDragEnd={(coords) =>
                    onMapClickForRelocate(clampTrujilloCoords(coords.lat, coords.lng), comm)
                  }
                  onClick={() => {
                    onSelectCommission(comm.id);
                    if (mapMode === 'relocate_any' && canRelocateComm) {
                      if (onStartRelocateCommission) {
                        onStartRelocateCommission(comm);
                      } else {
                        onMapModeChange('relocate_commission');
                      }
                      return;
                    }
                    setActivePopup({ kind: 'commission', item: comm });
                  }}
                  title={
                    isDeviated && deviation
                      ? `${comm.codigo} — DESVÍO DE SECTOR (${deviation.distanceKm.toFixed(1)} km / límite ${deviation.maxRadiusKm} km)`
                      : `${comm.codigo} — ${comm.jefeGrado} ${comm.jefeNombre}`
                  }
                >
                  <div className="relative flex flex-col items-center">
                    {isDeviated && deviation && (
                      <div className="mb-1 px-1.5 py-0.5 rounded bg-orange-950/95 border border-orange-400 text-orange-100 font-mono-tabular text-[9px] font-extrabold tracking-tight shadow-lg whitespace-nowrap animate-pulse">
                        DESVÍO · {deviation.distanceKm.toFixed(1)} km
                      </div>
                    )}
                    {planCandadoHighlightSets.commissionIds.has(comm.id) && (
                      <div className="mb-1 px-1.5 py-0.5 rounded bg-rose-600 border border-rose-200 text-white font-mono-tabular text-[9px] font-extrabold tracking-tight shadow-lg whitespace-nowrap animate-pulse">
                        CIERRE PLAN CANDADO
                      </div>
                    )}
                    {renderCompactComm ? (
                      <div
                        className={`flex items-center gap-1 px-1.5 py-1 rounded-md border shadow-lg transition-transform hover:scale-105 ${bgClass} ${
                          planCandadoHighlightSets.commissionIds.has(comm.id)
                            ? 'ring-4 ring-rose-500 animate-pulse'
                            : ''
                        }`}
                      >
                        {isDroneComm ? (
                          <DroneIcon className="w-3 h-3 shrink-0" />
                        ) : isLacustre ? (
                          <Anchor className="w-3 h-3 shrink-0" />
                        ) : (
                          <Truck className="w-3 h-3 shrink-0" />
                        )}
                        <span className="font-mono-tabular text-[10px] font-bold whitespace-nowrap">
                          {comm.codigo.replace(/^COM-/, '')}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border-2 shadow-xl transition-transform ${bgClass} ${
                          isRelocatingThis
                            ? 'scale-110 ring-4 ring-sky-300 animate-pulse'
                            : planCandadoHighlightSets.commissionIds.has(comm.id)
                              ? 'ring-4 ring-rose-500 animate-pulse'
                              : isSelected
                                ? 'scale-110 ring-2 ring-white/80'
                                : mapMode === 'relocate_any' && canRelocateComm
                                  ? 'ring-2 ring-fuchsia-400/80 cursor-move'
                                  : 'hover:scale-105'
                        }`}
                      >
                        {isSos || isDeviated ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        ) : isDroneComm ? (
                          <DroneIcon className="w-3.5 h-3.5 shrink-0" />
                        ) : isLacustre ? (
                          <Anchor className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <div className="flex flex-col leading-none">
                          <span className="font-mono-tabular text-[11px] font-bold whitespace-nowrap">
                            {comm.codigo}
                            {isSos ? ' · APOYO' : isDeviated ? ' · FUERA SECTOR' : ''}
                          </span>
                          <span className="text-[9px] opacity-90 whitespace-nowrap">
                            {isLacustre ? 'Marítima' : 'Terrestre'} · {comm.efectivos.length} eff.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </LeafletMarker>
              );
            })}

          {/* Interactive Hydro-Meteorological & Civil Protection Risk Layer (Open-Meteo) */}
          {layers.weatherRisk &&
            hydroMeteoNodes.map((reading) => {
              const riskStyle = HYDRO_RISK_STYLES[reading.riskLevel];
              const isHighRisk = reading.riskLevel !== 'verde';
              return (
                <LeafletMarker
                  key={`weather_${reading.station.id}`}
                  position={{ lat: reading.station.lat, lng: reading.station.lng }}
                  zIndex={reading.riskLevel === 'rojo' ? 78 : reading.riskLevel === 'amarillo' ? 75 : 70}
                  onClick={() =>
                    setActivePopup({
                      kind: 'weather_node',
                      item: {
                        reading,
                        lat: reading.station.lat,
                        lng: reading.station.lng,
                      },
                    })
                  }
                  title={`${reading.station.nombre}: ${reading.temperatureC}°C · ${reading.precipitationMm} mm · Ráf. ${reading.windGustsKmh} km/h (${riskStyle.shortLabel})`}
                >
                  <div className="flex flex-col items-center group cursor-pointer">
                    <div
                      className={`rounded-lg border-2 px-2 py-1 shadow-xl backdrop-blur-sm transition-transform group-hover:scale-105 ${riskStyle.markerClass}`}
                    >
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${riskStyle.dotClass}`} />
                        {renderWeatherConditionIcon(
                          reading.weatherCode,
                          reading.windGustsKmh,
                          `w-3.5 h-3.5 shrink-0 ${
                            reading.riskLevel === 'rojo'
                              ? 'text-red-300'
                              : reading.riskLevel === 'amarillo'
                                ? 'text-amber-300'
                                : 'text-cyan-300'
                          }`
                        )}
                        <span className="font-mono-tabular text-[11px] font-extrabold">
                          {reading.temperatureC}°C
                        </span>
                        <span className="text-[10px] opacity-80 font-semibold max-w-[82px] truncate">
                          {reading.station.nombre.split('(')[0].trim()}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[9px] font-mono-tabular opacity-95 whitespace-nowrap">
                        <span>{reading.precipitationMm} mm</span>
                        <span>·</span>
                        <span>{reading.windGustsKmh} km/h</span>
                        {isHighRisk && (
                          <span className="font-bold uppercase text-[8px] px-1 rounded bg-black/35">
                            {riskStyle.shortLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </LeafletMarker>
              );
            })}

          {/* Independent OSINT / Regional Media & Social Alerts Layer */}
          {layers.osintAlerts &&
            osintAlerts.map((alert) => {
              const isConfirmed = alert.verificacion === 'confirmado_osc';
              const isFake = alert.verificacion === 'falso_descartado';
              const pinClasses = isFake
                ? 'bg-slate-800/95 border-rose-400 text-rose-100 opacity-80'
                : isConfirmed
                  ? 'bg-gradient-to-br from-cyan-700 to-purple-700 border-emerald-300 text-white ring-2 ring-emerald-400/50'
                  : 'bg-gradient-to-br from-cyan-600 to-purple-600 border-cyan-200 text-white ring-2 ring-purple-400/50';
              const statusDotClass = isFake
                ? 'bg-rose-400'
                : isConfirmed
                  ? 'bg-emerald-400'
                  : 'bg-amber-300 animate-pulse';

              return (
                <LeafletMarker
                  key={`osint_${alert.id}`}
                  position={{ lat: alert.lat, lng: alert.lng }}
                  zIndex={isFake ? 62 : 84}
                  onClick={() => setActivePopup({ kind: 'osint', item: alert })}
                  title={`OSINT · ${alert.medioFuente}: ${alert.titular}`}
                >
                  <div className="flex flex-col items-center group cursor-pointer">
                    <div
                      className={`flex items-center gap-1 px-2 py-1 rounded-full border-2 shadow-xl transition-transform group-hover:scale-110 ${pinClasses}`}
                    >
                      <Radio className="w-3.5 h-3.5 shrink-0 text-cyan-100" />
                      <span className="text-[10px] font-extrabold tracking-tight whitespace-nowrap max-w-[115px] truncate">
                        {alert.medioFuente}
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`} />
                    </div>
                  </div>
                </LeafletMarker>
              );
            })}

          {/* Real-Time Officer GPS Beacons */}
          {layers.liveUsers &&
            activeLiveLocations.map((loc) => {
              const isMe = loc.uid === currentUserUid;
              return (
                <LeafletMarker
                  key={loc.id}
                  position={{ lat: loc.lat, lng: loc.lng }}
                  zIndex={isMe ? 95 : 85}
                  onClick={() => setActivePopup({ kind: 'live_user', item: loc })}
                  title={`GPS en Vivo: ${loc.displayName}`}
                >
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/95 border-2 border-cyan-300 text-cyan-50 shadow-xl ring-2 ring-cyan-400/40 hover:scale-105 transition-transform">
                    <Radio className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <div className="flex flex-col leading-none">
                      <span className="text-[10px] font-bold whitespace-nowrap">
                        {isMe ? 'MI GPS' : loc.displayName.split(' ')[0]}
                        {loc.commissionCodigo ? ` · ${loc.commissionCodigo}` : ''}
                      </span>
                      <span className="font-mono-tabular text-[9px] text-cyan-200 whitespace-nowrap">
                        ±{Math.round(loc.accuracyMeters)}m
                        {loc.speedKmh > 1 ? ` · ${Math.round(loc.speedKmh)} km/h` : ''}
                      </span>
                    </div>
                  </div>
                </LeafletMarker>
              );
            })}

          {/* Interactive Popup for Selected Map Entity */}
          {activePopup &&
            (!isRestrictedOperator ||
              (activePopup.kind !== 'commission' &&
                (activePopup.kind !== 'incident' || canSeeSituationalIncidents))) &&
            (() => {
              const liveCoords =
                activePopup.kind === 'zone_unit'
                  ? zoneUnits.find(
                      (z) => z.id === activePopup.item.id || z.codigo === activePopup.item.codigo
                    ) ?? activePopup.item
                  : activePopup.kind === 'friendly'
                    ? friendlyForces.find((f) => f.id === activePopup.item.id) ?? activePopup.item
                    : activePopup.kind === 'cuadrante'
                      ? cuadrantes.find((q) => q.codigo === activePopup.item.codigo) ?? activePopup.item
                      : activePopup.kind === 'incident'
                        ? incidents.find((i) => i.id === activePopup.item.id) ?? activePopup.item
                        : activePopup.kind === 'commission'
                          ? commissions.find((c) => c.id === activePopup.item.id) ?? activePopup.item
                          : activePopup.kind === 'gang'
                            ? gangZones.find((g) => g.id === activePopup.item.id) ?? activePopup.item
                            : activePopup.kind === 'patrol'
                              ? patrolPoints.find((p) => p.id === activePopup.item.id) ?? activePopup.item
                              : activePopup.kind === 'prevention'
                                ? preventionActivities.find((a) => a.id === activePopup.item.id) ?? activePopup.item
                                : activePopup.item;

              if (!Number.isFinite(liveCoords.lat) || !Number.isFinite(liveCoords.lng)) {
                return null;
              }

              return (
            <SafeLeafletPopup
              key={activePopupKey}
              popupKey={activePopupKey}
              lat={liveCoords.lat}
              lng={liveCoords.lng}
              onClose={handleClosePopupKey}
            >
              <div
                className="text-slate-900 p-1 space-y-1.5 text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                {activePopup.kind === 'commission' && (() => {
                  const dev = deviationByCommissionId.get(activePopup.item.id);
                  return (
                    <>
                      <div className="font-bold text-sm text-slate-950">
                        {activePopup.item.codigo} — {activePopup.item.nombre}
                      </div>
                      <div className="text-slate-600">
                        {OPERATION_MODE_LABELS[activePopup.item.modalidad]} ·{' '}
                        {COMMISSION_STATUS_LABELS[activePopup.item.estado]}
                      </div>
                      <div>
                        <span className="font-semibold">Jefe:</span> {activePopup.item.jefeGrado}{' '}
                        {activePopup.item.jefeNombre}
                      </div>
                      <div>
                        <span className="font-semibold">Unidad:</span> {activePopup.item.vehiculoTipo} (
                        {activePopup.item.vehiculoPlaca})
                      </div>
                      <div className="font-mono text-[11px] text-slate-600">
                        {formatCoords(activePopup.item.lat, activePopup.item.lng)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine({
                          ...activePopup.item,
                          creadoPor:
                            activePopup.item.creadoPor ||
                            `${activePopup.item.jefeGrado} ${activePopup.item.jefeNombre}`.trim(),
                        })}
                      </div>
                      {dev && dev.isDeviated && (
                        <div className="p-2 bg-orange-100 border border-orange-300 text-orange-950 rounded space-y-1">
                          <div className="font-bold flex items-center gap-1 text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                            ALERTA DE DESVÍO DE SECTOR
                          </div>
                          <div className="text-[11px] leading-snug">
                            A <span className="font-bold">{dev.distanceKm.toFixed(1)} km</span> de{' '}
                            <span className="font-semibold">{dev.sectorAnchor.label}</span>{' '}
                            (exceso +{dev.excessKm.toFixed(1)} km sobre radio de {dev.maxRadiusKm} km).
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSectorJumpTarget({
                                lat: dev.sectorAnchor.lat,
                                lng: dev.sectorAnchor.lng,
                                zoom: 12,
                                seq: Date.now(),
                              })
                            }
                            className="text-[10px] font-bold text-orange-800 underline cursor-pointer"
                          >
                            Ver sector asignado en el mapa
                          </button>
                        </div>
                      )}
                      {dev && !dev.isDeviated && (
                        <div className="text-[11px] text-emerald-800 font-medium">
                          Dentro del sector asignado ({dev.distanceKm.toFixed(1)} km / radio {dev.maxRadiusKm} km).
                        </div>
                      )}
                      {activePopup.item.alertaApoyo && (
                        <div className="p-1.5 bg-red-100 text-red-900 rounded font-semibold">
                          SOLICITUD DE APOYO: {activePopup.item.motivoAlerta || 'Refuerzo inmediato'}
                        </div>
                      )}
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        <a
                          href={`tel:${sanitizePhoneForTel(activePopup.item.jefeTelefono)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 !text-white no-underline font-semibold rounded hover:bg-emerald-800"
                        >
                          <Phone className="w-3 h-3" />
                          Llamar al Jefe
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            startRouteTo(
                              {
                                label: `${activePopup.item.codigo} — ${activePopup.item.sector}`,
                                address: activePopup.item.nombre,
                                lat: activePopup.item.lat,
                                lng: activePopup.item.lng,
                              },
                              activePopup.item.modalidad === 'lacustre'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 text-white font-semibold rounded hover:bg-slate-700 cursor-pointer"
                        >
                          <RouteIcon className="w-3 h-3" />
                          Trazar Ruta
                        </button>
                        {canOperate &&
                          (isCommandAdmin || activePopup.item.estado !== 'finalizada') &&
                          (isCommandAdmin ||
                            canModerateIntelligence ||
                            activePopup.item.ownerId === currentUserUid) && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetComm = activePopup.item;
                                setActivePopup(null);
                                onSelectCommission(targetComm.id);
                                if (onStartRelocateCommission) {
                                  onStartRelocateCommission(targetComm);
                                } else {
                                  onMapModeChange('relocate_commission');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                            >
                              <Crosshair className="w-3 h-3" />
                              Reubicar
                            </button>
                          )}
                      </div>
                    </>
                  );
                })()}

                {activePopup.kind === 'zone_unit' && (() => {
                  const u =
                    zoneUnits.find(
                      (item) =>
                        item.id === activePopup.item.id ||
                        item.codigo === activePopup.item.codigo
                    ) ?? activePopup.item;
                  const meta = getDestacamentoMeta(u.destacamento);
                  const osc = resolveZoneUnitOsc(u);
                  const oscLabel = formatOscDisplayBadge(osc.id, u.adiDetalle);
                  const commanderDisplay = formatUnitCommander(u);
                  const hasCustody = supportsDetaineeCustody(u.organismo, u.organismoCategoria);
                  const detActual = u.detenidosResguardo ?? 0;
                  const detCap = u.detenidosCapacidad ?? 0;
                  const detPct = detCap > 0 ? Math.round((detActual / detCap) * 100) : 0;
                  const canEditThisUnit =
                    (isCommandAdmin ||
                      canModerateIntelligence ||
                      (canOperate &&
                        (canEditZoneUnitRecord
                          ? canEditZoneUnitRecord(u)
                          : canManageMapEntities && u.ownerId === currentUserUid))) &&
                    Boolean(onEditZoneUnit);
                  return (
                    <>
                      {/* Header Badges */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${osc.markerClass}`}
                        >
                          {u.nivel === 'comando_zona' && (
                            <Sun className="w-3 h-3 shrink-0 text-amber-300 fill-amber-300/35" />
                          )}
                          {u.nivel === 'destacamento' && (
                            <Star className="w-2.5 h-2.5 shrink-0 fill-current text-amber-300" />
                          )}
                          {oscLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {u.codigo}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                          {ZONE_UNIT_STATUS_LABELS[u.estadoOperativo]}
                        </span>
                      </div>

                      <div className="font-bold text-sm text-slate-950 leading-tight">{u.nombre}</div>
                      <div className="text-[11px] text-slate-600">
                        {ZONE_UNIT_LEVEL_LABELS[u.nivel]} · {u.municipio}
                        {u.parroquia ? `, Pq. ${u.parroquia}` : ''} · {u.sector}
                      </div>

                      {/* FOREGROUND: Commander & Direct Link Card */}
                      <div className="rounded-md bg-slate-900 text-white p-2.5 space-y-1.5 border border-amber-500/50">
                        <div className="text-[9px] uppercase tracking-wider font-bold text-amber-300">
                          Comandante / Jefe Responsable
                        </div>
                        <div className="text-xs font-bold text-white leading-snug">
                          {commanderDisplay}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-200 pt-0.5">
                          {u.telefono ? (
                            <a
                              href={`tel:${sanitizePhoneForTel(u.telefono)}`}
                              className="inline-flex items-center gap-1 font-mono !text-emerald-300 hover:!text-emerald-200 no-underline font-semibold"
                            >
                              <Phone className="w-3 h-3" />
                              {u.telefono}
                            </a>
                          ) : (
                            <span className="text-slate-400 text-[10px]">Tel. sin registrar</span>
                          )}
                          {u.frecuenciaRadio && (
                            <span className="inline-flex items-center gap-1 font-mono text-sky-300 text-[10px]">
                              <Radio className="w-3 h-3" />
                              {u.frecuenciaRadio}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Operational Force & Fleet Grid */}
                      <div className="grid grid-cols-4 gap-1 text-center">
                        <div className="rounded bg-emerald-50 border border-emerald-200 py-1 px-1">
                          <div className="text-[9px] font-semibold text-emerald-800 uppercase">Fuerza</div>
                          <div className="text-xs font-bold font-mono text-emerald-950">
                            {u.efectivosGuardia ?? 0}
                          </div>
                        </div>
                        <div className="rounded bg-sky-50 border border-sky-200 py-1 px-1">
                          <div className="text-[9px] font-semibold text-sky-800 uppercase">Patrullas</div>
                          <div className="text-xs font-bold font-mono text-sky-950">
                            {u.patrullasActivas ?? 0}
                          </div>
                        </div>
                        <div className="rounded bg-amber-50 border border-amber-200 py-1 px-1">
                          <div className="text-[9px] font-semibold text-amber-800 uppercase">Motos</div>
                          <div className="text-xs font-bold font-mono text-amber-950">
                            {u.motosActivas ?? 0}
                          </div>
                        </div>
                        <div className="rounded bg-rose-50 border border-rose-200 py-1 px-1">
                          <div className="text-[9px] font-semibold text-rose-800 uppercase">Ambul.</div>
                          <div className="text-xs font-bold font-mono text-rose-950">
                            {u.ambulanciasActivas ?? 0}
                          </div>
                        </div>
                      </div>

                      {/* Detainees in Custody (Police / Military units) */}
                      {hasCustody && (
                        <div
                          className={`rounded px-2 py-1.5 border text-[11px] flex items-center justify-between gap-2 ${
                            detCap > 0 && detPct >= 85
                              ? 'bg-red-50 border-red-300 text-red-900'
                              : 'bg-orange-50 border-orange-200 text-orange-950'
                          }`}
                        >
                          <span className="font-semibold">Detenidos en Resguardo:</span>
                          <span className="font-mono font-bold">
                            {detActual}
                            {detCap > 0 ? ` / ${detCap} cap. (${detPct}%)` : ' registrados'}
                          </span>
                        </div>
                      )}

                      {u.notas && <div className="text-[11px] text-slate-600">{u.notas}</div>}
                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine({
                          ...u,
                          organismoOrigen: u.organismoOrigen || osc.id,
                          creadoPor: u.creadoPor || commanderDisplay,
                        })}
                      </div>
                      <div className="pt-1.5 flex items-center gap-1.5 flex-wrap">
                        {u.telefono && (
                          <a
                            href={`tel:${sanitizePhoneForTel(u.telefono)}`}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-700 !text-white no-underline font-semibold rounded hover:bg-emerald-800"
                          >
                            <Phone className="w-3 h-3" />
                            Enlace
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            startRouteTo(
                              {
                                label: `${u.codigo} — ${u.nombre}`,
                                address: `${u.sector}, ${u.municipio}`,
                                lat: u.lat,
                                lng: u.lng,
                              },
                              u.modalidad === 'lacustre'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 text-white font-semibold rounded hover:bg-slate-700 cursor-pointer"
                        >
                          <RouteIcon className="w-3 h-3" />
                          Ruta
                        </button>
                        {canManageMapEntities && onDeployCommissionAtUnit && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onDeployCommissionAtUnit(u);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-sky-700 text-white font-semibold rounded hover:bg-sky-800 cursor-pointer"
                          >
                            <Navigation className="w-3 h-3" />
                            Desplegar Aquí
                          </button>
                        )}
                        {canEditThisUnit && onEditZoneUnit && (
                          <button
                            type="button"
                            onClick={() => {
                              const latest =
                                zoneUnits.find((z) => z.id === u.id) ?? u;
                              setActivePopup(null);
                              onEditZoneUnit(latest);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Relevo / Editar
                          </button>
                        )}
                        {canOperate &&
                          onStartRelocateZoneUnit &&
                          (canEditZoneUnitRecord
                            ? canEditZoneUnitRecord(u)
                            : canManageMapEntities &&
                              (isCommandAdmin ||
                                canModerateIntelligence ||
                                u.ownerId === currentUserUid)) && (
                            <button
                              type="button"
                              onClick={() => {
                                const latest =
                                  zoneUnits.find((z) => z.id === u.id) ?? u;
                                setActivePopup(null);
                                onStartRelocateZoneUnit(latest);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                            >
                              <Crosshair className="w-3 h-3" />
                              Reubicar
                            </button>
                          )}
                        {!isRestrictedOperator &&
                          onDeleteZoneUnit &&
                          !u.id.startsWith('cz23_ref_') &&
                          !u.id.startsWith('ssc_falcon_ref_') &&
                          u.nivel !== 'comando_zona' &&
                          (canDeleteZoneUnitRecord
                            ? canDeleteZoneUnitRecord(u)
                            : canConfigureStructure ||
                              (canModerateIntelligence && u.ownerId === currentUserUid)) && (
                            <button
                              type="button"
                              onClick={() => {
                                const latest =
                                  zoneUnits.find((z) => z.id === u.id) ?? u;
                                setActivePopup(null);
                                onDeleteZoneUnit(latest);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-red-700 text-white font-semibold rounded hover:bg-red-800 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Eliminar
                            </button>
                          )}
                      </div>
                    </>
                  );
                })()}

                {activePopup.kind === 'live_user' && (
                  <>
                    <div className="font-bold text-sm text-cyan-950">
                      {activePopup.item.displayName}
                      {activePopup.item.uid === currentUserUid ? ' (Tú)' : ''}
                    </div>
                    <div className="text-cyan-800 font-semibold">
                      En Comisión ·{' '}
                      {activePopup.item.commissionCodigo || 'Patrullaje Independiente'}
                    </div>
                    <div className="font-mono text-[11px] text-slate-700">
                      {formatCoords(activePopup.item.lat, activePopup.item.lng)}
                    </div>
                    <div className="text-slate-600 text-[11px]">
                      Precisión: ±{Math.round(activePopup.item.accuracyMeters)} m · Velocidad:{' '}
                      {Math.round(activePopup.item.speedKmh)} km/h
                    </div>
                    {canOperate && (
                      <div className="pt-1.5 flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            const coords = {
                              lat: activePopup.item.lat,
                              lng: activePopup.item.lng,
                            };
                            setActivePopup(null);
                            onMapClickForPatrol(coords);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-teal-700 text-white font-semibold rounded hover:bg-teal-800 cursor-pointer"
                        >
                          <ClipboardCheck className="w-3 h-3" />
                          Patrullaje Aquí
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const coords = {
                              lat: activePopup.item.lat,
                              lng: activePopup.item.lng,
                            };
                            setActivePopup(null);
                            onMapClickForIncident(coords);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                        >
                          <Flame className="w-3 h-3" />
                          Novedad Aquí
                        </button>
                      </div>
                    )}
                  </>
                )}

                {activePopup.kind === 'cuadrante' && (() => {
                  const q =
                    cuadrantes.find((item) => item.codigo === activePopup.item.codigo) ??
                    activePopup.item;
                  const shortCode = getCuadranteShortCode(q);
                  const responsibleUnit = findResponsibleUnitForCuadrante(q, zoneUnits);
                  const patrolsCount = patrolPoints.filter((p) => p.cuadrantePaz === q.codigo).length;
                  const assignedComms = commissions.filter(
                    (c) => c.cuadrantePaz === q.codigo && c.estado !== 'finalizada'
                  );
                  const incidentsCount = incidents.filter((i) => i.cuadrantePaz === q.codigo).length;
                  return (
                    <>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-teal-800 text-white font-mono text-[10px] font-bold">
                          {shortCode}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-teal-200 font-mono text-[10px] font-semibold">
                          {q.codigo}
                        </span>
                        <span className="text-[11px] font-semibold text-teal-800">
                          {CUADRANTE_TYPE_LABELS[q.tipo]} · {q.municipio}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-950">{q.nombre}</div>
                      <div className="text-slate-700 leading-snug text-[11px]">
                        <span className="font-semibold">Sectores cubiertos:</span> {q.sectores}
                      </div>

                      {/* Responsible Organism, Base CCP & Commander */}
                      <div className="rounded-md bg-slate-900 text-white p-2 space-y-1 border border-teal-500/45">
                        <div className="text-[9px] uppercase tracking-wider font-bold text-teal-300">
                          Organismo y Mando Responsable
                        </div>
                        <div className="text-[11px] font-semibold text-white">
                          {q.organismo} · Radio {q.radioKm} km
                        </div>
                        {responsibleUnit && (
                          <div className="text-[11px] text-amber-200 leading-snug">
                            <span className="font-mono font-bold text-amber-300">
                              {responsibleUnit.codigo}
                            </span>{' '}
                            ({responsibleUnit.nombre}) ·{' '}
                            <span className="font-semibold text-white">
                              Cmdte: {formatUnitCommander(responsibleUnit)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-700/80 text-[11px]">
                          <span className="text-slate-300">Tel. Oficial Cuadrante:</span>
                          <a
                            href={`tel:${sanitizePhoneForTel(q.telefonoVen911)}`}
                            className="inline-flex items-center gap-1 font-mono font-bold !text-emerald-300 hover:!text-emerald-200 no-underline"
                          >
                            <Phone className="w-3 h-3" />
                            {q.telefonoVen911}
                          </a>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] font-semibold pt-0.5">
                        <span className="text-teal-700">
                          {patrolsCount} {isRestrictedOperator ? 'mis patrullajes' : 'patrullajes'}
                        </span>
                        {!isRestrictedOperator && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-700">{assignedComms.length} comisiones</span>
                          </>
                        )}
                        {canSeeSituationalIncidents && (
                          <>
                            <span>·</span>
                            <span className="text-amber-700">{incidentsCount} novedades</span>
                          </>
                        )}
                      </div>
                      <div className="pt-1.5 flex items-center gap-1.5 flex-wrap">
                        {canOperate && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onMapClickForPatrol({ lat: q.lat, lng: q.lng }, q);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-teal-700 text-white font-semibold rounded hover:bg-teal-800 cursor-pointer"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              Patrullar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onMapClickForIncident(
                                  { lat: q.lat, lng: q.lng },
                                  q.tipo === 'vial' ? 'accidente_colision' : undefined,
                                  q
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-sky-700 text-white font-semibold rounded hover:bg-sky-800 cursor-pointer"
                            >
                              <Car className="w-3 h-3" />
                              {q.tipo === 'vial' ? 'Accidente Vial' : 'Novedad'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onMapClickForIncident(
                                  { lat: q.lat, lng: q.lng },
                                  'cierre_via_servicios',
                                  q
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-fuchsia-700 text-white font-semibold rounded hover:bg-fuchsia-800 cursor-pointer"
                            >
                              <Megaphone className="w-3 h-3" />
                              Protesta / Cierre
                            </button>
                          </>
                        )}
                        <a
                          href={`tel:${sanitizePhoneForTel(q.telefonoVen911)}`}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-700 !text-white no-underline font-semibold rounded hover:bg-emerald-800"
                        >
                          <Phone className="w-3 h-3" />
                          Tel. Cuadrante
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            startRouteTo(
                              {
                                label: `${q.codigo} — ${q.municipio}`,
                                address: q.sectores,
                                lat: q.lat,
                                lng: q.lng,
                              },
                              q.modalidad === 'lacustre'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 text-white font-semibold rounded hover:bg-slate-700 cursor-pointer"
                        >
                          <RouteIcon className="w-3 h-3" />
                          Ruta
                        </button>
                        {!isRestrictedOperator &&
                          (isCommandAdmin || canModerateIntelligence) &&
                          onStartRelocateCuadrante && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onStartRelocateCuadrante(q);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                            >
                              <Crosshair className="w-3 h-3" />
                              Reubicar
                            </button>
                          )}
                        {!isRestrictedOperator &&
                          (isCommandAdmin || canModerateIntelligence) &&
                          onEditCuadrante && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onEditCuadrante(q);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Editar
                            </button>
                          )}
                      </div>
                    </>
                  );
                })()}

                {activePopup.kind === 'patrol' && (() => {
                  const pt =
                    patrolPoints.find((item) => item.id === activePopup.item.id) ??
                    activePopup.item;
                  const isDronePt = pt.modalidad === 'aereo_dron';
                  const hasMediaAttachments =
                    (pt.mediaCount ?? 0) > 0 || Boolean(pt.hasVideo) || Boolean(pt.fotoDataUrl);
                  const canEditThisPatrol = canEditPatrolRecord
                    ? canEditPatrolRecord(pt)
                    : isCommandAdmin ||
                      canModerateIntelligence ||
                      (canOperate && pt.ownerId === currentUserUid);
                  return (
                    <>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isDronePt
                              ? 'bg-violet-700 text-white'
                              : 'bg-teal-700 text-white'
                          }`}
                        >
                          {isDronePt ? (
                            <DroneIcon className="w-3 h-3" />
                          ) : (
                            <ClipboardCheck className="w-3 h-3" />
                          )}
                          {OPERATION_MODE_LABELS[pt.modalidad]}
                        </span>
                        {pt.hasVideo && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-fuchsia-700 text-white">
                            <Video className="w-2.5 h-2.5" />
                            Video
                          </span>
                        )}
                      </div>
                      <div className={`font-bold text-sm ${isDronePt ? 'text-violet-950' : 'text-teal-950'}`}>
                        {pt.titulo}
                      </div>
                      <div className={`${isDronePt ? 'text-violet-800' : 'text-teal-800'} font-semibold`}>
                        {PATROL_CONDITION_LABELS[pt.condicionSector]}
                        {pt.cuadrantePaz ? ` · ${pt.cuadrantePaz}` : ''}
                      </div>
                      {isDronePt && (pt.dronModelo || pt.dronAltitudM || pt.dronDuracionMin) && (
                        <div className="rounded bg-violet-50 border border-violet-200 px-2 py-1 text-[11px] text-violet-950 space-y-0.5">
                          {pt.dronModelo && (
                            <div className="font-semibold">
                              VANT: {pt.dronModelo}
                              {pt.dronSerial ? ` (${pt.dronSerial})` : ''}
                            </div>
                          )}
                          <div className="font-mono text-[10px] text-violet-800">
                            {pt.dronAltitudM ? `Alt: ${pt.dronAltitudM} m` : ''}
                            {pt.dronAltitudM && pt.dronDuracionMin ? ' · ' : ''}
                            {pt.dronDuracionMin ? `Vuelo: ${pt.dronDuracionMin} min` : ''}
                            {pt.dronRadioCoberturaM ? ` · Barrido: ${pt.dronRadioCoberturaM} m` : ''}
                          </div>
                        </div>
                      )}
                      <div className="text-slate-700">{pt.caracteristicasVistas}</div>
                      <div className="text-[11px] text-slate-600">
                        Flujo: {TRAFFIC_FLOW_LABELS[pt.flujoVehicular]} · Luz:{' '}
                        {LIGHTING_CONDITION_LABELS[pt.iluminacion]}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {pt.sector} · {pt.municipio} · {pt.patrulladoPor}
                      </div>
                      <div className="font-mono text-[10px] text-slate-600">
                        {formatCoords(pt.lat, pt.lng)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine({
                          ...pt,
                          creadoPor: pt.creadoPor || pt.patrulladoPor,
                        })}
                      </div>
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        {hasMediaAttachments && onOpenPatrolMedia && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onOpenPatrolMedia(pt);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-violet-700 text-white font-semibold rounded hover:bg-violet-800 cursor-pointer"
                          >
                            {pt.hasVideo ? (
                              <Video className="w-3 h-3" />
                            ) : (
                              <Camera className="w-3 h-3" />
                            )}
                            {pt.hasVideo
                              ? `Ver Video / Fotos${(pt.mediaCount ?? 0) > 0 ? ` (${pt.mediaCount})` : ''}`
                              : `Ver Galería${(pt.mediaCount ?? 0) > 1 ? ` (${pt.mediaCount})` : ''}`}
                          </button>
                        )}
                        {canEditThisPatrol && onStartRelocatePatrolPoint && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onStartRelocatePatrolPoint(pt);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            Reubicar
                          </button>
                        )}
                        {canEditThisPatrol && onEditPatrolPoint && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onEditPatrolPoint(pt);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-teal-700 text-white font-semibold rounded hover:bg-teal-800 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Editar
                          </button>
                        )}
                      </div>
                      {pt.fotoDataUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenPatrolMedia && ((pt.mediaCount ?? 0) > 0 || pt.hasVideo)) {
                              setActivePopup(null);
                              onOpenPatrolMedia(pt);
                            } else {
                              setLightboxPhoto({
                                src: pt.fotoDataUrl,
                                title: `${isDronePt ? 'Vuelo Dron' : 'Punto Patrullado'}: ${pt.titulo}`,
                                coords: pt.fotoCoordenadas || formatCoords(pt.lat, pt.lng),
                              });
                            }
                          }}
                          className="block w-full pt-1 cursor-pointer group text-left"
                        >
                          <div className="relative">
                            <img
                              src={pt.fotoDataUrl}
                              alt={pt.titulo}
                              className="w-full h-32 object-cover rounded border border-slate-300 group-hover:opacity-90"
                            />
                            {pt.hasVideo && (
                              <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-700/95 text-white text-[10px] font-bold shadow">
                                <Video className="w-3 h-3" />
                                Video adjunto
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-teal-700 font-semibold">
                            {pt.hasVideo || (pt.mediaCount ?? 0) > 1
                              ? 'Toca para reproducir video y ver galería completa'
                              : 'Toca para ampliar fotografía georreferenciada'}
                          </span>
                        </button>
                      )}
                    </>
                  );
                })()}

                {activePopup.kind === 'prevention' && (() => {
                  const act =
                    preventionActivities.find((item) => item.id === activePopup.item.id) ??
                    activePopup.item;
                  return (
                    <div className="min-w-[230px] max-w-[280px] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-lime-100 text-lime-900 border border-lime-300 text-[10px] font-bold uppercase">
                          <ShieldCheck className="w-3 h-3 text-lime-700" />
                          Prevención
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {act.fechaActividad}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-950 leading-snug">
                        {PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad]}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        <strong>Municipio:</strong> {act.municipio}
                        {act.cuadrantePaz ? ` · ${act.cuadrantePaz}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        <strong>Organismo(s):</strong> {(act.organismos || []).join(', ')}
                      </div>
                      <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-md p-1.5 text-[10px] text-slate-800">
                        <div>
                          <strong>Efectivos:</strong> {act.efectivos}
                        </div>
                        <div>
                          <strong>Und / Motos:</strong> {act.unidades} / {act.motos}
                        </div>
                        <div>
                          <strong>Abordados:</strong> {act.personasAbordadas}
                        </div>
                        <div>
                          <strong>Duración:</strong> {act.duracionHoras} h
                        </div>
                      </div>
                      {act.observacion && (
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {act.observacion}
                        </p>
                      )}
                      <div className="text-[10px] text-slate-500">
                        Registrado por: {act.registradoPor} · {act.lat.toFixed(4)}, {act.lng.toFixed(4)}
                      </div>
                      {canManagePrevention && (
                        <div className="pt-1 border-t border-slate-200 flex items-center gap-1.5">
                          {onEditPreventionActivity && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onEditPreventionActivity(act);
                              }}
                              className="flex-1 py-1 px-2 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Editar
                            </button>
                          )}
                          {onDeletePreventionActivity && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onDeletePreventionActivity(act);
                              }}
                              className="py-1 px-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {activePopup.kind === 'incident' && (() => {
                  const inc =
                    incidents.find((item) => item.id === activePopup.item.id) ?? activePopup.item;
                  const isTraffic = isTrafficIncidentType(inc.tipo);
                  const isViolent = isViolentIncidentType(inc.tipo);
                  const isEnv = isEnvironmentalIncidentType(inc.tipo);
                  const isPublicOrder = isPublicOrderIncidentType(inc.tipo);
                  const qObj = getCuadranteByCode(inc.cuadrantePaz, cuadrantes);
                  const canEditThisIncident = canEditIncidentRecord
                    ? canEditIncidentRecord(inc)
                    : isCommandAdmin ||
                      (canOperate &&
                        inc.estado !== 'cerrada' &&
                        (canModerateIntelligence || inc.ownerId === currentUserUid));
                  return (
                    <>
                      <div className="font-bold text-sm text-slate-950">{inc.titulo}</div>
                      <div
                        className={`font-semibold ${
                          isPublicOrder
                            ? 'text-fuchsia-800'
                            : isTraffic
                              ? 'text-sky-700'
                              : isViolent
                                ? 'text-rose-800'
                                : isEnv
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                        }`}
                      >
                        {INCIDENT_TYPE_LABELS[inc.tipo]} · Severidad{' '}
                        {INCIDENT_SEVERITY_LABELS[inc.severidad]}
                      </div>
                      {(inc.pasoHabilitado || inc.servicioPublico || inc.personasConcentradas) ? (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold bg-fuchsia-50 border border-fuchsia-200 rounded px-2 py-1">
                          {inc.pasoHabilitado && (
                            <span
                              className={
                                inc.pasoHabilitado === 'cerrado_total'
                                  ? 'text-red-700'
                                  : inc.pasoHabilitado === 'via_libre'
                                    ? 'text-emerald-700'
                                    : 'text-fuchsia-800'
                              }
                            >
                              {ROAD_ACCESS_STATUS_LABELS[inc.pasoHabilitado]}
                            </span>
                          )}
                          {inc.servicioPublico && (
                            <span className="text-slate-800">· {inc.servicioPublico}</span>
                          )}
                          {typeof inc.personasConcentradas === 'number' &&
                            inc.personasConcentradas > 0 && (
                              <span className="text-amber-800">
                                · ~{inc.personasConcentradas} pers.
                              </span>
                            )}
                        </div>
                      ) : null}
                      {(inc.fallecidos || inc.lesionados || inc.vehiculosInvolucrados) ? (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold bg-slate-100 border border-slate-200 rounded px-2 py-1">
                          {typeof inc.fallecidos === 'number' && inc.fallecidos > 0 && (
                            <span className="text-red-700">Fallecidos: {inc.fallecidos}</span>
                          )}
                          {typeof inc.lesionados === 'number' && inc.lesionados > 0 && (
                            <span className="text-amber-700">Lesionados: {inc.lesionados}</span>
                          )}
                          {typeof inc.vehiculosInvolucrados === 'number' &&
                            inc.vehiculosInvolucrados > 0 && (
                              <span className="text-sky-800">
                                Vehículos: {inc.vehiculosInvolucrados}
                              </span>
                            )}
                        </div>
                      ) : null}
                      {(inc.drogaTipo || (inc.drogaPeso ?? 0) > 0) && (
                        <div className="text-[11px] bg-emerald-50 border border-emerald-200 rounded px-2 py-1 text-emerald-900">
                          <span className="font-bold">Droga:</span> {inc.drogaTipo || 'Sustancia'}
                          {inc.drogaPresentacion ? ` · ${inc.drogaPresentacion}` : ''}
                          {typeof inc.drogaPeso === 'number' && inc.drogaPeso > 0
                            ? ` · ${inc.drogaPeso} ${inc.drogaUnidad || 'g'}`
                            : ''}
                          {typeof inc.drogaCantidad === 'number' && inc.drogaCantidad > 0
                            ? ` (${inc.drogaCantidad} unid.)`
                            : ''}
                        </div>
                      )}
                      {(inc.armaTipo || inc.armaMarca || inc.armaCalibre || typeof inc.armaConMunicion === 'boolean') && (
                        <div className="text-[11px] bg-orange-50 border border-orange-200 rounded px-2 py-1 text-orange-950">
                          <span className="font-bold">Arma:</span>{' '}
                          {[inc.armaTipo, inc.armaMarca, inc.armaCalibre]
                            .filter(Boolean)
                            .join(' ')}
                          {inc.armaSerial ? ` · Ser: ${inc.armaSerial}` : ''}
                          {typeof inc.armaConMunicion === 'boolean'
                            ? inc.armaConMunicion
                              ? ` · Con munición (${inc.armaCantidadMunicion ?? 0} cart.)`
                              : ' · Sin munición'
                            : ''}
                        </div>
                      )}
                      {(inc.solicitadoNombre || inc.solicitadoTribunal || inc.solicitadoCausa) && (
                        <div className="text-[11px] bg-indigo-50 border border-indigo-200 rounded px-2 py-1 text-indigo-950 space-y-0.5">
                          {(inc.solicitadoNombre || inc.solicitadoCedula) && (
                            <div>
                              <span className="font-bold">Solicitado:</span>{' '}
                              {inc.solicitadoNombre || 'N/D'}
                              {inc.solicitadoCedula ? ` (${inc.solicitadoCedula})` : ''}
                            </div>
                          )}
                          {inc.solicitadoTribunal && (
                            <div>
                              <span className="font-bold">Tribunal:</span> {inc.solicitadoTribunal}
                            </div>
                          )}
                          {inc.solicitadoCausa && (
                            <div>
                              <span className="font-bold">Causa:</span> {inc.solicitadoCausa}
                            </div>
                          )}
                        </div>
                      )}
                      {inc.vehiculoDetalle && (
                        <div className="text-[11px] text-slate-700">
                          <span className="font-semibold">Vehículo:</span> {inc.vehiculoDetalle}
                        </div>
                      )}
                      {inc.bienesAfectados && (
                        <div className="text-[11px] text-slate-700">
                          <span className="font-semibold">Bienes / Incaut.:</span>{' '}
                          {inc.bienesAfectados}
                        </div>
                      )}
                      {typeof inc.detenidosCount === 'number' && inc.detenidosCount > 0 && (
                        <div className="text-[11px] font-bold text-amber-800">
                          Aprehendidos: {inc.detenidosCount}
                        </div>
                      )}
                      {inc.viaAfectada && (
                        <div className="text-[11px] text-slate-700">
                          <span className="font-semibold">Vía:</span> {inc.viaAfectada}
                        </div>
                      )}
                      {inc.causaProbable && (
                        <div className="text-[11px] text-slate-700">
                          <span className="font-semibold">
                            {isPublicOrder
                              ? 'Exigencia / Motivo:'
                              : isTraffic
                                ? 'Causa probable:'
                                : isViolent
                                  ? 'Móvil / Medio:'
                                  : 'Modalidad:'}
                          </span>{' '}
                          {inc.causaProbable}
                        </div>
                      )}
                      {inc.placasInvolucradas && (
                        <div className="text-[11px] font-mono text-slate-700">
                          <span className="font-sans font-semibold">Placas/Ref.:</span>{' '}
                          {inc.placasInvolucradas}
                        </div>
                      )}
                      <div className="text-slate-700">{inc.descripcion}</div>
                      <div className="text-slate-500">
                        {inc.sector} · {inc.municipio}
                        {inc.parroquia ? ` · Pq. ${inc.parroquia}` : ''}
                        {qObj ? ` · ${qObj.codigo}` : ''}
                      </div>
                      <div className="font-mono text-[10px] text-slate-600">
                        {formatCoords(inc.lat, inc.lng)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine(inc)}
                      </div>
                      {canEditThisIncident && (onEditIncident || onStartRelocateIncident) && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5">
                          {onEditIncident && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onEditIncident(inc);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Editar
                            </button>
                          )}
                          {onStartRelocateIncident && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePopup(null);
                                onStartRelocateIncident(inc);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                            >
                              <Crosshair className="w-3 h-3" />
                              Reubicar
                            </button>
                          )}
                        </div>
                      )}
                      {isPublicOrder && onOpenPublicOrderReport && (
                        <button
                          type="button"
                          onClick={() => onOpenPublicOrderReport(inc)}
                          className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold bg-[#1D74B8] hover:bg-[#2388D6] text-white rounded cursor-pointer transition-colors"
                        >
                          <Send className="w-3 h-3" />
                          Reporte Oficial Telegram ({inc.estado === 'cerrada' ? '*FINALIZO*' : '*EN PROCESO*'})
                        </button>
                      )}
                      {inc.fotoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src: inc.fotoDataUrl || '',
                              title: `Novedad: ${inc.titulo}`,
                              coords:
                                inc.fotoCoordenadas || formatCoords(inc.lat, inc.lng),
                            })
                          }
                          className="block w-full pt-1 cursor-pointer group"
                        >
                          <img
                            src={inc.fotoDataUrl}
                            alt={inc.titulo}
                            className="w-full h-32 object-cover rounded border border-slate-300 group-hover:opacity-90"
                          />
                          <span className="text-[10px] text-amber-800 font-semibold">
                            Toca para ampliar fotografía con coordenadas
                          </span>
                        </button>
                      )}
                    </>
                  );
                })()}

                {activePopup.kind === 'gang' && (
                  <>
                    <div className="font-bold text-sm text-red-900">
                      {activePopup.item.nombre}
                    </div>
                    <div className="text-amber-800 font-semibold">
                      Nivel {activePopup.item.nivelAmenaza.toUpperCase()} · Radio{' '}
                      {activePopup.item.radioKm} km
                    </div>
                    <div className="text-slate-700">
                      <span className="font-semibold">Delitos:</span>{' '}
                      {activePopup.item.delitos.join(', ')}
                    </div>
                    <div className="text-slate-800 pt-1 border-t border-slate-200">
                      <span className="font-semibold">Recomendación:</span>{' '}
                      {activePopup.item.recomendacionTactica}
                    </div>
                    {(onEditGangZone || onStartRelocateGangZone) &&
                      canManageMapEntities &&
                      (isCommandAdmin ||
                        canModerateIntelligence ||
                        activePopup.item.ownerId === currentUserUid) && (
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        {onStartRelocateGangZone && (
                          <button
                            type="button"
                            onClick={() => {
                              const latest =
                                gangZones.find((g) => g.id === activePopup.item.id) ??
                                activePopup.item;
                              setActivePopup(null);
                              onStartRelocateGangZone(latest);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            Reubicar
                          </button>
                        )}
                        {onEditGangZone && (
                          <button
                            type="button"
                            onClick={() => {
                              const latest =
                                gangZones.find((g) => g.id === activePopup.item.id) ??
                                activePopup.item;
                              setActivePopup(null);
                              onEditGangZone(latest);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Editar Banda
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activePopup.kind === 'friendly' && (() => {
                  const forceItem =
                    friendlyForces.find((f) => f.id === activePopup.item.id) ?? activePopup.item;
                  const style = AGENCY_STYLES[forceItem.organismo];
                  return (
                    <>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${style.popupAccent}`}
                        >
                          {AGENCY_SHORT_LABELS[forceItem.organismo]}
                        </span>
                        <span className="text-[11px] text-slate-600 font-medium">
                          {forceItem.sector}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-950">
                        {forceItem.nombre}
                      </div>
                      <div className="text-slate-700">{forceItem.capacidad}</div>
                      <div className="font-mono text-[11px] text-slate-600">
                        Radio: {forceItem.frecuenciaRadio || 'N/A'}
                      </div>
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        <a
                          href={`tel:${sanitizePhoneForTel(forceItem.telefono)}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 font-semibold rounded !text-white no-underline ${style.callButton}`}
                        >
                          <Phone className="w-3 h-3" />
                          Llamar {forceItem.telefono}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            startRouteTo({
                              label: forceItem.nombre,
                              address: forceItem.sector,
                              lat: forceItem.lat,
                              lng: forceItem.lng,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 text-white font-semibold rounded hover:bg-slate-700 cursor-pointer"
                        >
                          <RouteIcon className="w-3 h-3" />
                          Ruta
                        </button>
                        {onStartRelocateFriendlyForce &&
                          canManageMapEntities &&
                          (isCommandAdmin ||
                            canModerateIntelligence ||
                            forceItem.ownerId === currentUserUid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onStartRelocateFriendlyForce(forceItem);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            Reubicar
                          </button>
                        )}
                        {onEditFriendlyForce &&
                          canManageMapEntities &&
                          (isCommandAdmin ||
                            canModerateIntelligence ||
                            forceItem.ownerId === currentUserUid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onEditFriendlyForce(forceItem);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-700 text-white font-semibold rounded hover:bg-sky-800 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Editar
                          </button>
                        )}
                      </div>
                    </>
                  );
                })()}

                {activePopup.kind === 'municipality' && (() => {
                  const muni = activePopup.item;
                  const destMeta = getDestacamentoMeta(muni.destacamento);
                  const muniNameLower = muni.nombre.toLowerCase();
                  const muniUnits = zoneUnits.filter((u) =>
                    u.municipio.toLowerCase().includes(muniNameLower)
                  );
                  const muniIncidents = incidents.filter((i) =>
                    i.municipio.toLowerCase().includes(muniNameLower)
                  );
                  const muniComms = commissions.filter(
                    (c) =>
                      c.estado !== 'finalizada' &&
                      (c.sector.toLowerCase().includes(muniNameLower) ||
                        c.destacamento === muni.destacamento)
                  );
                  return (
                    <>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="inline-block w-3 h-3 rounded-sm border shrink-0"
                          style={{
                            backgroundColor: `${muni.fillColor}55`,
                            borderColor: muni.strokeColor,
                          }}
                        />
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                          Estado Falcón · Municipio
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-950">
                        Municipio {muni.nombre}
                      </div>
                      <div className="text-slate-700">
                        <span className="font-semibold">Capital:</span> {muni.capital}
                      </div>
                      <div className="text-slate-700">
                        <span className="font-semibold">Eje Polifalcón:</span>{' '}
                        <span className="font-bold">{destMeta.shortLabel}</span> ({destMeta.nombreCompleto})
                      </div>
                      <div
                        className={`grid gap-1.5 pt-1 text-center ${
                          !isRestrictedOperator
                            ? 'grid-cols-3'
                            : canSeeSituationalIncidents
                              ? 'grid-cols-2'
                              : 'grid-cols-1'
                        }`}
                      >
                        <div className="bg-slate-100 rounded px-1.5 py-1">
                          <div className="font-mono font-bold text-slate-900">
                            {muniUnits.length}
                          </div>
                          <div className="text-[9px] text-slate-600">Unid. Pol.</div>
                        </div>
                        {!isRestrictedOperator && (
                          <div className="bg-slate-100 rounded px-1.5 py-1">
                            <div className="font-mono font-bold text-emerald-700">
                              {muniComms.length}
                            </div>
                            <div className="text-[9px] text-slate-600">Comis. Reg.</div>
                          </div>
                        )}
                        {canSeeSituationalIncidents && (
                          <div className="bg-slate-100 rounded px-1.5 py-1">
                            <div className="font-mono font-bold text-amber-700">
                              {muniIncidents.length}
                            </div>
                            <div className="text-[9px] text-slate-600">Novedades</div>
                          </div>
                        )}
                      </div>
                      {!isRestrictedOperator && activeOvsReport && (() => {
                        const ovsRow = ovsByMuniId.get(muni.id);
                        if (!ovsRow) return null;
                        return (
                          <div className="mt-1.5 rounded border border-rose-200 bg-rose-50/90 px-2 py-1.5 text-[10px] text-slate-800 space-y-1">
                            <div className="flex items-center justify-between gap-2 font-bold text-rose-900">
                              <span>OVS {activeOvsReport.weekLabel}</span>
                              <span className="font-mono">{ovsRow.total} casos</span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                              <span>Homicidio: <strong className="font-mono">{ovsRow.homicidio}</strong></span>
                              <span>Lesiones: <strong className="font-mono">{ovsRow.lesionesPersonales}</strong></span>
                              <span>Hurto: <strong className="font-mono">{ovsRow.hurto}</strong></span>
                              <span>H. Vehículo: <strong className="font-mono">{ovsRow.hurtoVehiculo}</strong></span>
                              <span>V. Física: <strong className="font-mono">{ovsRow.violenciaFisica}</strong></span>
                              <span>D. Informát.: <strong className="font-mono">{ovsRow.delitosInformaticos}</strong></span>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="pt-1.5 flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSectorJumpTarget({
                              lat: muni.center.lat,
                              lng: muni.center.lng,
                              zoom: 12,
                              seq: Date.now(),
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white font-semibold rounded hover:bg-indigo-800 cursor-pointer"
                        >
                          <Crosshair className="w-3 h-3" />
                          Enfocar Municipio
                        </button>
                        {canManageMapEntities && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              setRelocatingMuni(muni);
                              onMapModeChange('relocate_municipality');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-fuchsia-700 text-white font-semibold rounded hover:bg-fuchsia-800 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            Reubicar Etiqueta
                          </button>
                        )}
                        {canManageMapEntities && muniLabelCoords[muni.id] && (
                          <button
                            type="button"
                            onClick={() => {
                              handleSaveMuniLabelCoords(muni.id, null);
                              setActivePopup(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                          >
                            Restaurar Posición
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActivePopup(null);
                            onToggleLayer('boundaries');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-slate-200 text-slate-800 font-semibold rounded hover:bg-slate-300 cursor-pointer"
                        >
                          Ocultar Límites
                        </button>
                      </div>
                    </>
                  );
                })()}

                {activePopup.kind === 'pac' && (() => {
                  const pac = activePopup.item;
                  const impacted = planCandadoHighlightSets.pacIds.has(pac.id);
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-sky-300 font-mono text-[10px] font-bold">
                          {pac.codigo}
                        </span>
                        <span className="text-[10px] font-bold text-slate-700">
                          {PAC_TYPE_LABELS[pac.tipo]}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-950 leading-snug">
                        {pac.nombre}
                      </div>
                      {impacted && (
                        <div className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                          EN ALERTA DE CIERRE — PLAN CANDADO
                        </div>
                      )}
                      <div className="text-[11px] text-slate-700 space-y-0.5">
                        <div>
                          <strong>Eje Vial:</strong> {ROAD_CORRIDOR_LABELS[pac.corredor]}
                        </div>
                        <div>
                          <strong>Tramo:</strong> {pac.sectorKm} (Mcpo. {pac.municipio})
                        </div>
                        <div>
                          <strong>Organismos:</strong> {pac.organismos.join(' / ')}
                        </div>
                        <div>
                          <strong>Fuerza:</strong> {pac.pieDeFuerza} ef. · {pac.unidadesAsignadas}{' '}
                          unid.
                        </div>
                        {pac.comandantePunto && (
                          <div>
                            <strong>Cmdte:</strong> {pac.comandantePunto}
                          </div>
                        )}
                        {pac.observacionVia && (
                          <div className="text-slate-600 italic">{pac.observacionVia}</div>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold">
                        Estatus Vial:{' '}
                        <span
                          className={
                            pac.estatusVia === 'cerrado'
                              ? 'text-rose-700'
                              : pac.estatusVia === 'restringido'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }
                        >
                          {ROAD_TRAFFIC_STATUS_LABELS[pac.estatusVia]}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine({
                          ...pac,
                          creadoPor: pac.creadoPor || pac.comandantePunto,
                        })}
                      </div>
                      {(canQuickPacStatusRecord ? canQuickPacStatusRecord(pac) : canOperate) &&
                        onQuickPacRoadStatus && (
                        <div className="grid grid-cols-3 gap-1 pt-1">
                          {(['fluido', 'restringido', 'cerrado'] as RoadTrafficStatus[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  void onQuickPacRoadStatus(pac, st);
                                  setActivePopup({ kind: 'pac', item: { ...pac, estatusVia: st } });
                                }}
                                className={`px-1.5 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                  pac.estatusVia === st
                                    ? st === 'cerrado'
                                      ? 'bg-rose-600 text-white border-rose-700'
                                      : st === 'restringido'
                                        ? 'bg-amber-500 text-slate-950 border-amber-600'
                                        : 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                                }`}
                              >
                                {ROAD_TRAFFIC_STATUS_SHORT_LABELS[st]}
                              </button>
                            )
                          )}
                        </div>
                      )}
                      {(canEditPacRecord ? canEditPacRecord(pac) : canOperate) &&
                        onEditPacCheckpoint && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onEditPacCheckpoint(pac);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 text-white text-[11px] font-semibold rounded hover:bg-slate-700 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Editar PAC
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}

                {activePopup.kind === 'plan_candado' && (() => {
                  const alert = activePopup.item;
                  return (
                    <>
                      <div className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wide">
                        PLAN CANDADO ACTIVO · {alert.codigoEvento}
                      </div>
                      <div className="font-bold text-sm text-slate-950">
                        {PLAN_CANDADO_EVENT_LABELS[alert.tipoEvento]}
                      </div>
                      <div className="text-[11px] text-slate-700 space-y-0.5">
                        <div>
                          <strong>Vehículo:</strong> {alert.vehiculoDescripcion}
                        </div>
                        {alert.placaSospechosa && (
                          <div>
                            <strong>Placa:</strong>{' '}
                            <span className="font-mono font-bold">{alert.placaSospechosa}</span>
                          </div>
                        )}
                        <div>
                          <strong>Última Ubicación:</strong> {alert.ultimaUbicacion} (
                          {alert.municipio})
                        </div>
                        <div>
                          <strong>Sentido:</strong> {alert.sentidoDesplazamiento}
                        </div>
                        <div>
                          <strong>Cierre Perimetral:</strong> Radio {alert.radioKm} km +{' '}
                          {ROAD_CORRIDOR_LABELS[alert.corredor]}
                        </div>
                        <div className="text-[10px] text-slate-500 pt-0.5">
                          {formatTraceabilityLine({
                            ...alert,
                            creadoPor: alert.creadoPor || alert.activadoPor,
                          })}
                        </div>
                      </div>
                      {onLiftPlanCandado &&
                        (canLiftPlanCandadoRecord ? canLiftPlanCandadoRecord(alert) : true) && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onLiftPlanCandado(alert);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 text-white text-[11px] font-bold rounded hover:bg-emerald-700 cursor-pointer"
                          >
                            <Unlock className="w-3 h-3" />
                            Desactivar / Levantar Plan Candado
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}

                {activePopup.kind === 'search_place' && (
                  <>
                    <div className="font-bold text-sm text-slate-950">
                      {activePopup.item.label}
                    </div>
                    {activePopup.item.address && (
                      <div className="text-slate-600">{activePopup.item.address}</div>
                    )}
                    <div className="font-mono text-[11px] text-slate-600">
                      {formatCoords(activePopup.item.lat, activePopup.item.lng)}
                    </div>
                    <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => startRouteTo(activePopup.item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white font-semibold rounded hover:bg-emerald-800 cursor-pointer"
                      >
                        <RouteIcon className="w-3 h-3" />
                        Trazar Ruta Aquí
                      </button>
                      {canOperate && (
                        <button
                          type="button"
                          onClick={() => {
                            const coords = {
                              lat: activePopup.item.lat,
                              lng: activePopup.item.lng,
                            };
                            setActivePopup(null);
                            onMapClickForIncident(coords);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-amber-600 text-white font-semibold rounded hover:bg-amber-700 cursor-pointer"
                        >
                          <Flame className="w-3 h-3" />
                          Novedad
                        </button>
                      )}
                    </div>
                  </>
                )}

                {activePopup.kind === 'osint' && (() => {
                  const osint = activePopup.item;
                  const safeUrl = isSafeExternalHttpUrl(osint.urlFuente);
                  const statusTone =
                    osint.verificacion === 'confirmado_osc'
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      : osint.verificacion === 'falso_descartado'
                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                        : 'bg-amber-100 text-amber-900 border-amber-300';
                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-900 text-cyan-50 font-bold text-[10px]">
                          <Radio className="w-3 h-3" />
                          OSINT · {osint.medioFuente}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded border font-bold text-[10px] ${statusTone}`}>
                          {OSINT_VERIFICATION_SHORT_LABELS[osint.verificacion]}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-950 leading-snug">
                        {osint.titular}
                      </div>
                      <div className="text-[11px] text-slate-700 leading-snug">
                        {osint.resumen}
                      </div>
                      <div className="text-[10px] text-slate-600 space-y-0.5">
                        <div>
                          <span className="font-semibold">Categoría:</span>{' '}
                          {OSINT_EVENT_CATEGORY_SHORT_LABELS[osint.categoria]}
                        </div>
                        <div>
                          <span className="font-semibold">Ubicación:</span> {osint.municipio} ·{' '}
                          {osint.sector}
                        </div>
                        {osint.autorCuenta && (
                          <div>
                            <span className="font-semibold">Cuenta / Medio:</span>{' '}
                            {osint.autorCuenta} · {osint.mencionesEstimadas} menciones
                          </div>
                        )}
                      </div>

                      <div className="text-[10px] text-slate-500">
                        {formatTraceabilityLine({
                          ...osint,
                          organismoOrigen: osint.organismoOrigen || osint.oscAsignado,
                        })}
                      </div>

                      {safeUrl && (
                        <a
                          href={osint.urlFuente.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-800 hover:text-cyan-950 underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Abrir publicación original
                        </a>
                      )}

                      {(canEscalateOsint ?? canOperate) &&
                        onEscalateOsintAlert &&
                        osint.verificacion !== 'falso_descartado' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePopup(null);
                            onEscalateOsintAlert(osint);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Escalar a Incidencia Oficial / Despachar OSC
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {(canVerifyOsintRecord ? canVerifyOsintRecord(osint) : canOperate) &&
                          onUpdateOsintVerification && (
                          <>
                            {osint.verificacion !== 'confirmado_osc' && (
                              <button
                                type="button"
                                onClick={() => {
                                  void onUpdateOsintVerification(osint, 'confirmado_osc');
                                  setActivePopup(null);
                                }}
                                className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-[10px] cursor-pointer"
                              >
                                Confirmar OSC
                              </button>
                            )}
                            {osint.verificacion !== 'falso_descartado' && (
                              <button
                                type="button"
                                onClick={() => {
                                  void onUpdateOsintVerification(osint, 'falso_descartado');
                                  setActivePopup(null);
                                }}
                                className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-800 text-white font-semibold text-[10px] cursor-pointer"
                              >
                                Descartar Rumor
                              </button>
                            )}
                          </>
                        )}
                        {(canEditOsintRecord ? canEditOsintRecord(osint) : canOperate) &&
                          onEditOsintAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopup(null);
                              onEditOsintAlert(osint);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold text-[10px] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Editar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {activePopup.kind === 'weather_node' && (() => {
                  const reading = activePopup.item.reading;
                  const riskStyle = HYDRO_RISK_STYLES[reading.riskLevel];
                  const nearestUnit = resolveNearestPcOrBomberosUnit(
                    reading.station,
                    zoneUnits,
                    friendlyForces
                  );
                  const cleanTel = sanitizePhoneForTel(nearestUnit.telefono);
                  const forecastRows = reading.hourlyForecast.slice(0, 6);

                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 text-cyan-200 font-bold text-[10px]">
                          {renderWeatherConditionIcon(
                            reading.weatherCode,
                            reading.windGustsKmh,
                            'w-3 h-3 text-cyan-300'
                          )}
                          Open-Meteo · PC / Bomberos
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border font-bold text-[10px] ${riskStyle.popupTone}`}
                        >
                          {riskStyle.shortLabel}
                        </span>
                      </div>

                      <div>
                        <div className="font-bold text-xs text-slate-950 leading-snug">
                          {reading.station.nombre}
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {reading.station.subregion} · Mun. {reading.station.municipio}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded bg-slate-100 border border-slate-200 text-center">
                        <div>
                          <div className="text-[9px] text-slate-500 font-semibold">Temp.</div>
                          <div className="font-mono text-xs font-bold text-slate-900">
                            {reading.temperatureC}°C
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-500 font-semibold">Lluvia</div>
                          <div className="font-mono text-xs font-bold text-sky-800">
                            {reading.precipitationMm} mm
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-500 font-semibold">Ráfagas</div>
                          <div className="font-mono text-xs font-bold text-amber-800">
                            {reading.windGustsKmh} km/h
                          </div>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-700 leading-snug">
                        <span className="font-semibold">Estado:</span> {reading.weatherLabel} · Hum.{' '}
                        {reading.humidityPct}% · Acum. 24h: {reading.accumulated24hMm} mm
                        <div className="mt-0.5 text-slate-800 font-medium">{reading.riskReason}</div>
                      </div>

                      {forecastRows.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold text-slate-700">
                            Pronóstico de lluvia próximas {forecastRows.length}h:
                          </div>
                          <div className="grid grid-cols-3 gap-1 text-[9px] font-mono">
                            {forecastRows.map((h) => (
                              <div
                                key={h.timeIso || h.hourLabel}
                                className={`px-1.5 py-1 rounded border text-center ${
                                  h.precipitationMm > 15
                                    ? 'bg-red-50 border-red-300 text-red-900 font-bold'
                                    : h.precipitationMm > 5 || h.windGustsKmh > 45
                                      ? 'bg-amber-50 border-amber-300 text-amber-900 font-semibold'
                                      : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                <div className="font-bold">{h.hourLabel}</div>
                                <div>
                                  {h.precipitationMm}mm · {h.probabilityPct}%
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="p-2 rounded bg-orange-50 border border-orange-200 space-y-0.5">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-orange-950">
                          <span>Unidad PC / Bomberos más cercana</span>
                          <span className="font-mono text-orange-800">{nearestUnit.distanceKm} km</span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-900 leading-snug">
                          {nearestUnit.nombre}
                        </div>
                        <div className="text-[10px] text-slate-700 flex items-center justify-between gap-2 flex-wrap">
                          <span>{nearestUnit.frecuenciaRadio}</span>
                          {cleanTel && (
                            <a
                              href={`tel:${cleanTel}`}
                              className="inline-flex items-center gap-0.5 font-bold text-emerald-800 hover:underline"
                            >
                              <Phone className="w-2.5 h-2.5" />
                              {nearestUnit.telefono}
                            </a>
                          )}
                        </div>
                      </div>

                      {canOperate && onDeployHydroPreventive && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePopup(null);
                            onDeployHydroPreventive(reading);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Convertir en Novedad / Desplegar Unidad PC-Bomberos
                        </button>
                      )}
                    </div>
                  );
                })()}

                {(activePopup.kind === 'incident' || activePopup.kind === 'patrol' || activePopup.kind === 'gang') && (
                  <div className="pt-1.5 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        startRouteTo(
                          {
                            label:
                              activePopup.kind === 'gang'
                                ? activePopup.item.nombre
                                : activePopup.item.titulo,
                            address: activePopup.item.sector,
                            lat: activePopup.item.lat,
                            lng: activePopup.item.lng,
                          },
                          activePopup.item.modalidad === 'lacustre'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 text-white font-semibold rounded hover:bg-slate-700 cursor-pointer"
                    >
                      <RouteIcon className="w-3 h-3" />
                      Trazar Ruta hacia este Punto
                    </button>
                  </div>
                )}
              </div>
            </SafeLeafletPopup>
              );
            })()}

          <MapSearchAndRoutePanel
            open={searchPanelOpen}
            routeModeActive={routeModeActive}
            onClose={() => setSearchPanelOpen(false)}
            onToggleRoutePanel={setRouteModeActive}
            searchedPlace={searchedPlace}
            onSelectSearchedPlace={(place) => {
              setSearchedPlace(place);
              if (place) {
                setActivePopup({ kind: 'search_place', item: place });
              }
            }}
            routeOrigin={routeOrigin}
            routeDestination={routeDestination}
            travelMode={travelMode}
            routeSummary={routeSummary}
            routeLoading={routeLoading}
            routeError={routeError}
            onChangeOrigin={setRouteOrigin}
            onChangeDestination={setRouteDestination}
            onChangeTravelMode={setTravelMode}
            onClearRoute={handleClearRoute}
            onSwapEndpoints={handleSwapEndpoints}
            commissions={isRestrictedOperator ? [] : commissions}
            cuadrantes={cuadrantes}
            zoneUnits={zoneUnits}
            onSelectCuadrante={(q) => {
              if (!layers.cuadrantesPaz) {
                onToggleLayer('cuadrantesPaz');
              }
              setActivePopup({ kind: 'cuadrante', item: q });
            }}
            onSelectZoneUnit={(u) => {
              if (!layers.zoneUnits) {
                onToggleLayer('zoneUnits');
              }
              setActivePopup({ kind: 'zone_unit', item: u });
            }}
            selectedCommission={isRestrictedOperator ? null : selectedCommission}
            myLiveCoords={myLiveCoords}
            canOperate={canOperate}
            onMarkIncidentAtPlace={onMapClickForIncident}
            onMarkPatrolAtPlace={onMapClickForPatrol}
          />
        </LeafletMap>

        {/* Sleek Floating Mobile Map Control Pills (reclaims vertical viewport height) */}
        <div className="md:hidden absolute top-2.5 left-12 right-2.5 z-[442] pointer-events-none">
          <div className="inline-flex max-w-full items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto">
            <button
              type="button"
              onClick={() => setSearchPanelOpen((v) => !v)}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border shadow-lg backdrop-blur-md transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                searchPanelOpen || routeSummary
                  ? 'bg-emerald-600/95 border-emerald-300 text-white'
                  : 'bg-[#0E1621]/92 border-slate-700/90 text-slate-100'
              }`}
            >
              {routeSummary ? (
                <RouteIcon className="w-3.5 h-3.5" />
              ) : (
                <Search className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>{routeSummary ? routeSummary.distanceText : 'Buscar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileLayersOpen(true)}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border shadow-lg backdrop-blur-md transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                activeLayerCount > 1
                  ? 'bg-indigo-700/92 border-indigo-400/80 text-white'
                  : 'bg-[#0E1621]/92 border-slate-700/90 text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-indigo-300" />
              <span>Capas ({activeLayerCount})</span>
            </button>

            <button
              type="button"
              onClick={handleCycleLabelDensityMode}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border shadow-lg backdrop-blur-md transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                labelDensityMode === 'compact'
                  ? 'bg-emerald-800/95 border-emerald-400/80 text-emerald-50'
                  : labelDensityMode === 'full'
                    ? 'bg-sky-800/95 border-sky-400/80 text-sky-50'
                    : 'bg-[#0E1621]/92 border-slate-700/90 text-slate-200'
              }`}
              title="Cambiar visualización de etiquetas en el mapa"
            >
              <Tag className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {labelDensityMode === 'auto'
                  ? 'Pines Auto'
                  : labelDensityMode === 'compact'
                    ? 'Solo Pines'
                    : 'Con Texto'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCycleBaseMap}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#0E1621]/92 border border-slate-700/90 text-slate-200 shadow-lg backdrop-blur-md active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              title="Cambiar estilo de mapa base"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              <span>{baseMapLabels[mapTypeId]}</span>
            </button>

            {canOperate && (
              <button
                type="button"
                onClick={onToggleMyLiveGps}
                className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border shadow-lg backdrop-blur-md transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                  myLiveGpsActive
                    ? 'bg-cyan-700/95 border-cyan-300 text-white'
                    : 'bg-[#0E1621]/92 border-slate-700/90 text-cyan-200'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{myLiveGpsActive ? 'GPS Vivo' : 'Mi GPS'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live 24h Incidents Window Indicator (hidden on mobile to avoid top-bar clutter; available in layers sheet) */}
        {canSeeSituationalIncidents &&
          liveIncidentsWindowHours &&
          layers.incidents &&
          !searchPanelOpen &&
          !(!isRestrictedOperator && layers.sectorGeofence && deviatedCommissions.length > 0) && (
            <div className="hidden md:flex absolute top-3 left-3 z-[445] max-w-md bg-[#0B1117]/92 backdrop-blur-md border border-amber-500/45 rounded-xl px-3 py-1.5 text-[11px] text-slate-200 shadow-lg pointer-events-auto flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Novedades en vivo ({liveIncidentsWindowHours}h):{' '}
                <span className="font-mono-tabular text-white">{incidents.length}</span>
              </span>
              {onOpenIncidentHistory && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={onOpenIncidentHistory}
                    className="text-emerald-300 hover:text-emerald-200 font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    Ver Histórico{archivedIncidentsCount > 0 ? ` (+${archivedIncidentsCount})` : ''}
                  </button>
                </>
              )}
            </div>
          )}

        {/* Floating Visual Alert Card for Sector Deviation */}
        {!isRestrictedOperator && layers.sectorGeofence && deviatedCommissions.length > 0 && (
          <div className="absolute top-14 md:top-3 left-3 z-20 max-w-sm bg-[#1A1008]/95 backdrop-blur-sm border border-orange-500/80 rounded-md shadow-2xl overflow-hidden pointer-events-auto">
            <div className="px-3 py-2 bg-orange-950/90 border-b border-orange-500/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-200">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0 animate-pulse" />
                <span>
                  DESVÍO DE SECTOR ({deviatedCommissions.length}) · Radio {patrolRadiusKm} km
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDeviationBannerCollapsed((v) => !v)}
                className="text-[10px] font-semibold text-orange-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {deviationBannerCollapsed ? 'Ver' : 'Ocultar'}
              </button>
            </div>
            {!deviationBannerCollapsed && (
              <div className="p-2 space-y-1.5 max-h-44 overflow-y-auto">
                {deviatedCommissions.map((dev) => (
                  <div
                    key={dev.commission.id}
                    className="flex items-center justify-between gap-2 bg-black/35 border border-orange-500/30 rounded px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-orange-100 truncate">
                        {dev.commission.codigo} ·{' '}
                        <span className="font-mono-tabular text-orange-300">
                          {dev.distanceKm.toFixed(1)} km
                        </span>{' '}
                        <span className="text-[10px] text-orange-400">
                          (+{dev.excessKm.toFixed(1)} km)
                        </span>
                      </div>
                      <div className="text-[10px] text-orange-200/80 truncate">
                        Sector: {dev.sectorAnchor.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCommission(dev.commission.id);
                        setActivePopup({ kind: 'commission', item: dev.commission });
                        setSectorJumpTarget({
                          lat: dev.commission.lat,
                          lng: dev.commission.lng,
                          zoom: 12,
                          seq: Date.now(),
                        });
                      }}
                      className="px-2 py-1 text-[10px] font-bold bg-orange-600 hover:bg-orange-500 text-white rounded cursor-pointer shrink-0"
                    >
                      Ubicar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Floating OVS Choropleth Filter & Intensity Legend */}
        {ovsChoroplethActive && activeOvsReport && (
          <div className="absolute bottom-14 left-3 z-[450] bg-[#0B1117]/95 backdrop-blur-sm border border-rose-500/45 rounded-lg px-3 py-2 text-[11px] text-slate-200 shadow-xl pointer-events-auto max-w-[92%] sm:max-w-md space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500 shrink-0" />
                <span className="font-bold text-white truncate">
                  Mapa OVS · {activeOvsReport.weekLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleLayer('ovsChoropleth')}
                className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                title="Desactivar capa OVS Municipal"
                aria-label="Desactivar capa OVS Municipal"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={effectiveOvsMetric}
                onChange={(e) => handleOvsMetricChange(e.target.value as OvsMetricFilterKey)}
                aria-label="Indicador delictivo OVS"
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white focus:border-rose-400 focus:outline-none"
              >
                <option value="total">Incidencia Total ({activeOvsReport.multiYearTotal.y2})</option>
                {OVS_CRIME_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {OVS_CRIME_LABELS[k]}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#1E293B] border border-slate-500" />0
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0D9488]" />Bajo
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" />Medio
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#EA580C]" />Alto
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />Máx ({ovsMaxVal})
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Toggleable Compact Map Legend Overlay */}
        {showLegend && (
          <div className="absolute bottom-3 left-3 z-20 bg-[#0B1117]/94 backdrop-blur-sm border border-slate-700/80 rounded-md px-3 py-2 text-[11px] text-slate-300 space-y-1.5 pointer-events-auto max-w-[92%] shadow-xl">
            <div className="flex items-center justify-between gap-3 pb-1 border-b border-slate-800">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white">
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                Leyenda del Mapa
              </span>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Ocultar leyenda"
                aria-label="Ocultar leyenda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              {isRestrictedOperator ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                    Mi GPS
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-teal-500 inline-block" />
                    Cuadrantes / Patrullaje
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-violet-500 inline-block" />
                    Vuelo Dron (VANT)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                    GEDO / Bandas
                  </span>
                  {canSeeSituationalIncidents && (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                        Novedades 24h
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-lime-400 inline-block" />
                        Ambiental
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                    Terrestre
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" />
                    Marítima / Costera
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block" />
                    Desvío (&gt;{patrolRadiusKm} km)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                    Usuario GPS
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-teal-500 inline-block" />
                    Cuadrantes / Patrullaje
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                    Manifestación / Cierre
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                    Seguridad Vial
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" />
                    Homicidio / Grave
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                    Seguridad Ciudadana
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-lime-400 inline-block" />
                    Ambiental
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                    SOS
                  </span>
                </>
              )}
            </div>
            {layers.boundaries && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                <span className="text-indigo-300 font-semibold">Límites Territoriales:</span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-2 rounded-xs inline-block border-2 border-slate-100 bg-sky-500/20" />
                  Estado Falcón
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-2 rounded-xs inline-block border border-indigo-400 bg-indigo-500/35" />
                  25 Municipios (color transparente · toca un municipio para ver detalle)
                </span>
              </div>
            )}
            {layers.zoneUnits && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                <span className="text-slate-400 font-semibold">Unidades OSC (SSC Falcón):</span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-sm bg-[#1E3A8A] border border-amber-300">
                    <Sun className="w-2.5 h-2.5 text-amber-300" />
                  </span>
                  SSC Falcón
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-[#3F5326] border border-lime-300" />
                  ZODI / ADI / GNB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-zinc-950 border border-amber-400" />
                  CONAS
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-blue-700 border border-sky-300" />
                  Polifalcón
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-[#0F2447] border border-blue-400" />
                  PNB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-slate-800 border border-slate-400" />
                  CICPC / GOES / SIPEF
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-red-700 border border-red-300" />
                  Bomberos
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm inline-block bg-orange-600 border border-amber-200" />
                  Protección Civil
                </span>
              </div>
            )}
            {layers.friendlyForces && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
                <span className="text-sky-300 font-semibold">OSC Falcón:</span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.SSC.dot}`} />
                  SSC
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.VEN911.dot}`} />
                  VEN-911
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.POLICIA_ESTADAL.dot}`} />
                  Polifalcón
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.PNB.dot}`} />
                  PNB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.CICPC.dot}`} />
                  CICPC
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.POLICIA_MUNICIPAL.dot}`} />
                  Pol.Mun
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.SIPET.dot}`} />
                  SIIP
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.SEBIN.dot}`} />
                  SEBIN
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.PROTECCION_CIVIL.dot}`} />
                  P. Civil
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.BOMBEROS.dot}`} />
                  Bomberos
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.HOSPITAL.dot}`} />
                  Hospitales
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.GOBERNACION.dot}`} />
                  Gobernación
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.ALCALDIA.dot}`} />
                  Alcaldías
                </span>
              </div>
            )}
            {layers.fanbForces && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
                <span className="text-amber-300 font-semibold">FANB Falcón:</span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.ZODI.dot}`} />
                  ZODI-12
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.EJERCITO.dot}`} />
                  Base Naval / FANB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.GNB.dot}`} />
                  GNB CZ-13
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.CONAS.dot}`} />
                  CONAS
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.GUARDACOSTAS.dot}`} />
                  Guardacostas
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.DGCIM.dot}`} />
                  DGCIM
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className={`w-2.5 h-2.5 rounded-sm inline-block ${AGENCY_STYLES.MILICIA.dot}`} />
                  Milicia (ADI)
                </span>
              </div>
            )}
            {canSeeSituationalIncidents && layers.heatmap && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                <span className="text-orange-300 font-semibold">Mapa de Calor (Densidad):</span>
                <span className="inline-flex items-center gap-1.5">
                  <span>Baja</span>
                  <span
                    className="w-24 h-2 rounded-full inline-block border border-slate-700"
                    style={{
                      background:
                        'linear-gradient(90deg, #2563EB 0%, #06B6D4 25%, #22C55E 50%, #FACC15 72%, #F97316 88%, #EF4444 100%)',
                    }}
                  />
                  <span>Crítica</span>
                </span>
              </div>
            )}
            {layers.weatherRisk && (
              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                <span className="text-teal-300 font-semibold">Riesgo Meteorológico PC:</span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block bg-emerald-400" />
                  Normal
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-400" />
                  Precaución (&gt;5 mm/h o &gt;45 km/h)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block bg-red-500" />
                  Alerta Roja (&gt;15 mm/h)
                </span>
                {hydroMeteoUpdatedAtMs && (
                  <span className="font-mono-tabular text-slate-400">
                    · Open-Meteo {new Date(hydroMeteoUpdatedAtMs).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
                {onRefreshHydroMeteo && (
                  <button
                    type="button"
                    onClick={onRefreshHydroMeteo}
                    disabled={hydroMeteoLoading}
                    className="inline-flex items-center gap-1 text-teal-300 hover:text-teal-200 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${hydroMeteoLoading ? 'animate-spin' : ''}`} />
                    Actualizar
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Compact Floating Hydro-Meteorological Status / Retry Pill when Weather Layer is active */}
        {layers.weatherRisk && !showLegend && (
          <div className="absolute bottom-3 left-3 z-[452] bg-[#0B1117]/94 backdrop-blur-sm border border-teal-500/50 rounded-lg px-3 py-1.5 text-[11px] text-slate-200 shadow-xl pointer-events-auto max-w-[92%] flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
              <CloudRain className="w-3.5 h-3.5 shrink-0" />
              Capa Meteorológica PC
            </span>
            {hydroMeteoLoading && hydroMeteoNodes.length === 0 ? (
              <span className="text-slate-300">Consultando Open-Meteo (9 nodos)...</span>
            ) : hydroMeteoError && hydroMeteoNodes.length === 0 ? (
              <span className="text-amber-300 font-medium">{hydroMeteoError}</span>
            ) : (
              <span className="font-mono-tabular text-slate-300">
                {hydroMeteoNodes.length} nodos
                {hydroAlertCount > 0 ? (
                  <span className="text-amber-300 font-bold"> · {hydroAlertCount} alertas</span>
                ) : (
                  <span className="text-emerald-300"> · normal</span>
                )}
                {hydroMeteoUpdatedAtMs
                  ? ` · ${new Date(hydroMeteoUpdatedAtMs).toLocaleTimeString('es-VE', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : ''}
              </span>
            )}
            {onRefreshHydroMeteo && (
              <button
                type="button"
                onClick={onRefreshHydroMeteo}
                disabled={hydroMeteoLoading}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-950/90 hover:bg-teal-900 border border-teal-500/45 text-teal-200 text-[10px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${hydroMeteoLoading ? 'animate-spin' : ''}`} />
                {hydroMeteoError && hydroMeteoNodes.length === 0 ? 'Reintentar' : 'Actualizar'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleLayer('weatherRisk')}
              className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              title="Ocultar Capa Meteorológica / Riesgo PC"
              aria-label="Ocultar Capa Meteorológica / Riesgo PC"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Floating Thermal Scale & Time Range Control */}
        {canSeeSituationalIncidents && layers.heatmap && (
          <div className="absolute bottom-3 right-3 z-20 bg-[#0B1117]/94 backdrop-blur-sm border border-orange-500/45 rounded-md px-3 py-2 text-[11px] text-slate-200 space-y-1.5 pointer-events-auto shadow-xl max-w-[300px]">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-300">
                <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                Mapa de Calor — Incidencias ({heatmapIncidents.length})
              </span>
              <span className="text-[10px] text-slate-400 font-mono-tabular shrink-0">
                {HEATMAP_TIME_RANGE_LABELS[activeHeatmapRange]}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 leading-snug">
              Concentración y severidad de novedades ·{' '}
              <span className="text-slate-200 font-medium">
                {heatmapIncludeBaseline
                  ? 'Reales + Ref. Histórica'
                  : 'Solo Novedades Reales'}
                {heatmapIncludeOsint ? ' + OSINT' : ''}
              </span>
            </div>
            {(heatmapAnalyticalCategory !== 'all' || heatmapTimeSlot !== 'all') && (
              <div className="flex flex-wrap items-center gap-1 text-[10px]">
                {heatmapAnalyticalCategory !== 'all' && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-950/70 border border-orange-500/40 text-orange-200">
                    {HEATMAP_ANALYTICAL_CATEGORY_SHORT_LABELS[heatmapAnalyticalCategory]}
                  </span>
                )}
                {heatmapTimeSlot !== 'all' && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200">
                    {HEATMAP_TIME_SLOT_SHORT_LABELS[heatmapTimeSlot]}
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 text-[10px] text-slate-400">
              <span>Baja</span>
              <div
                className="flex-1 h-2 min-w-[110px] rounded-full border border-slate-700/80"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(37,99,235,0.85) 0%, #06B6D4 24%, #22C55E 48%, #FACC15 72%, #F97316 86%, #EF4444 100%)',
                }}
              />
              <span className="text-red-300 font-semibold">Crítica</span>
            </div>
            {heatmapIncidents.length === 0 ? (
              <div className="text-[10px] text-amber-300/90 leading-snug">
                0 novedades reales en este filtro. Registra una novedad o activa «Ref. Histórica» en la barra superior.
              </div>
            ) : (
              <div className="text-[10px] text-slate-500">
                Ondas concéntricas = eventos abiertos o recientes
              </div>
            )}
            {!hideHeatmapRangePills && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {(['24h', '7d', '30d', '90d', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleSetHeatmapRange(r)}
                    className={`px-1.5 py-0.5 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                      activeHeatmapRange === r
                        ? 'bg-orange-600 text-white'
                        : 'bg-[#192332] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r === 'all' ? 'Todo' : r}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mobile Thumb-Zone Floating Action Button */}
        {canOperate && (
          <div className="md:hidden absolute bottom-4 right-3 z-[460] flex flex-col items-end gap-2 pointer-events-auto">
            {mapMode !== 'inspect' ? (
              <button
                type="button"
                onClick={() => {
                  setMobileFabOpen(false);
                  onMapModeChange('inspect');
                }}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 active:scale-[0.97] text-white text-xs font-bold shadow-xl shadow-black/50 border border-red-400/70 transition-transform cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Cancelar acción</span>
              </button>
            ) : (
              <>
                {mobileFabOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-[-1] bg-black/35 backdrop-blur-[1px]"
                      onClick={() => setMobileFabOpen(false)}
                    />
                    <div className="flex flex-col items-end gap-2 animate-sheet-up">
                      {!isRestrictedOperator && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileFabOpen(false);
                            onMapModeChange('relocate_any');
                          }}
                          className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-fuchsia-500/70 text-fuchsia-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                        >
                          <Crosshair className="w-4 h-4 text-fuchsia-400 shrink-0" />
                          <span>Reubicar Etiqueta</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMobileFabOpen(false);
                          onMapModeChange('mark_incident');
                        }}
                        className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-amber-500/60 text-amber-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                      >
                        <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Reportar Novedad</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobileFabOpen(false);
                          onMapModeChange('mark_patrol');
                        }}
                        className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-teal-500/60 text-teal-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                      >
                        <ClipboardCheck className="w-4 h-4 text-teal-400 shrink-0" />
                        <span>Punto Patrullado</span>
                      </button>

                      {onOpenCreatePrevention && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileFabOpen(false);
                            onOpenCreatePrevention();
                          }}
                          className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-lime-500/65 text-lime-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-lime-400 shrink-0" />
                          <span>+ Prevención</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMobileFabOpen(false);
                          onMapModeChange('mark_drone');
                        }}
                        className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-violet-500/65 text-violet-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                      >
                        <DroneIcon className="w-4 h-4 text-violet-300 shrink-0" />
                        <span>Vuelo Dron (VANT)</span>
                      </button>

                      {!isRestrictedOperator && onOpenCreateCommission && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileFabOpen(false);
                            onOpenCreateCommission();
                          }}
                          className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-emerald-500/60 text-emerald-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                        >
                          <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Nueva Comisión</span>
                        </button>
                      )}

                      {!isRestrictedOperator && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileFabOpen(false);
                            onMapModeChange('create_unit');
                          }}
                          className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-indigo-500/60 text-indigo-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                        >
                          <Landmark className="w-4 h-4 text-indigo-400 shrink-0" />
                          <span>Estación / PAC</span>
                        </button>
                      )}

                      {!isRestrictedOperator && (isCommandAdmin || canModerateIntelligence) && (
                        <>
                          {onMapClickForCreateCuadrante && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileFabOpen(false);
                                onMapModeChange('create_cuadrante');
                              }}
                              className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-emerald-500/60 text-emerald-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                            >
                              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>Cuadrante de Paz</span>
                            </button>
                          )}
                          {onMapClickForCreateFriendly && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileFabOpen(false);
                                onMapModeChange('create_friendly');
                              }}
                              className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-sky-500/60 text-sky-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                            >
                              <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                              <span>Nuevo OSC / Organismo</span>
                            </button>
                          )}
                          {onMapClickForCreateGang && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileFabOpen(false);
                                onMapModeChange('create_gang');
                              }}
                              className="min-h-[44px] inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2 rounded-2xl bg-[#101824]/95 border border-red-500/60 text-red-100 text-xs font-semibold shadow-xl active:scale-[0.97] transition-transform cursor-pointer"
                            >
                              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                              <span>Zona Banda / GEDO</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setMobileFabOpen((v) => !v)}
                  aria-label={mobileFabOpen ? 'Cerrar acciones rápidas' : 'Registrar en mapa'}
                  aria-expanded={mobileFabOpen}
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center shadow-xl shadow-black/60 border transition-all active:scale-[0.95] cursor-pointer ${
                    mobileFabOpen
                      ? 'bg-slate-800 border-slate-600 text-white rotate-45'
                      : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/70 text-white'
                  }`}
                >
                  <Plus className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mobile Layers & Map Tools Bottom Sheet */}
      {mobileLayersOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setMobileLayersOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#101824] border-t border-slate-700/80 rounded-t-3xl shadow-2xl max-h-[84dvh] flex flex-col animate-sheet-up pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-600/80" />
            </div>

            <div className="px-5 py-2.5 border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="font-display text-xl font-bold text-white leading-tight">
                  Capas del Mapa
                </h3>
                <p className="text-[11px] text-slate-400">
                  {activeLayerCount} {activeLayerCount === 1 ? 'capa activa' : 'capas activas'} · Toca para activar o desactivar
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {!isOnlyStateBoundaryActive && (
                  <button
                    type="button"
                    onClick={handleResetToStateBoundary}
                    className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl bg-indigo-950/80 border border-indigo-500/60 text-indigo-200 active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Solo Estado
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileLayersOpen(false)}
                  aria-label="Cerrar capas"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-300">Mapa Base</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'roadmap', label: 'OSM Vial' },
                      { id: 'terrain', label: 'Relieve' },
                      { id: 'hybrid', label: 'Satélite' },
                    ] as const
                  ).map((mt) => {
                    const active = mapTypeId === mt.id;
                    return (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() => setMapTypeId(mt.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-emerald-600/20 border-emerald-400 text-emerald-100'
                            : 'bg-[#0B1117] border-slate-800 text-slate-400'
                        }`}
                      >
                        {mt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-300">
                    Densidad de Etiquetas en Pantalla
                  </p>
                  <span className="text-[10px] text-emerald-400 font-medium">
                    Zoom actual: {currentZoom}x
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'auto',
                        label: 'Auto (Zoom)',
                        hint: 'Pines al alejar · Texto al acercar',
                      },
                      {
                        id: 'compact',
                        label: 'Vista Limpia',
                        hint: 'Solo pines e iconos tácticos',
                      },
                      {
                        id: 'full',
                        label: 'Texto Completo',
                        hint: 'Mostrar todos los nombres',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = labelDensityMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSetLabelDensityMode(opt.id)}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left transition-all active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-emerald-600/20 border-emerald-400 text-emerald-100'
                            : 'bg-[#0B1117] border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{opt.label}</div>
                        <div className="text-[10px] opacity-80 leading-tight mt-0.5">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(
                [
                  {
                    group: isRestrictedOperator ? 'Territorio' : 'Territorio y Estadística',
                    items: [
                      { key: 'boundaries', label: 'Delimitación Estado', accent: 'bg-indigo-400' },
                      { key: 'ovsChoropleth', label: 'OVS Municipal', accent: 'bg-rose-400' },
                      { key: 'heatmap', label: 'Mapa de Calor (Incidencias)', accent: 'bg-orange-400' },
                      { key: 'crimeZones', label: 'Zonas Criminalidad', accent: 'bg-amber-400' },
                    ],
                  },
                  {
                    group: 'Despliegue y Operaciones',
                    items: [
                      { key: 'commissions', label: 'Comisiones', accent: 'bg-emerald-400' },
                      { key: 'zoneUnits', label: 'Despliegue OSC (Comandos)', accent: 'bg-emerald-300' },
                      { key: 'roadControl', label: 'Control Vial / PAC', accent: 'bg-sky-400' },
                      { key: 'weatherRisk', label: 'Capa Meteorológica / Riesgo PC', accent: 'bg-teal-400' },
                      { key: 'osintAlerts', label: 'Capa OSINT / Medios', accent: 'bg-purple-400' },
                      { key: 'cuadrantesPaz', label: 'Cuadrantes de Paz', accent: 'bg-teal-400' },
                      { key: 'patrolPoints', label: 'Puntos Patrullados', accent: 'bg-cyan-400' },
                      { key: 'preventionActivities', label: 'Prevención', accent: 'bg-lime-400' },
                      { key: 'dronePatrols', label: 'Drones (VANT)', accent: 'bg-violet-400' },
                      {
                        key: 'liveUsers',
                        label: isRestrictedOperator ? 'Mi GPS' : 'GPS en Vivo',
                        accent: 'bg-sky-400',
                      },
                      { key: 'sectorGeofence', label: 'Geocerca Sector', accent: 'bg-orange-300' },
                    ],
                  },
                  {
                    group: isRestrictedOperator ? 'Amenazas y Apoyo Cívico' : 'Novedades, Amenazas y Apoyo',
                    items: [
                      {
                        key: 'incidents',
                        label: liveIncidentsWindowHours
                          ? `Novedades ${liveIncidentsWindowHours}h (${incidents.length})`
                          : 'Novedades',
                        accent: 'bg-red-400',
                      },
                      { key: 'gangZones', label: 'Zonas de Amenaza GEDO', accent: 'bg-red-500' },
                      { key: 'friendlyForces', label: 'Sedes de Salud y Auxilio Cívico', accent: 'bg-sky-400' },
                      { key: 'fanbForces', label: 'Bases FANB (ZODI / Naval)', accent: 'bg-amber-400' },
                    ],
                  },
                ] as const
              ).map((section) => {
                const visibleItems = section.items.filter(
                  (item) => !isLayerHiddenForRole(item.key)
                );
                if (visibleItems.length === 0) return null;
                return (
                  <div key={section.group} className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-300">{section.group}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {visibleItems.map((item) => {
                        const active = layers[item.key];
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => onToggleLayer(item.key)}
                            className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-all active:scale-[0.98] cursor-pointer ${
                              active
                                ? 'bg-[#19283B] border-emerald-500/70 text-white shadow-sm'
                                : 'bg-[#0B1117] border-slate-800/90 text-slate-400'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${item.accent}`} />
                              <span className="text-xs font-medium truncate">{item.label}</span>
                            </span>
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                                active
                                  ? 'bg-emerald-600 border-emerald-400 text-white'
                                  : 'border-slate-700 bg-[#111822]'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="space-y-2 pt-2 border-t border-slate-800/90">
                <p className="text-xs font-semibold text-slate-300">Herramientas Rápidas</p>
                <div className={`grid gap-2 ${isRestrictedOperator ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {!isRestrictedOperator && (
                    <button
                      type="button"
                      onClick={() => {
                        setFitAllSeq((s) => s + 1);
                        setMobileLayersOpen(false);
                      }}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1117] border border-slate-800 text-xs font-semibold text-slate-200 active:scale-[0.97] transition-transform cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Ver Comisiones</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowLegend((v) => !v);
                      setMobileLayersOpen(false);
                    }}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold active:scale-[0.97] transition-transform cursor-pointer ${
                      showLegend
                        ? 'bg-sky-700/30 border-sky-400 text-sky-100'
                        : 'bg-[#0B1117] border-slate-800 text-slate-200'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                    <span>{showLegend ? 'Ocultar Leyenda' : 'Ver Leyenda'}</span>
                  </button>
                </div>

                <div
                  className={`grid grid-cols-1 gap-2 ${
                    isRestrictedOperator ? '' : 'sm:grid-cols-2'
                  }`}
                >
                  <select
                    aria-label="Ir a sector del Estado Falcón"
                    defaultValue=""
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      if (!Number.isNaN(idx) && TRUJILLO_SECTORS[idx]) {
                        handleJumpSector(TRUJILLO_SECTORS[idx].lat, TRUJILLO_SECTORS[idx].lng);
                        setMobileLayersOpen(false);
                      }
                      e.target.value = '';
                    }}
                    className="min-h-[44px] bg-[#0B1117] text-slate-200 text-xs font-medium border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="" disabled>
                      Ir a sector de Falcón...
                    </option>
                    {TRUJILLO_SECTORS.map((sec, idx) => (
                      <option key={sec.label} value={idx}>
                        {sec.modalidad === 'lacustre' ? '[Costero] ' : ''}
                        {sec.label}
                      </option>
                    ))}
                  </select>

                  {!isRestrictedOperator && (
                    <div className="min-h-[44px] flex items-center justify-between bg-[#0B1117] border border-slate-800 rounded-xl px-3 py-2 text-xs">
                      <span className="text-slate-400">Radio Geocerca:</span>
                      {canConfigureStructure ? (
                        <select
                          aria-label="Radio permitido del sector asignado"
                          value={patrolRadiusKm}
                          onChange={(e) => onChangePatrolRadiusKm(Number(e.target.value))}
                          className="bg-transparent text-orange-300 font-mono-tabular font-semibold focus:outline-none cursor-pointer"
                        >
                          {[2, 5, 10, 15, 20].map((km) => (
                            <option key={km} value={km} className="bg-[#0B1117] text-white">
                              {km} km
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-orange-300 font-mono-tabular font-semibold">
                          {patrolRadiusKm} km
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Geotagged Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#111822] border border-slate-700 rounded-lg overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {lightboxPhoto.title}
                </div>
                <div className="text-[11px] text-emerald-400 font-mono-tabular truncate">
                  {lightboxPhoto.coords}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Cerrar foto"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center">
              <img
                src={lightboxPhoto.src}
                alt={lightboxPhoto.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
