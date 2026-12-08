import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer as LeafletMap,
  Marker as LeafletMarker,
  Popup as LeafletPopup,
  useMap as useLeafletMap,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

import {
  AlertTriangle,
  Anchor,
  BookOpen,
  Camera,
  Car,
  Check,
  ClipboardCheck,
  Clock,
  Crosshair,
  Edit3,
  Flame,
  HeartPulse,
  Landmark,
  Layers,
  Leaf,
  LifeBuoy,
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
  RotateCcw,
  Route as RouteIcon,
  Search,
  Send,
  Shield,
  Skull,
  Star,
  Sun,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  MapSearchAndRoutePanel,
  RoutePolylineOverlay,
  type ComputedRouteSummary,
  type MapPlacePoint,
  type RouteTravelMode,
} from './MapSearchAndRoutePanel';
import {
  AGENCY_GROUP_ORDER,
  AGENCY_GROUP_SHORT_LABELS,
  AGENCY_SHORT_LABELS,
  AGENCY_STYLES,
  COMMISSION_STATUS_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  LIGHTING_CONDITION_LABELS,
  OVS_CRIME_LABELS,
  OVS_CRIME_ORDER,
  PATROL_CONDITION_LABELS,
  ROAD_ACCESS_STATUS_LABELS,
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
  type OvsMetricFilterKey,
  type OvsMunicipalityRow,
  type OvsWeeklyReport,
  type PatrolPoint,
  type ZoneUnit,
} from '../types/operations';
import {
  IncidentHeatmapOverlay,
  HEATMAP_TIME_RANGE_LABELS,
  filterIncidentsForHeatmap,
  type HeatmapTimeRange,
  type IncidentWaveBurst,
} from './IncidentHeatmapOverlay';
import {
  CUADRANTE_TYPE_LABELS,
  CUADRANTE_TYPE_STYLES,
  TRUJILLO_CUADRANTES_PAZ,
  getCuadranteByCode,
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
  | 'relocate_commission'
  | 'relocate_unit'
  | 'relocate_incident'
  | 'create_unit'
  | 'create_cuadrante'
  | 'create_friendly'
  | 'create_gang';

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
  liveUsers: boolean;
  crimeZones: boolean;
  gangZones: boolean;
  friendlyForces: boolean;
  fanbForces: boolean;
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
  onMapClickForRelocate: (coords: { lat: number; lng: number }) => void;
  relocatingUnit?: ZoneUnit | null;
  onMapClickForRelocateUnit?: (coords: { lat: number; lng: number }) => void;
  relocatingIncident?: Incident | null;
  onMapClickForRelocateIncident?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateUnit?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateCuadrante?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateFriendly?: (coords: { lat: number; lng: number }) => void;
  onMapClickForCreateGang?: (coords: { lat: number; lng: number }) => void;
  onEditCuadrante?: (cuadrante: CuadrantePaz) => void;
  onEditPatrolPoint?: (point: PatrolPoint) => void;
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
}

const DEFAULT_CENTER = { lat: 11.24, lng: -69.72 };
const DEFAULT_ZOOM = 8;

type ActivePopup =
  | { kind: 'commission'; item: Commission }
  | { kind: 'zone_unit'; item: ZoneUnit }
  | { kind: 'cuadrante'; item: CuadrantePaz }
  | { kind: 'municipality'; item: MunicipalityBoundary & { lat: number; lng: number } }
  | { kind: 'incident'; item: Incident }
  | { kind: 'patrol'; item: PatrolPoint }
  | { kind: 'live_user'; item: LiveLocation }
  | { kind: 'gang'; item: GangZone }
  | { kind: 'friendly'; item: FriendlyForce }
  | { kind: 'search_place'; item: MapPlacePoint }
  | null;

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
  critica: { stroke
