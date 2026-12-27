import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Anchor,
  BarChart3,
  Building2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Flame,
  HelpCircle,
  LayoutGrid,
  Lock,
  LogOut,
  MapPin,
  Maximize2,
  Minimize2,
  MoreVertical,
  Navigation,
  Phone,
  Plus,
  Radar,
  Radio,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  TrafficCone,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
} from './lib/firebase';
import { canAccessGeminiAi } from './lib/aiPermissions';
import {
  INITIAL_ZONE_UNITS,
  UESV_DESTACAMENTO_UNIT,
} from './data/czgnb23Structure';
import {
  INITIAL_PAC_CHECKPOINTS,
  ROAD_CORRIDOR_MAP,
} from './data/roadControlData';
import { mapOsintToIncidentDefaults } from './data/osintSeedData';
import { INITIAL_TRUJILLO_INSTITUTIONS } from './data/trujilloInstitutions';
import { sanitizeOvsReportPayload } from './lib/ovsPdfParser';
import {
  AGENCY_SHORT_LABELS,
  COMMISSION_OUTCOME_LABELS,
  COMMISSION_STATUS_LABELS,
  FLEET_STATUS_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  OFFICER_PRIVILEGE_LABELS,
  OPERATIONAL_DESTACAMENTOS,
  OPERATION_MODE_LABELS,
  OSINT_VERIFICATION_SHORT_LABELS,
  PLAN_CANDADO_EVENT_LABELS,
  PREVENTION_ACTIVITY_TYPE_LABELS,
  ROAD_ACCESS_STATUS_LABELS,
  ROAD_TRAFFIC_STATUS_LABELS,
  TRUJILLO_BOUNDS,
  ZONE_UNIT_LEVEL_LABELS,
  ZONE_UNIT_STATUS_LABELS,
  getDestacamentoMeta,
  getFriendlyAgencyGroup,
  isEnvironmentalIncidentType,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  isViolentIncidentType,
  normalizeDestacamentoId,
  normalizeFriendlyAgency,
  type AccessCodeRecord,
  type AuditAction,
  type AuditEntity,
  type AuditLog,
  type AuditSeverity,
  type Commission,
  type DestacamentoId,
  type FleetReadinessStatus,
  type FleetVehicle,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type IncidentSeverity,
  type IncidentStatus,
  type IncidentType,
  type LiveLocation,
  type OfficerPrivilege,
  type OfficerProfile,
  type OperationMode,
  type OsintAlert,
  type OsintVerificationStatus,
  type OvsMetricFilterKey,
  type OvsWeeklyReport,
  type OvsWeeklyReportPayload,
  type PacCheckpoint,
  type PatrolPoint,
  type PlanCandadoAlert,
  type PreventionActivity,
  type RoadCorridorId,
  type RoadTrafficStatus,
  type ShiftHandover,
  type VerificationLog,
  type VerificationResult,
  type WantedRecord,
  type ZoneUnit,
  type ZoneUnitStatus,
} from './types/operations';
import {
  TRUJILLO_CUADRANTES_PAZ,
  findNearestCuadrante,
  type CuadrantePaz,
  type CuadrantePazFormPayload,
} from './data/trujilloCuadrantes';
import { TRUJILLO_MUNICIPALITY_BOUNDARIES } from './data/trujilloBoundaries';
import {
  loadCustomOscAgencies,
  normalizeOscAgencyId,
  saveCustomOscAgencies,
} from './data/oscCatalog';
import {
  clampTrujilloCoords,
  evaluateCommissionDeviation,
  findTrujilloMunicipalityAtCoords,
  formatCoords,
  playIncidentAlertTone,
  playTacticalAlertTone,
  sanitizePhoneForTel,
} from './lib/geo';
import {
  dispatchSystemPushNotification,
  getPushPermissionState,
  loadPushPrefs,
  requestPushPermission,
  savePushPrefs,
  type OperationalAlertItem,
  type PushNotificationPrefs,
  type PushPermissionState,
} from './lib/pushNotifications';
import {
  buildPreventiveIncidentDefaultsFromHydro,
  fetchFalconHydroMeteo,
  readHydroMeteoCache,
  resolveNearestPcOrBomberosUnit,
  type HydroMeteoDataset,
  type HydroMeteoNodeReading,
} from './lib/hydroMeteo';
import { AuthGate } from './components/AuthGate';
import { MobileFieldReportModal } from './components/MobileFieldReportModal';
import { syncOfflineReportQueue } from './lib/offlineQueue';
import { EmergencyBanner } from './components/EmergencyBanner';
import { PublicOrderAlertBanner } from './components/PublicOrderAlertBanner';
import { PublicOrderReportModal } from './components/PublicOrderReportModal';
import type { PublicOrderReportPhase } from './lib/publicOrderReport';
import {
  TacticalMap,
  type MapLayerVisibility,
  type TacticalMapMode,
} from './components/TacticalMap';
import {
  getIncidentTimestampMs,
  type HeatmapTimeRange,
  type IncidentWaveBurst,
} from './components/IncidentHeatmapOverlay';
import { CommissionDetailDrawer } from './components/CommissionDetailDrawer';
import {
  CommissionFormModal,
  type CommissionFormPayload,
} from './components/CommissionFormModal';
import {
  IncidentFormModal,
  type IncidentFormPayload,
} from './components/IncidentFormModal';
import {
  FriendlyForceFormModal,
  GangZoneFormModal,
  type FriendlyForceFormPayload,
  type GangFormPayload,
} from './components/IntelligenceModals';
import { SupportAlertModal } from './components/SupportAlertModal';
import {
  FinalizeCommissionModal,
  type FinalizeCommissionPayload,
} from './components/FinalizeCommissionModal';
import { CommissionsView } from './components/CommissionsView';
import { CrimeMapView, type CrimeViewSection } from './components/CrimeMapView';
import { ZoneUnitsView } from './components/ZoneUnitsView';
import type { FleetVehicleFormPayload } from './components/FleetVehicleFormModal';
import {
  ZoneUnitFormModal,
  type ZoneUnitFormValues,
} from './components/ZoneUnitFormModal';
import { ZoneUnitsExcelImportModal } from './components/ZoneUnitsExcelImportModal';
import { CommandDirectorySidebarPanel } from './components/CommandDirectorySidebarPanel';
import { QuickShiftHandoverModal } from './components/QuickShiftHandoverModal';
import {
  VerificationView,
  type VerificationLogFormPayload,
  type WantedRecordFormPayload,
} from './components/VerificationView';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  ShareAppButton,
  ShareModal,
  formatCommissionShareText,
} from './components/ShareModal';
import {
  PatrolPointFormModal,
  type PatrolPointFormPayload,
  type PatrolSaveOptions,
} from './components/PatrolPointFormModal';
import { PatrolMediaGalleryModal } from './components/PatrolMediaGalleryModal';
import { DroneIcon } from './components/DroneIcon';
import {
  deleteAllPatrolMediaForPoint,
  uploadPendingPatrolMedia,
} from './lib/patrolMedia';
import { CuadrantePazFormModal } from './components/CuadrantePazFormModal';
import {
  LiveAlertToastStack,
  NotificationBellMenu,
} from './components/NotificationCenter';
import {
  OfficerRegistrationModal,
  type OfficerRegistrationPayload,
} from './components/OfficerRegistrationModal';
import {
  AuditRegistryModal,
  type AuditModalTab,
} from './components/AuditRegistryModal';
import {
  AccessGateScreen,
  type AccessRequestPayload,
} from './components/AccessGateScreen';
import { PendingAccessBanner } from './components/PendingAccessBanner';
import { HelpGuideModal } from './components/HelpGuideModal';
import {
  UserSettingsModal,
  type UserSettingsTab,
} from './components/UserSettingsModal';
import { DailyCommandReportModal } from './components/DailyCommandReportModal';
import { SitrepGeneratorModal } from './components/SitrepGeneratorModal';
import { OvsUploadModal } from './components/OvsUploadModal';
import {
  CommandDashboardView,
  type ShiftHandoverCreatePayload,
} from './components/CommandDashboardView';
import {
  appendGpsTrailPoint,
  useCommissionInactivity,
} from './hooks/useCommissionInactivity';
import { useIdleSessionTimeout } from './hooks/useIdleSessionTimeout';
import { useOperationalMetrics } from './hooks/useOperationalMetrics';
import {
  hashSecretCode,
  maskSecretCode,
  normalizeSecretCode,
} from './lib/accessCrypto';
import {
  runDataIntegrityAudit,
  type DataAuditReport,
  type OrphanLiveLocationFinding,
} from './lib/dataAudit';
import { DataAuditModal } from './components/DataAuditModal';
import {
  FalconMonitorView,
  type FalconMonitorFeedItem,
} from './components/FalconMonitorView';
import { PlanCandadoBanner } from './components/PlanCandadoBanner';
import { RoadControlView } from './components/RoadControlView';
import {
  PacCheckpointFormModal,
  type PacCheckpointFormPayload,
} from './components/PacCheckpointFormModal';
import {
  PlanCandadoModal,
  type ActivatePlanCandadoPayload,
} from './components/PlanCandadoModal';
import {
  OsintAlertFormModal,
  type OsintAlertFormPayload,
} from './components/OsintAlertFormModal';
import {
  BiIntelligenceDashboardView,
  type BiDashboardSection,
} from './components/BiIntelligenceDashboardView';
import { DirectIncidentModal } from './components/DirectIncidentModal';
import { PreventionView } from './components/PreventionView';
import {
  PreventionActivityFormModal,
  type PreventionActivityFormData,
} from './components/PreventionActivityFormModal';
import { AeroMarMonitorView } from './components/AeroMarMonitorView';
import type { AeroMarCaptureRecord } from './data/aeromarData';

type AppTab =
  | 'mapa'
  | 'monitor'
  | 'radar_aereo_maritimo'
  | 'comando'
  | 'estadisticas'
  | 'prevencion'
  | 'unidades'
  | 'vial'
  | 'osint'
  | 'comisiones'
  | 'verificacion'
  | 'criminalidad'
  | 'inteligencia';
type MobileMapPane = 'mapa' | 'lista' | 'detalle';

function toMillisSafe(ts?: { toMillis?: () => number } | null): number {
  if (!ts || typeof ts.toMillis !== 'function') return 0;
  try {
    return ts.toMillis();
  } catch {
    return 0;
  }
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      clean[key] = val;
    }
  }
  return clean as T;
}

function isInsideFalconBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= TRUJILLO_BOUNDS.minLat &&
    lat <= TRUJILLO_BOUNDS.maxLat &&
    lng >= TRUJILLO_BOUNDS.minLng &&
    lng <= TRUJILLO_BOUNDS.maxLng
  );
}

function getShortDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Dispositivo';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua)
      ? 'Chrome'
      : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
        ? 'Safari'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : 'Navegador';
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  return `${os} · ${browser}${standalone ? ' (App Instalada)' : ''}`.slice(0, 120);
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [idleSignedOutNotice, setIdleSignedOutNotice] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/radar-aereo-maritimo') {
      return 'radar_aereo_maritimo';
    }
    return 'mapa';
  });
  const [mobileMapPane, setMobileMapPane] = useState<MobileMapPane>('mapa');
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [patrolPoints, setPatrolPoints] = useState<PatrolPoint[]>([]);
  const [preventionActivities, setPreventionActivities] = useState<PreventionActivity[]>([]);
  const [aeromarCaptures, setAeromarCaptures] = useState<AeroMarCaptureRecord[]>([]);
  const [liveLocations, setLiveLocations] = useState<LiveLocation[]>([]);
  const [gangZones, setGangZones] = useState<GangZone[]>([]);
  const [friendlyForces, setFriendlyForces] = useState<FriendlyForce[]>([]);
  const [zoneUnits, setZoneUnits] = useState<ZoneUnit[]>([]);
  const [fleetVehicles, setFleetVehicles] = useState<FleetVehicle[]>([]);
  const [pacCheckpoints, setPacCheckpoints] = useState<PacCheckpoint[]>([]);
  const [planCandadoAlerts, setPlanCandadoAlerts] = useState<PlanCandadoAlert[]>([]);
  const [osintAlerts, setOsintAlerts] = useState<OsintAlert[]>([]);
  const [cuadrantesDocs, setCuadrantesDocs] = useState<CuadrantePaz[]>([]);
  const [wantedRecords, setWantedRecords] = useState<WantedRecord[]>([]);
  const [verificationLogs, setVerificationLogs] = useState<VerificationLog[]>([]);
  const [shiftHandovers, setShiftHandovers] = useState<ShiftHandover[]>([]);
  const [ovsReports, setOvsReports] = useState<OvsWeeklyReport[]>([]);
  const [selectedOvsYear, setSelectedOvsYear] = useState<number>(() => new Date().getFullYear());
  const [selectedOvsReportId, setSelectedOvsReportId] = useState<string>('');
  const userSelectedOvsManuallyRef = useRef<boolean>(false);
  const [ovsUploadModalOpen, setOvsUploadModalOpen] = useState(false);
  const [ovsChoroplethMetric, setOvsChoroplethMetric] = useState<OvsMetricFilterKey>('total');
  const [officers, setOfficers] = useState<OfficerProfile[]>([]);
  const [myOwnOfficerDoc, setMyOwnOfficerDoc] = useState<OfficerProfile | null>(null);
  const [accessCodes, setAccessCodes] = useState<AccessCodeRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [officerProfileLoaded, setOfficerProfileLoaded] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [auditModalInitialTab, setAuditModalInitialTab] = useState<AuditModalTab | undefined>(
    undefined
  );
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    initialTab: UserSettingsTab;
  }>({ open: false, initialTab: 'notificaciones' });
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [dataAuditModalOpen, setDataAuditModalOpen] = useState(false);
  const [dataAuditRunning, setDataAuditRunning] = useState(false);
  const [dataAuditReport, setDataAuditReport] = useState<DataAuditReport | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const sessionLoggedUidRef = useRef<string | null>(null);
  const seededKeyRef = useRef<string | null>(null);
  const officersHydratedRef = useRef(false);
  const seenPendingOfficerUidsRef = useRef<Set<string>>(new Set());

  const [selectedCommissionId, setSelectedCommissionId] = useState<string | null>(null);
  const [selectedDestacamento, setSelectedDestacamento] = useState<DestacamentoId | 'ALL'>('ALL');
  const [railSearch, setRailSearch] = useState('');
  const [railModeFilter, setRailModeFilter] = useState<
    'all' | 'terrestre' | 'lacustre' | 'aereo_dron'
  >('all');
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  const [mapMode, setMapMode] = useState<TacticalMapMode>('inspect');
  const [mobileHeaderMenuOpen, setMobileHeaderMenuOpen] = useState(false);
  const [desktopToolsMenuOpen, setDesktopToolsMenuOpen] = useState(false);
  const [mobileMoreSheetOpen, setMobileMoreSheetOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'windowed' | 'fullscreen'>('windowed');
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const isFullscreen = viewMode === 'fullscreen' || isNativeFullscreen;
  const isExpandedFallback = viewMode === 'fullscreen' && !isNativeFullscreen;
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [directIncidentModalOpen, setDirectIncidentModalOpen] = useState(false);
  const [mobileFieldReportOpen, setMobileFieldReportOpen] = useState(false);
  const [preventionModal, setPreventionModal] = useState<{
    open: boolean;
    editing: PreventionActivity | null;
    initialCoords: { lat: number; lng: number } | null;
    defaultMunicipio?: string | null;
  }>({ open: false, editing: null, initialCoords: null, defaultMunicipio: null });

  useEffect(() => {
    const readNativeFs = (): boolean => {
      const docWithWebkit = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      return Boolean(document.fullscreenElement || docWithWebkit.webkitFullscreenElement);
    };

    const handleFsChange = () => {
      const active = readNativeFs();
      setIsNativeFullscreen(active);
      setViewMode(active ? 'fullscreen' : 'windowed');
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isFullscreen, isExpandedFallback]);

  // Synchronize dedicated route /radar-aereo-maritimo with activeTab cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const currentPath = window.location.pathname;
      if (activeTab === 'radar_aereo_maritimo' && currentPath !== '/radar-aereo-maritimo') {
        window.history.replaceState(null, '', '/radar-aereo-maritimo');
      } else if (activeTab !== 'radar_aereo_maritimo' && currentPath === '/radar-aereo-maritimo') {
        window.history.replaceState(null, '', '/');
      }
    } catch {
      // Ignore history restrictions inside sandboxed iframes
    }
  }, [activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      if (window.location.pathname === '/radar-aereo-maritimo') {
        setActiveTab('radar_aereo_maritimo');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isExpandedFallback) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewMode('windowed');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpandedFallback]);

  const handleToggleViewMode = useCallback(async () => {
    const docWithWebkit = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootWithWebkit = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const nativeActive = Boolean(
      document.fullscreenElement || docWithWebkit.webkitFullscreenElement
    );

    if (isFullscreen) {
      setViewMode('windowed');
      if (nativeActive) {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (docWithWebkit.webkitExitFullscreen) {
            await docWithWebkit.webkitExitFullscreen();
          }
        } catch {
          setIsNativeFullscreen(false);
        }
      }
      return;
    }

    setViewMode('fullscreen');
    try {
      if (rootWithWebkit.requestFullscreen) {
        await rootWithWebkit.requestFullscreen();
      } else if (rootWithWebkit.webkitRequestFullscreen) {
        await rootWithWebkit.webkitRequestFullscreen();
      }
    } catch {
      // Fallback gracefully to in-app expanded fullscreen mode when iframe or iOS blocks native Fullscreen API
      setIsNativeFullscreen(false);
    }
  }, [isFullscreen]);
  const [patrolRadiusKm, setPatrolRadiusKm] = useState<number>(() => {
    try {
      const saved = Number(
        window.localStorage.getItem('sscfalcon_patrol_radius_km') ??
          window.localStorage.getItem('dcr231_patrol_radius_km')
      );
      return Number.isFinite(saved) && saved >= 1 && saved <= 50 ? saved : 5;
    } catch {
      return 5;
    }
  });
  const DEFAULT_MAP_LAYERS = useMemo<MapLayerVisibility>(
    () => ({
      boundaries: true,
      ovsChoropleth: false,
      commissions: false,
      zoneUnits: false,
      sectorGeofence: false,
      cuadrantesPaz: false,
      incidents: false,
      heatmap: false,
      patrolPoints: false,
      preventionActivities: false,
      dronePatrols: false,
      liveUsers: false,
      crimeZones: false,
      gangZones: false,
      friendlyForces: false,
      fanbForces: false,
      roadControl: false,
      osintAlerts: false,
      weatherRisk: false,
    }),
    []
  );
  const [layers, setLayers] = useState<MapLayerVisibility>(() => ({
    ...DEFAULT_MAP_LAYERS,
  }));

  // Reset map layers whenever a user signs in so the map opens clean with only the Estado Falcón boundary
  useEffect(() => {
    if (user?.uid) {
      setLayers({ ...DEFAULT_MAP_LAYERS });
    }
  }, [user?.uid, DEFAULT_MAP_LAYERS]);
  const [mainHeatmapRange, setMainHeatmapRange] = useState<HeatmapTimeRange>('7d');
  const [recentHeatmapBurst, setRecentHeatmapBurst] = useState<IncidentWaveBurst | null>(null);
  const [crimeSectionRequest, setCrimeSectionRequest] = useState<{
    section: CrimeViewSection;
    seq: number;
  } | null>(null);
  const [biSectionRequest, setBiSectionRequest] = useState<{
    section: BiDashboardSection;
    seq: number;
  } | null>(null);
  const [liveClockMs, setLiveClockMs] = useState<number>(() => Date.now());
  const [leftRailTab, setLeftRailTab] = useState<'comisiones' | 'directorio'>('comisiones');
  const [excelImportModalOpen, setExcelImportModalOpen] = useState(false);
  const [quickShiftHandoverOpen, setQuickShiftHandoverOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveClockMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);



  // Only incidents from the last 24 hours are reflected on the live tactical map
  const liveIncidents24h = useMemo(() => {
    const cutoff = liveClockMs - 24 * 60 * 60 * 1000;
    return incidents.filter((inc) => getIncidentTimestampMs(inc) >= cutoff);
  }, [incidents, liveClockMs]);

  const archivedIncidentsCount = Math.max(0, incidents.length - liveIncidents24h.length);

  const handleOpenIncidentHistory = useCallback(() => {
    setActiveTab('criminalidad');
    setCrimeSectionRequest({ section: 'historico', seq: Date.now() });
  }, []);

  // Modals state
  const [commissionModal, setCommissionModal] = useState<{
    open: boolean;
    editing: Commission | null;
    prefillUnit?: ZoneUnit | null;
  }>({ open: false, editing: null, prefillUnit: null });
  const [customOscAgencies, setCustomOscAgencies] = useState<string[]>(() =>
    loadCustomOscAgencies()
  );

  const handleRegisterCustomOsc = useCallback((rawName: string): string => {
    const normalized = normalizeOscAgencyId(rawName);
    if (!normalized) return '';
    setCustomOscAgencies((prev) => {
      if (prev.includes(normalized)) return prev;
      const next = [...prev, normalized];
      saveCustomOscAgencies(next);
      return next;
    });
    return normalized;
  }, []);

  const handleRemoveCustomOsc = useCallback((agencyName: string) => {
    setCustomOscAgencies((prev) => {
      const next = prev.filter((item) => item !== agencyName);
      saveCustomOscAgencies(next);
      return next;
    });
  }, []);

  const [zoneUnitModal, setZoneUnitModal] = useState<{
    open: boolean;
    editing: ZoneUnit | null;
    defaultDestacamento: DestacamentoId;
    defaultNivel?: ZoneUnit['nivel'];
    defaultCompania?: string;
    defaultOrganismo?: string;
    defaultAdiDetalle?: string;
    defaultCoords?: { lat: number; lng: number } | null;
  }>({ open: false, editing: null, defaultDestacamento: 'REG-CENTRAL' });
  const [pacModal, setPacModal] = useState<{
    open: boolean;
    editing: PacCheckpoint | null;
    defaultCorredor: RoadCorridorId;
  }>({ open: false, editing: null, defaultCorredor: 'troncal_003' });
  const [planCandadoModal, setPlanCandadoModal] = useState<{
    open: boolean;
    liftingAlert: PlanCandadoAlert | null;
  }>({ open: false, liftingAlert: null });
  const [osintModal, setOsintModal] = useState<{
    open: boolean;
    editing: OsintAlert | null;
    initialCoords?: { lat: number; lng: number } | null;
    draft?: Partial<OsintAlertFormPayload> | null;
  }>({ open: false, editing: null, initialCoords: null, draft: null });
  const [relocatingUnit, setRelocatingUnit] = useState<ZoneUnit | null>(null);
  const [relocatingIncident, setRelocatingIncident] = useState<Incident | null>(null);
  const [relocatingCuadrante, setRelocatingCuadrante] = useState<CuadrantePaz | null>(null);
  const [relocatingFriendly, setRelocatingFriendly] = useState<FriendlyForce | null>(null);
  const [relocatingGang, setRelocatingGang] = useState<GangZone | null>(null);
  const [relocatingPatrol, setRelocatingPatrol] = useState<PatrolPoint | null>(null);
  const [deleteUnitCandidate, setDeleteUnitCandidate] = useState<ZoneUnit | null>(null);
  const [deletingUnitBusy, setDeletingUnitBusy] = useState(false);
  const [incidentModal, setIncidentModal] = useState<{
    open: boolean;
    coords: { lat: number; lng: number };
    commissionId: string;
    editing?: Incident | null;
    defaultTipo?: IncidentType;
    defaultSeveridad?: IncidentSeverity;
    defaultOrganismo?: string;
    defaultTitulo?: string;
    defaultDescripcion?: string;
    defaultCuadrantePaz?: string;
    defaultMunicipio?: string;
    defaultSector?: string;
    osintAlertId?: string;
    osintSourceMeta?: {
      codigo: string;
      medioFuente: string;
      urlFuente?: string;
    } | null;
  } | null>(null);
  const [patrolModal, setPatrolModal] = useState<{
    open: boolean;
    coords: { lat: number; lng: number };
    commissionId: string;
    editing?: PatrolPoint | null;
    defaultCuadrantePaz?: string;
    defaultMunicipio?: string;
    defaultSector?: string;
    defaultModalidad?: OperationMode;
  } | null>(null);
  const [mediaGalleryPatrol, setMediaGalleryPatrol] = useState<PatrolPoint | null>(null);
  const [supportModalCommission, setSupportModalCommission] = useState<Commission | null>(null);
  const [finalizeModalCommission, setFinalizeModalCommission] = useState<Commission | null>(null);
  const [shareCommission, setShareCommission] = useState<Commission | null>(null);
  const [publicOrderReportModal, setPublicOrderReportModal] = useState<{
    incident: Incident;
    phase: PublicOrderReportPhase;
  } | null>(null);
  const [dailyReportOpen, setDailyReportOpen] = useState(false);
  const [sitrepModalOpen, setSitrepModalOpen] = useState(false);
  const [gangModal, setGangModal] = useState<{
    open: boolean;
    editing: GangZone | null;
    defaultCoords?: { lat: number; lng: number } | null;
  }>({ open: false, editing: null, defaultCoords: null });
  const [friendlyModal, setFriendlyModal] = useState<{
    open: boolean;
    editing: FriendlyForce | null;
    defaultCoords?: { lat: number; lng: number } | null;
  }>({ open: false, editing: null, defaultCoords: null });
  const [cuadranteModal, setCuadranteModal] = useState<{
    open: boolean;
    editing: CuadrantePaz | null;
    defaultCoords?: { lat: number; lng: number } | null;
  }>({ open: false, editing: null, defaultCoords: null });

  // Live GPS state
  const [liveGpsCommissionId, setLiveGpsCommissionId] = useState<string | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Real-time User GPS Position while on Commission
  const [myLiveGpsActive, setMyLiveGpsActive] = useState(false);
  const [myLiveCommissionId, setMyLiveCommissionId] = useState('');
  const [myLivePos, setMyLivePos] = useState<{
    lat: number;
    lng: number;
    accuracyMeters: number;
    speedKmh: number;
  } | null>(null);
  const myLiveWatchIdRef = useRef<number | null>(null);
  const myLiveLastWriteRef = useRef<number>(0);
  const myLiveDocExistsRef = useRef<boolean | null>(null);
  const myLiveCenteredOnceRef = useRef<boolean>(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [alertMuted, setAlertMuted] = useState(false);
  const alertMutedRef = useRef(alertMuted);
  alertMutedRef.current = alertMuted;

  // Real-time Push Notifications state & idempotent snapshot trackers
  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() =>
    getPushPermissionState()
  );
  const [pushPrefs, setPushPrefs] = useState<PushNotificationPrefs>(() => loadPushPrefs());
  const pushPrefsRef = useRef(pushPrefs);
  pushPrefsRef.current = pushPrefs;
  const [alertHistory, setAlertHistory] = useState<OperationalAlertItem[]>([]);
  const [liveToasts, setLiveToasts] = useState<OperationalAlertItem[]>([]);
  const incidentsHydratedRef = useRef(false);
  const seenIncidentIdsRef = useRef<Set<string>>(new Set());
  const commissionsHydratedRef = useRef(false);
  const activeSosIdsRef = useRef<Set<string>>(new Set());
  const gangsHydratedRef = useRef(false);
  const seenGangIdsRef = useRef<Set<string>>(new Set());
  const forcesHydratedRef = useRef(false);
  const seenForceIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setPushPrefs(loadPushPrefs(user?.uid));
  }, [user?.uid]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const isPrimaryAdmin = Boolean(
    user && user.email && user.email.toLowerCase() === 'donrafan@gmail.com'
  );

  const myOfficerProfile = useMemo(() => {
    if (!user) return null;
    return officers.find((o) => o.uid === user.uid) ?? myOwnOfficerDoc;
  }, [officers, myOwnOfficerDoc, user]);

  const myPrivilege = useMemo<OfficerPrivilege>(() => {
    if (isPrimaryAdmin) return 'administrador';
    const raw = myOwnOfficerDoc?.privilegio || myOwnOfficerDoc?.rol;
    if (
      raw === 'sin_asignar' ||
      raw === 'consulta' ||
      raw === 'operador' ||
      raw === 'supervisor' ||
      raw === 'administrador'
    ) {
      return raw;
    }
    return 'sin_asignar';
  }, [isPrimaryAdmin, myOwnOfficerDoc?.privilegio, myOwnOfficerDoc?.rol]);

  const myAccessStatus = useMemo<'loading' | 'autorizado' | 'pendiente' | 'expulsado'>(() => {
    if (!user) return 'loading';
    if (isPrimaryAdmin) return 'autorizado';
    if (!officerProfileLoaded) return 'loading';
    if (
      myOwnOfficerDoc?.accessStatus === 'expulsado' ||
      myOwnOfficerDoc?.estado === 'expulsado'
    ) {
      return 'expulsado';
    }
    const statusApproved =
      myOwnOfficerDoc?.accessStatus === 'autorizado' ||
      myOwnOfficerDoc?.estado === 'autorizado';
    if (statusApproved && myPrivilege !== 'sin_asignar') {
      return 'autorizado';
    }
    return 'pendiente';
  }, [
    user,
    isPrimaryAdmin,
    officerProfileLoaded,
    myOwnOfficerDoc?.accessStatus,
    myOwnOfficerDoc?.estado,
    myPrivilege,
  ]);

  const isAccessAuthorized = myAccessStatus === 'autorizado';

  const activeUserOrganismo = useMemo(() => {
    const raw =
      myOfficerProfile?.organismoAsignado ||
      myOfficerProfile?.compania ||
      myOfficerProfile?.unit ||
      'SSC Falcón';
    return raw.trim().slice(0, 80) || 'SSC Falcón';
  }, [
    myOfficerProfile?.organismoAsignado,
    myOfficerProfile?.compania,
    myOfficerProfile?.unit,
  ]);

  const [previewAsOperator, setPreviewAsOperator] = useState(false);
  const isRealCommandAdmin =
    isPrimaryAdmin || (myAccessStatus === 'autorizado' && myPrivilege === 'administrador');
  const isOperatorPreviewActive = isRealCommandAdmin && previewAsOperator;
  const isCommandAdmin = isRealCommandAdmin && !isOperatorPreviewActive;
  const effectivePrivilege: OfficerPrivilege = isOperatorPreviewActive ? 'operador' : myPrivilege;
  const canUseGeminiAi = canAccessGeminiAi({
    isCommandAdmin,
    accessStatus: myAccessStatus,
    privilege: effectivePrivilege,
  });
  // Strict RBAC pre-operation policy:
  // - Admin / Mando Superior: full read/create/update/delete, Comando C2, user management, commissions
  // - Operador: INSERT-only on novedades (incidents), patrullaje (patrolPoints), verificación (verificationLogs), prevención (preventionActivities); read-only elsewhere; NO update/delete/C2/commissions
  // - Consulta / Sin asignar: read-only or blocked
  const canOperateField =
    isAccessAuthorized &&
    effectivePrivilege !== 'consulta' &&
    effectivePrivilege !== 'sin_asignar';
  const canEditCatalogs = isCommandAdmin;
  const canDeleteRecords = isCommandAdmin;
  const isStrictOperator = !isCommandAdmin;
  const canViewOperationalOverview = isCommandAdmin;
  const canManageInfrastructure = isCommandAdmin;
  const canManageCommissions = isCommandAdmin;
  const canDeployCommissions = isCommandAdmin;
  const effectiveShowRightPanel = showRightPanel && canViewOperationalOverview;
  const mapColSpanClass =
    showLeftPanel && effectiveShowRightPanel
      ? 'lg:col-span-6 xl:col-span-6'
      : showLeftPanel || effectiveShowRightPanel
        ? 'lg:col-span-9 xl:col-span-9'
        : 'lg:col-span-12 xl:col-span-12';


  const handleChangePatrolRadiusKm = useCallback(
    (km: number) => {
      if (!isCommandAdmin) return;
      setPatrolRadiusKm(km);
      try {
        window.localStorage.setItem('sscfalcon_patrol_radius_km', String(km));
      } catch {
        // Ignore storage quota errors
      }
    },
    [isCommandAdmin]
  );

  useEffect(() => {
    if (!canOperateField) {
      setMapMode('inspect');
      setLiveGpsCommissionId(null);
      setMyLiveGpsActive(false);
    }
  }, [canOperateField]);

  useEffect(() => {
    if (!isCommandAdmin) {
      setAuditModalOpen(false);
      setDataAuditModalOpen(false);
      setDataAuditReport(null);
    }
  }, [isCommandAdmin]);

  // Strict RBAC State & View Guard for Operador role (blocks unauthorized tabs, layers, modes, and modals)
  useEffect(() => {
    if (!isStrictOperator) return;
    if (
      activeTab === 'comando' ||
      activeTab === 'estadisticas' ||
      activeTab === 'criminalidad' ||
      activeTab === 'comisiones'
    ) {
      setActiveTab('mapa');
    }
    if (mobileMapPane === 'detalle') {
      setMobileMapPane('mapa');
    }
    const allowedOperatorModes: TacticalMapMode[] = [
      'inspect',
      'mark_incident',
      'mark_patrol',
      'mark_drone',
      'relocate_patrol',
    ];
    if (!allowedOperatorModes.includes(mapMode)) {
      setMapMode('inspect');
    }
    setLayers((prev) => {
      if (
        !prev.commissions &&
        !prev.sectorGeofence &&
        !prev.incidents &&
        !prev.heatmap &&
        !prev.crimeZones &&
        !prev.ovsChoropleth
      ) {
        return prev;
      }
      return {
        ...prev,
        commissions: false,
        sectorGeofence: false,
        incidents: false,
        heatmap: false,
        crimeZones: false,
        ovsChoropleth: false,
      };
    });
    setDailyReportOpen(false);
    setZoneUnitModal({
      open: false,
      editing: null,
      defaultDestacamento: 'REG-CENTRAL',
      defaultNivel: 'puesto_pac',
      defaultCompania: undefined,
      defaultCoords: null,
    });
    setGangModal({ open: false, editing: null, defaultCoords: null });
    setFriendlyModal({ open: false, editing: null, defaultCoords: null });
    setCuadranteModal({ open: false, editing: null, defaultCoords: null });
    setOvsUploadModalOpen(false);
    setSupportModalCommission(null);
    setFinalizeModalCommission(null);
    setShareCommission(null);
    setSelectedCommissionId(null);
    setLiveGpsCommissionId(null);
    setMyLiveCommissionId('');
    setRecentHeatmapBurst(null);
  }, [isStrictOperator, activeTab, mobileMapPane, mapMode]);

  const renameLegacyEjeTerms = useCallback((text: string): string => {
    if (!text) return text;
    return text
      .replace(/Región\s+Central/gi, 'Eje Central')
      .replace(/Reg\.?\s+Paraguaná|Región\s+Paraguaná/gi, 'Eje Península')
      .replace(/Reg\.?\s+Costa\s+Oriental|Región\s+Costa\s+Oriental/gi, 'Eje Oriental')
      .replace(/Reg\.?\s+Occidente|Región\s+Occidente/gi, 'Eje Occidental')
      .replace(/Reg\.?\s+Sierra|Región\s+Sierra/gi, 'Eje La Sierra');
  }, []);

  const effectiveZoneUnits = useMemo<ZoneUnit[]>(() => {
    // Filter out any legacy Trujillo seed documents so only Estado Falcón units display
    const falconUnits = zoneUnits.filter((u) => !u.id.startsWith('seed_cz23_'));
    const byCode = new Map<string, ZoneUnit>();

    INITIAL_ZONE_UNITS.forEach((u, idx) => {
      const refId =
        u.codigo === UESV_DESTACAMENTO_UNIT.codigo
          ? 'ssc_falcon_ref_vial_hq'
          : `ssc_falcon_ref_${idx + 1}`;
      byCode.set(u.codigo.trim().toUpperCase(), {
        ...u,
        id: refId,
        ownerId: 'system_ref',
      });
    });

    falconUnits.forEach((unit) => {
      const codeKey = unit.codigo.trim().toUpperCase();
      const refUnit = byCode.get(codeKey);
      byCode.set(codeKey, {
        ...(refUnit
          ? {
              organismo: refUnit.organismo,
              organismoCategoria: refUnit.organismoCategoria,
              adiDetalle: refUnit.adiDetalle,
              patrullasActivas: refUnit.patrullasActivas,
              motosActivas: refUnit.motosActivas,
            }
          : {}),
        ...unit,
        nombre: renameLegacyEjeTerms(unit.nombre),
        compania: unit.compania ? renameLegacyEjeTerms(unit.compania) : unit.compania,
        comandante: unit.comandante ? renameLegacyEjeTerms(unit.comandante) : unit.comandante,
        notas: unit.notas ? renameLegacyEjeTerms(unit.notas) : unit.notas,
      });
    });

    return Array.from(byCode.values());
  }, [zoneUnits, renameLegacyEjeTerms]);

  const totalActivePersonnelCount = useMemo(() => {
    const commEff = commissions.filter((c) => c.estado !== 'finalizada').reduce((acc, c) => acc + (c.efectivos?.length ?? 0), 0);
    const unitEff = effectiveZoneUnits.reduce((acc, u) => acc + (u.efectivosGuardia ?? 0), 0);
    return commEff + unitEff;
  }, [commissions, effectiveZoneUnits]);

  const effectiveFleetVehicles = useMemo<FleetVehicle[]>(() => {
    return fleetVehicles.filter((v) => !v.id.startsWith('seed_fleet_'));
  }, [fleetVehicles]);

  const effectivePacCheckpoints = useMemo<PacCheckpoint[]>(() => {
    const byId = new Map<string, PacCheckpoint>();
    INITIAL_PAC_CHECKPOINTS.forEach((p) => {
      byId.set(p.id, {
        ...p,
        ownerId: 'system_ref',
      });
    });
    pacCheckpoints.forEach((p) => {
      byId.set(p.id, p);
    });
    return Array.from(byId.values());
  }, [pacCheckpoints]);

  const activePlanCandadoAlerts = useMemo(
    () => planCandadoAlerts.filter((a) => a.estado === 'activo'),
    [planCandadoAlerts]
  );

  useEffect(() => {
    const handleOnline = () => {
      void syncOfflineReportQueue((count) => {
        showNotice(`Sincronización automática: ${count} reporte(s) offline enviado(s) a Sala Situacional.`);
      });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [showNotice]);

  useEffect(() => {
    if (activePlanCandadoAlerts.length > 0) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([300, 150, 300]);
        } catch {}
      }
    }
  }, [activePlanCandadoAlerts.length]);

  const effectiveOsintAlerts = useMemo<OsintAlert[]>(() => {
    return osintAlerts.filter((item) => !item.id.startsWith('seed_osint_'));
  }, [osintAlerts]);

  const unverifiedOsintCount = useMemo(
    () => effectiveOsintAlerts.filter((a) => a.verificacion === 'sin_verificar').length,
    [effectiveOsintAlerts]
  );

  const filteredMapZoneUnits = useMemo<ZoneUnit[]>(() => {
    if (selectedDestacamento === 'ALL') return effectiveZoneUnits;
    return effectiveZoneUnits.filter(
      (u) => u.nivel === 'comando_zona' || u.destacamento === selectedDestacamento
    );
  }, [effectiveZoneUnits, selectedDestacamento]);

  const effectiveFriendlyForces = useMemo<FriendlyForce[]>(() => {
    // Filter out legacy Trujillo institutional seeds so only Estado Falcón OSC/FANB display
    const falconForces = friendlyForces
      .filter((f) => !f.id.startsWith('inst_trujillo_'))
      .map((f) => ({
        ...f,
        nombre: renameLegacyEjeTerms(f.nombre),
        capacidad: renameLegacyEjeTerms(f.capacidad),
      }));
    const seededInstitutionsCount = falconForces.filter((f) =>
      f.id.startsWith('inst_falcon_')
    ).length;
    if (seededInstitutionsCount >= 50) return falconForces;
    const existingIds = new Set(falconForces.map((f) => f.id));
    const refInstitutions: FriendlyForce[] = INITIAL_TRUJILLO_INSTITUTIONS
      .filter((inst) => !existingIds.has(inst.id))
      .map((inst) => ({
        ...inst,
        ownerId: 'system_ref',
      }));
    return [...falconForces, ...refInstitutions];
  }, [friendlyForces, renameLegacyEjeTerms]);

  // Monitor Hidrometeorológico Open-Meteo (caché localStorage/memoria 20 min)
  const [hydroDataset, setHydroDataset] = useState<HydroMeteoDataset | null>(() =>
    readHydroMeteoCache(false)
  );
  const [hydroLoading, setHydroLoading] = useState(false);
  const [hydroError, setHydroError] = useState<string | null>(null);

  const loadHydroMeteo = useCallback(async (force = false) => {
    setHydroLoading(true);
    setHydroError(null);
    try {
      const ds = await fetchFalconHydroMeteo(force);
      setHydroDataset(ds);
    } catch (err) {
      setHydroError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar la API meteorológica Open-Meteo.'
      );
    } finally {
      setHydroLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadHydroMeteo(false);
    const timer = window.setInterval(() => {
      void loadHydroMeteo(false);
    }, 20 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [user, loadHydroMeteo]);

  const handleDeployHydroPreventive = useCallback(
    (reading: HydroMeteoNodeReading) => {
      if (!canOperateField) {
        showNotice('No tienes permisos para registrar novedades o despliegues preventivos.');
        return;
      }
      const nearest = resolveNearestPcOrBomberosUnit(
        reading.station,
        effectiveZoneUnits,
        effectiveFriendlyForces
      );
      const defaults = buildPreventiveIncidentDefaultsFromHydro(reading, nearest);
      setIncidentModal({
        open: true,
        coords: defaults.coords,
        commissionId: canViewOperationalOverview ? selectedCommissionId ?? '' : '',
        editing: null,
        defaultTipo: defaults.defaultTipo,
        defaultSeveridad: defaults.defaultSeveridad,
        defaultOrganismo: defaults.defaultOrganismo,
        defaultTitulo: defaults.defaultTitulo,
        defaultDescripcion: defaults.defaultDescripcion,
        defaultMunicipio: defaults.defaultMunicipio,
        defaultSector: defaults.defaultSector,
      });
    },
    [
      canOperateField,
      canViewOperationalOverview,
      effectiveZoneUnits,
      effectiveFriendlyForces,
      selectedCommissionId,
      showNotice,
    ]
  );

  const effectiveCuadrantes = useMemo<CuadrantePaz[]>(() => {
    const merged = new Map<string, CuadrantePaz>();
    TRUJILLO_CUADRANTES_PAZ.forEach((base) => {
      merged.set(base.codigo.trim().toUpperCase(), base);
    });
    cuadrantesDocs.forEach((docItem) => {
      const normCode = docItem.codigo.trim().toUpperCase();
      if (docItem.activa === false) {
        merged.delete(normCode);
      } else {
        merged.set(normCode, {
          ...docItem,
          codigo: normCode,
        });
      }
    });
    return Array.from(merged.values()).sort((a, b) =>
      a.codigo.localeCompare(b.codigo, 'es', { numeric: true })
    );
  }, [cuadrantesDocs]);

  const effectiveWantedRecords = wantedRecords;

  const pendingOfficers = useMemo(() => {
    if (!isCommandAdmin) return [];
    return officers.filter(
      (o) =>
        o.email !== 'donrafan@gmail.com' &&
        o.accessStatus !== 'autorizado' &&
        o.accessStatus !== 'expulsado'
    );
  }, [isCommandAdmin, officers]);

  const myOfficerProfileRef = useRef<OfficerProfile | null>(null);
  myOfficerProfileRef.current = myOfficerProfile;

  const myOfficerDisplayLabel = useMemo(() => {
    if (myOfficerProfile) {
      const prefix = myOfficerProfile.grado ? `${myOfficerProfile.grado} ` : '';
      return `${prefix}${myOfficerProfile.displayName}`.trim().slice(0, 100);
    }
    return (user?.displayName || 'Oficial de Guardia SSC Falcón').slice(0, 100);
  }, [myOfficerProfile, user?.displayName]);

  const commissionsRef = useRef<Commission[]>(commissions);
  commissionsRef.current = commissions;
  const myOfficerDisplayLabelRef = useRef<string>(myOfficerDisplayLabel);
  myOfficerDisplayLabelRef.current = myOfficerDisplayLabel;
  const canEditCatalogsRef = useRef<boolean>(canEditCatalogs);
  canEditCatalogsRef.current = canEditCatalogs;

  const writeAuditLog = useCallback(
    async (params: {
      accion: AuditAction;
      entidad: AuditEntity;
      entidadId?: string;
      resumen: string;
      severidad?: AuditSeverity;
      actorOverride?: { nombre?: string; grado?: string; cedula?: string };
    }) => {
      if (!user || !user.email) return;
      const prof = myOfficerProfileRef.current;
      const actorNombre =
        (
          params.actorOverride?.nombre ||
          prof?.displayName ||
          user.displayName ||
          'Oficial de Guardia'
        )
          .trim()
          .slice(0, 100) || 'Oficial de Guardia';
      const actorGrado = (params.actorOverride?.grado ?? prof?.grado ?? '')
        .trim()
        .slice(0, 40);
      const actorCedula = (params.actorOverride?.cedula ?? prof?.cedula ?? '')
        .trim()
        .slice(0, 24);
      const cleanResumen = params.resumen.trim().slice(0, 300);
      if (cleanResumen.length < 2) return;

      const id = makeSafeId('aud');
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          ownerId: user.uid,
          actorUid: user.uid,
          actorEmail: user.email.slice(0, 150),
          actorNombre,
          actorGrado,
          actorCedula,
          accion: params.accion,
          entidad: params.entidad,
          entidadId: (params.entidadId || '').slice(0, 128),
          resumen: cleanResumen,
          severidad: params.severidad ?? 'normal',
          dispositivo: getShortDeviceSummary(),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Never block operational workflow if audit write hits transient network error
      }
    },
    [user]
  );

  const focusAlertOnMap = useCallback((item: OperationalAlertItem) => {
    if (item.commissionId) {
      setSelectedCommissionId(item.commissionId);
    }
    if (typeof item.lat === 'number' && typeof item.lng === 'number') {
      setActiveTab('mapa');
      setMobileMapPane('mapa');
      setFocusTarget({ lat: item.lat, lng: item.lng, zoom: 14, seq: Date.now() });
    }
    setAlertHistory((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, read: true } : a))
    );
  }, []);

  const triggerOperationalAlert = useCallback(
    (payload: Omit<OperationalAlertItem, 'timestampMs' | 'read'>) => {
      const prefs = pushPrefsRef.current;
      if (payload.kind === 'support' && !prefs.notifySupport) return;
      if (
        (payload.kind === 'incident' ||
          payload.kind === 'environmental' ||
          payload.kind === 'traffic' ||
          payload.kind === 'homicide' ||
          payload.kind === 'public_order') &&
        !prefs.notifyIncidents
      ) {
        return;
      }
      if (payload.kind === 'intelligence' && !prefs.notifyIntelligence) return;

      const item: OperationalAlertItem = {
        ...payload,
        timestampMs: Date.now(),
        read: false,
      };

      setAlertHistory((prev) => {
        if (prev.some((existing) => existing.id === item.id)) return prev;
        return [item, ...prev].slice(0, 30);
      });

      setLiveToasts((prev) => {
        if (prev.some((existing) => existing.id === item.id)) return prev;
        return [item, ...prev].slice(0, 3);
      });

      const isHighPriority =
        item.kind === 'support' ||
        item.kind === 'access_request' ||
        item.kind === 'homicide' ||
        item.kind === 'public_order';
      const autoDismissMs = isHighPriority ? 14000 : 9000;
      window.setTimeout(() => {
        setLiveToasts((curr) => curr.filter((t) => t.id !== item.id));
      }, autoDismissMs);

      if (prefs.soundEnabled && !alertMutedRef.current) {
        if (isHighPriority) {
          playTacticalAlertTone();
        } else {
          playIncidentAlertTone();
        }
      }

      if (prefs.enabled && getPushPermissionState() === 'granted') {
        void dispatchSystemPushNotification({
          title: item.title,
          body: `${item.body} (${item.sector})`,
          tag: item.id,
          urgent: isHighPriority,
          onClick: () => {
            if (item.kind === 'access_request') {
              setAuditModalInitialTab('control_acceso');
              setAuditModalOpen(true);
              setAlertHistory((prev) =>
                prev.map((a) => (a.id === item.id ? { ...a, read: true } : a))
              );
            } else {
              focusAlertOnMap(item);
            }
          },
        });
      }
    },
    [focusAlertOnMap]
  );

  const handleRequestPushPermission = useCallback(async () => {
    const result = await requestPushPermission();
    setPushPermission(result);
    if (result === 'granted') {
      const next = { ...pushPrefsRef.current, enabled: true };
      setPushPrefs(next);
      savePushPrefs(next, user?.uid);
      showNotice('Notificaciones push activadas según tus preferencias (S.O.S, Novedades e Inteligencia).');
      void dispatchSystemPushNotification({
        title: 'SSC Falcón — Push Activo',
        body: 'Recibirás alertas en tiempo real de la Secretaría de Seguridad Ciudadana del Estado Falcón y los Órganos de Seguridad Ciudadana (OSC).',
        tag: 'ssc_falcon_push_enabled',
      });
    } else if (result === 'denied') {
      showNotice('Permiso de notificaciones denegado. Puedes habilitarlo en los ajustes del navegador.');
    }
  }, [showNotice, user?.uid]);

  const handleUpdatePushPrefs = useCallback(
    (patch: Partial<PushNotificationPrefs>) => {
      setPushPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePushPrefs(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleSendTestPushAlert = useCallback(() => {
    triggerOperationalAlert({
      id: `test_${Date.now()}`,
      kind: 'test',
      title: 'Prueba de Alerta Push — SSC Falcón',
      body: 'Canal de alertas en tiempo real operativo para Secretaría de Seguridad Ciudadana y Órganos de Seguridad Ciudadana (OSC).',
      sector: 'Sede Secretaría de Seguridad Ciudadana (Santa Ana de Coro)',
      lat: 11.4045,
      lng: -69.6734,
    });
  }, [triggerOperationalAlert]);

  // Firebase Auth Listener (with iOS WebView/ITP safety timeout so login screen never hangs)
  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setAuthReady(true);
    }, 3500);
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        clearTimeout(fallbackTimer);
        setUser(u);
        setAuthReady(true);
      },
      () => {
        clearTimeout(fallbackTimer);
        setAuthReady(true);
      }
    );
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  // Step 1: Real-time Zero-Trust Officer Gate Listener (runs immediately on auth)
  useEffect(() => {
    if (!user) {
      setMyOwnOfficerDoc(null);
      setOfficerProfileLoaded(false);
      setCommissions([]);
      setIncidents([]);
      setPatrolPoints([]);
      setLiveLocations([]);
      setGangZones([]);
      setFriendlyForces([]);
      setZoneUnits([]);
      setFleetVehicles([]);
      setPacCheckpoints([]);
      setPlanCandadoAlerts([]);
      setOsintAlerts([]);
      setCuadrantesDocs([]);
      setWantedRecords([]);
      setVerificationLogs([]);
      setOfficers([]);
      setAccessCodes([]);
      setAuditLogs([]);
      setAuditModalOpen(false);
      setProfileModalOpen(false);
      setSettingsModal({ open: false, initialTab: 'notificaciones' });
      sessionLoggedUidRef.current = null;
      seededKeyRef.current = null;
      officersHydratedRef.current = false;
      seenPendingOfficerUidsRef.current = new Set();
      gangsHydratedRef.current = false;
      seenGangIdsRef.current = new Set();
      forcesHydratedRef.current = false;
      seenForceIdsRef.current = new Set();
      setMyLiveGpsActive(false);
      setMyLivePos(null);
      setAlertHistory([]);
      setLiveToasts([]);
      myLiveDocExistsRef.current = null;
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    const officerRef = doc(db, 'officers', user.uid);
    const adminUser = Boolean(user.email && user.email.toLowerCase() === 'donrafan@gmail.com');

    const ensureOfficerDocument = async () => {
      try {
        let snap;
        try {
          snap = await getDocFromServer(officerRef);
        } catch {
          // Offline or transient network error — fall back to local cache without risking a conflicting create
          snap = await getDoc(officerRef);
          if (!snap.exists()) return;
        }
        if (cancelled) return;
        if (!snap.exists()) {
          await setDoc(officerRef, {
            uid: user.uid,
            displayName: (user.displayName || 'Oficial de Guardia').slice(0, 100),
            email: (user.email || '').slice(0, 150),
            unit: 'Secretaría de Seguridad Ciudadana — Estado Falcón',
            destacamento: 'SSC-FALCON',
            compania: '',
            puesto: '',
            grado: '',
            cedula: '',
            telefono: '',
            cargo: 'Oficial de Guardia — SSC Falcón',
            perfilCompleto: false,
            accessStatus: adminUser ? 'autorizado' : 'pendiente',
            estado: adminUser ? 'autorizado' : 'pendiente',
            privilegio: adminUser ? 'administrador' : 'sin_asignar',
            rol: adminUser ? 'administrador' : 'sin_asignar',
            authorizedBy: adminUser ? 'admin' : '',
            authorizedCodeHash: '',
            ...(adminUser
              ? {
                  privilegioActualizadoPor: 'donrafan@gmail.com',
                  privilegioActualizadoAt: serverTimestamp(),
                  authorizedAt: serverTimestamp(),
                }
              : {}),
            expulsadoMotivo: '',
            expulsadoPor: '',
            solicitudNota: '',
            lastLoginAt: serverTimestamp(),
            loginCount: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data() as Partial<OfficerProfile>;
          // Ensure Primary Admin always has explicit 'autorizado' status & 'administrador' privilege
          if (
            adminUser &&
            (data.accessStatus !== 'autorizado' ||
              data.estado !== 'autorizado' ||
              data.privilegio !== 'administrador' ||
              data.rol !== 'administrador')
          ) {
            const patch: Record<string, unknown> = {
              updatedAt: serverTimestamp(),
            };
            if (data.accessStatus !== 'autorizado' || data.estado !== 'autorizado') {
              patch.accessStatus = 'autorizado';
              patch.estado = 'autorizado';
              patch.authorizedBy = 'admin';
              patch.authorizedAt = serverTimestamp();
              patch.expulsadoMotivo = '';
              patch.expulsadoPor = '';
            }
            if (data.privilegio !== 'administrador' || data.rol !== 'administrador') {
              patch.privilegio = 'administrador';
              patch.rol = 'administrador';
              patch.privilegioActualizadoPor = 'donrafan@gmail.com';
              patch.privilegioActualizadoAt = serverTimestamp();
            }
            await updateDoc(officerRef, patch);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `officers/${user.uid}`);
      }
    };

    void ensureOfficerDocument();

    const unsubSelfOfficer = onSnapshot(
      officerRef,
      (snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setMyOwnOfficerDoc({
            id: snap.id,
            ...(snap.data() as Omit<OfficerProfile, 'id'>),
          });
          setOfficerProfileLoaded(true);
        }
      },
      (err) => {
        if (!cancelled) {
          setOfficerProfileLoaded(true);
        }
        handleFirestoreError(err, OperationType.GET, `officers/${user.uid}`);
      }
    );

    return () => {
      cancelled = true;
      unsubSelfOfficer();
    };
  }, [user]);

  // Step 2: Authorized Workspace Bootstrap + Real-Time Subscriptions
  // Immediately tears down all listeners and clears operational data if user is pending or expelled
  useEffect(() => {
    if (!user || !isAccessAuthorized) {
      if (user && !isAccessAuthorized) {
        setCommissions([]);
        setIncidents([]);
        setPatrolPoints([]);
        setLiveLocations([]);
        setGangZones([]);
        setFriendlyForces([]);
        setZoneUnits([]);
        setFleetVehicles([]);
        setPacCheckpoints([]);
        setPlanCandadoAlerts([]);
        setCuadrantesDocs([]);
        setWantedRecords([]);
        setVerificationLogs([]);
        setShiftHandovers([]);
        setOvsReports([]);
        userSelectedOvsManuallyRef.current = false;
        setSelectedOvsReportId('');
        setOfficers([]);
        setAccessCodes([]);
        setAuditLogs([]);
        setAuditModalOpen(false);
        setProfileModalOpen(false);
        setMyLiveGpsActive(false);
        setMyLivePos(null);
        setDataLoading(false);
      }
      return;
    }

    let cancelled = false;
    incidentsHydratedRef.current = false;
    seenIncidentIdsRef.current = new Set();
    commissionsHydratedRef.current = false;
    activeSosIdsRef.current = new Set();
    officersHydratedRef.current = false;
    seenPendingOfficerUidsRef.current = new Set();

    const adminUser = isCommandAdmin;
    const seedScopeKey = `${user.uid}_${canOperateField ? 1 : 0}_${canEditCatalogs ? 1 : 0}`;

    const bootstrapAuthorizedWorkspace = async () => {
      setDataLoading(true);
      const logStepDiagnostic = (op: OperationType, path: string, err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('client is offline') || msg.includes('Failed to get document')) return;
        console.warn(`[SSC Falcón Bootstrap] ${op} ${path}:`, msg);
      };

      const getServerDocSafe = async (ref: ReturnType<typeof doc>) => {
        try {
          return await getDocFromServer(ref);
        } catch {
          return null;
        }
      };

      try {
        const officerRef = doc(db, 'officers', user.uid);
        let officerSnap = await getServerDocSafe(officerRef);
        if (!officerSnap) {
          try {
            officerSnap = await getDoc(officerRef);
          } catch {
            officerSnap = null;
          }
        }
        const snapProfile = officerSnap?.exists()
          ? (officerSnap.data() as Partial<OfficerProfile>)
          : null;

        // 1. Atomic server-side login counter & audit entry (isolated so stale cache/legacy doc never blocks bootstrap)
        if (sessionLoggedUidRef.current !== user.uid && !cancelled) {
          sessionLoggedUidRef.current = user.uid;
          if (officerSnap?.exists() && snapProfile?.accessStatus !== 'expulsado') {
            try {
              await updateDoc(officerRef, {
                lastLoginAt: serverTimestamp(),
                loginCount: increment(1),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              logStepDiagnostic(OperationType.UPDATE, `officers/${user.uid}`, err);
            }
          }
          void writeAuditLog({
            accion: 'sesion_inicio',
            entidad: 'sesion',
            entidadId: user.uid,
            resumen: `Ingreso autorizado al sistema SSC Falcón (${user.email || 'sin correo'}).`,
            severidad: 'normal',
            actorOverride: snapProfile
              ? {
                  nombre: snapProfile.displayName,
                  grado: snapProfile.grado,
                  cedula: snapProfile.cedula,
                }
              : undefined,
          });
        }

        // 2. Catalog & OVS baseline seeding for Estado Falcón (strictly server-verified)
        if (seededKeyRef.current !== seedScopeKey && !cancelled && canEditCatalogs) {
          seededKeyRef.current = seedScopeKey;

          // 2a. SSC Falcón & Polifalcón Organic Units
          try {
            const hqSeedSnap = await getServerDocSafe(
              doc(db, 'zoneUnits', 'seed_ssc_falcon_01')
            );
            if (hqSeedSnap && !hqSeedSnap.exists() && adminUser && !cancelled) {
              const unitsBatch = writeBatch(db);
              INITIAL_ZONE_UNITS.forEach((unit, idx) => {
                const id =
                  unit.codigo === UESV_DESTACAMENTO_UNIT.codigo
                    ? 'seed_ssc_falcon_vial_hq'
                    : `seed_ssc_falcon_${String(idx + 1).padStart(2, '0')}`;
                unitsBatch.set(doc(db, 'zoneUnits', id), {
                  ...unit,
                  ownerId: user.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              });
              await unitsBatch.commit();
            } else if (hqSeedSnap?.exists() && !cancelled) {
              const vialDocRef = doc(db, 'zoneUnits', 'seed_ssc_falcon_vial_hq');
              const vialSnap = await getServerDocSafe(vialDocRef);
              if (vialSnap && !vialSnap.exists() && !cancelled) {
                await setDoc(vialDocRef, {
                  ...UESV_DESTACAMENTO_UNIT,
                  ownerId: user.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
          } catch (err) {
            logStepDiagnostic(OperationType.WRITE, 'zoneUnits', err);
          }

          // 2b. Estado Falcón OSC & FANB Institutional Network (seed missing baseline docs safely)
          try {
            let forcesSnap = null;
            try {
              forcesSnap = await getDocsFromServer(collection(db, 'friendlyForces'));
            } catch {
              forcesSnap = await getDocs(collection(db, 'friendlyForces')).catch(() => null);
            }
            if (forcesSnap && !cancelled) {
              const existingIds = new Set(forcesSnap.docs.map((d) => d.id));
              const seededCount = forcesSnap.docs.filter((d) =>
                d.id.startsWith('inst_falcon_')
              ).length;
              if (seededCount < 50) {
                const missingInstitutions = INITIAL_TRUJILLO_INSTITUTIONS.filter(
                  (inst) => !existingIds.has(inst.id)
                );
                if (missingInstitutions.length > 0 && !cancelled) {
                  const instBatch = writeBatch(db);
                  missingInstitutions.forEach((inst) => {
                    const { id, ...fields } = inst;
                    instBatch.set(doc(db, 'friendlyForces', id), {
                      ...fields,
                      ownerId: user.uid,
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    });
                  });
                  await instBatch.commit();
                }
              }
            }
          } catch (err) {
            logStepDiagnostic(OperationType.WRITE, 'friendlyForces', err);
          }

          // 2b3. Estado Falcón Control Vial PAC Baseline (10 Puntos Estratégicos reales, sin datos ficticios)
          try {
            const pacSeedSnap = await getServerDocSafe(
              doc(db, 'pacCheckpoints', 'seed_pac_mauroa')
            );
            if (pacSeedSnap && !pacSeedSnap.exists() && adminUser && !cancelled) {
              const pacBatch = writeBatch(db);
              INITIAL_PAC_CHECKPOINTS.forEach((pac) => {
                const { id, ...fields } = pac;
                pacBatch.set(doc(db, 'pacCheckpoints', id), {
                  ...fields,
                  ownerId: user.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              });
              await pacBatch.commit();
            }
          } catch (err) {
            logStepDiagnostic(OperationType.WRITE, 'pacCheckpoints', err);
          }

          // 2c. Clean up any legacy auto-seeded synthetic OVS report (2026_SEM_47 / TRUJILLO) so deleted weeks never reappear on refresh
          if (adminUser && !cancelled) {
            try {
              const autoSeedRef = doc(db, 'ovsWeeklyReports', '2026_SEM_47');
              const autoSeedSnap = await getServerDocSafe(autoSeedRef);
              if (autoSeedSnap?.exists() && !cancelled) {
                const seedData = autoSeedSnap.data();
                const isAutoSeeded =
                  seedData?.uploadedBy === 'OVS Oficial Falcón' ||
                  seedData?.ownerId === 'seed_ovs' ||
                  String(seedData?.sourceFileName || '').toUpperCase() === 'FALCON_SEM_47_2026.PDF' ||
                  String(seedData?.sourceFileName || '').toUpperCase().startsWith('TRUJILLO');
                if (isAutoSeeded) {
                  await deleteDoc(autoSeedRef);
                }
              }
            } catch (err) {
              logStepDiagnostic(OperationType.DELETE, 'ovsWeeklyReports/2026_SEM_47', err);
            }
          }
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };

    void bootstrapAuthorizedWorkspace();

    // Operational Commissions: strict Operador has NO access to other users' commissions or deployment overview
    const unsubComm = isStrictOperator
      ? (() => {
          setCommissions([]);
          setSelectedCommissionId(null);
          return () => {};
        })()
      : onSnapshot(
          query(collection(db, 'commissions'), limit(300)),
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const raw = d.data() as Omit<Commission, 'id'>;
                return {
                  id: d.id,
                  ...raw,
                  destacamento: normalizeDestacamentoId(raw.destacamento, 'REG-CENTRAL'),
                };
              })
              .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));
            setCommissions(list);
            setSelectedCommissionId((curr) => {
              if (curr && list.some((c) => c.id === curr)) return curr;
              const preferred =
                list.find(
                  (c) =>
                    (c.alertaApoyo || c.estado === 'apoyo_requerido') &&
                    c.estado !== 'finalizada'
                ) ||
                list.find((c) => c.estado !== 'finalizada') ||
                list[0];
              return preferred?.id ?? null;
            });

            const currentSos = list.filter(
              (c) => (c.alertaApoyo || c.estado === 'apoyo_requerido') && c.estado !== 'finalizada'
            );
            const currentSosIds = new Set(currentSos.map((c) => c.id));

            if (!commissionsHydratedRef.current) {
              commissionsHydratedRef.current = true;
              activeSosIdsRef.current = currentSosIds;
            } else {
              currentSos.forEach((comm) => {
                if (!activeSosIdsRef.current.has(comm.id)) {
                  activeSosIdsRef.current.add(comm.id);
                  triggerOperationalAlert({
                    id: `sos_${comm.id}_${Date.now()}`,
                    kind: 'support',
                    title: `APOYO REQUERIDO · ${comm.codigo}`,
                    body: `${comm.jefeGrado} ${comm.jefeNombre}: ${comm.motivoAlerta || 'Solicita refuerzo táctico inmediato.'}`,
                    sector: comm.sector,
                    lat: comm.lat,
                    lng: comm.lng,
                    commissionId: comm.id,
                  });
                }
              });
              activeSosIdsRef.current.forEach((id) => {
                if (!currentSosIds.has(id)) {
                  activeSosIdsRef.current.delete(id);
                }
              });
            }
          },
          (err) => console.error('Snapshot commissions error:', err)
        );

    // Incidents: Operador is strictly scoped to own submissions (no consolidated incident history or others' reports)
    const unsubInc = onSnapshot(
      isStrictOperator
        ? query(collection(db, 'incidents'), where('ownerId', '==', user.uid), limit(100))
        : query(collection(db, 'incidents'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<Incident, 'id'>;
            return {
              id: d.id,
              ...raw,
              destacamento: normalizeDestacamentoId(raw.destacamento, 'REG-CENTRAL'),
            };
          })
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setIncidents(list);

        if (isStrictOperator) {
          incidentsHydratedRef.current = true;
          seenIncidentIdsRef.current = new Set(snap.docs.map((d) => d.id));
          return;
        }

        if (!incidentsHydratedRef.current) {
          incidentsHydratedRef.current = true;
          seenIncidentIdsRef.current = new Set(snap.docs.map((d) => d.id));
        } else {
          snap.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const docId = change.doc.id;
            if (seenIncidentIdsRef.current.has(docId)) return;
            seenIncidentIdsRef.current.add(docId);
            if (docId.startsWith('seed_inc_')) return;

            const inc = change.doc.data() as Omit<Incident, 'id'>;
            const alertKind = isViolentIncidentType(inc.tipo)
              ? 'homicide'
              : isPublicOrderIncidentType(inc.tipo)
                ? 'public_order'
                : isTrafficIncidentType(inc.tipo)
                  ? 'traffic'
                  : isEnvironmentalIncidentType(inc.tipo)
                    ? 'environmental'
                    : 'incident';
            const detailNote = isPublicOrderIncidentType(inc.tipo)
              ? [
                  inc.pasoHabilitado ? ROAD_ACCESS_STATUS_LABELS[inc.pasoHabilitado] : '',
                  inc.servicioPublico || '',
                  (inc.personasConcentradas ?? 0) > 0 ? `~${inc.personasConcentradas} pers.` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : (inc.fallecidos ?? 0) > 0 || (inc.lesionados ?? 0) > 0
                ? `${inc.fallecidos ?? 0} fall., ${inc.lesionados ?? 0} les.`
                : '';
            triggerOperationalAlert({
              id: `inc_${docId}`,
              kind: alertKind,
              title: `${INCIDENT_TYPE_LABELS[inc.tipo]} · ${INCIDENT_SEVERITY_LABELS[inc.severidad]}`,
              body: `${inc.titulo}${detailNote ? ` [${detailNote}]` : ''} — ${inc.descripcion.slice(0, 120)}`,
              sector: `${inc.cuadrantePaz ? `${inc.cuadrantePaz} · ` : ''}${inc.viaAfectada ? `${inc.viaAfectada} · ` : ''}${inc.municipio} · ${inc.sector}`,
              lat: inc.lat,
              lng: inc.lng,
            });
          });
        }
      },
      (err) => console.error('Snapshot incidents error:', err)
    );

    // Shared Command Intelligence: ALL authorized users see all GEDOs (gangZones), OSC (friendlyForces), and SSC/Polifalcón Units (zoneUnits)
    const unsubGang = onSnapshot(
      collection(db, 'gangZones'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<GangZone, 'id'>),
          }))
          .sort(
            (a, b) =>
              toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt) ||
              (a.nombre || '').localeCompare(b.nombre || '')
          );
        setGangZones(list);

        if (!gangsHydratedRef.current) {
          list.forEach((g) => seenGangIdsRef.current.add(g.id));
          gangsHydratedRef.current = true;
        } else {
          list.forEach((g) => {
            if (!seenGangIdsRef.current.has(g.id)) {
              seenGangIdsRef.current.add(g.id);
              if (g.activa) {
                triggerOperationalAlert({
                  id: `intel_gang_${g.id}`,
                  kind: 'intelligence',
                  title: `Nueva Zona GEDO: ${g.nombre}`,
                  body: `Amenaza ${g.nivelAmenaza.toUpperCase()} · Radio ${g.radioKm} km${
                    g.delitos?.length ? ` · ${g.delitos.slice(0, 2).join(', ')}` : ''
                  }`,
                  sector: g.sector || 'Estado Falcón',
                  lat: g.lat,
                  lng: g.lng,
                });
              }
            }
          });
        }
      },
      (err) => {
        console.error('Snapshot gangZones error:', err);
        showNotice('Reintentando sincronización de zonas de bandas (GEDOs)...');
      }
    );

    const unsubForces = onSnapshot(
      collection(db, 'friendlyForces'),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<FriendlyForce, 'id'>;
            return {
              id: d.id,
              ...raw,
              organismo: normalizeFriendlyAgency(raw.organismo, raw.nombre),
            };
          })
          .sort(
            (a, b) =>
              toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt) ||
              (a.nombre || '').localeCompare(b.nombre || '')
          );
        setFriendlyForces(list);

        if (!forcesHydratedRef.current) {
          list.forEach((f) => seenForceIdsRef.current.add(f.id));
          forcesHydratedRef.current = true;
        } else {
          list.forEach((f) => {
            if (!seenForceIdsRef.current.has(f.id)) {
              seenForceIdsRef.current.add(f.id);
              if (f.id.startsWith('inst_trujillo_') || f.id.startsWith('inst_falcon_')) return;
              triggerOperationalAlert({
                id: `intel_force_${f.id}`,
                kind: 'intelligence',
                title: `Nuevo OSC (${AGENCY_SHORT_LABELS[f.organismo]}): ${f.nombre}`,
                body: `${f.capacidad || 'Organismo registrado'}${f.telefono ? ` · Tel: ${f.telefono}` : ''}`,
                sector: f.sector || 'Estado Falcón',
                lat: f.lat,
                lng: f.lng,
              });
            }
          });
        }
      },
      (err) => {
        console.error('Snapshot friendlyForces error:', err);
        showNotice('Reintentando sincronización de OSC y organismos...');
      }
    );

    const unsubZoneUnits = onSnapshot(
      collection(db, 'zoneUnits'),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<ZoneUnit, 'id'>;
            return {
              id: d.id,
              ...raw,
              destacamento: normalizeDestacamentoId(raw.destacamento, 'SSC-FALCON'),
            };
          })
          .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));
        setZoneUnits(list);
      },
      (err) => {
        console.error('Snapshot zoneUnits error:', err);
      }
    );

    const unsubFleetVehicles = onSnapshot(
      collection(db, 'fleetVehicles'),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<FleetVehicle, 'id'>;
            return {
              id: d.id,
              ...raw,
              destacamento: normalizeDestacamentoId(raw.destacamento, 'SSC-FALCON'),
            };
          })
          .sort((a, b) => (a.siglasPlaca || '').localeCompare(b.siglasPlaca || ''));
        setFleetVehicles(list);
      },
      (err) => {
        console.error('Snapshot fleetVehicles error:', err);
      }
    );

    const unsubPacCheckpoints = onSnapshot(
      collection(db, 'pacCheckpoints'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PacCheckpoint, 'id'>),
          }))
          .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));
        setPacCheckpoints(list);
      },
      (err) => {
        console.error('Snapshot pacCheckpoints error:', err);
      }
    );

    const unsubPlanCandadoAlerts = onSnapshot(
      query(collection(db, 'planCandadoAlerts'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PlanCandadoAlert, 'id'>),
          }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setPlanCandadoAlerts(list);
      },
      (err) => {
        console.error('Snapshot planCandadoAlerts error:', err);
      }
    );

    const unsubOsintAlerts = onSnapshot(
      query(collection(db, 'osintAlerts'), orderBy('createdAt', 'desc'), limit(120)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OsintAlert, 'id'>),
          }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setOsintAlerts(list);
      },
      (err) => {
        console.error('Snapshot osintAlerts error:', err);
      }
    );

    const unsubCuadrantes = onSnapshot(
      collection(db, 'cuadrantesPaz'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CuadrantePaz, 'id'>),
        }));
        setCuadrantesDocs(list);
      },
      (err) => {
        console.error('Snapshot cuadrantesPaz error:', err);
      }
    );

    // Patrol points: Operador sees ONLY their own registered patrols & drone flights
    const unsubPatrols = onSnapshot(
      isStrictOperator
        ? query(collection(db, 'patrolPoints'), where('ownerId', '==', user.uid), limit(200))
        : query(collection(db, 'patrolPoints'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PatrolPoint, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setPatrolPoints(list);
      },
      (err) => console.error('Snapshot patrolPoints error:', err)
    );

    // Crime Prevention Activities: Operador sees ONLY their own registrations; Overview roles see all
    const unsubPrevention = onSnapshot(
      isStrictOperator
        ? query(collection(db, 'preventionActivities'), where('ownerId', '==', user.uid), limit(200))
        : query(collection(db, 'preventionActivities'), orderBy('createdAt', 'desc'), limit(400)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PreventionActivity, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setPreventionActivities(list);
      },
      (err) => console.error('Snapshot preventionActivities error:', err)
    );

    // Live GPS locations: Operador sees ONLY their own GPS beacon (never other users' routes/locations)
    const unsubLiveUsers = onSnapshot(
      isStrictOperator
        ? query(collection(db, 'liveLocations'), where('ownerId', '==', user.uid), limit(10))
        : query(collection(db, 'liveLocations'), limit(250)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveLocation, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.updatedAt) - toMillisSafe(a.updatedAt));
        setLiveLocations(list);
      },
      (err) => console.error('Snapshot liveLocations error:', err)
    );

    const unsubWanted = onSnapshot(
      query(collection(db, 'wantedRecords'), limit(500)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WantedRecord, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setWantedRecords(list);
      },
      (err) => console.error('Snapshot wantedRecords error:', err)
    );

    const unsubVerifications = onSnapshot(
      query(collection(db, 'verificationLogs'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VerificationLog, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setVerificationLogs(list);
      },
      (err) => console.error('Snapshot verificationLogs error:', err)
    );

    // Shift Handovers (Comando module): strictly blocked for Operador
    const unsubHandovers = isStrictOperator
      ? (() => {
          setShiftHandovers([]);
          return () => {};
        })()
      : onSnapshot(
          query(collection(db, 'shiftHandovers'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const raw = d.data() as Omit<ShiftHandover, 'id'>;
                return {
                  id: d.id,
                  ...raw,
                  destacamento: normalizeDestacamentoId(raw.destacamento, 'SSC-FALCON'),
                };
              })
              .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
            setShiftHandovers(list);
          },
          (err) => console.error('Snapshot shiftHandovers error:', err)
        );

    // OVS Weekly Crime Statistics: strictly blocked for Operador
    const unsubOvsReports = isStrictOperator
      ? (() => {
          setOvsReports([]);
          return () => {};
        })()
      : onSnapshot(
          collection(db, 'ovsWeeklyReports'),
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const raw = d.data() as Omit<OvsWeeklyReport, 'id'>;
                return {
                  id: d.id,
                  ...raw,
                  year: Number(raw.year) || new Date().getFullYear(),
                  weekNumber: Number(raw.weekNumber) || 1,
                };
              })
              .sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber);
            setOvsReports(list);
          },
          (err) => console.error('Snapshot ovsWeeklyReports error:', err)
        );

    const unsubOfficers = onSnapshot(
      adminUser
        ? collection(db, 'officers')
        : query(collection(db, 'officers'), where('uid', '==', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OfficerProfile, 'id'>),
        }));
        setOfficers(list);

        if (adminUser) {
          const currentPending = list.filter(
            (o) =>
              o.email !== 'donrafan@gmail.com' &&
              o.accessStatus !== 'autorizado' &&
              o.accessStatus !== 'expulsado'
          );
          const pendingIds = new Set(currentPending.map((o) => o.uid));

          if (!officersHydratedRef.current) {
            officersHydratedRef.current = true;
            seenPendingOfficerUidsRef.current = pendingIds;
          } else {
            currentPending.forEach((off) => {
              if (!seenPendingOfficerUidsRef.current.has(off.uid)) {
                seenPendingOfficerUidsRef.current.add(off.uid);
                triggerOperationalAlert({
                  id: `access_req_${off.uid}_${Date.now()}`,
                  kind: 'access_request',
                  title: `SOLICITUD DE ACCESO · ${off.grado ? `${off.grado} ` : ''}${off.displayName}`,
                  body: `${off.email} solicita autorización para ingresar al sistema.${
                    off.solicitudNota ? ` Nota: "${off.solicitudNota}"` : ''
                  }`,
                  sector: off.cargo || off.unit,
                });
              }
            });
            seenPendingOfficerUidsRef.current.forEach((uid) => {
              if (!pendingIds.has(uid)) {
                seenPendingOfficerUidsRef.current.delete(uid);
              }
            });
          }
        }
      },
      (err) => console.error('Snapshot officers error:', err)
    );

    const unsubAuditLogs = onSnapshot(
      adminUser
        ? query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(400))
        : query(collection(db, 'auditLogs'), where('ownerId', '==', user.uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setAuditLogs(list);
      },
      (err) => console.error('Snapshot auditLogs error:', err)
    );

    const unsubAeroMarCaptures = onSnapshot(
      query(collection(db, 'aeromarCaptures'), orderBy('createdAt', 'desc'), limit(60)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AeroMarCaptureRecord, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setAeromarCaptures(list);
      },
      (err) => console.error('Snapshot aeromarCaptures error:', err)
    );

    const unsubAccessCodes = adminUser
      ? onSnapshot(
          query(collection(db, 'accessCodes'), limit(200)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessCodeRecord, 'id'>) }))
              .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
            setAccessCodes(list);
          },
          (err) => console.error('Snapshot accessCodes error:', err)
        )
      : () => {};

    return () => {
      cancelled = true;
      unsubComm();
      unsubInc();
      unsubGang();
      unsubForces();
      unsubZoneUnits();
      unsubFleetVehicles();
      unsubPacCheckpoints();
      unsubPlanCandadoAlerts();
      unsubOsintAlerts();
      unsubCuadrantes();
      unsubPatrols();
      unsubPrevention();
      unsubAeroMarCaptures();
      unsubLiveUsers();
      unsubWanted();
      unsubVerifications();
      unsubHandovers();
      unsubOvsReports();
      unsubOfficers();
      unsubAuditLogs();
      unsubAccessCodes();
    };
  }, [
    user,
    isAccessAuthorized,
    isCommandAdmin,
    isStrictOperator,
    canOperateField,
    canEditCatalogs,
    triggerOperationalAlert,
    writeAuditLog,
    showNotice,
  ]);

  // Real-time User GPS Position Streaming while on Commission (liveLocations/{uid})
  useEffect(() => {
    if (!isStrictOperator || !myLiveGpsActive || !user) {
      if (myLiveWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(myLiveWatchIdRef.current);
        myLiveWatchIdRef.current = null;
      }
      myLiveCenteredOnceRef.current = false;
      return;
    }

    if (!navigator.geolocation) {
      showNotice('Este dispositivo o navegador no soporta GPS en tiempo real.');
      setMyLiveGpsActive(false);
      return;
    }

    const syncLocationToFirestore = async (
      lat: number,
      lng: number,
      accuracyMeters: number,
      speedKmh: number
    ) => {
      const linkedComm = commissionsRef.current.find((c) => c.id === myLiveCommissionId);
      const docRef = doc(db, 'liveLocations', user.uid);
      const displayName = myOfficerDisplayLabelRef.current.slice(0, 100);
      const payload = {
        displayName,
        commissionId: linkedComm?.id || '',
        commissionCodigo: linkedComm?.codigo || '',
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        accuracyMeters: Math.min(50000, Math.max(0, Math.round(accuracyMeters))),
        speedKmh: Math.min(500, Math.max(0, Number(speedKmh.toFixed(1)))),
        enComision: true,
        updatedAt: serverTimestamp(),
      };

      try {
        if (myLiveDocExistsRef.current === null) {
          const snap = await getDoc(docRef);
          myLiveDocExistsRef.current = snap.exists();
        }
        if (myLiveDocExistsRef.current) {
          await updateDoc(docRef, payload);
        } else {
          await setDoc(docRef, {
            uid: user.uid,
            ownerId: user.uid,
            ...payload,
            createdAt: serverTimestamp(),
          });
          myLiveDocExistsRef.current = true;
        }

        // Also update linked commission marker if inside Trujillo bounds and officer has write rights
        if (
          linkedComm &&
          (canEditCatalogsRef.current || linkedComm.ownerId === user.uid) &&
          linkedComm.estado !== 'finalizada' &&
          lat >= TRUJILLO_BOUNDS.minLat &&
          lat <= TRUJILLO_BOUNDS.maxLat &&
          lng >= TRUJILLO_BOUNDS.minLng &&
          lng <= TRUJILLO_BOUNDS.maxLng
        ) {
          const clamped = clampTrujilloCoords(lat, lng);
          const nextTrail = appendGpsTrailPoint(
            linkedComm.gpsTrail,
            clamped.lat,
            clamped.lng
          );
          await updateDoc(doc(db, 'commissions', linkedComm.id), {
            lat: clamped.lat,
            lng: clamped.lng,
            sector: linkedComm.sector,
            gpsTrail: nextTrail,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        logFirestoreError(err, OperationType.WRITE, `liveLocations/${user.uid}`);
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const accuracyMeters =
          Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy >= 0
            ? pos.coords.accuracy
            : 25;
        const speedKmh =
          typeof pos.coords.speed === 'number' &&
          Number.isFinite(pos.coords.speed) &&
          pos.coords.speed > 0
            ? pos.coords.speed * 3.6
            : 0;

        setMyLivePos({ lat, lng, accuracyMeters, speedKmh });

        if (!myLiveCenteredOnceRef.current) {
          myLiveCenteredOnceRef.current = true;
          setFocusTarget({ lat, lng, zoom: 15, seq: Date.now() });
          showNotice('GPS en tiempo real activo. Tu posición de comisión es visible en el mapa.');
        }

        const now = Date.now();
        if (now - myLiveLastWriteRef.current >= 4000) {
          myLiveLastWriteRef.current = now;
          void syncLocationToFirestore(lat, lng, accuracyMeters, speedKmh);
        }
      },
      () => {
        showNotice('No se pudo activar tu GPS. Permite el acceso a la ubicación en tu navegador o teléfono.');
        setMyLiveGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );

    myLiveWatchIdRef.current = watchId;
    return () => {
      navigator.geolocation.clearWatch(watchId);
      myLiveWatchIdRef.current = null;
    };
  }, [myLiveGpsActive, myLiveCommissionId, user, showNotice]);

  const handleToggleMyLiveGps = useCallback(async () => {
    if (!isStrictOperator || !user || !canOperateField) return;
    if (myLiveGpsActive) {
      setMyLiveGpsActive(false);
      try {
        const docRef = doc(db, 'liveLocations', user.uid);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await updateDoc(docRef, {
            enComision: false,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore offline deactivation error
      }
      void writeAuditLog({
        accion: 'gps_estado',
        entidad: 'sesion',
        entidadId: user.uid,
        resumen: 'Detuvo la transmisión de ubicación GPS en tiempo real.',
        severidad: 'normal',
      });
      showNotice('Transmisión de tu posición GPS en comisión detenida.');
    } else {
      myLiveLastWriteRef.current = 0;
      setMyLiveGpsActive(true);
      const linked = commissions.find((c) => c.id === myLiveCommissionId);
      void writeAuditLog({
        accion: 'gps_estado',
        entidad: 'sesion',
        entidadId: linked?.id || user.uid,
        resumen: linked
          ? `Activó GPS en tiempo real enlazado a comisión ${linked.codigo}.`
          : 'Activó GPS en tiempo real (patrullaje independiente).',
        severidad: 'normal',
      });
    }
  }, [
    myLiveGpsActive,
    user,
    canOperateField,
    showNotice,
    writeAuditLog,
    commissions,
    myLiveCommissionId,
  ]);

  // Real-time Device GPS Geolocation watcher (explicit user opt-in & revocable)
  useEffect(() => {
    if (!isStrictOperator || !liveGpsCommissionId || !user) {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      return;
    }

    if (!navigator.geolocation) {
      showNotice('Este navegador no soporta geolocalización GPS en vivo.');
      setLiveGpsCommissionId(null);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const rawLat = pos.coords.latitude;
        const rawLng = pos.coords.longitude;
        const inTrujillo =
          rawLat >= TRUJILLO_BOUNDS.minLat &&
          rawLat <= TRUJILLO_BOUNDS.maxLat &&
          rawLng >= TRUJILLO_BOUNDS.minLng &&
          rawLng <= TRUJILLO_BOUNDS.maxLng;

        if (!inTrujillo) {
          showNotice(
            'Tu ubicación GPS actual está fuera del Estado Falcón. Usa "Mover en Mapa" para posicionar la comisión dentro del estado.'
          );
          setLiveGpsCommissionId(null);
          return;
        }

        const clamped = clampTrujilloCoords(rawLat, rawLng);
        const target = commissionsRef.current.find((c) => c.id === liveGpsCommissionId);
        if (!target || target.estado === 'finalizada') return;

        const nextTrail = appendGpsTrailPoint(target.gpsTrail, clamped.lat, clamped.lng);

        void updateDoc(doc(db, 'commissions', liveGpsCommissionId), {
          lat: clamped.lat,
          lng: clamped.lng,
          sector: target.sector,
          gpsTrail: nextTrail,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          logFirestoreError(err, OperationType.UPDATE, `commissions/${liveGpsCommissionId}`);
        });
      },
      () => {
        showNotice('Permiso de GPS denegado o señal no disponible.');
        setLiveGpsCommissionId(null);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );

    gpsWatchIdRef.current = watchId;
    return () => {
      navigator.geolocation.clearWatch(watchId);
      gpsWatchIdRef.current = null;
    };
  }, [liveGpsCommissionId, user, showNotice]);

  // Officer Registration & Audited Sign-Out
  const handleSaveOfficerProfile = async (payload: OfficerRegistrationPayload) => {
    if (!user) return;
    const officerRef = doc(db, 'officers', user.uid);
    const wasComplete = Boolean(myOfficerProfile?.perfilCompleto);
    await updateDoc(officerRef, {
      displayName: payload.displayName.slice(0, 100),
      grado: payload.grado.slice(0, 40),
      cedula: payload.cedula.slice(0, 24),
      telefono: payload.telefono.slice(0, 24),
      cargo: payload.cargo.slice(0, 80),
      ...(payload.destacamento ? { destacamento: payload.destacamento } : {}),
      ...(payload.compania !== undefined ? { compania: payload.compania.slice(0, 80) } : {}),
      ...(payload.puesto !== undefined ? { puesto: payload.puesto.slice(0, 80) } : {}),
      perfilCompleto: true,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      accion: 'perfil_registrado',
      entidad: 'perfil',
      entidadId: user.uid,
      resumen: wasComplete
        ? `Actualizó credenciales de usuario: ${payload.grado} ${payload.displayName} (C.I. ${payload.cedula}) · ${payload.destacamento || 'SSC-FALCON'} · ${payload.cargo}.`
        : `Completó registro obligatorio de usuario: ${payload.grado} ${payload.displayName} (C.I. ${payload.cedula}) · ${payload.destacamento || 'SSC-FALCON'} · ${payload.cargo}.`,
      severidad: 'normal',
      actorOverride: {
        nombre: payload.displayName,
        grado: payload.grado,
        cedula: payload.cedula,
      },
    });
    showNotice(`Registro confirmado: ${payload.grado} ${payload.displayName}.`);
  };

  const handleSignOut = async () => {
    setIdleSignedOutNotice(false);
    if (user && isAccessAuthorized) {
      await writeAuditLog({
        accion: 'sesion_cierre',
        entidad: 'sesion',
        entidadId: user.uid,
        resumen: `Cerró sesión de forma voluntaria (${user.email || 'usuario'}).`,
        severidad: 'normal',
      });
    }
    await signOut(auth);
  };

  const handleIdleSignOut = useCallback(async () => {
    if (user && isAccessAuthorized) {
      try {
        await writeAuditLog({
          accion: 'sesion_cierre',
          entidad: 'sesion',
          entidadId: user.uid,
          resumen: `Cierre automático por inactividad tras 30 min (${user.email || 'usuario'}).`,
          severidad: 'normal',
        });
      } catch {
        // Proceed with sign-out even if audit write fails offline
      }
    }
    setIdleSignedOutNotice(true);
    await signOut(auth);
  }, [user, isAccessAuthorized, writeAuditLog]);

  const {
    warningVisible: idleWarningVisible,
    secondsRemaining: idleSecondsRemaining,
    resetActivity: handleResetIdleActivity,
  } = useIdleSessionTimeout({
    enabled: Boolean(user),
    paused: myLiveGpsActive,
    timeoutMs: 30 * 60 * 1000,
    warningMs: 2 * 60 * 1000,
    onTimeout: handleIdleSignOut,
  });

  useEffect(() => {
    if (user) {
      setIdleSignedOutNotice(false);
    }
  }, [user]);

  // Pending user: submit identification so Command Admin sees full details in live alert
  const handleSubmitAccessRequest = async (payload: AccessRequestPayload) => {
    if (!user) return;
    const officerRef = doc(db, 'officers', user.uid);
    await updateDoc(officerRef, {
      displayName: payload.displayName.slice(0, 100),
      grado: payload.grado.slice(0, 40),
      cedula: payload.cedula.slice(0, 24),
      telefono: payload.telefono.slice(0, 24),
      cargo: payload.cargo.slice(0, 80),
      ...(payload.destacamento ? { destacamento: payload.destacamento } : {}),
      ...(payload.compania !== undefined ? { compania: payload.compania.slice(0, 80) } : {}),
      ...(payload.puesto !== undefined ? { puesto: payload.puesto.slice(0, 80) } : {}),
      solicitudNota: payload.solicitudNota.slice(0, 240),
      perfilCompleto: true,
      updatedAt: serverTimestamp(),
    });
  };

  // Pending user: atomic SHA-256 secret code redemption verified server-side by Firestore Rules
  const handleRedeemSecretCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!user || !user.email) {
      return { ok: false, message: 'Sesión no válida. Inicia sesión nuevamente.' };
    }
    try {
      const clean = normalizeSecretCode(rawCode);
      if (clean.length < 6) {
        return { ok: false, message: 'Ingresa el código secreto completo.' };
      }
      const codeHash = await hashSecretCode(clean);
      const batch = writeBatch(db);
      batch.update(doc(db, 'officers', user.uid), {
        accessStatus: 'autorizado',
        authorizedBy: 'codigo_secreto',
        authorizedCodeHash: codeHash,
        authorizedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'accessCodes', codeHash), {
        usedCount: increment(1),
        lastUsedByUid: user.uid,
        lastUsedByEmail: user.email.slice(0, 150),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      void writeAuditLog({
        accion: 'acceso_por_codigo',
        entidad: 'acceso',
        entidadId: user.uid,
        resumen: `Autorizó su ingreso mediante código secreto verificado (${user.email}).`,
        severidad: 'sensible',
      });
      showNotice('Código secreto verificado. Bienvenido a la Secretaría de Seguridad Ciudadana del Estado Falcón.');
      return { ok: true };
    } catch {
      return {
        ok: false,
        message:
          'Código secreto inválido, revocado o sin usos disponibles. Solicita autorización al Administrador.',
      };
    }
  };

  // Command Admin: approve pending officer with assigned privilege (defaults to 'operador')
  const handleApproveOfficer = async (
    officer: OfficerProfile,
    privilegio: OfficerPrivilege = 'operador'
  ) => {
    if (!user || !user.email || !isCommandAdmin) return;
    const safePrivilege: OfficerPrivilege =
      !isPrimaryAdmin && privilegio === 'administrador' ? 'operador' : privilegio;
    try {
      await updateDoc(doc(db, 'officers', officer.uid), {
        accessStatus: 'autorizado',
        estado: 'autorizado',
        privilegio: safePrivilege,
        rol: safePrivilege,
        privilegioActualizadoPor: user.email.slice(0, 150),
        privilegioActualizadoAt: serverTimestamp(),
        authorizedBy: user.email.slice(0, 150),
        authorizedAt: serverTimestamp(),
        expulsadoMotivo: '',
        expulsadoPor: '',
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'acceso_aprobado',
        entidad: 'acceso',
        entidadId: officer.uid,
        resumen: `Aprobó el ingreso de ${officer.grado ? `${officer.grado} ` : ''}${officer.displayName} (${officer.email}) con privilegio "${OFFICER_PRIVILEGE_LABELS[safePrivilege]}".`,
        severidad: 'sensible',
      });
      showNotice(
        `Acceso aprobado para ${officer.displayName} (${OFFICER_PRIVILEGE_LABELS[safePrivilege]}).`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `officers/${officer.uid}`));
    }
  };

  // Command Admin: change user privilege level (consulta / operador / supervisor / administrador)
  const handleChangeOfficerPrivilege = async (
    officer: OfficerProfile,
    nextPrivilege: OfficerPrivilege
  ) => {
    if (!user || !user.email || !isCommandAdmin) return;
    if (officer.uid === user.uid || officer.email === 'donrafan@gmail.com') return;
    if (
      !isPrimaryAdmin &&
      (nextPrivilege === 'administrador' || officer.privilegio === 'administrador')
    ) {
      showNotice(
        'Solo el Administrador Principal (donrafan@gmail.com) puede asignar o modificar privilegios de Administrador.'
      );
      return;
    }
    const prevPrivilege: OfficerPrivilege = officer.privilegio ?? 'sin_asignar';
    if (prevPrivilege === nextPrivilege) return;

    try {
      await updateDoc(doc(db, 'officers', officer.uid), {
        privilegio: nextPrivilege,
        rol: nextPrivilege,
        privilegioActualizadoPor: user.email.slice(0, 150),
        privilegioActualizadoAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_privilegio',
        entidad: 'acceso',
        entidadId: officer.uid,
        resumen: `Cambió privilegio de ${officer.grado ? `${officer.grado} ` : ''}${officer.displayName} (${officer.email}) de "${OFFICER_PRIVILEGE_LABELS[prevPrivilege]}" a "${OFFICER_PRIVILEGE_LABELS[nextPrivilege]}".`,
        severidad: 'sensible',
      });
      showNotice(
        `Privilegio de ${officer.displayName} actualizado a ${OFFICER_PRIVILEGE_LABELS[nextPrivilege]}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `officers/${officer.uid}`));
    }
  };

  // Command Admin: expel & immediately revoke access for any non-admin user
  const handleExpelOfficer = async (officer: OfficerProfile, motivo: string) => {
    if (!user || !isCommandAdmin) return;
    if (officer.uid === user.uid || officer.email === 'donrafan@gmail.com') return;
    if (!isPrimaryAdmin && officer.privilegio === 'administrador') return;
    const cleanReason = (motivo.trim() || 'Acceso no autorizado').slice(0, 240);
    try {
      await updateDoc(doc(db, 'officers', officer.uid), {
        accessStatus: 'expulsado',
        estado: 'expulsado',
        expulsadoMotivo: cleanReason,
        expulsadoPor: (user.email || 'admin').slice(0, 150),
        expulsadoAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Immediately clear live GPS telemetry if the expelled user was broadcasting
      try {
        await deleteDoc(doc(db, 'liveLocations', officer.uid));
      } catch {
        // Ignore if user has no active liveLocation document
      }
      void writeAuditLog({
        accion: 'acceso_expulsado',
        entidad: 'acceso',
        entidadId: officer.uid,
        resumen: `Expulsó y restringió a ${officer.grado ? `${officer.grado} ` : ''}${officer.displayName} (${officer.email}) · Motivo: ${cleanReason}.`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Usuario ${officer.displayName} expulsado y bloqueado en tiempo real.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `officers/${officer.uid}`));
    }
  };

  // Command Admin: rehabilitate previously expelled user
  const handleRehabilitateOfficer = async (officer: OfficerProfile) => {
    if (!user || !isCommandAdmin) return;
    try {
      const nextPriv =
        officer.privilegio && officer.privilegio !== 'sin_asignar'
          ? officer.privilegio
          : 'operador';
      await updateDoc(doc(db, 'officers', officer.uid), {
        accessStatus: 'autorizado',
        estado: 'autorizado',
        privilegio: nextPriv,
        rol: nextPriv,
        authorizedBy: (user.email || 'admin').slice(0, 150),
        authorizedAt: serverTimestamp(),
        privilegioActualizadoPor: (user.email || 'admin').slice(0, 150),
        privilegioActualizadoAt: serverTimestamp(),
        expulsadoMotivo: '',
        expulsadoPor: '',
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'acceso_rehabilitado',
        entidad: 'acceso',
        entidadId: officer.uid,
        resumen: `Rehabilitó el acceso de ${officer.grado ? `${officer.grado} ` : ''}${officer.displayName} (${officer.email}).`,
        severidad: 'sensible',
      });
      showNotice(`Acceso rehabilitado para ${officer.displayName}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `officers/${officer.uid}`));
    }
  };

  // Command Admin: create SHA-256 hash-indexed secret code
  const handleCreateAccessCode = async (payload: {
    label: string;
    rawCode: string;
    maxUses: number;
  }): Promise<{ ok: boolean; message?: string }> => {
    if (!user || !user.email || !isCommandAdmin) {
      return { ok: false, message: 'Solo el Administrador puede emitir códigos secretos.' };
    }
    try {
      const normalized = normalizeSecretCode(payload.rawCode);
      const codeHash = await hashSecretCode(normalized);
      const codeRef = doc(db, 'accessCodes', codeHash);
      const existing = await getDoc(codeRef);
      if (existing.exists()) {
        return {
          ok: false,
          message: 'Ese código secreto ya existe. Genera o escribe una clave distinta.',
        };
      }
      const cleanLabel = payload.label.trim().slice(0, 100);
      const rawMax = Math.floor(Number(payload.maxUses));
      const safeMaxUses =
        rawMax === -1
          ? -1
          : rawMax === 0
            ? 0
            : Math.min(100, Math.max(1, Number.isFinite(rawMax) ? rawMax : 1));
      const isCodeActive = safeMaxUses !== 0;
      const hint = maskSecretCode(normalized);
      const usesLabel =
        safeMaxUses === -1
          ? 'siempre (ilimitado)'
          : safeMaxUses === 0
            ? 'nunca (bloqueado)'
            : safeMaxUses === 1
              ? '1 uso'
              : `${safeMaxUses} usos`;

      await setDoc(codeRef, {
        codeHash,
        label: cleanLabel,
        codeHint: hint,
        active: isCodeActive,
        maxUses: safeMaxUses,
        usedCount: 0,
        createdByUid: user.uid,
        createdByEmail: user.email.slice(0, 150),
        lastUsedByUid: '',
        lastUsedByEmail: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'codigo_secreto_creado',
        entidad: 'codigo_secreto',
        entidadId: codeHash.slice(0, 16),
        resumen: `Generó código secreto "${cleanLabel}" (${hint}) con usos permitidos: ${usesLabel}.`,
        severidad: 'sensible',
      });
      showNotice(
        isCodeActive
          ? `Código secreto "${cleanLabel}" generado (${usesLabel}).`
          : `Código secreto "${cleanLabel}" guardado como bloqueado (Nunca).`
      );
      return { ok: true };
    } catch (err) {
      const msg = logFirestoreError(err, OperationType.CREATE, 'accessCodes');
      showNotice(msg);
      return { ok: false, message: msg };
    }
  };

  // Command Admin: update allowed uses (1 uso, 10 usos, siempre, nunca) on an existing secret code
  const handleUpdateAccessCodeMaxUses = async (
    code: AccessCodeRecord,
    nextMaxUses: number
  ) => {
    if (!user || !isCommandAdmin) return;
    const rawMax = Math.floor(Number(nextMaxUses));
    const safeMaxUses =
      rawMax === -1
        ? -1
        : rawMax === 0
          ? 0
          : Math.min(100, Math.max(1, Number.isFinite(rawMax) ? rawMax : 1));
    if (safeMaxUses > 0 && code.usedCount > safeMaxUses) {
      showNotice(
        `Este código ya tiene ${code.usedCount} usos registrados; elige un límite mayor, "Siempre" o "Nunca".`
      );
      return;
    }
    const nextActive = safeMaxUses !== 0;
    const usesLabel =
      safeMaxUses === -1
        ? 'Siempre (ilimitado)'
        : safeMaxUses === 0
          ? 'Nunca (bloqueado)'
          : safeMaxUses === 1
            ? '1 uso'
            : `${safeMaxUses} usos`;
    try {
      await updateDoc(doc(db, 'accessCodes', code.id), {
        maxUses: safeMaxUses,
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'editar',
        entidad: 'codigo_secreto',
        entidadId: code.id.slice(0, 16),
        resumen: `Cambió usos permitidos de "${code.label}" (${code.codeHint}) a ${usesLabel}.`,
        severidad: 'sensible',
      });
      showNotice(`Código "${code.label}" actualizado: ${usesLabel}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `accessCodes/${code.id}`));
    }
  };

  // Command Admin: revoke / reactivate secret code
  const handleToggleAccessCodeActive = async (code: AccessCodeRecord) => {
    if (!user || !isCommandAdmin) return;
    try {
      const nextActive = !code.active;
      const updatePayload: {
        active: boolean;
        maxUses?: number;
        updatedAt: ReturnType<typeof serverTimestamp>;
      } = {
        active: nextActive,
        updatedAt: serverTimestamp(),
      };
      if (nextActive && code.maxUses === 0) {
        updatePayload.maxUses = code.usedCount >= 1 ? -1 : 1;
      }
      await updateDoc(doc(db, 'accessCodes', code.id), updatePayload);
      void writeAuditLog({
        accion: 'codigo_secreto_revocado',
        entidad: 'codigo_secreto',
        entidadId: code.id.slice(0, 16),
        resumen: `${nextActive ? 'Reactivó' : 'Revocó'} código secreto "${code.label}" (${code.codeHint}).`,
        severidad: 'sensible',
      });
      showNotice(
        nextActive
          ? `Código "${code.label}" reactivado.`
          : `Código "${code.label}" revocado. Ya no permite nuevos ingresos.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `accessCodes/${code.id}`));
    }
  };

  // Command Admin: delete secret code
  const handleDeleteAccessCode = async (code: AccessCodeRecord) => {
    if (!user || !isCommandAdmin) return;
    try {
      await deleteDoc(doc(db, 'accessCodes', code.id));
      void writeAuditLog({
        accion: 'codigo_secreto_revocado',
        entidad: 'codigo_secreto',
        entidadId: code.id.slice(0, 16),
        resumen: `Eliminó código secreto "${code.label}" (${code.codeHint}).`,
        severidad: 'sensible',
      });
      showNotice(`Código "${code.label}" eliminado.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `accessCodes/${code.id}`));
    }
  };

  const openAuditModal = useCallback(
    (initialTab?: AuditModalTab) => {
      if (!isCommandAdmin) return;
      setAuditModalInitialTab(initialTab);
      setAuditModalOpen(true);
    },
    [isCommandAdmin]
  );

  // CRUD Handlers (all actions privilege-checked and automatically logged in immutable auditLogs)
  const handleSaveCommission = async (
    payload: CommissionFormPayload,
    existingId?: string
  ) => {
    if (!user || !isCommandAdmin) {
      throw new Error('Solo el Administrador / Mando Superior puede gestionar comisiones.');
    }
    if (!isInsideFalconBounds(payload.lat, payload.lng)) {
      throw new Error('Las coordenadas de la comisión deben estar dentro del Estado Falcón.');
    }
    if (existingId) {
      try {
        await updateDoc(
          doc(db, 'commissions', existingId),
          stripUndefined({
            ...payload,
            updatedAt: serverTimestamp(),
          })
        );
        void writeAuditLog({
          accion: 'editar',
          entidad: 'commission',
          entidadId: existingId,
          resumen: `Editó comisión ${payload.codigo} (${payload.nombre}) · Sector: ${payload.sector} · Estado: ${COMMISSION_STATUS_LABELS[payload.estado]}.`,
          severidad: 'normal',
        });
        showNotice(`Comisión ${payload.codigo} actualizada.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `commissions/${existingId}`);
        throw err;
      }
    } else {
      const id = makeSafeId('com');
      const startCoords = clampTrujilloCoords(payload.lat, payload.lng);
      const initialEstado = payload.estado === 'finalizada' ? 'activa' : payload.estado;
      try {
        await setDoc(
          doc(db, 'commissions', id),
          stripUndefined({
            ...payload,
            estado: initialEstado,
            lat: startCoords.lat,
            lng: startCoords.lng,
            gpsTrail: [{ lat: startCoords.lat, lng: startCoords.lng, ts: Date.now() }],
            autorizadaPor: (payload.autorizadaPor || myOfficerDisplayLabel).trim().slice(0, 120),
            ownerId: user.uid,
            userId: user.uid,
            userEmail: (user.email || '').slice(0, 150),
            organismo: (payload.organismo || activeUserOrganismo).slice(0, 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        void writeAuditLog({
          accion: 'crear',
          entidad: 'commission',
          entidadId: id,
          resumen: `Desplegó comisión ${payload.codigo} (${payload.nombre}) · Jefe: ${payload.jefeGrado} ${payload.jefeNombre} · Sector: ${payload.sector}.`,
          severidad: 'normal',
        });
        setSelectedCommissionId(id);
        setLayers((prev) => ({ ...prev, commissions: true }));
        setFocusTarget({ lat: startCoords.lat, lng: startCoords.lng, zoom: 13, seq: Date.now() });
        showNotice(`Comisión ${payload.codigo} desplegada en el mapa.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `commissions/${id}`);
        throw err;
      }
    }
  };

  const handleDeleteCommission = async (comm: Commission) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede eliminar comisiones.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'commissions', comm.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'commission',
        entidadId: comm.id,
        resumen: `Eliminó comisión ${comm.codigo} (${comm.nombre}) · Jefe: ${comm.jefeGrado} ${comm.jefeNombre} · Sector: ${comm.sector}.`,
        severidad: 'alerta_mal_uso',
      });
      if (selectedCommissionId === comm.id) setSelectedCommissionId(null);
      showNotice(`Comisión ${comm.codigo} eliminada.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `commissions/${comm.id}`));
    }
  };

  const handleStartRelocateCommission = useCallback(
    (comm: Commission) => {
      if (!user || !canManageCommissions) return;
      const latest = commissions.find((c) => c.id === comm.id) ?? comm;
      if (!isCommandAdmin && latest.estado === 'finalizada') {
        showNotice('Esta comisión ya está finalizada; solo el Administrador puede reubicarla.');
        return;
      }
      if (!canEditCatalogs && latest.ownerId !== user.uid) {
        showNotice('Solo el responsable de la comisión o un Supervisor/Administrador puede reubicarla.');
        return;
      }
      setLayers((prev) => ({ ...prev, commissions: true }));
      setSelectedCommissionId(latest.id);
      setRelocatingUnit(null);
      setRelocatingIncident(null);
      setRelocatingCuadrante(null);
      setRelocatingFriendly(null);
      setRelocatingGang(null);
      setRelocatingPatrol(null);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 13, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_commission');
      showNotice(`Haz clic o arrastra en el mapa la nueva ubicación para la comisión ${latest.codigo}.`);
    },
    [user, canManageCommissions, commissions, isCommandAdmin, canEditCatalogs, activeTab, showNotice]
  );

  const handleRelocateCommission = async (
    coords: { lat: number; lng: number },
    commissionOverride?: Commission
  ) => {
    if (!user || !canManageCommissions) return;
    const comm =
      (commissionOverride
        ? commissions.find((c) => c.id === commissionOverride.id) ?? commissionOverride
        : undefined) ??
      (selectedCommissionId ? commissions.find((c) => c.id === selectedCommissionId) : undefined);
    if (!comm || (!isCommandAdmin && comm.estado === 'finalizada')) return;
    if (!canEditCatalogs && comm.ownerId !== user.uid) {
      setMapMode('inspect');
      showNotice('Solo el responsable de la comisión o un Supervisor/Administrador puede reubicarla.');
      return;
    }
    const clamped = clampTrujilloCoords(coords.lat, coords.lng);
    const nextTrail = appendGpsTrailPoint(comm.gpsTrail, clamped.lat, clamped.lng);
    try {
      await updateDoc(doc(db, 'commissions', comm.id), {
        lat: clamped.lat,
        lng: clamped.lng,
        sector: comm.sector,
        gpsTrail: nextTrail,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'editar',
        entidad: 'commission',
        entidadId: comm.id,
        resumen: `Reubicó en mapa la comisión ${comm.codigo} a ${formatCoords(clamped.lat, clamped.lng)}.`,
        severidad: 'normal',
      });
      if (mapMode === 'relocate_commission') {
        setMapMode('inspect');
      }
      showNotice(`Posición en tiempo real de ${comm.codigo} actualizada.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `commissions/${comm.id}`));
    }
  };

  const handleConfirmSupportAlert = async (
    comm: Commission,
    activate: boolean,
    motivo: string
  ) => {
    if (!user || !canManageCommissions) {
      throw new Error('No tienes permisos para activar o resolver alertas de apoyo.');
    }
    if (!isCommandAdmin && comm.estado === 'finalizada') {
      throw new Error('La comisión ya se encuentra finalizada.');
    }
    if (!canEditCatalogs && comm.ownerId !== user.uid) {
      throw new Error(
        'Solo el creador de la comisión o un Supervisor/Administrador puede activar/resolver el SOS.'
      );
    }
    try {
      await updateDoc(doc(db, 'commissions', comm.id), {
        alertaApoyo: activate,
        motivoAlerta: activate ? motivo : '',
        estado: activate ? 'apoyo_requerido' : 'en_curso',
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'alerta_sos',
        entidad: 'commission',
        entidadId: comm.id,
        resumen: activate
          ? `Activó ALERTA SOS / APOYO para ${comm.codigo} (${comm.sector}): ${motivo || 'Sin motivo especificado'}.`
          : `Desactivó / resolvió alerta SOS para ${comm.codigo} (${comm.sector}).`,
        severidad: 'sensible',
      });
      showNotice(
        activate
          ? `ALERTA DE APOYO activada para ${comm.codigo}.`
          : `Alerta de apoyo resuelta para ${comm.codigo}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `commissions/${comm.id}`);
      throw err;
    }
  };

  const canUserFinalizeCommission = useCallback(
    (comm: Commission): boolean => {
      if (!user || !canManageCommissions || comm.estado === 'finalizada') return false;
      if (canEditCatalogs || comm.ownerId === user.uid) return true;
      const myCedula = (myOfficerProfile?.cedula || '').trim();
      return Boolean(myCedula && myCedula === comm.jefeCedula.trim());
    },
    [user, canManageCommissions, canEditCatalogs, myOfficerProfile?.cedula]
  );

  const handleConfirmFinalizeCommission = async (
    comm: Commission,
    payload: FinalizeCommissionPayload
  ) => {
    if (!user || !canUserFinalizeCommission(comm)) {
      throw new Error(
        'Solo el Jefe de Comisión asignado, el creador o un Supervisor/Administrador puede finalizar esta comisión.'
      );
    }
    try {
      await updateDoc(doc(db, 'commissions', comm.id), {
        estado: 'finalizada',
        alertaApoyo: false,
        motivoAlerta: '',
        resultadoCategoria: payload.resultadoCategoria,
        resultadoResumen: payload.resultadoResumen,
        detenidosCount: payload.detenidosCount,
        incautacionesResumen: payload.incautacionesResumen,
        armamentoRetornadoConforme: payload.armamentoRetornadoConforme,
        novedadArmamentoRetorno: payload.novedadArmamentoRetorno,
        finalizadaPor: payload.finalizadaPor,
        finalizadaPorUid: user.uid,
        finalizadaAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (liveGpsCommissionId === comm.id) {
        setLiveGpsCommissionId(null);
      }
      if (myLiveCommissionId === comm.id) {
        setMyLiveCommissionId('');
      }
      const armamentoNote = payload.armamentoRetornadoConforme
        ? 'Armamento/parque retornado conforme.'
        : `NOVEDAD EN RETORNO DE ARMAMENTO: ${payload.novedadArmamentoRetorno}`;
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'commission',
        entidadId: comm.id,
        resumen: `Finalizó comisión ${comm.codigo} (${COMMISSION_OUTCOME_LABELS[payload.resultadoCategoria]}): ${payload.resultadoResumen.slice(0, 120)} · ${armamentoNote}`,
        severidad: payload.armamentoRetornadoConforme ? 'normal' : 'sensible',
      });
      showNotice(
        `Comisión ${comm.codigo} finalizada con resultado y archivada en el Registro Histórico.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `commissions/${comm.id}`);
      throw err;
    }
  };

  const handleGiveCommissionVistoBueno = async (comm: Commission) => {
    if (!user || !canEditCatalogs) {
      showNotice('Solo un Supervisor o Administrador de Comando puede otorgar Visto Bueno.');
      return;
    }
    if (comm.estado !== 'finalizada') {
      showNotice('La comisión debe estar finalizada antes de recibir Visto Bueno.');
      return;
    }
    try {
      const signerLabel = myOfficerDisplayLabel.slice(0, 120);
      await updateDoc(doc(db, 'commissions', comm.id), {
        vistoBuenoPor: signerLabel,
        vistoBuenoPorUid: user.uid,
        vistoBuenoAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'commission',
        entidadId: comm.id,
        resumen: `Otorgó Visto Bueno (Recibido Conforme) a la comisión finalizada ${comm.codigo} (${comm.nombre}).`,
        severidad: 'normal',
      });
      showNotice(`Visto Bueno de Comando registrado para ${comm.codigo}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `commissions/${comm.id}`));
    }
  };

  const handlePurgeDemoData = async () => {
    if (!user || !isCommandAdmin) return;
    const targets: Array<{ col: string; id: string }> = [
      ...commissions.filter((c) => c.id.startsWith('seed_')).map((c) => ({ col: 'commissions', id: c.id })),
      ...incidents.filter((i) => i.id.startsWith('seed_')).map((i) => ({ col: 'incidents', id: i.id })),
      ...gangZones.filter((g) => g.id.startsWith('seed_')).map((g) => ({ col: 'gangZones', id: g.id })),
      ...friendlyForces.filter((f) => f.id.startsWith('seed_')).map((f) => ({ col: 'friendlyForces', id: f.id })),
      ...wantedRecords.filter((w) => w.id.startsWith('seed_')).map((w) => ({ col: 'wantedRecords', id: w.id })),
    ];
    if (targets.length === 0) {
      showNotice('No existen datos de demostración pendientes por eliminar.');
      return;
    }
    try {
      for (let i = 0; i < targets.length; i += 400) {
        const batch = writeBatch(db);
        targets.slice(i, i + 400).forEach((t) => {
          batch.delete(doc(db, t.col, t.id));
        });
        await batch.commit();
      }
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'sesion',
        entidadId: 'seed_cleanup',
        resumen: `Ejecutó limpieza administrativa de ${targets.length} registros de demostración iniciales (seed_*).`,
        severidad: 'sensible',
      });
      showNotice(`Limpieza completada: ${targets.length} registros de demostración eliminados.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, 'seed_cleanup'));
    }
  };

  const canModifyIncident = useCallback(
    (_inc: Incident): boolean => {
      return Boolean(user && isCommandAdmin);
    },
    [user, isCommandAdmin]
  );

  const handleSaveDirectIncident = async (payload: {
    titulo: string;
    tipo: IncidentType;
    severidad: IncidentSeverity;
    sector: string;
    municipio: string;
    cuadrantePaz?: string;
    organismo: string;
    descripcion: string;
    lat: number;
    lng: number;
  }) => {
    if (!user || !canOperateField) return;
    try {
      const now = serverTimestamp();
      const newIncRef = doc(collection(db, 'incidents'));
      const incData = {
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        titulo: payload.titulo,
        tipo: payload.tipo,
        severidad: payload.severidad,
        modalidad: 'terrestre',
        sector: payload.sector,
        municipio: payload.municipio,
        cuadrantePaz: payload.cuadrantePaz || '',
        organismo: (payload.organismo || activeUserOrganismo).slice(0, 80),
        descripcion: payload.descripcion,
        commissionId: '',
        reportadoPor: 'Ingreso Directo en Sala (Sala Situacional)',
        lat: payload.lat,
        lng: payload.lng,
        estado: 'abierta',
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(newIncRef, incData);
      void writeAuditLog({
        accion: 'crear',
        entidad: 'incident',
        entidadId: newIncRef.id,
        resumen: `Ingreso directo en Sala Situacional: ${payload.titulo}`,
        severidad: 'sensible',
      });
      showNotice('Incidencia directa registrada y publicada en Sala Situacional con éxito.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'incidents');
    }
  };

  const handleSaveIncident = async (
    payload: IncidentFormPayload,
    existingIncident?: Incident | null
  ) => {
    if (!user) return;

    const isHighImpact =
      payload.severidad === 'critica' ||
      isViolentIncidentType(payload.tipo) ||
      isPublicOrderIncidentType(payload.tipo) ||
      (payload.fallecidos ?? 0) > 0;
    const extraMeta = [
      payload.cuadrantePaz ? `Cuadrante ${payload.cuadrantePaz}` : '',
      payload.viaAfectada ? `Vía: ${payload.viaAfectada}` : '',
      payload.pasoHabilitado ? ROAD_ACCESS_STATUS_LABELS[payload.pasoHabilitado] : '',
      payload.servicioPublico ? `Servicio: ${payload.servicioPublico}` : '',
      (payload.personasConcentradas ?? 0) > 0 ? `~${payload.personasConcentradas} pers.` : '',
      (payload.fallecidos ?? 0) > 0 ? `Fallecidos: ${payload.fallecidos}` : '',
      (payload.lesionados ?? 0) > 0 ? `Lesionados: ${payload.lesionados}` : '',
      payload.drogaTipo
        ? `Droga: ${payload.drogaTipo}${payload.drogaPeso ? ` (${payload.drogaPeso}${payload.drogaUnidad || 'g'})` : ''}`
        : '',
      payload.armaMarca || payload.armaCalibre
        ? `Arma: ${[payload.armaTipo, payload.armaMarca, payload.armaCalibre].filter(Boolean).join(' ')}${payload.armaConMunicion ? ` · ${payload.armaCantidadMunicion ?? 0} cart.` : ' · Sin munición'}`
        : '',
      payload.solicitadoTribunal
        ? `Solicitado: ${payload.solicitadoCedula || payload.solicitadoNombre || ''} (${payload.solicitadoTribunal})`
        : '',
      (payload.detenidosCount ?? 0) > 0 ? `Aprehendidos: ${payload.detenidosCount}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    if (existingIncident) {
      if (!canModifyIncident(existingIncident)) {
        throw new Error(
          existingIncident.estado === 'cerrada'
            ? 'Esta novedad ya está cerrada; solo el Administrador puede modificar registros cerrados.'
            : 'Solo el creador de la novedad o un Supervisor/Administrador puede modificarla.'
        );
      }

      const optionalKeys: (keyof IncidentFormPayload)[] = [
        'organismo',
        'adiDetalle',
        'parroquia',
        'fallecidos',
        'lesionados',
        'vehiculosInvolucrados',
        'causaProbable',
        'viaAfectada',
        'placasInvolucradas',
        'servicioPublico',
        'personasConcentradas',
        'pasoHabilitado',
        'detenidosCount',
        'drogaTipo',
        'drogaPresentacion',
        'drogaPeso',
        'drogaUnidad',
        'drogaCantidad',
        'armaTipo',
        'armaMarca',
        'armaCalibre',
        'armaSerial',
        'armaConMunicion',
        'armaCantidadMunicion',
        'solicitadoNombre',
        'solicitadoCedula',
        'solicitadoTribunal',
        'solicitadoCausa',
        'solicitadoFechaOrden',
        'vehiculoDetalle',
        'bienesAfectados',
      ];

      const updateData: Record<string, unknown> = {
        titulo: payload.titulo,
        tipo: payload.tipo,
        severidad: payload.severidad,
        modalidad: payload.modalidad,
        sector: payload.sector,
        municipio: payload.municipio,
        cuadrantePaz: payload.cuadrantePaz ?? '',
        descripcion: payload.descripcion,
        commissionId: payload.commissionId,
        reportadoPor: payload.reportadoPor,
        lat: payload.lat,
        lng: payload.lng,
        estado: payload.estado,
        fotoDataUrl: payload.fotoDataUrl ?? '',
        fotoCoordenadas: payload.fotoCoordenadas ?? '',
        updatedAt: serverTimestamp(),
      };

      for (const key of optionalKeys) {
        if (payload[key] !== undefined) {
          updateData[key] = payload[key];
        } else if (existingIncident[key] !== undefined) {
          updateData[key] = deleteField();
        }
      }

      try {
        await updateDoc(doc(db, 'incidents', existingIncident.id), updateData);
        const auditResumen = `Modificó novedad "${payload.titulo}" (${INCIDENT_TYPE_LABELS[payload.tipo]}) en ${payload.municipio} · ${payload.sector}${extraMeta ? ` (${extraMeta})` : ''}.`.slice(
          0,
          300
        );
        void writeAuditLog({
          accion: 'editar',
          entidad: 'incident',
          entidadId: existingIncident.id,
          resumen: auditResumen,
          severidad: 'sensible',
        });
        setFocusTarget({ lat: payload.lat, lng: payload.lng, zoom: 14, seq: Date.now() });
        showNotice(`Novedad "${payload.titulo}" modificada y actualizada correctamente.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `incidents/${existingIncident.id}`);
        throw err;
      }
      return;
    }

    if (!canOperateField) {
      throw new Error('No tienes permisos operativos para registrar novedades.');
    }
    const id = makeSafeId('inc');
    try {
      await setDoc(
        doc(db, 'incidents', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: (payload.organismo || activeUserOrganismo).slice(0, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      const auditResumen = `Registró novedad "${payload.titulo}" (${INCIDENT_TYPE_LABELS[payload.tipo]}) en ${payload.municipio} · ${payload.sector}${extraMeta ? ` (${extraMeta})` : ''}.`.slice(
        0,
        300
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'incident',
        entidadId: id,
        resumen: auditResumen,
        severidad: isHighImpact ? 'sensible' : 'normal',
      });
      setMapMode('inspect');
      setActiveTab('mapa');
      setMobileMapPane('mapa');
      if (canViewOperationalOverview) {
        setLayers((prev) => ({ ...prev, incidents: true, heatmap: true }));
        setRecentHeatmapBurst({
          id,
          lat: payload.lat,
          lng: payload.lng,
          startedAt: Date.now(),
          incident: {
            ...payload,
            id,
            ownerId: user.uid,
          },
        });
      }
      setFocusTarget({ lat: payload.lat, lng: payload.lng, zoom: 13, seq: Date.now() });
      showNotice(
        isStrictOperator
          ? `Novedad "${payload.titulo}" registrada y enviada a la Sala Situacional.`
          : `Novedad "${payload.titulo}" registrada y georreferenciada.`
      );
      if (isPublicOrderIncidentType(payload.tipo)) {
        setPublicOrderReportModal({
          incident: {
            ...payload,
            id,
            ownerId: user.uid,
          },
          phase: 'en_proceso',
        });
      }
      if (incidentModal?.osintAlertId) {
        const linkedOsint = effectiveOsintAlerts.find(
          (a) => a.id === incidentModal.osintAlertId
        );
        if (linkedOsint) {
          const existsInDb = osintAlerts.some((a) => a.id === linkedOsint.id);
          const oscLabel = payload.organismo || linkedOsint.oscAsignado || 'POLIFALCON';
          const verifyNote =
            `Escalada a novedad oficial ${id} (${oscLabel}) en ${payload.sector}.`.slice(0, 400);
          try {
            if (existsInDb) {
              await updateDoc(doc(db, 'osintAlerts', linkedOsint.id), {
                verificacion: 'confirmado_osc',
                oscAsignado: oscLabel.slice(0, 80),
                notaVerificacion: verifyNote,
                escalatedIncidentId: id,
                verificadoPor: (myOfficerDisplayLabel || user.email || 'Sala Situacional').slice(
                  0,
                  120
                ),
                updatedAt: serverTimestamp(),
              });
            } else {
              const { id: _seedId, createdAt: _c, updatedAt: _u, ...rest } = linkedOsint;
              await setDoc(doc(db, 'osintAlerts', linkedOsint.id), {
                ...rest,
                ownerId: user.uid,
                verificacion: 'confirmado_osc',
                oscAsignado: oscLabel.slice(0, 80),
                notaVerificacion: verifyNote,
                escalatedIncidentId: id,
                verificadoPor: (myOfficerDisplayLabel || user.email || 'Sala Situacional').slice(
                  0,
                  120
                ),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Non-blocking OSINT back-link sync
          }
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `incidents/${id}`);
      throw err;
    }
  };

  const handleStartEditIncident = useCallback(
    (inc: Incident) => {
      const latest = incidents.find((item) => item.id === inc.id) ?? inc;
      if (!canModifyIncident(latest)) {
        showNotice(
          latest.estado === 'cerrada'
            ? 'Esta novedad ya está cerrada; solo el Administrador puede modificarla.'
            : 'Solo el creador de la novedad o un Supervisor/Administrador puede modificarla.'
        );
        return;
      }
      setIncidentModal({
        open: true,
        coords: { lat: latest.lat, lng: latest.lng },
        commissionId: latest.commissionId,
        editing: latest,
      });
    },
    [incidents, canModifyIncident, showNotice]
  );

  const handleStartRelocateIncident = useCallback(
    (inc: Incident) => {
      const latest = incidents.find((item) => item.id === inc.id) ?? inc;
      if (!canModifyIncident(latest)) {
        showNotice(
          latest.estado === 'cerrada'
            ? 'Esta novedad ya está cerrada; solo el Administrador puede reubicarla.'
            : 'Solo el creador de la novedad o un Supervisor/Administrador puede reubicarla.'
        );
        return;
      }
      setLayers((prev) => ({ ...prev, incidents: true }));
      setRelocatingUnit(null);
      setRelocatingCuadrante(null);
      setRelocatingFriendly(null);
      setRelocatingGang(null);
      setRelocatingPatrol(null);
      setRelocatingIncident(latest);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 14, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_incident');
      showNotice(
        `Toca en el mapa el punto exacto para reubicar la novedad "${latest.titulo}".`
      );
    },
    [incidents, canModifyIncident, activeTab, showNotice]
  );

  const handleRelocateIncidentCoords = async (
    coords: { lat: number; lng: number },
    incidentOverride?: Incident
  ) => {
    const baseIncident = incidentOverride ?? relocatingIncident;
    if (!user || !baseIncident) return;
    const target =
      incidents.find((item) => item.id === baseIncident.id) ?? baseIncident;
    if (!canModifyIncident(target)) {
      setRelocatingIncident(null);
      if (mapMode === 'relocate_incident') setMapMode('inspect');
      return;
    }

    const detectedMun = findTrujilloMunicipalityAtCoords(coords.lat, coords.lng);
    const nearestQ = findNearestCuadrante(coords.lat, coords.lng, effectiveCuadrantes);
    const nextCuadrante =
      nearestQ?.cuadrante && nearestQ.distanceKm <= 30
        ? nearestQ.cuadrante.codigo
        : target.cuadrantePaz;
    const nextMunicipio = detectedMun?.nombre ?? target.municipio;

    try {
      await updateDoc(doc(db, 'incidents', target.id), {
        lat: coords.lat,
        lng: coords.lng,
        municipio: nextMunicipio,
        ...(nextCuadrante ? { cuadrantePaz: nextCuadrante } : {}),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'editar',
        entidad: 'incident',
        entidadId: target.id,
        resumen: `Reubicó en mapa novedad "${target.titulo}" de (${formatCoords(target.lat, target.lng)}) a (${formatCoords(coords.lat, coords.lng)}) · ${nextMunicipio}${nextCuadrante ? ` (${nextCuadrante})` : ''}.`.slice(
          0,
          300
        ),
        severidad: 'sensible',
      });
      setRelocatingIncident(null);
      if (mapMode === 'relocate_incident') {
        setMapMode('inspect');
      }
      showNotice(
        `Novedad "${target.titulo}" reubicada en ${nextMunicipio}${nextCuadrante ? ` (${nextCuadrante})` : ''} · ${formatCoords(coords.lat, coords.lng)}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `incidents/${target.id}`));
    }
  };

  const handleUpdateIncidentStatus = async (inc: Incident, estado: IncidentStatus) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede actualizar el estado de novedades.');
      return;
    }
    try {
      await updateDoc(doc(db, 'incidents', inc.id), {
        estado,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'incident',
        entidadId: inc.id,
        resumen: `Cambió estado de novedad "${inc.titulo}" (${inc.sector}) a "${estado}".`,
        severidad: 'sensible',
      });
      if (isPublicOrderIncidentType(inc.tipo) && estado === 'cerrada') {
        setPublicOrderReportModal({
          incident: { ...inc, estado: 'cerrada' },
          phase: 'finalizo',
        });
      }
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `incidents/${inc.id}`));
    }
  };

  const handleMarkPublicOrderCleared = async (inc: Incident) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede cerrar alertas de orden público.');
      return;
    }
    try {
      await updateDoc(doc(db, 'incidents', inc.id), {
        estado: 'cerrada',
        pasoHabilitado: 'via_libre',
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'incident',
        entidadId: inc.id,
        resumen: `Marcó vía despejada y cerró alerta de orden público "${inc.titulo}" (${inc.municipio} · ${inc.viaAfectada || inc.sector}).`,
        severidad: 'sensible',
      });
      showNotice(`Alerta "${inc.titulo}" marcada como vía despejada.`);
      setPublicOrderReportModal({
        incident: {
          ...inc,
          estado: 'cerrada',
          pasoHabilitado: 'via_libre',
        },
        phase: 'finalizo',
      });
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `incidents/${inc.id}`));
    }
  };

  const handleDeleteIncident = async (inc: Incident) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede eliminar novedades.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'incidents', inc.id));
      if (relocatingIncident?.id === inc.id) {
        setRelocatingIncident(null);
        setMapMode('inspect');
      }
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'incident',
        entidadId: inc.id,
        resumen: `Eliminó novedad "${inc.titulo}" (${INCIDENT_TYPE_LABELS[inc.tipo]}) de ${inc.municipio} · ${inc.sector}.`,
        severidad: 'alerta_mal_uso',
      });
      showNotice('Novedad eliminada del mapa de criminalidad.');
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `incidents/${inc.id}`));
    }
  };

  const handleSavePatrolPoint = async (
    payload: PatrolPointFormPayload,
    existingId?: string,
    options?: PatrolSaveOptions
  ) => {
    if (!user || !canOperateField) {
      throw new Error('No tienes permisos operativos para registrar o editar patrullajes.');
    }
    const isDrone = payload.modalidad === 'aereo_dron';
    const pendingMedia = options?.pendingMedia ?? [];

    if (existingId) {
      if (!isCommandAdmin) {
        throw new Error(
          'Solo el Administrador / Mando Superior puede editar registros de patrullaje.'
        );
      }
      try {
        await updateDoc(
          doc(db, 'patrolPoints', existingId),
          stripUndefined({
            ...payload,
            updatedAt: serverTimestamp(),
          })
        );
        if (pendingMedia.length > 0) {
          await uploadPendingPatrolMedia(
            existingId,
            user.uid,
            pendingMedia,
            options?.onUploadProgress
          );
        }
        void writeAuditLog({
          accion: 'editar',
          entidad: 'patrolPoint',
          entidadId: existingId,
          resumen: `Editó ${isDrone ? 'patrullaje con dron (VANT)' : 'punto patrullado'} "${payload.titulo}"${payload.cuadrantePaz ? ` (${payload.cuadrantePaz})` : ''} en ${payload.municipio} · ${payload.sector}.`,
          severidad: 'normal',
        });
        setMapMode('inspect');
        setLayers((prev) => ({
          ...prev,
          ...(isDrone ? { dronePatrols: true } : { patrolPoints: true }),
        }));
        setFocusTarget({ lat: payload.lat, lng: payload.lng, zoom: 14, seq: Date.now() });
        showNotice(
          `${isDrone ? 'Patrullaje con dron (VANT)' : 'Punto patrullado'} "${payload.titulo}" actualizado correctamente.`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `patrolPoints/${existingId}`);
        throw err;
      }
      return;
    }

    const id = makeSafeId(isDrone ? 'drn' : 'pat');
    try {
      await setDoc(
        doc(db, 'patrolPoints', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: activeUserOrganismo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      if (pendingMedia.length > 0) {
        await uploadPendingPatrolMedia(
          id,
          user.uid,
          pendingMedia,
          options?.onUploadProgress
        );
      }
      void writeAuditLog({
        accion: 'crear',
        entidad: 'patrolPoint',
        entidadId: id,
        resumen: `Registró ${isDrone ? 'patrullaje aéreo no tripulado (Dron)' : 'punto patrullado'} "${payload.titulo}"${payload.cuadrantePaz ? ` (${payload.cuadrantePaz})` : ''}${payload.dronModelo ? ` · ${payload.dronModelo}` : ''}${pendingMedia.length > 0 ? ` (${pendingMedia.length} archivos multimedia)` : ''} en ${payload.municipio} · ${payload.sector}.`,
        severidad: 'normal',
      });
      setMapMode('inspect');
      setLayers((prev) => ({
        ...prev,
        ...(isDrone ? { dronePatrols: true } : { patrolPoints: true }),
      }));
      setFocusTarget({ lat: payload.lat, lng: payload.lng, zoom: 14, seq: Date.now() });
      showNotice(
        `${isDrone ? 'Vuelo No Tripulado (Dron)' : 'Punto patrullado'} "${payload.titulo}"${payload.cuadrantePaz ? ` (${payload.cuadrantePaz})` : ''} registrado en el mapa.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `patrolPoints/${id}`);
      throw err;
    }
  };

  const handleStartEditPatrolPoint = useCallback(
    (pt: PatrolPoint) => {
      if (!user || !isCommandAdmin) {
        showNotice('Solo el Administrador / Mando Superior puede editar registros de patrullaje.');
        return;
      }
      const latest = patrolPoints.find((p) => p.id === pt.id) ?? pt;
      setPatrolModal({
        open: true,
        coords: { lat: latest.lat, lng: latest.lng },
        commissionId: latest.commissionId,
        editing: latest,
        defaultCuadrantePaz: latest.cuadrantePaz,
        defaultMunicipio: latest.municipio,
        defaultSector: latest.sector,
        defaultModalidad: latest.modalidad,
      });
    },
    [user, isCommandAdmin, patrolPoints, showNotice]
  );

  const handleStartRelocatePatrolPoint = useCallback(
    (pt: PatrolPoint) => {
      if (!user || !isCommandAdmin) {
        showNotice('Solo el Administrador / Mando Superior puede reubicar puntos patrullados.');
        return;
      }
      const latest = patrolPoints.find((p) => p.id === pt.id) ?? pt;
      setLayers((prev) => ({
        ...prev,
        ...(latest.modalidad === 'aereo_dron' ? { dronePatrols: true } : { patrolPoints: true }),
      }));
      setRelocatingUnit(null);
      setRelocatingIncident(null);
      setRelocatingCuadrante(null);
      setRelocatingFriendly(null);
      setRelocatingGang(null);
      setRelocatingPatrol(latest);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 14, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_patrol');
      showNotice(`Toca en el mapa el nuevo punto para reubicar el patrullaje "${latest.titulo}".`);
    },
    [user, isCommandAdmin, patrolPoints, activeTab, showNotice]
  );

  const handleRelocatePatrolPointCoords = async (
    coords: { lat: number; lng: number },
    patrolOverride?: PatrolPoint
  ) => {
    const basePatrol = patrolOverride ?? relocatingPatrol;
    if (!user || !isCommandAdmin || !basePatrol) return;
    const target = patrolPoints.find((p) => p.id === basePatrol.id) ?? basePatrol;
    const clamped = clampTrujilloCoords(coords.lat, coords.lng);
    const detectedMun = findTrujilloMunicipalityAtCoords(clamped.lat, clamped.lng);
    const nearestQ = findNearestCuadrante(clamped.lat, clamped.lng, effectiveCuadrantes);
    const nextCuadrante =
      nearestQ?.cuadrante && nearestQ.distanceKm <= 30
        ? nearestQ.cuadrante.codigo
        : target.cuadrantePaz;
    const nextMunicipio = detectedMun?.nombre ?? target.municipio;
    try {
      await updateDoc(doc(db, 'patrolPoints', target.id), {
        lat: clamped.lat,
        lng: clamped.lng,
        municipio: nextMunicipio,
        ...(nextCuadrante ? { cuadrantePaz: nextCuadrante } : {}),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'editar',
        entidad: 'patrolPoint',
        entidadId: target.id,
        resumen: `Reubicó en mapa punto patrullado "${target.titulo}" a ${formatCoords(clamped.lat, clamped.lng)} (${nextMunicipio}).`,
        severidad: 'normal',
      });
      setRelocatingPatrol(null);
      if (mapMode === 'relocate_patrol') {
        setMapMode('inspect');
      }
      showNotice(
        `Punto patrullado "${target.titulo}" reubicado en ${nextMunicipio} · ${formatCoords(clamped.lat, clamped.lng)}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `patrolPoints/${target.id}`));
    }
  };

  const handleDeletePatrolPoint = async (pt: PatrolPoint) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede eliminar patrullajes.');
      return;
    }
    try {
      await deleteAllPatrolMediaForPoint(pt.id);
      await deleteDoc(doc(db, 'patrolPoints', pt.id));
      if (mediaGalleryPatrol?.id === pt.id) {
        setMediaGalleryPatrol(null);
      }
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'patrolPoint',
        entidadId: pt.id,
        resumen: `Eliminó ${pt.modalidad === 'aereo_dron' ? 'patrullaje con dron (VANT)' : 'punto patrullado'} "${pt.titulo}" (${pt.municipio} · ${pt.sector}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(
        pt.modalidad === 'aereo_dron'
          ? 'Patrullaje con dron y sus archivos multimedia eliminados.'
          : 'Punto patrullado eliminado.'
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `patrolPoints/${pt.id}`));
    }
  };

  const handleSavePreventionActivity = async (
    payload: PreventionActivityFormData,
    existingId?: string
  ) => {
    if (!user || !canOperateField) {
      throw new Error('Tu nivel de acceso no permite registrar actividades de prevención.');
    }

    if (existingId) {
      if (!canEditCatalogs) {
        throw new Error('Solo el Administrador o Mando Superior puede editar registros de prevención.');
      }
      try {
        await updateDoc(doc(db, 'preventionActivities', existingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        void writeAuditLog({
          accion: 'editar',
          entidad: 'preventionActivity',
          entidadId: existingId,
          resumen: `Editó actividad preventiva (${PREVENTION_ACTIVITY_TYPE_LABELS[payload.tipoActividad]}) en ${payload.municipio}.`,
          severidad: 'normal',
        });
        setLayers((prev) => ({ ...prev, preventionActivities: true }));
        showNotice(`Actividad de prevención actualizada en ${payload.municipio}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `preventionActivities/${existingId}`);
      }
      return;
    }

    const id = makeSafeId('prev');
    try {
      await setDoc(doc(db, 'preventionActivities', id), {
        ...payload,
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        organismo: (payload.organismos?.[0] || activeUserOrganismo).slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'preventionActivity',
        entidadId: id,
        resumen: `Registró ${PREVENTION_ACTIVITY_TYPE_LABELS[payload.tipoActividad]} en ${payload.municipio} (${payload.efectivos} efectivos, ${payload.personasAbordadas} abordados).`,
        severidad: 'normal',
      });
      setLayers((prev) => ({ ...prev, preventionActivities: true }));
      showNotice(`Actividad preventiva registrada en ${payload.municipio}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `preventionActivities/${id}`);
    }
  };

  const handleDeletePreventionActivity = async (act: PreventionActivity) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador o Mando Superior puede eliminar registros de prevención.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'preventionActivities', act.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'preventionActivity',
        entidadId: act.id,
        resumen: `Eliminó actividad preventiva (${PREVENTION_ACTIVITY_TYPE_LABELS[act.tipoActividad]}) en ${act.municipio}.`,
        severidad: 'sensible',
      });
      showNotice('Registro de prevención eliminado.');
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `preventionActivities/${act.id}`));
    }
  };

  const handleLocatePreventionOnMap = useCallback(
    (act: PreventionActivity) => {
      setLayers((prev) => ({ ...prev, preventionActivities: true }));
      setFocusTarget({ lat: act.lat, lng: act.lng, zoom: 14, seq: Date.now() });
      setActiveTab('mapa');
      setMobileMapPane('mapa');
    },
    []
  );

  const handleSaveCuadrante = async (
    payload: CuadrantePazFormPayload,
    existingCuadrante?: CuadrantePaz | null
  ) => {
    if (!user || !canEditCatalogs) {
      throw new Error('Solo Supervisores o Administradores pueden gestionar Cuadrantes de Paz.');
    }
    if (!isInsideFalconBounds(payload.lat, payload.lng)) {
      throw new Error('Las coordenadas del cuadrante deben estar dentro del Estado Falcón.');
    }
    const normCode = payload.codigo.trim().toUpperCase();
    const cleanPayload = stripUndefined({
      ...payload,
      codigo: normCode,
      activa: true,
    });
    const existingDocId =
      existingCuadrante?.id && cuadrantesDocs.some((d) => d.id === existingCuadrante.id)
        ? existingCuadrante.id
        : cuadrantesDocs.find((d) => d.codigo.trim().toUpperCase() === normCode)?.id;

    if (existingCuadrante) {
      const prevNormCode = existingCuadrante.codigo.trim().toUpperCase();
      const targetId =
        existingDocId || `cuad_${normCode.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      try {
        if (existingDocId) {
          await updateDoc(doc(db, 'cuadrantesPaz', targetId), {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'cuadrantesPaz', targetId), {
            ...cleanPayload,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        // If code changed and old code belongs to baseline catalog, deactivate old baseline so no duplicate appears
        if (prevNormCode !== normCode) {
          const prevBaseline = TRUJILLO_CUADRANTES_PAZ.find(
            (b) => b.codigo.trim().toUpperCase() === prevNormCode
          );
          if (prevBaseline) {
            const prevDoc = cuadrantesDocs.find(
              (d) => d.codigo.trim().toUpperCase() === prevNormCode && d.id !== targetId
            );
            if (prevDoc?.id) {
              await updateDoc(doc(db, 'cuadrantesPaz', prevDoc.id), {
                activa: false,
                updatedAt: serverTimestamp(),
              });
            } else {
              const prevDeactivateId = `cuad_${prevNormCode.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
              if (prevDeactivateId !== targetId) {
                await setDoc(doc(db, 'cuadrantesPaz', prevDeactivateId), {
                  codigo: prevNormCode,
                  nombre: prevBaseline.nombre,
                  tipo: prevBaseline.tipo,
                  municipio: prevBaseline.municipio,
                  sectores: prevBaseline.sectores,
                  organismo: prevBaseline.organismo,
                  telefonoVen911: prevBaseline.telefonoVen911,
                  modalidad: prevBaseline.modalidad,
                  lat: prevBaseline.lat,
                  lng: prevBaseline.lng,
                  radioKm: prevBaseline.radioKm,
                  activa: false,
                  ownerId: user.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
          }
        }
        void writeAuditLog({
          accion: 'editar',
          entidad: 'cuadrantePaz',
          entidadId: targetId,
          resumen: `Editó Cuadrante de Paz ${normCode} (${cleanPayload.nombre}) en ${cleanPayload.municipio}.`,
          severidad: 'sensible',
        });
        setLayers((prev) => ({ ...prev, cuadrantesPaz: true }));
        setFocusTarget({ lat: cleanPayload.lat, lng: cleanPayload.lng, zoom: 13, seq: Date.now() });
        showNotice(`Cuadrante ${normCode} actualizado en el catálogo.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `cuadrantesPaz/${targetId}`);
        throw err;
      }
      return;
    }

    if (
      effectiveCuadrantes.some(
        (c) => c.codigo.trim().toUpperCase() === normCode
      )
    ) {
      throw new Error(`Ya existe un Cuadrante de Paz activo con el código ${normCode}.`);
    }

    const id = existingDocId || `cuad_${normCode.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    try {
      await setDoc(doc(db, 'cuadrantesPaz', id), {
        ...cleanPayload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'cuadrantePaz',
        entidadId: id,
        resumen: `Agregó Cuadrante de Paz ${normCode} (${cleanPayload.nombre}) en ${cleanPayload.municipio}.`,
        severidad: 'sensible',
      });
      setLayers((prev) => ({ ...prev, cuadrantesPaz: true }));
      setFocusTarget({ lat: cleanPayload.lat, lng: cleanPayload.lng, zoom: 13, seq: Date.now() });
      showNotice(`Cuadrante ${normCode} agregado y visible para todos los usuarios.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `cuadrantesPaz/${id}`);
      throw err;
    }
  };

  const handleStartRelocateCuadrante = useCallback(
    (cuadrante: CuadrantePaz) => {
      if (!user || !canEditCatalogs) {
        showNotice('Solo Supervisores o Administradores pueden reubicar Cuadrantes de Paz.');
        return;
      }
      const latest =
        effectiveCuadrantes.find((c) => c.codigo === cuadrante.codigo) ?? cuadrante;
      setLayers((prev) => ({ ...prev, cuadrantesPaz: true }));
      setRelocatingUnit(null);
      setRelocatingIncident(null);
      setRelocatingFriendly(null);
      setRelocatingGang(null);
      setRelocatingPatrol(null);
      setRelocatingCuadrante(latest);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 13, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_cuadrante');
      showNotice(
        `Toca en el mapa la nueva ubicación para el cuadrante ${latest.codigo} (${latest.nombre}).`
      );
    },
    [user, canEditCatalogs, effectiveCuadrantes, activeTab, showNotice]
  );

  const handleRelocateCuadranteCoords = async (
    coords: { lat: number; lng: number },
    cuadranteOverride?: CuadrantePaz
  ) => {
    const baseCuad = cuadranteOverride ?? relocatingCuadrante;
    if (!user || !canEditCatalogs || !baseCuad) return;
    const target =
      effectiveCuadrantes.find((c) => c.codigo === baseCuad.codigo) ?? baseCuad;
    const clamped = clampTrujilloCoords(coords.lat, coords.lng);
    if (!isInsideFalconBounds(clamped.lat, clamped.lng)) {
      showNotice('Las coordenadas del cuadrante deben estar dentro del Estado Falcón.');
      return;
    }
    const normCode = target.codigo.trim().toUpperCase();
    const detectedMun = findTrujilloMunicipalityAtCoords(clamped.lat, clamped.lng);
    const nextMunicipio = detectedMun?.nombre ?? target.municipio;
    const existingDoc =
      (target.id ? cuadrantesDocs.find((d) => d.id === target.id) : undefined) ??
      cuadrantesDocs.find((d) => d.codigo.trim().toUpperCase() === normCode);
    const targetId =
      existingDoc?.id || `cuad_${normCode.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    try {
      if (existingDoc?.id) {
        await updateDoc(doc(db, 'cuadrantesPaz', existingDoc.id), {
          lat: clamped.lat,
          lng: clamped.lng,
          municipio: nextMunicipio,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'cuadrantesPaz', targetId), {
          codigo: normCode,
          nombre: target.nombre,
          tipo: target.tipo,
          municipio: nextMunicipio,
          sectores: target.sectores,
          organismo: target.organismo,
          telefonoVen911: target.telefonoVen911,
          modalidad: target.modalidad,
          lat: clamped.lat,
          lng: clamped.lng,
          radioKm: target.radioKm,
          activa: true,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'editar',
        entidad: 'cuadrantePaz',
        entidadId: targetId,
        resumen: `Reubicó en mapa Cuadrante de Paz ${normCode} (${target.nombre}) a ${formatCoords(clamped.lat, clamped.lng)} (${nextMunicipio}).`,
        severidad: 'sensible',
      });
      setRelocatingCuadrante(null);
      if (mapMode === 'relocate_cuadrante') {
        setMapMode('inspect');
      }
      showNotice(
        `Cuadrante ${normCode} (${target.nombre}) reubicado en ${nextMunicipio} · ${formatCoords(clamped.lat, clamped.lng)}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `cuadrantesPaz/${targetId}`));
    }
  };

  const handleDeleteCuadrante = async (cuadrante: CuadrantePaz) => {
    if (!user || !canEditCatalogs) return;
    const normCode = cuadrante.codigo.trim().toUpperCase();
    const isBaseline = TRUJILLO_CUADRANTES_PAZ.some(
      (b) => b.codigo.trim().toUpperCase() === normCode
    );
    const persistedDoc =
      (cuadrante.id ? cuadrantesDocs.find((d) => d.id === cuadrante.id) : undefined) ??
      cuadrantesDocs.find((d) => d.codigo.trim().toUpperCase() === normCode);
    const targetId =
      persistedDoc?.id || `cuad_${normCode.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    try {
      if (isBaseline) {
        if (persistedDoc?.id) {
          await updateDoc(doc(db, 'cuadrantesPaz', persistedDoc.id), {
            activa: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'cuadrantesPaz', targetId), {
            codigo: normCode,
            nombre: cuadrante.nombre,
            tipo: cuadrante.tipo,
            municipio: cuadrante.municipio,
            sectores: cuadrante.sectores,
            organismo: cuadrante.organismo,
            telefonoVen911: cuadrante.telefonoVen911,
            modalidad: cuadrante.modalidad,
            lat: cuadrante.lat,
            lng: cuadrante.lng,
            radioKm: cuadrante.radioKm,
            activa: false,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (persistedDoc?.id) {
        await deleteDoc(doc(db, 'cuadrantesPaz', persistedDoc.id));
      }
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'cuadrantePaz',
        entidadId: targetId,
        resumen: `Eliminó Cuadrante de Paz ${normCode} (${cuadrante.nombre}) en ${cuadrante.municipio}.`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Cuadrante ${normCode} eliminado del despliegue activo.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cuadrantesPaz/${targetId}`);
      throw err;
    }
  };

  const handleSaveGangZone = async (payload: GangFormPayload, existingId?: string) => {
    if (!user || !canManageInfrastructure) {
      throw new Error('No tienes permisos para registrar o editar zonas de amenaza.');
    }
    if (!isInsideFalconBounds(payload.lat, payload.lng)) {
      throw new Error('Las coordenadas de la zona de amenaza deben estar dentro del Estado Falcón.');
    }
    if (existingId) {
      const target = gangZones.find((z) => z.id === existingId);
      if (!target || (!canEditCatalogs && target.ownerId !== user.uid)) {
        throw new Error(
          'Solo el creador del registro o un Supervisor/Administrador puede editar esta zona.'
        );
      }
      try {
        await updateDoc(
          doc(db, 'gangZones', existingId),
          stripUndefined({
            ...payload,
            updatedAt: serverTimestamp(),
          })
        );
        void writeAuditLog({
          accion: 'editar',
          entidad: 'gangZone',
          entidadId: existingId,
          resumen: `Editó zona de amenaza "${payload.nombre}" (${payload.sector}) · Amenaza: ${payload.nivelAmenaza}.`,
          severidad: 'normal',
        });
        showNotice(`Zona de amenaza "${payload.nombre}" actualizada para todos los usuarios.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `gangZones/${existingId}`);
        throw err;
      }
      return;
    }

    const id = makeSafeId('gz');
    try {
      await setDoc(
        doc(db, 'gangZones', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'gangZone',
        entidadId: id,
        resumen: `Registró zona de amenaza "${payload.nombre}" (${payload.sector}) · Amenaza: ${payload.nivelAmenaza}.`,
        severidad: 'normal',
      });
      showNotice(`Zona de amenaza "${payload.nombre}" registrada y visible para todos los usuarios.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `gangZones/${id}`);
      throw err;
    }
  };

  const handleStartRelocateGangZone = useCallback(
    (zone: GangZone) => {
      if (!user || !canManageInfrastructure) return;
      const latest = gangZones.find((g) => g.id === zone.id) ?? zone;
      if (!canEditCatalogs && latest.ownerId !== user.uid) {
        showNotice('Solo el creador o un Supervisor/Administrador puede reubicar esta zona de amenaza.');
        return;
      }
      setLayers((prev) => ({ ...prev, gangZones: true }));
      setRelocatingUnit(null);
      setRelocatingIncident(null);
      setRelocatingCuadrante(null);
      setRelocatingFriendly(null);
      setRelocatingPatrol(null);
      setRelocatingGang(latest);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 13, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_gang');
      showNotice(`Toca en el mapa la nueva ubicación para la banda/GEDO "${latest.nombre}".`);
    },
    [user, canManageInfrastructure, gangZones, canEditCatalogs, activeTab, showNotice]
  );

  const handleRelocateGangZoneCoords = async (
    coords: { lat: number; lng: number },
    gangOverride?: GangZone
  ) => {
    const baseGang = gangOverride ?? relocatingGang;
    if (!user || !canManageInfrastructure || !baseGang) return;
    const target = gangZones.find((g) => g.id === baseGang.id) ?? baseGang;
    if (!canEditCatalogs && target.ownerId !== user.uid) {
      setRelocatingGang(null);
      if (mapMode === 'relocate_gang') setMapMode('inspect');
      showNotice('No tienes permisos para reubicar esta zona de amenaza.');
      return;
    }
    const clamped = clampTrujilloCoords(coords.lat, coords.lng);
    if (!isInsideFalconBounds(clamped.lat, clamped.lng)) {
      showNotice('Las coordenadas deben estar dentro del Estado Falcón.');
      return;
    }
    try {
      await updateDoc(doc(db, 'gangZones', target.id), {
        lat: clamped.lat,
        lng: clamped.lng,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'editar',
        entidad: 'gangZone',
        entidadId: target.id,
        resumen: `Reubicó en mapa zona de amenaza "${target.nombre}" (${target.sector}) a ${formatCoords(clamped.lat, clamped.lng)}.`,
        severidad: 'normal',
      });
      setRelocatingGang(null);
      if (mapMode === 'relocate_gang') {
        setMapMode('inspect');
      }
      showNotice(
        `Zona de amenaza "${target.nombre}" reubicada a ${formatCoords(clamped.lat, clamped.lng)}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `gangZones/${target.id}`));
    }
  };

  const handleToggleGangActive = async (zone: GangZone) => {
    if (!user || !canManageInfrastructure) return;
    if (!canEditCatalogs && zone.ownerId !== user.uid) {
      showNotice('Solo el creador o un Supervisor/Administrador puede cambiar el estado de esta zona.');
      return;
    }
    try {
      await updateDoc(doc(db, 'gangZones', zone.id), {
        activa: !zone.activa,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'gangZone',
        entidadId: zone.id,
        resumen: `${zone.activa ? 'Desactivó' : 'Activó'} zona de amenaza "${zone.nombre}" (${zone.sector}).`,
        severidad: 'sensible',
      });
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `gangZones/${zone.id}`));
    }
  };

  const handleDeleteGangZone = async (zone: GangZone) => {
    if (!user || !canEditCatalogs) return;
    if (!isCommandAdmin && zone.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el creador (Supervisor) puede eliminar esta zona.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'gangZones', zone.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'gangZone',
        entidadId: zone.id,
        resumen: `Eliminó zona de amenaza "${zone.nombre}" (${zone.sector}).`,
        severidad: 'alerta_mal_uso',
      });
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `gangZones/${zone.id}`));
    }
  };

  const handleSaveFriendlyForce = async (
    payload: FriendlyForceFormPayload,
    existingId?: string
  ) => {
    if (!user || !canManageInfrastructure) {
      throw new Error('No tienes permisos para registrar o editar organismos OSC/FANB.');
    }
    if (!isInsideFalconBounds(payload.lat, payload.lng)) {
      throw new Error('Las coordenadas del organismo deben estar dentro del Estado Falcón.');
    }
    if (existingId) {
      const persistedTarget = friendlyForces.find((f) => f.id === existingId);
      const effectiveTarget = effectiveFriendlyForces.find((f) => f.id === existingId);
      if (!effectiveTarget || (!canEditCatalogs && effectiveTarget.ownerId !== user.uid)) {
        throw new Error(
          'Solo el creador del registro o un Supervisor/Administrador puede editar este organismo.'
        );
      }
      try {
        if (persistedTarget) {
          await updateDoc(
            doc(db, 'friendlyForces', existingId),
            stripUndefined({
              ...payload,
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await setDoc(
            doc(db, 'friendlyForces', existingId),
            stripUndefined({
              ...payload,
              ownerId: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        }
        void writeAuditLog({
          accion: 'editar',
          entidad: 'friendlyForce',
          entidadId: existingId,
          resumen: `Editó organismo "${payload.nombre}" (${payload.organismo}) en ${payload.sector}.`,
          severidad: 'normal',
        });
        showNotice(`Organismo "${payload.nombre}" actualizado para todos los usuarios.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `friendlyForces/${existingId}`);
        throw err;
      }
      return;
    }

    const id = makeSafeId('ff');
    try {
      await setDoc(
        doc(db, 'friendlyForces', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'friendlyForce',
        entidadId: id,
        resumen: `Registró organismo "${payload.nombre}" (${payload.organismo}) en ${payload.sector}.`,
        severidad: 'normal',
      });
      showNotice(`Organismo "${payload.nombre}" registrado y visible para todos los usuarios.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `friendlyForces/${id}`);
      throw err;
    }
  };

  const handleStartRelocateFriendlyForce = useCallback(
    (force: FriendlyForce) => {
      if (!user || !canManageInfrastructure) return;
      const latest = effectiveFriendlyForces.find((f) => f.id === force.id) ?? force;
      if (!canEditCatalogs && latest.ownerId !== user.uid) {
        showNotice('Solo el creador o un Supervisor/Administrador puede reubicar este organismo.');
        return;
      }
      setLayers((prev) => ({ ...prev, friendlyForces: true, fanbForces: true }));
      setRelocatingUnit(null);
      setRelocatingIncident(null);
      setRelocatingCuadrante(null);
      setRelocatingGang(null);
      setRelocatingPatrol(null);
      setRelocatingFriendly(latest);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: latest.lat, lng: latest.lng, zoom: 13, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_friendly');
      showNotice(`Toca en el mapa la nueva ubicación para "${latest.nombre}".`);
    },
    [user, canManageInfrastructure, effectiveFriendlyForces, canEditCatalogs, activeTab, showNotice]
  );

  const handleRelocateFriendlyForceCoords = async (
    coords: { lat: number; lng: number },
    forceOverride?: FriendlyForce
  ) => {
    const baseForce = forceOverride ?? relocatingFriendly;
    if (!user || !canManageInfrastructure || !baseForce) return;
    const target = effectiveFriendlyForces.find((f) => f.id === baseForce.id) ?? baseForce;
    if (!canEditCatalogs && target.ownerId !== user.uid) {
      setRelocatingFriendly(null);
      if (mapMode === 'relocate_friendly') setMapMode('inspect');
      showNotice('No tienes permisos para reubicar este organismo.');
      return;
    }
    const clamped = clampTrujilloCoords(coords.lat, coords.lng);
    if (!isInsideFalconBounds(clamped.lat, clamped.lng)) {
      showNotice('Las coordenadas del organismo deben estar dentro del Estado Falcón.');
      return;
    }
    const isPersisted = friendlyForces.some((f) => f.id === target.id);
    // Clear relocation mode immediately before Firestore write so optimistic snapshot renders in interactive inspect mode
    setRelocatingFriendly(null);
    if (mapMode === 'relocate_friendly') {
      setMapMode('inspect');
    }
    try {
      if (isPersisted) {
        await updateDoc(doc(db, 'friendlyForces', target.id), {
          lat: clamped.lat,
          lng: clamped.lng,
          updatedAt: serverTimestamp(),
        });
      } else {
        const cleanPhone = /^\+?[0-9\-\s]{7,20}$/.test((target.telefono || '').trim())
          ? target.telefono.trim()
          : '+58 268-2511911';
        await setDoc(doc(db, 'friendlyForces', target.id), {
          ownerId: user.uid,
          nombre: (target.nombre || 'Organismo OSC').trim().slice(0, 120),
          organismo: target.organismo,
          sector: (target.sector || 'Estado Falcón').trim().slice(0, 100),
          telefono: cleanPhone,
          frecuenciaRadio: (target.frecuenciaRadio || '').trim().slice(0, 40),
          capacidad: (target.capacidad || 'Operativo').trim().slice(0, 150),
          lat: clamped.lat,
          lng: clamped.lng,
          disponible: target.disponible !== false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'editar',
        entidad: 'friendlyForce',
        entidadId: target.id,
        resumen: `Reubicó en mapa organismo "${target.nombre}" (${target.organismo}) a ${formatCoords(clamped.lat, clamped.lng)}.`,
        severidad: 'normal',
      });
      showNotice(
        `Organismo "${target.nombre}" reubicado a ${formatCoords(clamped.lat, clamped.lng)}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `friendlyForces/${target.id}`));
    }
  };

  const handleToggleForceAvailable = async (force: FriendlyForce) => {
    if (!user || !canManageInfrastructure) return;
    if (!canEditCatalogs && force.ownerId !== user.uid) {
      showNotice('Solo el creador o un Supervisor/Administrador puede cambiar la disponibilidad.');
      return;
    }
    const isPersisted = friendlyForces.some((f) => f.id === force.id);
    try {
      if (isPersisted) {
        await updateDoc(doc(db, 'friendlyForces', force.id), {
          disponible: !force.disponible,
          updatedAt: serverTimestamp(),
        });
      } else {
        const { id, createdAt: _c, updatedAt: _u, ...fields } = force;
        void _c;
        void _u;
        await setDoc(
          doc(db, 'friendlyForces', id),
          stripUndefined({
            ...fields,
            ownerId: user.uid,
            disponible: !force.disponible,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'friendlyForce',
        entidadId: force.id,
        resumen: `Marcó organismo "${force.nombre}" como ${force.disponible ? 'no disponible' : 'disponible'}.`,
        severidad: 'normal',
      });
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `friendlyForces/${force.id}`));
    }
  };

  const handleDeleteFriendlyForce = async (force: FriendlyForce) => {
    if (!user || !canEditCatalogs) return;
    if (!isCommandAdmin && force.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el creador (Supervisor) puede eliminar este organismo.');
      return;
    }
    const isPersisted = friendlyForces.some((f) => f.id === force.id);
    try {
      if (isPersisted) {
        await deleteDoc(doc(db, 'friendlyForces', force.id));
      }
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'friendlyForce',
        entidadId: force.id,
        resumen: `Eliminó fuerza amiga "${force.nombre}" (${force.organismo} · ${force.sector}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Organismo "${force.nombre}" eliminado.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `friendlyForces/${force.id}`));
    }
  };

  const handleSaveVerificationLog = async (payload: VerificationLogFormPayload) => {
    if (!user || !canOperateField) {
      throw new Error('No tienes permisos operativos para registrar verificaciones.');
    }
    const id = makeSafeId('ver');
    try {
      await setDoc(
        doc(db, 'verificationLogs', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: activeUserOrganismo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'verificationLog',
        entidadId: id,
        resumen: `Verificó ${payload.tipo} ${payload.identificador} (${payload.nombreDescripcion}) · Resultado: ${payload.resultado} · Sector: ${payload.sector}.`,
        severidad:
          payload.resultado === 'solicitado' || payload.resultado === 'retenido'
            ? 'sensible'
            : 'normal',
      });
      showNotice(
        `Verificación de ${payload.identificador} guardada en la Base de Datos de Verificados.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `verificationLogs/${id}`);
      throw err;
    }
  };

  const handleUpdateVerificationResult = async (
    log: VerificationLog,
    resultado: VerificationResult
  ) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede modificar verificaciones.');
      return;
    }
    try {
      await updateDoc(doc(db, 'verificationLogs', log.id), {
        resultado,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'verificationLog',
        entidadId: log.id,
        resumen: `Modificó resultado de verificación de ${log.identificador} (${log.nombreDescripcion}) de "${log.resultado}" a "${resultado}".`,
        severidad: 'sensible',
      });
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `verificationLogs/${log.id}`));
    }
  };

  const handleDeleteVerificationLog = async (log: VerificationLog) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede eliminar verificaciones.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'verificationLogs', log.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'verificationLog',
        entidadId: log.id,
        resumen: `Eliminó registro de verificación de ${log.tipo} ${log.identificador} (${log.nombreDescripcion} · Resultado: ${log.resultado}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Registro de verificación ${log.identificador} eliminado.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `verificationLogs/${log.id}`));
    }
  };

  const handleSaveWantedRecord = async (
    payload: WantedRecordFormPayload,
    existingId?: string
  ) => {
    if (!user || !canEditCatalogs) {
      throw new Error('Solo Supervisores o Administradores pueden gestionar registros judiciales.');
    }
    if (existingId) {
      try {
        await updateDoc(
          doc(db, 'wantedRecords', existingId),
          stripUndefined({
            ...payload,
            updatedAt: serverTimestamp(),
          })
        );
        void writeAuditLog({
          accion: 'editar',
          entidad: 'wantedRecord',
          entidadId: existingId,
          resumen: `Editó orden judicial de solicitado (${payload.tipo}) ${payload.identificador} — ${payload.nombreDescripcion} · Delito: ${payload.delito}.`,
          severidad: 'sensible',
        });
        showNotice(`Registro judicial de ${payload.identificador} actualizado.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `wantedRecords/${existingId}`);
        throw err;
      }
      return;
    }

    const id = makeSafeId('wnt');
    try {
      await setDoc(
        doc(db, 'wantedRecords', id),
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'wantedRecord',
        entidadId: id,
        resumen: `Cargó orden judicial de solicitado (${payload.tipo}) ${payload.identificador} — ${payload.nombreDescripcion} · Delito: ${payload.delito}.`,
        severidad: 'sensible',
      });
      showNotice(`Orden judicial para ${payload.identificador} cargada en la base de solicitados.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `wantedRecords/${id}`);
      throw err;
    }
  };

  const handleToggleWantedStatus = async (record: WantedRecord) => {
    if (!canEditCatalogs) return;
    const nextEstado =
      record.estado === 'solicitado' ? 'capturado_recuperado' : 'solicitado';
    try {
      await updateDoc(doc(db, 'wantedRecords', record.id), {
        estado: nextEstado,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'wantedRecord',
        entidadId: record.id,
        resumen:
          nextEstado === 'capturado_recuperado'
            ? `Marcó orden judicial ${record.identificador} (${record.nombreDescripcion}) como capturado / recuperado.`
            : `Reactivó orden judicial de solicitado para ${record.identificador} (${record.nombreDescripcion}).`,
        severidad: 'sensible',
      });
      showNotice(
        nextEstado === 'capturado_recuperado'
          ? `${record.identificador} marcado como capturado / recuperado.`
          : `Orden judicial reactivada para ${record.identificador}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `wantedRecords/${record.id}`));
    }
  };

  const handleDeleteWantedRecord = async (record: WantedRecord) => {
    if (!user || (!isCommandAdmin && !(canEditCatalogs && record.ownerId === user.uid))) {
      showNotice('Solo el Administrador o el creador (Supervisor) puede eliminar esta orden judicial.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'wantedRecords', record.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'wantedRecord',
        entidadId: record.id,
        resumen: `Eliminó orden judicial de solicitado ${record.identificador} (${record.nombreDescripcion} · Exp. ${record.expediente}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Registro de solicitado ${record.identificador} eliminado.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `wantedRecords/${record.id}`));
    }
  };

  // SSC Falcón & Polifalcón Organic Units CRUD (shared across all authorized users)
  const handleSaveZoneUnit = async (
    values: ZoneUnitFormValues,
    editingId?: string
  ) => {
    if (!user || !canManageInfrastructure) {
      throw new Error('No tienes permisos para registrar o editar unidades orgánicas.');
    }
    if (!isInsideFalconBounds(values.lat, values.lng)) {
      throw new Error('Las coordenadas de la unidad deben estar dentro del Estado Falcón.');
    }
    if (!isCommandAdmin && values.nivel === 'comando_zona') {
      throw new Error(
        'Solo el Administrador de Comando puede crear o editar la sede principal (Comando de Zona).'
      );
    }

    const existingTarget = editingId
      ? zoneUnits.find((u) => u.id === editingId)
      : undefined;
    const isExistingRealDoc = Boolean(
      editingId &&
        !editingId.startsWith('cz23_ref_') &&
        !editingId.startsWith('ssc_falcon_ref_') &&
        existingTarget
    );
    if (isExistingRealDoc && editingId && existingTarget) {
      if (!isCommandAdmin && existingTarget.nivel === 'comando_zona') {
        throw new Error('Solo el Administrador puede editar la sede Comando de Zona.');
      }
      if (!canEditCatalogs && existingTarget.ownerId !== user.uid) {
        throw new Error('Solo el creador de la unidad o un Supervisor/Administrador puede editarla.');
      }
      if (!canEditCatalogs && values.nivel !== existingTarget.nivel) {
        throw new Error('Solo un Supervisor o Administrador puede cambiar el nivel de la unidad.');
      }
      try {
        await updateDoc(
          doc(db, 'zoneUnits', editingId),
          stripUndefined({
            ...values,
            updatedAt: serverTimestamp(),
          })
        );
        void writeAuditLog({
          accion: 'editar',
          entidad: 'zoneUnit',
          entidadId: editingId,
          resumen: `Editó unidad orgánica ${values.codigo} (${values.nombre}) · ${getDestacamentoMeta(values.destacamento).shortLabel} · ${ZONE_UNIT_LEVEL_LABELS[values.nivel]}.`,
          severidad: 'normal',
        });
        showNotice(`Unidad ${values.codigo} actualizada para toda la SSC Falcón.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `zoneUnits/${editingId}`);
        throw err;
      }
      return;
    }

    if (!canEditCatalogs && values.nivel === 'destacamento') {
      throw new Error(
        'Solo un Supervisor o Administrador puede registrar una Región / Destacamento.'
      );
    }

    const refSuffix = editingId?.startsWith('ssc_falcon_ref_')
      ? editingId.replace('ssc_falcon_ref_', '')
      : '';
    const id =
      editingId === 'ssc_falcon_ref_vial_hq'
        ? 'seed_ssc_falcon_vial_hq'
        : refSuffix
          ? `seed_ssc_falcon_${refSuffix.padStart(2, '0')}`
          : makeSafeId('sscf');
    try {
      await setDoc(
        doc(db, 'zoneUnits', id),
        stripUndefined({
          ...values,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      void writeAuditLog({
        accion: 'crear',
        entidad: 'zoneUnit',
        entidadId: id,
        resumen: `Registró unidad orgánica ${values.codigo} (${values.nombre}) · ${getDestacamentoMeta(values.destacamento).shortLabel} · ${values.municipio}.`,
        severidad: 'normal',
      });
      setFocusTarget({ lat: values.lat, lng: values.lng, zoom: 14, seq: Date.now() });
      showNotice(`Unidad ${values.codigo} registrada y visible para todos los usuarios.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `zoneUnits/${id}`);
      throw err;
    }
  };

  const handleChangeZoneUnitStatus = async (
    unit: ZoneUnit,
    nextStatus: ZoneUnitStatus
  ) => {
    if (!user || !canManageInfrastructure) return;
    if (unit.nivel === 'comando_zona' && !isCommandAdmin) {
      showNotice('Solo el Administrador puede cambiar el estado operativo del Comando de Zona.');
      return;
    }
    if (!canEditCatalogs && unit.ownerId !== user.uid) {
      showNotice('Solo el creador o un Supervisor/Administrador puede cambiar el estado operativo.');
      return;
    }
    if (unit.id.startsWith('cz23_ref_') || unit.id.startsWith('ssc_falcon_ref_')) {
      showNotice('Sincronizando estructura inicial de SSC Falcón y Órganos de Seguridad Ciudadana (OSC), intenta en unos segundos.');
      return;
    }
    try {
      await updateDoc(doc(db, 'zoneUnits', unit.id), {
        estadoOperativo: nextStatus,
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'zoneUnit',
        entidadId: unit.id,
        resumen: `Cambió estado de ${unit.codigo} (${unit.nombre}) a "${ZONE_UNIT_STATUS_LABELS[nextStatus]}".`,
        severidad: nextStatus === 'alerta' ? 'sensible' : 'normal',
      });
      showNotice(`${unit.codigo} marcado como ${ZONE_UNIT_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `zoneUnits/${unit.id}`));
    }
  };

  const handleDeleteZoneUnit = async (unit: ZoneUnit) => {
    if (!user || !canEditCatalogs) return;
    if (
      unit.id.startsWith('cz23_ref_') ||
      unit.id.startsWith('ssc_falcon_ref_') ||
      unit.nivel === 'comando_zona'
    ) {
      return;
    }
    if (!isCommandAdmin && unit.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el creador (Supervisor) puede eliminar esta unidad.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'zoneUnits', unit.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'zoneUnit',
        entidadId: unit.id,
        resumen: `Eliminó unidad orgánica ${unit.codigo} (${unit.nombre}) de ${getDestacamentoMeta(unit.destacamento).shortLabel}.`,
        severidad: 'alerta_mal_uso',
      });
      if (relocatingUnit?.id === unit.id) {
        setRelocatingUnit(null);
        setMapMode('inspect');
      }
      showNotice(`Unidad ${unit.codigo} eliminada del despliegue orgánico.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `zoneUnits/${unit.id}`));
    }
  };

  const handleRequestDeleteZoneUnit = useCallback(
    (unit: ZoneUnit) => {
      if (
        !user ||
        unit.id.startsWith('cz23_ref_') ||
        unit.id.startsWith('ssc_falcon_ref_') ||
        unit.nivel === 'comando_zona'
      ) {
        return;
      }
      if (!isCommandAdmin && !(canEditCatalogs && unit.ownerId === user.uid)) {
        showNotice('Solo el Administrador o el creador (Supervisor) puede eliminar esta unidad.');
        return;
      }
      setDeleteUnitCandidate(unit);
    },
    [user, isCommandAdmin, canEditCatalogs, showNotice]
  );

  const handleStartRelocateZoneUnit = useCallback(
    (unit: ZoneUnit) => {
      if (!user || !canManageInfrastructure) return;
      if (unit.nivel === 'comando_zona' && !isCommandAdmin) {
        showNotice('Solo el Administrador puede reubicar la sede Comando de Zona.');
        return;
      }
      if (!canEditCatalogs && unit.ownerId !== user.uid) {
        showNotice('Solo el creador o un Supervisor/Administrador puede reubicar esta unidad.');
        return;
      }
      setLayers((prev) => ({ ...prev, zoneUnits: true }));
      setRelocatingIncident(null);
      setRelocatingCuadrante(null);
      setRelocatingFriendly(null);
      setRelocatingGang(null);
      setRelocatingPatrol(null);
      setRelocatingUnit(unit);
      if (activeTab !== 'mapa') {
        setActiveTab('mapa');
        setFocusTarget({ lat: unit.lat, lng: unit.lng, zoom: 13, seq: Date.now() });
      }
      setMobileMapPane('mapa');
      setMapMode('relocate_unit');
      showNotice(`Toca en el mapa la nueva ubicación para ${unit.codigo} (${unit.nombre}).`);
    },
    [user, canManageInfrastructure, isCommandAdmin, canEditCatalogs, activeTab, showNotice]
  );

  const handleRelocateZoneUnitCoords = async (
    coords: { lat: number; lng: number },
    unitOverride?: ZoneUnit
  ) => {
    const baseUnit = unitOverride ?? relocatingUnit;
    if (!user || !canManageInfrastructure || !baseUnit) return;
    const target = zoneUnits.find((u) => u.id === baseUnit.id) ?? baseUnit;
    if (
      (target.nivel === 'comando_zona' && !isCommandAdmin) ||
      (!canEditCatalogs && target.ownerId !== user.uid)
    ) {
      setRelocatingUnit(null);
      if (mapMode === 'relocate_unit') setMapMode('inspect');
      showNotice('No tienes permisos para reubicar esta unidad.');
      return;
    }
    if (!isInsideFalconBounds(coords.lat, coords.lng)) {
      showNotice('Las coordenadas seleccionadas deben estar dentro del Estado Falcón.');
      return;
    }
    const isRefUnit =
      target.id.startsWith('cz23_ref_') || target.id.startsWith('ssc_falcon_ref_');
    const docId = isRefUnit
      ? `unit_${target.codigo.replace(/[^a-zA-Z0-9_-]/g, '_')}`
      : target.id;
    // Clear relocation mode immediately before Firestore write so optimistic snapshot renders in interactive inspect mode
    setRelocatingUnit(null);
    if (mapMode === 'relocate_unit') {
      setMapMode('inspect');
    }
    try {
      if (isRefUnit) {
        const { id: _ignoreId, createdAt: _c, updatedAt: _u, ...fields } = target;
        void _ignoreId;
        void _c;
        void _u;
        await setDoc(
          doc(db, 'zoneUnits', docId),
          stripUndefined({
            ...fields,
            lat: coords.lat,
            lng: coords.lng,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        await updateDoc(doc(db, 'zoneUnits', docId), {
          lat: coords.lat,
          lng: coords.lng,
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'editar',
        entidad: 'zoneUnit',
        entidadId: docId,
        resumen: `Reubicó en mapa ${target.codigo} (${target.nombre}) a ${formatCoords(coords.lat, coords.lng)}.`,
        severidad: 'normal',
      });
      showNotice(`${target.codigo} (${target.nombre}) reubicada y actualizada para toda la SSC Falcón.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `zoneUnits/${docId}`));
    }
  };

  const handleLocateZoneUnitOnMap = useCallback((unit: ZoneUnit) => {
    setLayers((prev) => ({ ...prev, zoneUnits: true }));
    setActiveTab('mapa');
    setMobileMapPane('mapa');
    setFocusTarget({ lat: unit.lat, lng: unit.lng, zoom: 14, seq: Date.now() });
  }, []);

  const handleDeployCommissionFromUnit = useCallback(
    (unit: ZoneUnit) => {
      if (!canManageCommissions) return;
      setCommissionModal({ open: true, editing: null, prefillUnit: unit });
    },
    [canManageCommissions]
  );

  // Fleet Operational Readiness (Apresto Operacional) CRUD
  const handleSaveFleetVehicle = async (
    payload: FleetVehicleFormPayload,
    editing?: FleetVehicle | null
  ) => {
    if (!user || !canOperateField) {
      throw new Error('No tienes permisos para registrar o editar unidades vehiculares.');
    }
    const rawReporter = (myOfficerDisplayLabel || user.email || 'SSC Falcón').trim();
    const reporterLabel = (rawReporter.length >= 2 ? rawReporter : 'SSC Falcón').slice(0, 100);
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(payload.fechaReporte)
      ? payload.fechaReporte
      : new Date().toISOString().slice(0, 10);
    const obsClean =
      payload.estatus === 'operativa'
        ? payload.observacionFalla.trim().slice(0, 400)
        : payload.observacionFalla.trim().slice(0, 400);
    if (payload.estatus === 'inoperativa' && obsClean.length < 3) {
      throw new Error('Debes indicar la causa de inoperatividad (mínimo 3 caracteres).');
    }

    const cleanFields = {
      organismo: normalizeOscAgencyId(payload.organismo).slice(0, 80),
      adiDetalle: (payload.adiDetalle || '').trim().slice(0, 100),
      siglasPlaca: payload.siglasPlaca.trim().toUpperCase().slice(0, 40),
      marcaModelo: payload.marcaModelo.trim().slice(0, 120),
      tipo: payload.tipo,
      estatus: payload.estatus,
      observacionFalla: obsClean,
      destacamento: payload.destacamento,
      municipio: payload.municipio.trim().slice(0, 80),
      fechaReporte: fecha,
      reportadoPor: reporterLabel,
    };

    const editingId = editing?.id;
    const existsInFirestore = Boolean(
      editingId && fleetVehicles.some((f) => f.id === editingId)
    );

    if (existsInFirestore && editingId) {
      if (!isCommandAdmin) {
        throw new Error('Solo el Administrador / Mando Superior puede modificar esta unidad vehicular.');
      }
      try {
        await updateDoc(doc(db, 'fleetVehicles', editingId), {
          ...cleanFields,
          updatedAt: serverTimestamp(),
        });
        void writeAuditLog({
          accion: 'editar',
          entidad: 'fleetVehicle',
          entidadId: editingId,
          resumen: `Actualizó unidad vehicular ${cleanFields.siglasPlaca} (${cleanFields.organismo}) · Estatus: ${FLEET_STATUS_LABELS[cleanFields.estatus]}.`,
          severidad: cleanFields.estatus === 'inoperativa' ? 'sensible' : 'normal',
        });
        showNotice(`Unidad vehicular ${cleanFields.siglasPlaca} actualizada.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `fleetVehicles/${editingId}`);
        throw err;
      }
      return;
    }

    if (!isCommandAdmin) {
      throw new Error('Solo el Administrador / Mando Superior puede registrar unidades vehiculares.');
    }
    const targetId = editingId || makeSafeId('flota');
    try {
      await setDoc(doc(db, 'fleetVehicles', targetId), {
        ...cleanFields,
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'fleetVehicle',
        entidadId: targetId,
        resumen: `Registró unidad vehicular ${cleanFields.siglasPlaca} (${cleanFields.organismo}) · ${cleanFields.municipio} · ${FLEET_STATUS_LABELS[cleanFields.estatus]}.`,
        severidad: cleanFields.estatus === 'inoperativa' ? 'sensible' : 'normal',
      });
      showNotice(`Unidad vehicular ${cleanFields.siglasPlaca} registrada en Apresto Operacional.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `fleetVehicles/${targetId}`);
      throw err;
    }
  };

  const handleQuickFleetStatus = async (
    vehicle: FleetVehicle,
    nextStatus: FleetReadinessStatus,
    observacionFalla = ''
  ) => {
    if (!user || !isCommandAdmin) return;
    const rawReporter = (myOfficerDisplayLabel || user.email || 'SSC Falcón').trim();
    const reporterLabel = (rawReporter.length >= 2 ? rawReporter : 'SSC Falcón').slice(0, 100);
    const fecha = new Date().toISOString().slice(0, 10);
    const cleanObs =
      nextStatus === 'operativa'
        ? ''
        : (observacionFalla || vehicle.observacionFalla || '').trim().slice(0, 400);
    if (nextStatus === 'inoperativa' && cleanObs.length < 3) {
      showNotice('Indica la causa de inoperatividad.');
      return;
    }

    const existsInFirestore = fleetVehicles.some((f) => f.id === vehicle.id);
    try {
      if (existsInFirestore) {
        await updateDoc(doc(db, 'fleetVehicles', vehicle.id), {
          estatus: nextStatus,
          observacionFalla: cleanObs,
          fechaReporte: fecha,
          reportadoPor: reporterLabel,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'fleetVehicles', vehicle.id), {
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: normalizeOscAgencyId(vehicle.organismo).slice(0, 80),
          adiDetalle: (vehicle.adiDetalle || '').trim().slice(0, 100),
          siglasPlaca: vehicle.siglasPlaca.trim().slice(0, 40),
          marcaModelo: vehicle.marcaModelo.trim().slice(0, 120),
          tipo: vehicle.tipo,
          estatus: nextStatus,
          observacionFalla: cleanObs,
          destacamento: vehicle.destacamento,
          municipio: vehicle.municipio.trim().slice(0, 80),
          fechaReporte: fecha,
          reportadoPor: reporterLabel,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'fleetVehicle',
        entidadId: vehicle.id,
        resumen: `Cambió apresto de ${vehicle.siglasPlaca} (${vehicle.organismo}) a "${FLEET_STATUS_LABELS[nextStatus]}"${cleanObs ? ` · ${cleanObs.slice(0, 80)}` : ''}.`,
        severidad: nextStatus === 'inoperativa' ? 'sensible' : 'normal',
      });
      showNotice(`${vehicle.siglasPlaca} marcada como ${FLEET_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `fleetVehicles/${vehicle.id}`));
    }
  };

  const handleDeleteFleetVehicle = async (vehicle: FleetVehicle) => {
    if (!user || !canDeleteRecords) return;
    if (vehicle.id.startsWith('seed_fleet_')) {
      showNotice('Las unidades base del parque automotor no se eliminan; actualiza su estatus.');
      return;
    }
    if (!isCommandAdmin && vehicle.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el Supervisor creador puede eliminar esta unidad.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'fleetVehicles', vehicle.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'fleetVehicle',
        entidadId: vehicle.id,
        resumen: `Eliminó unidad vehicular ${vehicle.siglasPlaca} (${vehicle.organismo}) del registro de apresto.`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Unidad ${vehicle.siglasPlaca} eliminada.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `fleetVehicles/${vehicle.id}`));
    }
  };

  const handleSavePacCheckpoint = async (
    payload: PacCheckpointFormPayload,
    editing?: PacCheckpoint | null
  ) => {
    if (!user || !isCommandAdmin) {
      throw new Error('Solo el Administrador / Mando Superior puede gestionar PAC.');
    }
    const cleanFields = {
      codigo: payload.codigo.trim().toUpperCase().slice(0, 32),
      nombre: payload.nombre.trim().slice(0, 140),
      tipo: payload.tipo,
      corredor: payload.corredor,
      municipio: payload.municipio.trim().slice(0, 80),
      sectorKm: payload.sectorKm.trim().slice(0, 160),
      organismos: payload.organismos.slice(0, 8),
      pieDeFuerza: payload.pieDeFuerza,
      unidadesAsignadas: payload.unidadesAsignadas,
      estatusVia: payload.estatusVia,
      observacionVia: payload.observacionVia.trim().slice(0, 400),
      comandantePunto: payload.comandantePunto.trim().slice(0, 100),
      telefonoContacto: payload.telefonoContacto.trim().slice(0, 24),
      frecuenciaRadio: payload.frecuenciaRadio.trim().slice(0, 40),
      lat: payload.lat,
      lng: payload.lng,
      activo: payload.activo,
    };

    const editingId = editing?.id;
    const existsInFirestore = Boolean(
      editingId && pacCheckpoints.some((p) => p.id === editingId)
    );

    if (existsInFirestore && editingId) {
      try {
        await updateDoc(doc(db, 'pacCheckpoints', editingId), {
          ...cleanFields,
          updatedAt: serverTimestamp(),
        });
        void writeAuditLog({
          accion: 'editar',
          entidad: 'pacCheckpoint',
          entidadId: editingId,
          resumen: `Actualizó PAC ${cleanFields.codigo} (${cleanFields.nombre}) · Estatus vial: ${ROAD_TRAFFIC_STATUS_LABELS[cleanFields.estatusVia]}.`,
          severidad: cleanFields.estatusVia === 'cerrado' ? 'sensible' : 'normal',
        });
        showNotice(`PAC ${cleanFields.codigo} actualizado.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pacCheckpoints/${editingId}`);
        throw err;
      }
      return;
    }

    const targetId = editingId || makeSafeId('pac');
    try {
      await setDoc(doc(db, 'pacCheckpoints', targetId), {
        ...cleanFields,
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        organismo: (cleanFields.organismos?.[0] || activeUserOrganismo).slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'pacCheckpoint',
        entidadId: targetId,
        resumen: `Registró PAC ${cleanFields.codigo} (${cleanFields.nombre}) en ${cleanFields.municipio}.`,
        severidad: 'normal',
      });
      showNotice(`PAC ${cleanFields.codigo} registrado en Control Vial.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `pacCheckpoints/${targetId}`);
      throw err;
    }
  };

  const handleQuickPacRoadStatus = async (
    pac: PacCheckpoint,
    nextStatus: RoadTrafficStatus
  ) => {
    if (!user || !isCommandAdmin) return;
    const existsInFirestore = pacCheckpoints.some((p) => p.id === pac.id);
    try {
      if (existsInFirestore) {
        await updateDoc(doc(db, 'pacCheckpoints', pac.id), {
          estatusVia: nextStatus,
          observacionVia: pac.observacionVia || '',
          pieDeFuerza: pac.pieDeFuerza,
          unidadesAsignadas: pac.unidadesAsignadas,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'pacCheckpoints', pac.id), {
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: (pac.organismos?.[0] || activeUserOrganismo).slice(0, 80),
          codigo: pac.codigo,
          nombre: pac.nombre,
          tipo: pac.tipo,
          corredor: pac.corredor,
          municipio: pac.municipio,
          sectorKm: pac.sectorKm,
          organismos: pac.organismos,
          pieDeFuerza: pac.pieDeFuerza,
          unidadesAsignadas: pac.unidadesAsignadas,
          estatusVia: nextStatus,
          observacionVia: pac.observacionVia || '',
          comandantePunto: pac.comandantePunto,
          telefonoContacto: pac.telefonoContacto,
          frecuenciaRadio: pac.frecuenciaRadio,
          lat: pac.lat,
          lng: pac.lng,
          activo: pac.activo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'pacCheckpoint',
        entidadId: pac.id,
        resumen: `Cambió estatus vial en ${pac.codigo} (${pac.municipio}) a "${ROAD_TRAFFIC_STATUS_LABELS[nextStatus]}".`,
        severidad: nextStatus === 'cerrado' ? 'sensible' : 'normal',
      });
      showNotice(`${pac.codigo}: ${ROAD_TRAFFIC_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `pacCheckpoints/${pac.id}`));
    }
  };

  const handleDeletePacCheckpoint = async (pac: PacCheckpoint) => {
    if (!user || !canDeleteRecords) return;
    if (pac.id.startsWith('seed_pac_')) {
      showNotice('Los PAC estratégicos base del estado no se eliminan; actualiza su estatus o datos.');
      return;
    }
    if (!isCommandAdmin && pac.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el Supervisor creador puede eliminar este PAC.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'pacCheckpoints', pac.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'pacCheckpoint',
        entidadId: pac.id,
        resumen: `Eliminó el PAC ${pac.codigo} (${pac.nombre}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`PAC ${pac.codigo} eliminado.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `pacCheckpoints/${pac.id}`));
    }
  };

  const handleActivatePlanCandado = async (payload: ActivatePlanCandadoPayload) => {
    if (!user || !isCommandAdmin) {
      throw new Error('Solo el Administrador / Mando Superior puede activar el Plan Candado.');
    }
    const id = makeSafeId('candado');
    const codeNumber = String(Date.now()).slice(-4);
    const codigoEvento = `CANDADO-${codeNumber}`;
    const rawActor = (myOfficerDisplayLabel || user.email || 'SSC Falcón').trim();
    const activadoPor = (rawActor.length >= 2 ? rawActor : 'SSC Falcón').slice(0, 120);

    try {
      await setDoc(doc(db, 'planCandadoAlerts', id), {
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        organismo: activeUserOrganismo,
        codigoEvento,
        tipoEvento: payload.tipoEvento,
        vehiculoDescripcion: payload.vehiculoDescripcion.slice(0, 200),
        placaSospechosa: payload.placaSospechosa.slice(0, 40),
        ultimaUbicacion: payload.ultimaUbicacion.slice(0, 200),
        municipio: payload.municipio.slice(0, 80),
        corredor: payload.corredor,
        sentidoDesplazamiento: payload.sentidoDesplazamiento.slice(0, 140),
        radioKm: payload.radioKm,
        lat: payload.lat,
        lng: payload.lng,
        detallesTacticos: payload.detallesTacticos.slice(0, 500),
        estado: 'activo',
        activadoPor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!alertMuted) {
        playTacticalAlertTone();
      }
      setLayers((prev) => ({ ...prev, roadControl: true, zoneUnits: true }));
      focusOnCoords(payload.lat, payload.lng, 11);

      void writeAuditLog({
        accion: 'alerta_sos',
        entidad: 'planCandado',
        entidadId: id,
        resumen: `ACTIVÓ PLAN CANDADO (${codigoEvento}): ${PLAN_CANDADO_EVENT_LABELS[payload.tipoEvento]} · ${payload.vehiculoDescripcion} (${payload.placaSospechosa || 'Sin placa'}) en ${payload.ultimaUbicacion}.`,
        severidad: 'sensible',
      });
      showNotice(`PLAN CANDADO ${codigoEvento} ACTIVADO. PAC y unidades en radio de ${payload.radioKm} km alertados.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `planCandadoAlerts/${id}`);
      throw err;
    }
  };

  const handleLiftPlanCandado = async (alert: PlanCandadoAlert, motivo: string) => {
    if (!user || !isCommandAdmin) {
      throw new Error('Solo el Administrador / Mando Superior puede levantar el Plan Candado.');
    }
    const rawActor = (myOfficerDisplayLabel || user.email || 'SSC Falcón').trim();
    const levantadoPor = (rawActor.length >= 2 ? rawActor : 'SSC Falcón').slice(0, 120);

    try {
      await updateDoc(doc(db, 'planCandadoAlerts', alert.id), {
        estado: 'levantado',
        levantadoPor,
        motivoLevantamiento: motivo.trim().slice(0, 300),
        levantadoAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'planCandado',
        entidadId: alert.id,
        resumen: `Levantó Plan Candado ${alert.codigoEvento} · Motivo: ${motivo.trim().slice(0, 140)}`,
        severidad: 'sensible',
      });
      showNotice(`Plan Candado ${alert.codigoEvento} desactivado / levantado.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `planCandadoAlerts/${alert.id}`);
      throw err;
    }
  };

  const handleSaveOsintAlert = async (
    payload: OsintAlertFormPayload,
    existingAlert?: OsintAlert | null
  ) => {
    if (!user || !canOperateField) {
      throw new Error('No tienes permisos para registrar alertas OSINT.');
    }
    const editingId = existingAlert?.id;
    const isExistingInFirestore =
      Boolean(editingId) && osintAlerts.some((a) => a.id === editingId);

    const cleanFields = stripUndefined({
      codigo: payload.codigo.trim().slice(0, 40),
      titular: payload.titular.trim().slice(0, 200),
      resumen: payload.resumen.trim().slice(0, 600),
      urlFuente: payload.urlFuente.trim().slice(0, 400),
      fuenteCategoria: payload.fuenteCategoria,
      medioFuente: payload.medioFuente.trim().slice(0, 100),
      autorCuenta: payload.autorCuenta.trim().slice(0, 100),
      categoria: payload.categoria,
      municipio: payload.municipio.trim().slice(0, 80),
      sector: payload.sector.trim().slice(0, 120),
      lat: payload.lat,
      lng: payload.lng,
      verificacion: payload.verificacion,
      oscAsignado: payload.oscAsignado.trim().slice(0, 80),
      notaVerificacion: payload.notaVerificacion.trim().slice(0, 400),
      escalatedIncidentId: payload.escalatedIncidentId || '',
      mencionesEstimadas: payload.mencionesEstimadas,
      ...(payload.verificadoPor ? { verificadoPor: payload.verificadoPor } : {}),
    });

    if (editingId && isExistingInFirestore) {
      if (!isCommandAdmin) {
        throw new Error('Solo el Administrador / Mando Superior puede editar alertas OSINT.');
      }
      try {
        await updateDoc(doc(db, 'osintAlerts', editingId), {
          ...cleanFields,
          updatedAt: serverTimestamp(),
        });
        void writeAuditLog({
          accion: 'editar',
          entidad: 'osintAlert',
          entidadId: editingId,
          resumen: `Editó alerta OSINT ${cleanFields.codigo} (${cleanFields.medioFuente}) · ${OSINT_VERIFICATION_SHORT_LABELS[cleanFields.verificacion]}.`,
          severidad: 'normal',
        });
        showNotice(`Alerta OSINT ${cleanFields.codigo} actualizada.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `osintAlerts/${editingId}`);
        throw err;
      }
      return;
    }

    const targetId = editingId || makeSafeId('osint');
    try {
      await setDoc(doc(db, 'osintAlerts', targetId), {
        ...cleanFields,
        reportadoPor: payload.reportadoPor,
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        organismo: (cleanFields.oscAsignado || activeUserOrganismo).slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'osintAlert',
        entidadId: targetId,
        resumen: `Registró alerta OSINT ${cleanFields.codigo} (${cleanFields.medioFuente} · ${cleanFields.municipio}): "${cleanFields.titular}".`.slice(0, 300),
        severidad: 'normal',
      });
      setLayers((prev) => ({ ...prev, osintAlerts: true }));
      showNotice(`Alerta OSINT ${cleanFields.codigo} registrada y georreferenciada.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `osintAlerts/${targetId}`);
      throw err;
    }
  };

  const buildOsintDocFromLiveItem = (
    item: FalconMonitorFeedItem,
    sequenceIndex = 0
  ) => {
    const rawTitular = (item.headline || '').replace(/\s+/g, ' ').trim();
    const titular = (
      rawTitular.length >= 5 ? rawTitular : `${rawTitular || 'Noticia OSINT'} — Falcón`
    ).slice(0, 200);

    const rawResumen = (item.summary || '').replace(/\s+/g, ' ').trim();
    const resumen = (
      rawResumen.length >= 5
        ? rawResumen
        : `${titular} · Reportado en ${item.municipio || 'Estado Falcón'}.`
    ).slice(0, 600);

    let urlFuente = '';
    const candidateUrl = (item.sourceUrl || '').trim();
    if (/^https?:\/\/.+/i.test(candidateUrl)) {
      if (candidateUrl.length <= 400) {
        urlFuente = candidateUrl;
      } else {
        try {
          urlFuente = new URL(candidateUrl).origin.slice(0, 400);
        } catch {
          urlFuente = '';
        }
      }
    }

    const fuenteCategoria: 'prensa_regional' | 'redes_sociales' | 'reporte_ciudadano' =
      item.sourceChannel && item.sourceChannel !== 'prensa'
        ? 'redes_sociales'
        : 'prensa_regional';

    const rawMedio = (item.sourceName || 'Prensa Regional Falcón').replace(/\s+/g, ' ').trim();
    const medioFuente = (rawMedio.length >= 2 ? rawMedio : 'Prensa Falcón').slice(0, 100);

    const autorCuenta =
      item.sourceAccount === 'gerardo_moron'
        ? '@version_moron_gerardo'
        : item.sourceAccount === 'notivelita'
          ? '@notivelita'
          : '';

    const normalizedText = `${titular} ${resumen}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const categoria:
      | 'sucesos_seguridad'
      | 'orden_publico'
      | 'servicios_publicos'
      | 'emergencias_clima'
      | 'rumor_desinformacion' =
      item.category === 'clima'
        ? 'emergencias_clima'
        : item.category === 'servicios'
          ? 'servicios_publicos'
          : item.category === 'vialidad'
            ? /\b(protesta|manifestacion|tranca|cierre vial|cerraron el paso)\b/.test(normalizedText)
              ? 'orden_publico'
              : 'emergencias_clima'
            : /\b(protesta|manifestacion|tranca|cierre de via)\b/.test(normalizedText)
              ? 'orden_publico'
              : 'sucesos_seguridad';

    const rawMuni = (item.municipio || 'Miranda').replace(/\s+/g, ' ').trim();
    const municipio = (rawMuni.length >= 2 ? rawMuni : 'Miranda').slice(0, 80);

    const rawSector = (item.sector || municipio || 'Santa Ana de Coro').replace(/\s+/g, ' ').trim();
    const sector = (rawSector.length >= 2 ? rawSector : 'Centro').slice(0, 120);

    const validCoords =
      typeof item.lat === 'number' &&
      typeof item.lng === 'number' &&
      Number.isFinite(item.lat) &&
      Number.isFinite(item.lng) &&
      item.lat >= 8.5 &&
      item.lat <= 12.6 &&
      item.lng >= -72.2 &&
      item.lng <= -67.8;

    const lat = validCoords ? Number(item.lat.toFixed(5)) : 11.4045;
    const lng = validCoords ? Number(item.lng.toFixed(5)) : -69.6734;

    const oscAsignado =
      categoria === 'emergencias_clima'
        ? 'Protección Civil'
        : categoria === 'servicios_publicos'
          ? 'SSC Falcón'
          : 'Polifalcón';

    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = `${String(sequenceIndex + 1).padStart(2, '0')}${Math.random()
      .toString(36)
      .slice(2, 5)
      .toUpperCase()}`;
    const codigo = `OSINT-${stamp}-${suffix}`.slice(0, 40);

    const mencionesEstimadas = Math.max(
      1,
      Math.min(100000, Math.floor(Number(item.viralCount) || 1))
    );

    const rawReporter = (myOfficerDisplayLabel || user?.email || 'Monitor OSINT Falcón')
      .replace(/\s+/g, ' ')
      .trim();
    const reportadoPor = (rawReporter.length >= 2 ? rawReporter : 'Monitor OSINT').slice(0, 120);

    return {
      codigo,
      titular,
      resumen,
      urlFuente,
      fuenteCategoria,
      medioFuente,
      autorCuenta,
      categoria,
      municipio,
      sector,
      lat,
      lng,
      verificacion: 'sin_verificar' as const,
      oscAsignado,
      notaVerificacion: '',
      escalatedIncidentId: '',
      mencionesEstimadas,
      reportadoPor,
    };
  };

  const handleRegisterLiveOsintItem = async (item: FalconMonitorFeedItem) => {
    if (!user || !canOperateField) {
      showNotice('No tienes permisos para registrar alertas OSINT.');
      return;
    }
    const normalizeTitle = (raw: string) =>
      raw
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .slice(0, 72);
    const urlLower = (item.sourceUrl || '').trim().toLowerCase();
    const titleNorm = normalizeTitle(item.headline);
    const duplicate = osintAlerts.some(
      (a) =>
        (urlLower && a.urlFuente?.trim().toLowerCase() === urlLower) ||
        (titleNorm && normalizeTitle(a.titular) === titleNorm)
    );
    if (duplicate) {
      showNotice('Esta noticia ya está registrada en Alertas OSINT.');
      return;
    }

    const docFields = buildOsintDocFromLiveItem(item, 0);
    const targetId = makeSafeId('osint');
    try {
      await setDoc(doc(db, 'osintAlerts', targetId), {
        ...docFields,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'osintAlert',
        entidadId: targetId,
        resumen: `Importó alerta OSINT en vivo ${docFields.codigo} (${docFields.medioFuente} · ${docFields.municipio}): "${docFields.titular}".`.slice(
          0,
          300
        ),
        severidad: 'normal',
      });
      setLayers((prev) => ({ ...prev, osintAlerts: true }));
      showNotice(`Noticia registrada en Alertas OSINT (${docFields.codigo}).`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.CREATE, `osintAlerts/${targetId}`));
    }
  };

  const handleSyncLiveOsintBatch = async (items: FalconMonitorFeedItem[]): Promise<number> => {
    if (!user || !canOperateField) {
      showNotice('No tienes permisos para sincronizar alertas OSINT.');
      return 0;
    }
    const normalizeTitle = (raw: string) =>
      raw
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .slice(0, 72);

    const existingUrls = new Set(
      osintAlerts.map((a) => a.urlFuente?.trim().toLowerCase()).filter(Boolean)
    );
    const existingTitles = new Set(
      osintAlerts.map((a) => normalizeTitle(a.titular)).filter(Boolean)
    );

    const toCreate: FalconMonitorFeedItem[] = [];
    for (const item of items) {
      if (toCreate.length >= 10) break;
      if (item.origin !== 'osint') continue;
      const urlKey = (item.sourceUrl || '').trim().toLowerCase();
      const titleKey = normalizeTitle(item.headline);
      if ((urlKey && existingUrls.has(urlKey)) || (titleKey && existingTitles.has(titleKey))) {
        continue;
      }
      if (urlKey) existingUrls.add(urlKey);
      if (titleKey) existingTitles.add(titleKey);
      toCreate.push(item);
    }

    if (toCreate.length === 0) {
      showNotice('Todas las noticias OSINT recientes ya están registradas.');
      return 0;
    }

    try {
      const batch = writeBatch(db);
      toCreate.forEach((item, idx) => {
        const docFields = buildOsintDocFromLiveItem(item, idx);
        const targetId = makeSafeId('osint');
        batch.set(doc(db, 'osintAlerts', targetId), {
          ...docFields,
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: activeUserOrganismo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      void writeAuditLog({
        accion: 'crear',
        entidad: 'osintAlert',
        entidadId: 'osint_sync_batch',
        resumen: `Sincronizó ${toCreate.length} noticias OSINT reales del Estado Falcón en Alertas OSINT Registradas.`,
        severidad: 'normal',
      });
      setLayers((prev) => ({ ...prev, osintAlerts: true }));
      showNotice(`${toCreate.length} noticias reales de Falcón sincronizadas en Alertas OSINT.`);
      return toCreate.length;
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.CREATE, 'osintAlerts'));
      return 0;
    }
  };

  const handleQuickVerifyOsintAlert = async (
    alert: OsintAlert,
    nextStatus: OsintVerificationStatus
  ) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador / Mando Superior puede verificar o clasificar alertas OSINT.');
      return;
    }
    const existsInFirestore = osintAlerts.some((a) => a.id === alert.id);
    const verifier = (myOfficerDisplayLabel || user.email || 'Sala Situacional SSC').slice(0, 120);
    const nextNote =
      alert.notaVerificacion?.trim() ||
      (nextStatus === 'confirmado_osc'
        ? `Confirmado en sitio por ${alert.oscAsignado || 'OSC Falcón'} (${verifier}).`
        : nextStatus === 'falso_descartado'
          ? `Rumor / noticia falsa descartada tras verificación (${verifier}).`
          : 'En proceso de verificación en sitio.');

    try {
      if (existsInFirestore) {
        await updateDoc(doc(db, 'osintAlerts', alert.id), {
          verificacion: nextStatus,
          notaVerificacion: nextNote.slice(0, 400),
          verificadoPor: verifier,
          updatedAt: serverTimestamp(),
        });
      } else {
        const { id: _seedId, createdAt: _c, updatedAt: _u, ...fields } = alert;
        await setDoc(doc(db, 'osintAlerts', alert.id), {
          ...fields,
          ownerId: user.uid,
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 150),
          organismo: activeUserOrganismo,
          verificacion: nextStatus,
          notaVerificacion: nextNote.slice(0, 400),
          verificadoPor: verifier,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'osintAlert',
        entidadId: alert.id,
        resumen: `Clasificó alerta OSINT ${alert.codigo} (${alert.medioFuente}) como "${OSINT_VERIFICATION_SHORT_LABELS[nextStatus]}".`,
        severidad: nextStatus === 'falso_descartado' ? 'sensible' : 'normal',
      });
      showNotice(
        `Alerta ${alert.codigo}: ${OSINT_VERIFICATION_SHORT_LABELS[nextStatus]}.`
      );
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `osintAlerts/${alert.id}`));
    }
  };

  const handleSaveAeroMarCapture = async (payload: {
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
  }) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Mando Superior / Administrador puede registrar capturas en AeroMar Monitor.');
      return;
    }
    const id = makeSafeId('aeromar');
    try {
      await setDoc(doc(db, 'aeromarCaptures', id), {
        ownerId: user.uid,
        userId: user.uid,
        userEmail: (user.email || '').slice(0, 150),
        organismo: activeUserOrganismo,
        trackId: payload.trackId.slice(0, 80),
        domain: payload.domain,
        callsign: payload.callsign.slice(0, 48),
        identifier: payload.identifier.slice(0, 48),
        modelName: payload.modelName.slice(0, 120),
        geofenceId: payload.geofenceId.slice(0, 64),
        geofenceName: payload.geofenceName.slice(0, 160),
        severity: payload.severity,
        lat: Number(payload.lat.toFixed(5)),
        lng: Number(payload.lng.toFixed(5)),
        headingDeg: Math.max(0, Math.min(360, Math.round(payload.headingDeg))),
        speedKts: Math.max(0, Math.min(2000, Math.round(payload.speedKts))),
        altitudeFt: Math.max(0, Math.min(80000, Math.round(payload.altitudeFt))),
        source: payload.source,
        observacion: payload.observacion.trim().slice(0, 600),
        registradoPor: myOfficerDisplayLabel.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'aeromarCapture',
        entidadId: id,
        resumen: `Registró captura AeroMar ${payload.callsign} (${payload.domain}) en ${payload.geofenceName}.`,
        severidad: payload.severity === 'alerta' ? 'sensible' : 'normal',
      });
      showNotice(`Captura táctica AeroMar guardada (${payload.callsign}).`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.CREATE, `aeromarCaptures/${id}`));
    }
  };

  const handleDeleteAeroMarCapture = async (captureId: string) => {
    if (!user || !isCommandAdmin) {
      showNotice('Solo el Administrador puede eliminar capturas tácticas AeroMar.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'aeromarCaptures', captureId));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'aeromarCapture',
        entidadId: captureId,
        resumen: `Eliminó captura táctica AeroMar (${captureId}).`,
        severidad: 'sensible',
      });
      showNotice('Captura AeroMar eliminada.');
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `aeromarCaptures/${captureId}`));
    }
  };

  const handleDeleteOsintAlert = async (alert: OsintAlert) => {
    if (!user || !canDeleteRecords) return;
    if (alert.id.startsWith('seed_osint_')) {
      showNotice('Las alertas OSINT de referencia inicial no se eliminan; márcalas como descartadas o actualízalas.');
      return;
    }
    if (!isCommandAdmin && alert.ownerId !== user.uid) {
      showNotice('Solo el Administrador o el Supervisor creador puede eliminar esta alerta OSINT.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'osintAlerts', alert.id));
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'osintAlert',
        entidadId: alert.id,
        resumen: `Eliminó alerta OSINT ${alert.codigo} (${alert.medioFuente}).`,
        severidad: 'alerta_mal_uso',
      });
      showNotice(`Alerta OSINT ${alert.codigo} eliminada.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `osintAlerts/${alert.id}`));
    }
  };

  const handleEscalateOsintAlert = useCallback(
    (alert: OsintAlert) => {
      if (!canOperateField) {
        showNotice('No tienes permisos para escalar novedades oficiales.');
        return;
      }
      const mapped = mapOsintToIncidentDefaults(alert);
      setIncidentModal({
        open: true,
        coords: mapped.coords,
        commissionId: canViewOperationalOverview ? selectedCommissionId ?? '' : '',
        editing: null,
        defaultTipo: mapped.defaultTipo,
        defaultSeveridad: mapped.defaultSeveridad,
        defaultOrganismo: mapped.defaultOrganismo,
        defaultTitulo: mapped.defaultTitulo,
        defaultDescripcion: mapped.defaultDescripcion,
        defaultMunicipio: mapped.defaultMunicipio,
        defaultSector: mapped.defaultSector,
        osintAlertId: alert.id,
        osintSourceMeta: {
          codigo: alert.codigo,
          medioFuente: alert.medioFuente,
          urlFuente: alert.urlFuente,
        },
      });
    },
    [canOperateField, canViewOperationalOverview, selectedCommissionId, showNotice]
  );

  const handleCreateShiftHandover = async (payload: ShiftHandoverCreatePayload) => {
    if (!user || !canEditCatalogs) return;
    const id = makeSafeId('relevo');
    try {
      await setDoc(doc(db, 'shiftHandovers', id), {
        ownerId: user.uid,
        destacamento: payload.destacamento,
        turno: payload.turno,
        oficialSaliente: payload.oficialSaliente.trim().slice(0, 120),
        oficialSalienteCedula: payload.oficialSalienteCedula.trim().slice(0, 24),
        oficialEntrante: payload.oficialEntrante.trim().slice(0, 120),
        oficialEntranteCedula: payload.oficialEntranteCedula.trim().slice(0, 24),
        comisionesActivasCount: Math.max(0, Math.min(500, Math.round(payload.comisionesActivasCount))),
        comisionesActivasResumen: payload.comisionesActivasResumen.trim().slice(0, 1200),
        efectivosEnCampo: Math.max(0, Math.min(5000, Math.round(payload.efectivosEnCampo))),
        armasEnCampo: Math.max(0, Math.min(5000, Math.round(payload.armasEnCampo))),
        novedadesAbiertasCount: Math.max(0, Math.min(2000, Math.round(payload.novedadesAbiertasCount))),
        armamentoNovedadCount: Math.max(0, Math.min(500, Math.round(payload.armamentoNovedadCount))),
        observacionesRelevo: payload.observacionesRelevo.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'crear',
        entidad: 'shiftHandover',
        entidadId: id,
        resumen: `Registró entrega de guardia (${payload.destacamento} · ${payload.turno}) saliente: ${payload.oficialSaliente.slice(0, 45)} -> entrante: ${payload.oficialEntrante.slice(0, 45)}.`,
        severidad: 'normal',
      });
      showNotice(`Acta de entrega de guardia (${payload.destacamento}) registrada en el libro digital.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `shiftHandovers/${id}`);
      throw err;
    }
  };

  const handleReceiveShiftHandover = async (handover: ShiftHandover) => {
    if (!user || !canEditCatalogs || handover.recibidoPorUid) return;
    if (!isCommandAdmin && handover.ownerId === user.uid) {
      showNotice(
        'Por doble custodia, otro oficial o el Administrador debe firmar la recepción del turno.'
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'shiftHandovers', handover.id), {
        recibidoPor: myOfficerDisplayLabel.slice(0, 120),
        recibidoPorUid: user.uid,
        recibidoAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void writeAuditLog({
        accion: 'cambio_estado',
        entidad: 'shiftHandover',
        entidadId: handover.id,
        resumen: `Firmó recepción conforme de guardia (${handover.destacamento} · ${handover.turno}) entregada por ${handover.oficialSaliente.slice(0, 50)}.`,
        severidad: 'normal',
      });
      showNotice(`Recepción de guardia (${handover.destacamento}) firmada conforme.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.UPDATE, `shiftHandovers/${handover.id}`));
    }
  };

  // Effective OVS Weekly Reports (strictly persisted Firestore reports; never resurrects deleted weeks from static seed data)
  const effectiveOvsReports = useMemo<OvsWeeklyReport[]>(() => {
    return ovsReports.filter(
      (r) => !String(r.sourceFileName || '').toUpperCase().startsWith('TRUJILLO')
    );
  }, [ovsReports]);

  // Keep selectedOvsYear and selectedOvsReportId synchronized with available persisted OVS weeks
  useEffect(() => {
    if (effectiveOvsReports.length === 0) {
      if (selectedOvsReportId !== '') {
        setSelectedOvsReportId('');
      }
      return;
    }
    const sortedAll = [...effectiveOvsReports].sort(
      (a, b) => b.year - a.year || b.weekNumber - a.weekNumber
    );

    if (!userSelectedOvsManuallyRef.current) {
      const latest = sortedAll[0];
      if (latest.year !== selectedOvsYear) {
        setSelectedOvsYear(latest.year);
      }
      if (latest.id !== selectedOvsReportId) {
        setSelectedOvsReportId(latest.id);
      }
      return;
    }

    const years = Array.from(new Set(sortedAll.map((r) => r.year))).sort((a, b) => b - a);
    const validYear = years.includes(selectedOvsYear) ? selectedOvsYear : years[0];
    if (validYear !== selectedOvsYear) {
      setSelectedOvsYear(validYear);
    }
    const forYear = sortedAll.filter((r) => r.year === validYear);
    if (forYear.length > 0 && !forYear.some((r) => r.id === selectedOvsReportId)) {
      setSelectedOvsReportId(forYear[0].id);
    }
  }, [effectiveOvsReports, selectedOvsYear, selectedOvsReportId]);

  const activeOvsReport = useMemo<OvsWeeklyReport | null>(() => {
    if (effectiveOvsReports.length === 0) return null;
    const forYear = effectiveOvsReports
      .filter((r) => r.year === selectedOvsYear)
      .sort((a, b) => b.weekNumber - a.weekNumber);
    if (forYear.length === 0) return effectiveOvsReports[0] ?? null;
    return forYear.find((r) => r.id === selectedOvsReportId) ?? forYear[0];
  }, [effectiveOvsReports, selectedOvsYear, selectedOvsReportId]);

  const handleSelectOvsYear = useCallback(
    (year: number) => {
      userSelectedOvsManuallyRef.current = true;
      setSelectedOvsYear(year);
      const forYear = effectiveOvsReports
        .filter((r) => r.year === year)
        .sort((a, b) => b.weekNumber - a.weekNumber);
      if (forYear.length > 0) {
        setSelectedOvsReportId(forYear[0].id);
      }
    },
    [effectiveOvsReports]
  );

  const handleSelectOvsReportId = useCallback((reportId: string) => {
    userSelectedOvsManuallyRef.current = true;
    setSelectedOvsReportId(reportId);
  }, []);

  const handleSaveOvsReport = async (payload: OvsWeeklyReportPayload) => {
    if (!user || !canEditCatalogs) return;
    const cleanPayload = sanitizeOvsReportPayload(payload);
    const { id, ...fields } = cleanPayload;
    const ref = doc(db, 'ovsWeeklyReports', id);
    const rawUploader = (myOfficerDisplayLabel || user.email || 'SSC Falcón').trim();
    const uploadedByLabel = (rawUploader.length >= 2 ? rawUploader : 'SSC Falcón').slice(0, 120);

    let existsOnServer = false;
    try {
      let existingSnap;
      try {
        existingSnap = await getDocFromServer(ref);
      } catch (serverErr) {
        const msg = serverErr instanceof Error ? serverErr.message : String(serverErr);
        if (msg.toLowerCase().includes('permission')) {
          throw serverErr;
        }
        existingSnap = await getDoc(ref);
      }
      existsOnServer = existingSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `ovsWeeklyReports/${id}`);
      throw err;
    }

    try {
      if (existsOnServer) {
        const { year: _y, weekNumber: _w, ...updatableFields } = fields;
        void _y;
        void _w;
        await updateDoc(ref, {
          ...updatableFields,
          uploadedBy: uploadedByLabel,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...fields,
          ownerId: user.uid,
          uploadedBy: uploadedByLabel,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Immediately reflect saved week locally so state and UI switch without waiting for snapshot latency
      setOvsReports((prev) => {
        const existingIdx = prev.findIndex((r) => r.id === id);
        const optimisticDoc: OvsWeeklyReport = {
          ...(existingIdx >= 0 ? prev[existingIdx] : {}),
          ...fields,
          id,
          ownerId: existingIdx >= 0 ? prev[existingIdx].ownerId : user.uid,
          uploadedBy: uploadedByLabel,
          updatedAt: Timestamp.now(),
          createdAt: existingIdx >= 0 ? prev[existingIdx].createdAt : Timestamp.now(),
        };
        const next =
          existingIdx >= 0
            ? prev.map((r, i) => (i === existingIdx ? optimisticDoc : r))
            : [...prev, optimisticDoc];
        return next.sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber);
      });

      void writeAuditLog({
        accion: existsOnServer ? 'editar' : 'crear',
        entidad: 'ovsWeeklyReport',
        entidadId: id,
        resumen: `${existsOnServer ? 'Actualizó' : 'Cargó'} boletín oficial OVS ${fields.weekLabel} (${fields.dateRange}) · Total ${fields.multiYearTotal.y2} casos.`,
        severidad: 'sensible',
      });

      userSelectedOvsManuallyRef.current = true;
      setSelectedOvsYear(fields.year);
      setSelectedOvsReportId(id);
      showNotice(
        `Boletín OVS ${fields.weekLabel} guardado correctamente en el ciclo anual ${fields.year}.`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        existsOnServer ? OperationType.UPDATE : OperationType.CREATE,
        `ovsWeeklyReports/${id}`
      );
      throw err;
    }
  };

  const handleDeleteOvsReport = async (report: OvsWeeklyReport) => {
    if (!user || !canEditCatalogs) return;
    try {
      await deleteDoc(doc(db, 'ovsWeeklyReports', report.id));
      setOvsReports((prev) => {
        const remaining = prev.filter((r) => r.id !== report.id);
        if (remaining.length === 0) {
          setSelectedOvsReportId('');
        } else if (selectedOvsReportId === report.id) {
          const sameYear = remaining
            .filter((r) => r.year === report.year)
            .sort((a, b) => b.weekNumber - a.weekNumber);
          const fallback =
            sameYear[0] ??
            [...remaining].sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber)[0];
          if (fallback) {
            setSelectedOvsYear(fallback.year);
            setSelectedOvsReportId(fallback.id);
          }
        }
        return remaining;
      });
      void writeAuditLog({
        accion: 'eliminar',
        entidad: 'ovsWeeklyReport',
        entidadId: report.id,
        resumen: `Eliminó boletín oficial OVS ${report.weekLabel} (${report.dateRange}).`,
        severidad: 'sensible',
      });
      showNotice(`Boletín OVS ${report.weekLabel} eliminado permanentemente.`);
    } catch (err) {
      showNotice(logFirestoreError(err, OperationType.DELETE, `ovsWeeklyReports/${report.id}`));
      throw err;
    }
  };

  const handleOpenOvsMap = useCallback((metric: OvsMetricFilterKey) => {
    setOvsChoroplethMetric(metric);
    setLayers((prev) => ({ ...prev, boundaries: true, ovsChoropleth: true }));
    setActiveTab('mapa');
    setMobileMapPane('mapa');
  }, []);

  const handleFocusOvsMunicipality = useCallback(
    (municipioId: string, metric: OvsMetricFilterKey) => {
      setOvsChoroplethMetric(metric);
      setLayers((prev) => ({ ...prev, boundaries: true, ovsChoropleth: true }));
      const muni = TRUJILLO_MUNICIPALITY_BOUNDARIES.find((m) => m.id === municipioId);
      if (muni) {
        setFocusTarget({
          lat: muni.center.lat,
          lng: muni.center.lng,
          zoom: 11,
          seq: Date.now(),
        });
      }
      setActiveTab('mapa');
      setMobileMapPane('mapa');
    },
    []
  );

  const handleExportFullBackup = useCallback(() => {
    if (!isCommandAdmin) return;
    const backup = {
      sistema: 'SSC Falcón — Secretaría de Seguridad Ciudadana del Estado Falcón',
      exportadoEn: new Date().toISOString(),
      exportadoPor: myOfficerDisplayLabel,
      totales: {
        commissions: commissions.length,
        incidents: incidents.length,
        zoneUnits: effectiveZoneUnits.length,
        cuadrantesPaz: effectiveCuadrantes.length,
        gangZones: gangZones.length,
        friendlyForces: effectiveFriendlyForces.length,
        patrolPoints: patrolPoints.length,
        verificationLogs: verificationLogs.length,
        shiftHandovers: shiftHandovers.length,
        auditLogs: auditLogs.length,
      },
      data: {
        commissions,
        incidents,
        zoneUnits: effectiveZoneUnits,
        cuadrantesPaz: effectiveCuadrantes,
        gangZones,
        friendlyForces: effectiveFriendlyForces,
        patrolPoints,
        verificationLogs,
        shiftHandovers,
        auditLogs,
      },
    };
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SSCFalcon_Respaldo_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice('Respaldo JSON institucional SSC Falcón descargado.');
  }, [
    isCommandAdmin,
    myOfficerDisplayLabel,
    commissions,
    incidents,
    effectiveZoneUnits,
    effectiveCuadrantes,
    gangZones,
    effectiveFriendlyForces,
    patrolPoints,
    verificationLogs,
    shiftHandovers,
    auditLogs,
    showNotice,
  ]);

  const handleRunDataAudit = useCallback(async () => {
    if (!user || !isCommandAdmin) return;
    setDataAuditModalOpen(true);
    setDataAuditRunning(true);
    try {
      const [commSnap, liveSnap, offSnap, incSnap, patrolSnap, verifSnap] = await Promise.all([
        getDocs(collection(db, 'commissions')),
        getDocs(collection(db, 'liveLocations')),
        getDocs(collection(db, 'officers')),
        getDocs(collection(db, 'incidents')),
        getDocs(collection(db, 'patrolPoints')),
        getDocs(collection(db, 'verificationLogs')),
      ]);

      const freshCommissions = commSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Commission
      );
      const freshLiveLocations = liveSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as LiveLocation
      );
      const freshOfficers = offSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as OfficerProfile
      );
      const freshIncidents = incSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Incident
      );
      const freshPatrolPoints = patrolSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as PatrolPoint
      );
      const freshVerifications = verifSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as VerificationLog
      );

      const report = runDataIntegrityAudit({
        commissions: freshCommissions,
        liveLocations: freshLiveLocations,
        officers: freshOfficers,
        incidents: freshIncidents,
        patrolPoints: freshPatrolPoints,
        verificationLogs: freshVerifications,
      });
      setDataAuditReport(report);
      showNotice(
        report.summary.totalFindings === 0
          ? 'Auditoría de datos completada: 0 anomalías detectadas.'
          : `Auditoría de datos completada: ${report.summary.totalFindings} hallazgos (${report.summary.orphanLiveLocationsCount} ubicaciones en vivo huérfanas, ${report.summary.orphanCommissionsCount} comisiones).`
      );
    } catch {
      // Fallback to synced in-memory collections if offline
      const report = runDataIntegrityAudit({
        commissions,
        liveLocations,
        officers,
        incidents,
        patrolPoints,
        verificationLogs,
      });
      setDataAuditReport(report);
      showNotice('Auditoría ejecutada con datos locales sincronizados.');
    } finally {
      setDataAuditRunning(false);
    }
  }, [
    user,
    isCommandAdmin,
    commissions,
    liveLocations,
    officers,
    incidents,
    patrolPoints,
    verificationLogs,
    showNotice,
  ]);

  const handleDeleteOrphanLiveLocation = useCallback(
    async (finding: OrphanLiveLocationFinding) => {
      if (!user || !isCommandAdmin) return;
      try {
        await deleteDoc(doc(db, 'liveLocations', finding.locationId));
        await writeAuditLog({
          accion: 'eliminar',
          entidad: 'commission',
          entidadId: finding.locationId,
          resumen: `Auditoría de datos: eliminó ubicación en vivo huérfana de ${finding.displayName} (${finding.reason}).`.slice(
            0,
            280
          ),
          severidad: 'sensible',
        });
        showNotice(`Ubicación en vivo huérfana eliminada (${finding.displayName}).`);
        await handleRunDataAudit();
      } catch (err) {
        showNotice(logFirestoreError(err, OperationType.DELETE, `liveLocations/${finding.locationId}`));
      }
    },
    [user, isCommandAdmin, writeAuditLog, showNotice, handleRunDataAudit]
  );

  const handleCleanAllOrphanLiveLocations = useCallback(
    async (findings: OrphanLiveLocationFinding[]) => {
      if (!user || !isCommandAdmin || findings.length === 0) return;
      try {
        const batch = writeBatch(db);
        findings.forEach((f) => {
          batch.delete(doc(db, 'liveLocations', f.locationId));
        });
        await batch.commit();
        await writeAuditLog({
          accion: 'eliminar',
          entidad: 'commission',
          entidadId: 'audit_live_cleanup',
          resumen: `Auditoría de datos: limpió en lote ${findings.length} ubicaciones GPS en vivo sin comisión activa asociada.`,
          severidad: 'sensible',
        });
        showNotice(`Se limpiaron ${findings.length} ubicaciones en vivo huérfanas.`);
        await handleRunDataAudit();
      } catch (err) {
        showNotice(logFirestoreError(err, OperationType.DELETE, 'liveLocations'));
      }
    },
    [user, isCommandAdmin, writeAuditLog, showNotice, handleRunDataAudit]
  );

  const selectedCommission = useMemo(
    () => commissions.find((c) => c.id === selectedCommissionId) ?? null,
    [commissions, selectedCommissionId]
  );

  const {
    alertCommissions,
    activePublicOrderIncidents,
    filteredMapCommissions,
    railCommissions,
    nextCommissionCode,
    demoSeedSummary,
  } = useOperationalMetrics({
    commissions,
    incidents,
    gangZones,
    friendlyForces,
    wantedRecords,
    selectedDestacamento,
    railSearch,
    railModeFilter,
  });

  const { inactivityMap, staleCommissions } = useCommissionInactivity(commissions);

  const demoSeedBreakdownText = useMemo(() => {
    const parts: string[] = [];
    if (demoSeedSummary.commissions > 0) parts.push(`${demoSeedSummary.commissions} com.`);
    if (demoSeedSummary.incidents > 0) parts.push(`${demoSeedSummary.incidents} nov.`);
    if (demoSeedSummary.gangZones > 0) parts.push(`${demoSeedSummary.gangZones} GEDO`);
    if (demoSeedSummary.friendlyForces > 0) parts.push(`${demoSeedSummary.friendlyForces} aliadas`);
    if (demoSeedSummary.wantedRecords > 0) parts.push(`${demoSeedSummary.wantedRecords} solicitados`);
    return parts.join(', ');
  }, [demoSeedSummary]);

  const focusOnCoords = useCallback((lat: number, lng: number, zoom = 13) => {
    setActiveTab('mapa');
    setMobileMapPane('mapa');
    setFocusTarget({ lat, lng, zoom, seq: Date.now() });
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] bg-[#0B1117] flex items-center justify-center text-slate-400 text-sm">
        Inicializando Secretaría de Seguridad Ciudadana — Estado Falcón...
      </div>
    );
  }

  if (!user) {
    return <AuthGate idleSignedOut={idleSignedOutNotice} />;
  }

  if (myAccessStatus === 'loading') {
    return (
      <div className="min-h-[100dvh] bg-[#0B1117] flex items-center justify-center text-slate-400 text-sm">
        Verificando autorización de acceso — SSC Falcón...
      </div>
    );
  }

  if (myAccessStatus === 'pendiente' || myAccessStatus === 'expulsado') {
    return (
      <AccessGateScreen
        mode={myAccessStatus}
        email={user.email || ''}
        defaultDisplayName={user.displayName || ''}
        profile={myOwnOfficerDoc}
        onSubmitRequestDetails={handleSubmitAccessRequest}
        onRedeemSecretCode={handleRedeemSecretCode}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] h-[100dvh] flex flex-col bg-[#0B1117] text-[#F1F5F9] overflow-hidden relative">
      {/* Floating Return-to-Windowed Control when using In-App Expanded Fullscreen */}
      {isExpandedFallback && (
        <button
          type="button"
          onClick={() => void handleToggleViewMode()}
          className="fixed top-3 right-3 z-40 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-100 bg-[#0E151E]/95 hover:bg-amber-900 border border-amber-500/70 rounded-md shadow-xl backdrop-blur-sm transition-colors cursor-pointer"
          title="Volver a vista en ventana (ESC)"
          aria-label="Ver en ventana"
        >
          <Minimize2 className="w-4 h-4 text-amber-300" />
          <span>Ver en ventana</span>
        </button>
      )}

      {/* Minimalist Tactical Command Top Bar (Max 56px height) */}
      <header
        className="flex w-full items-center justify-between bg-[#0C131C]/95 backdrop-blur-md border-b border-slate-800/85 px-3 sm:px-5 h-[56px] shrink-0 z-30 relative"
      >
        {/* Left: Escudo & Title + Connection Indicator */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('mapa');
              setMobileMapPane('mapa');
            }}
            className="inline-flex items-center gap-2 cursor-pointer text-left active:opacity-85 transition-opacity"
          >
            <img
              src="/assets/escudo-ssc-falcon.png"
              alt="Escudo SSC Falcón"
              className="w-8 h-8 object-contain shrink-0 drop-shadow"
            />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-bold text-white tracking-wide">
                  SSC Estado Falcón
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Conectado en tiempo real" />
              </div>
              <span className="text-[10px] text-slate-400">Secretaría de Seguridad Ciudadana</span>
            </div>
          </button>
        </div>

        {/* Center: Compact Global Summary Pills (Single line: Efectivos Activos, Comisiones en Calle, Incidencias 24h, Plan Candado) */}
        <div className="hidden xl:flex items-center gap-2 text-xs font-mono-tabular">
          <div className="px-2.5 py-1 rounded bg-[#16202E] border border-slate-700/80 text-slate-200 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>Efectivos: <strong className="text-white">{totalActivePersonnelCount}</strong></span>
          </div>
          <div className="px-2.5 py-1 rounded bg-[#16202E] border border-slate-700/80 text-slate-200 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span>Comisiones: <strong className="text-white">{commissions.filter(c => c.estado !== 'finalizada').length}</strong></span>
          </div>
          <div className="px-2.5 py-1 rounded bg-[#16202E] border border-slate-700/80 text-slate-200 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Incidencias 24h: <strong className="text-white">{incidents.length}</strong></span>
          </div>
          <div className={`px-2.5 py-1 rounded border flex items-center gap-1.5 ${
            activePlanCandadoAlerts.length > 0
              ? 'bg-rose-950/80 border-rose-500 text-rose-200 animate-pulse'
              : 'bg-[#16202E] border-slate-700/80 text-slate-300'
          }`}>
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>Plan Candado: <strong className="text-white">{activePlanCandadoAlerts.length > 0 ? 'ACTIVO' : 'Inactivo'}</strong></span>
          </div>
        </div>

        {/* Right: Active Role Selector / Badge + Notifications + Users + SITREP Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
            isCommandAdmin
              ? 'bg-amber-950/80 border-amber-500/60 text-amber-200'
              : effectivePrivilege === 'supervisor'
                ? 'bg-indigo-950/80 border-indigo-500/50 text-indigo-200'
                : 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
          }`}>
            <Shield className={`w-3.5 h-3.5 ${isCommandAdmin ? 'text-amber-400' : effectivePrivilege === 'supervisor' ? 'text-indigo-400' : 'text-emerald-400'}`} />
            <span>
              {isCommandAdmin
                ? 'Modo Administrador / Mando Superior'
                : effectivePrivilege === 'supervisor'
                  ? 'Modo Supervisor / Sala Situacional'
                  : 'Modo Operador OSC'}
            </span>
          </div>

          {/* Discreet Guard Shift Officer Indicator (Supervisor / Admin) */}
          {canViewOperationalOverview && (() => {
            const latestShift = shiftHandovers[0] ?? null;
            const guardSchedule =
              latestShift?.turno === 'diurno'
                ? '07:00 - 19:00'
                : latestShift?.turno === 'nocturno'
                  ? '19:00 - 07:00'
                  : '08:00 - 08:00';
            const guardOfficer =
              latestShift?.oficialEntrante?.trim() || myOfficerDisplayLabel;
            return (
              <button
                type="button"
                onClick={() => {
                  if (canEditCatalogs) setQuickShiftHandoverOpen(true);
                }}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131D2B] hover:bg-[#1B2A3E] border border-amber-500/35 text-[11px] text-slate-200 transition-colors cursor-pointer max-w-[260px]"
                title={`Oficial de Guardia en Turno (${guardSchedule}): ${guardOfficer}. Clic para Relevo / Cierre de Turno.`}
              >
                <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-mono text-[10px] text-amber-300 font-semibold shrink-0">
                  Guardia: {guardSchedule}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="truncate font-medium text-slate-100">{guardOfficer}</span>
              </button>
            );
          })()}

          <NotificationBellMenu
            permission={pushPermission}
            prefs={pushPrefs}
            alerts={alertHistory}
            onRequestPermission={handleRequestPushPermission}
            onUpdatePrefs={handleUpdatePushPrefs}
            onSendTestAlert={handleSendTestPushAlert}
            onLocateAlert={focusAlertOnMap}
            onOpenAccessControl={() => openAuditModal('control_acceso')}
            onOpenSettings={() => setSettingsModal({ open: true, initialTab: 'notificaciones' })}
            onMarkAllRead={() => {
              setAlertHistory((prev) => prev.map((a) => ({ ...a, read: true })));
            }}
            onClearAlerts={() => setAlertHistory([])}
          />

          {canEditCatalogs && (
            <button
              type="button"
              onClick={() => openAuditModal('usuarios')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#16202E] hover:bg-[#1E2C3E] border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer shadow-sm"
              title="Administrar Usuarios y Control de Acceso"
            >
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">Usuarios</span>
              {pendingOfficers.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold">
                  {pendingOfficers.length}
                </span>
              )}
            </button>
          )}

          {canViewOperationalOverview && (
            <button
              type="button"
              onClick={() => setSitrepModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-600 border border-emerald-400/60 rounded-md transition-colors cursor-pointer shadow-sm"
              title="Generar Parte Situacional Automatizado (SITREP 24h)"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-100" />
              <span>SITREP 24h</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setHelpModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#16202E] hover:bg-[#1E2C3E] border border-sky-500/40 text-xs font-semibold text-sky-200 transition-colors cursor-pointer shadow-sm"
            title="Abrir Manual de Usuario y descargar guía institucional en PDF (Todos los Niveles)"
          >
            <HelpCircle className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="hidden lg:inline">Manual PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsModal({ open: true, initialTab: 'notificaciones' })}
            className="p-1.5 rounded-md bg-[#16202E] hover:bg-[#1E2C3E] border border-slate-700 text-slate-200 cursor-pointer"
            title="Ajustes y Perfil"
          >
            <Settings className="w-4 h-4 text-emerald-400" />
          </button>
        </div>
      </header>

      {/* Desktop Command & Control Navigation Bar */}
      <nav aria-label="Navegación principal de escritorio" className="hidden md:flex items-center gap-1 bg-[#0E151E] border-b border-slate-800/90 px-4 py-1.5 shrink-0 overflow-x-auto z-20">
        {[
          { id: 'mapa', label: 'Mapa Situacional', icon: MapPin, badge: 0 },
          {
            id: 'monitor',
            label: 'Monitor HidroMeteo & OSINT',
            icon: Radar,
            badge: unverifiedOsintCount,
          },
          {
            id: 'radar_aereo_maritimo',
            label: 'AeroMar Monitor',
            icon: Anchor,
            badge: 0,
          },
          ...(canViewOperationalOverview ? [
            { id: 'comando', label: 'Comando C2', icon: BarChart3, badge: 0 },
            { id: 'estadisticas', label: 'Estadísticas BI', icon: TrendingUp, badge: 0 },
          ] : []),
          { id: 'prevencion', label: 'Prevención', icon: ShieldCheck, badge: 0 },
          { id: 'vial', label: 'Control Vial', icon: TrafficCone, badge: 0 },
          { id: 'unidades', label: 'Fuerza OSC & GEDO', icon: Building2, badge: 0 },
          ...(canViewOperationalOverview ? [
            { id: 'comisiones', label: 'Comisiones', icon: Radio, badge: 0 },
          ] : []),
          { id: 'verificacion', label: 'Verificación SIIPOL', icon: UserCheck, badge: 0 },
          ...(canViewOperationalOverview ? [
            { id: 'criminalidad', label: 'Delitos & Histórico', icon: Flame, badge: 0 },
          ] : []),
        ].map((tab) => {
          const active = activeTab === tab.id || (tab.id === 'monitor' && activeTab === 'osint');
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as AppTab);
                if (tab.id === 'mapa') setMobileMapPane('mapa');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1B2B3F] text-white border border-cyan-500/50 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-[#151E2B]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono text-[10px] leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Mobile Executive Quick Command Bar for Administrators & Supervisors */}
      {canViewOperationalOverview && (
        <nav aria-label="Navegación rápida móvil de mando superior" className="flex md:hidden items-center gap-1.5 bg-[#0E151E] border-b border-slate-800/90 px-3 py-1.5 shrink-0 overflow-x-auto z-20 scrollbar-none">
          {[
            { id: 'mapa', label: 'Mapa', icon: MapPin },
            { id: 'comando', label: 'Sala C2', icon: BarChart3 },
            { id: 'estadisticas', label: 'BI', icon: TrendingUp },
            { id: 'prevencion', label: 'Prevención', icon: ShieldCheck },
            { id: 'vial', label: 'Vial', icon: TrafficCone },
            { id: 'monitor', label: 'Clima/OSINT', icon: Radar },
            { id: 'radar_aereo_maritimo', label: 'AeroMar', icon: Anchor },
            { id: 'unidades', label: 'OSC & GEDO', icon: Building2 },
            { id: 'comisiones', label: 'Comisiones', icon: Radio },
            { id: 'verificacion', label: 'SIIPOL', icon: UserCheck },
            { id: 'criminalidad', label: 'Delitos', icon: Flame },
          ].map((tab) => {
            const active = activeTab === tab.id || (tab.id === 'monitor' && activeTab === 'osint');
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as AppTab);
                  if (tab.id === 'mapa') setMobileMapPane('mapa');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B2B3F] text-white border border-cyan-500/50 shadow-sm'
                    : 'text-slate-300 hover:text-white bg-[#151E2B]/60'
                }`}
              >
                <Icon className={`w-3 h-3 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Admin-only Operator Preview Banner */}
      {isOperatorPreviewActive && (
        <div className="bg-amber-950/90 border-b border-amber-500/60 px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-100 shrink-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">
              <strong className="text-amber-200">Vista previa activa: Usuario Operador</strong>
              <span className="hidden sm:inline text-amber-100/90">
                {' '}
                — Estás viendo exactamente los permisos, pestañas y capas de un operador.
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewAsOperator(false)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
            Volver a Administrador
          </button>
        </div>
      )}

      {/* Global Plan Candado Digital Active Alert Bar */}
      <PlanCandadoBanner
        activeAlerts={activePlanCandadoAlerts}
        pacCheckpoints={effectivePacCheckpoints}
        zoneUnits={effectiveZoneUnits}
        commissions={commissions}
        canLiftAlert={() => isCommandAdmin}
        onFocusOnMap={(alert) => {
          setLayers((prev) => ({
            ...prev,
            roadControl: true,
            zoneUnits: true,
            ...(isStrictOperator ? {} : { commissions: true }),
          }));
          focusOnCoords(alert.lat, alert.lng, 11);
        }}
        onOpenRoadControl={() => setActiveTab('vial')}
        onRequestLift={(alert) => setPlanCandadoModal({ open: true, liftingAlert: alert })}
      />

      {/* Active Emergency Support Banner (SOS) — Hidden for strict Operador */}
      {canViewOperationalOverview && (
        <EmergencyBanner
          alertCommissions={alertCommissions}
          allCommissions={commissions}
          friendlyForces={effectiveFriendlyForces}
          canOperate={canManageCommissions}
          canResolveSupport={(comm) => comm.estado !== 'finalizada' && isCommandAdmin}
          muted={alertMuted}
          onToggleMute={() => setAlertMuted((m) => !m)}
          onLocate={(comm) => {
            setSelectedCommissionId(comm.id);
            setLayers((prev) => ({ ...prev, commissions: true }));
            focusOnCoords(comm.lat, comm.lng, 14);
          }}
          onResolveAlert={(comm) => {
            void handleConfirmSupportAlert(comm, false, '').catch((err) => {
              showNotice(err instanceof Error ? err.message : 'No se pudo resolver la alerta SOS.');
            });
          }}
          onShareAlert={(comm) => setShareCommission(comm)}
        />
      )}

      {/* Active Public Order / Manifestations & Public-Service Road Closures Banner — Hidden for strict Operador */}
      {canViewOperationalOverview && (
        <PublicOrderAlertBanner
          activeAlerts={activePublicOrderIncidents}
          canOperate={isCommandAdmin}
          canEditIncident={canModifyIncident}
          onLocate={(inc) => {
            setLayers((prev) => ({ ...prev, incidents: true }));
            focusOnCoords(inc.lat, inc.lng, 14);
          }}
          onEditIncident={isCommandAdmin ? handleStartEditIncident : undefined}
          onMarkRoadCleared={handleMarkPublicOrderCleared}
          onOpenTelegramReport={(inc) =>
            setPublicOrderReportModal({
              incident: inc,
              phase: inc.estado === 'cerrada' ? 'finalizo' : 'en_proceso',
            })
          }
        />
      )}

      {/* Real-Time Pending Access Requests Alert Banner (Command Admin Only) */}
      {isCommandAdmin && pendingOfficers.length > 0 && (
        <PendingAccessBanner
          pendingOfficers={pendingOfficers}
          onApprove={handleApproveOfficer}
          onExpel={handleExpelOfficer}
          onOpenAccessPanel={() => openAuditModal('control_acceso')}
        />
      )}

      {/* Automatic Idle Session Protection Warning Banner */}
      {idleWarningVisible && (
        <div className="bg-amber-950/90 border-b border-amber-500/60 px-4 py-2 text-xs text-amber-100 flex flex-wrap items-center justify-center gap-3 shrink-0 z-30">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            Cierre automático por inactividad en{' '}
            <strong className="font-mono-tabular text-amber-200">
              {String(Math.floor(idleSecondsRemaining / 60)).padStart(2, '0')}:
              {String(idleSecondsRemaining % 60).padStart(2, '0')}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetIdleActivity}
              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] cursor-pointer"
            >
              Continuar sesión
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-semibold text-[11px] cursor-pointer"
            >
              Cerrar ahora
            </button>
          </div>
        </div>
      )}

      {/* Non-intrusive Operational Toast */}
      {notice && (
        <div className="bg-[#162231] border-b border-emerald-500/40 px-4 py-1.5 text-xs text-emerald-200 text-center shrink-0">
          {notice}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* Keep Map workspace mounted across tab switches to preserve OpenStreetMap camera and tile cache */}
        <div
          className={
            activeTab === 'mapa'
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
              : 'hidden'
          }
          aria-hidden={activeTab !== 'mapa'}
        >
          {/* Mobile Sub-View Switcher (compact, refined segmented control) */}
            <div className="lg:hidden bg-[#0C131C] border-b border-slate-800/85 px-2.5 py-1 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center bg-[#0B1117] border border-slate-800/90 rounded-xl p-0.5 flex-1">
                {(isStrictOperator
                  ? ([
                      { id: 'mapa', label: 'Mapa' },
                      { id: 'lista', label: `Patrullaje (${patrolPoints.length})` },
                    ] as const)
                  : ([
                      { id: 'mapa', label: 'Mapa' },
                      { id: 'lista', label: `Comisiones (${commissions.length})` },
                      { id: 'detalle', label: 'Detalle' },
                    ] as const)
                ).map((pane) => (
                  <button
                    key={pane.id}
                    type="button"
                    onClick={() => setMobileMapPane(pane.id)}
                    className={`flex-1 min-h-[30px] text-[11px] font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      mobileMapPane === pane.id
                        ? 'bg-[#1B2B3F] text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pane.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Left Rail: Field Operator Panel (for Operador) OR Simultaneous Commissions List (for Overview roles) */}
              <aside
                className={`${
                  mobileMapPane === 'lista' ? 'flex' : 'hidden'
                } ${
                  showLeftPanel ? 'lg:flex lg:col-span-3 xl:col-span-3' : 'lg:hidden'
                } h-full bg-[#111822] border-r border-slate-800 flex-col overflow-hidden`}
              >
              {isStrictOperator ? (
                <>
                  <div className="p-3.5 border-b border-slate-800 space-y-2.5 shrink-0">
                    <div>
                      <h2 className="font-display text-lg font-bold text-white leading-none">
                        Operación de Campo
                      </h2>
                      <p className="text-[11px] text-emerald-400/90 mt-0.5">
                        Operador · Reporte de Novedades, Patrullaje y Verificación
                      </p>
                    </div>

                    {/* Own Live GPS Control (no other users' commissions or routes) */}
                    <div
                      className={`rounded-md border p-2.5 space-y-2 ${
                        myLiveGpsActive
                          ? 'bg-cyan-950/35 border-cyan-500/50'
                          : 'bg-[#0B1117] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200 min-w-0">
                          <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="truncate">Mi Posición GPS</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleMyLiveGps()}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            myLiveGpsActive
                              ? 'bg-red-700 hover:bg-red-600 text-white'
                              : 'bg-cyan-700 hover:bg-cyan-600 text-white'
                          }`}
                        >
                          {myLiveGpsActive ? 'Detener' : 'Activar GPS'}
                        </button>
                      </div>

                      {myLiveGpsActive && myLivePos && (
                        <div className="space-y-1.5 pt-1 border-t border-cyan-900/60">
                          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-cyan-200">
                            <span>{formatCoords(myLivePos.lat, myLivePos.lng)}</span>
                            <span>±{Math.round(myLivePos.accuracyMeters)}m</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => focusOnCoords(myLivePos.lat, myLivePos.lng, 15)}
                              className="py-1 text-[11px] font-semibold bg-[#162332] hover:bg-[#1E3044] text-cyan-100 rounded cursor-pointer"
                            >
                              Ubicarme
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPatrolModal({
                                  open: true,
                                  coords: { lat: myLivePos.lat, lng: myLivePos.lng },
                                  commissionId: '',
                                })
                              }
                              className="inline-flex items-center justify-center gap-1 py-1 text-[11px] font-semibold bg-teal-700 hover:bg-teal-600 text-white rounded cursor-pointer"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              Patrullaje Aquí
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Authorized Field Capture Actions */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMapMode('mark_incident');
                          setMobileMapPane('mapa');
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                          mapMode === 'mark_incident'
                            ? 'bg-red-600 border-red-400 text-white'
                            : 'bg-red-950/60 hover:bg-red-900/70 border-red-700/60 text-red-100'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Reportar Novedad</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMapMode('mark_patrol');
                          setMobileMapPane('mapa');
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                          mapMode === 'mark_patrol'
                            ? 'bg-teal-600 border-teal-400 text-white'
                            : 'bg-teal-950/60 hover:bg-teal-900/70 border-teal-700/60 text-teal-100'
                        }`}
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Patrullaje</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMapMode('mark_drone');
                          setMobileMapPane('mapa');
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                          mapMode === 'mark_drone'
                            ? 'bg-violet-600 border-violet-400 text-white'
                            : 'bg-violet-950/60 hover:bg-violet-900/70 border-violet-700/60 text-violet-100'
                        }`}
                      >
                        <DroneIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>Vuelo Dron</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('verificacion')}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md border bg-sky-950/60 hover:bg-sky-900/70 border-sky-700/60 text-sky-100 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Verificación</span>
                      </button>
                    </div>

                    {/* Cuadrantes de Paz Layer Toggle in Left Sidebar (Operador) */}
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) => ({ ...prev, cuadrantesPaz: !prev.cuadrantesPaz }))
                      }
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        layers.cuadrantesPaz
                          ? 'bg-teal-950/80 border-teal-500/70 text-teal-100'
                          : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        <span>Capa Cuadrantes de Paz ({effectiveCuadrantes.length})</span>
                      </span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                          layers.cuadrantesPaz ? 'bg-teal-500 justify-end' : 'bg-slate-700 justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow" />
                      </span>
                    </button>

                    {/* Capa Prevención Toggle in Left Sidebar (Operador) */}
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) => ({
                          ...prev,
                          preventionActivities: !prev.preventionActivities,
                        }))
                      }
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        layers.preventionActivities
                          ? 'bg-lime-950/80 border-lime-500/70 text-lime-100'
                          : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                        <span>Capa Prevención ({preventionActivities.length})</span>
                      </span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                          layers.preventionActivities
                            ? 'bg-lime-500 justify-end'
                            : 'bg-slate-700 justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow" />
                      </span>
                    </button>
                  </div>

                  {/* Operator's Own Recent Patrol & Drone Reports */}
                  <div className="px-3.5 py-2 border-b border-slate-800/80 bg-[#0E151E] flex items-center justify-between text-[11px] shrink-0">
                    <span className="font-semibold text-slate-300">
                      Mis Patrullajes ({patrolPoints.length})
                    </span>
                    <span className="text-[10px] text-slate-500">Solo mis registros</span>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
                    {dataLoading ? (
                      <div className="p-4 space-y-3">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="h-16 bg-[#161F2C] rounded animate-pulse" />
                        ))}
                      </div>
                    ) : patrolPoints.length === 0 ? (
                      <div className="p-5 text-center space-y-2">
                        <p className="text-xs text-slate-400">
                          Aún no has registrado puntos de patrullaje o vuelos de dron.
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Usa los botones superiores o toca directamente sobre el mapa para registrar tu patrullaje o reportar una novedad.
                        </p>
                      </div>
                    ) : (
                      patrolPoints.slice(0, 40).map((pt) => {
                        const isDrone = pt.modalidad === 'aereo_dron';
                        return (
                          <div
                            key={pt.id}
                            onClick={() => {
                              setLayers((prev) => ({
                                ...prev,
                                ...(isDrone ? { dronePatrols: true } : { patrolPoints: true }),
                              }));
                              focusOnCoords(pt.lat, pt.lng, 15);
                            }}
                            className="p-3 hover:bg-[#151E2B] transition-colors cursor-pointer space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[10px]">
                                  <span
                                    className={`inline-flex items-center gap-1 font-bold ${
                                      isDrone ? 'text-violet-300' : 'text-teal-300'
                                    }`}
                                  >
                                    {isDrone ? (
                                      <DroneIcon className="w-3 h-3" />
                                    ) : (
                                      <ClipboardCheck className="w-3 h-3" />
                                    )}
                                    {isDrone ? 'Vuelo Dron (VANT)' : 'Patrullaje'}
                                  </span>
                                  {pt.cuadrantePaz && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono-tabular">
                                      {pt.cuadrantePaz}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold text-white truncate mt-0.5">
                                  {pt.titulo}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {pt.sector} · {pt.municipio}
                                </div>
                              </div>
                              {(pt.mediaCount ?? 0) > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMediaGalleryPatrol(pt);
                                  }}
                                  className="px-2 py-0.5 rounded bg-violet-950/90 hover:bg-violet-900 border border-violet-500/50 text-[10px] font-bold text-violet-200 shrink-0 cursor-pointer"
                                >
                                  {pt.hasVideo ? 'Video' : 'Fotos'} ({pt.mediaCount})
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <>
              <div className="p-3.5 border-b border-slate-800 space-y-2.5 shrink-0">
                {/* Left Sidebar Mode Switcher for Supervisor/Admin: Comisiones vs Cadena de Mando */}
                {canViewOperationalOverview && (
                  <div className="grid grid-cols-2 gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => setLeftRailTab('comisiones')}
                      className={`py-1.5 px-2 rounded text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        leftRailTab === 'comisiones'
                          ? 'bg-[#1B2B3F] text-white border border-cyan-500/45'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Radio className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span>Comisiones ({commissions.filter((c) => c.estado !== 'finalizada').length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeftRailTab('directorio')}
                      className={`py-1.5 px-2 rounded text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        leftRailTab === 'directorio'
                          ? 'bg-amber-950/90 text-amber-100 border border-amber-500/55'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Cadena de Mando</span>
                    </button>
                  </div>
                )}

                {/* Dedicated Cuadrantes de Paz Map Layer Switch */}
                <button
                  type="button"
                  onClick={() =>
                    setLayers((prev) => ({ ...prev, cuadrantesPaz: !prev.cuadrantesPaz }))
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    layers.cuadrantesPaz
                      ? 'bg-teal-950/80 border-teal-500/70 text-teal-100'
                      : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                  title="Activar o desactivar la capa georreferenciada de Cuadrantes de Paz en el mapa"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Shield className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    <span className="truncate">
                      Cuadrantes de Paz ({effectiveCuadrantes.length})
                    </span>
                  </span>
                  <span
                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                      layers.cuadrantesPaz ? 'bg-teal-500 justify-end' : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow" />
                  </span>
                </button>

                {/* Dedicated Prevención Map Layer Switch */}
                <button
                  type="button"
                  onClick={() =>
                    setLayers((prev) => ({
                      ...prev,
                      preventionActivities: !prev.preventionActivities,
                    }))
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    layers.preventionActivities
                      ? 'bg-lime-950/80 border-lime-500/70 text-lime-100'
                      : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                  title="Activar o desactivar la capa georreferenciada de Prevención en el mapa"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <ShieldCheck className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                    <span className="truncate">
                      Capa Prevención ({preventionActivities.length})
                    </span>
                  </span>
                  <span
                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                      layers.preventionActivities
                        ? 'bg-lime-500 justify-end'
                        : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow" />
                  </span>
                </button>

                {(!canViewOperationalOverview || leftRailTab === 'comisiones') && (
                  <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white leading-none">
                      Comisiones Activas ({commissions.filter((c) => c.estado !== 'finalizada').length})
                    </h2>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      SSC Falcón · Órganos de Seguridad Ciudadana (OSC)
                    </p>
                  </div>
                  {staleCommissions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const first = staleCommissions[0];
                        if (!first) return;
                        setSelectedCommissionId(first.commission.id);
                        setFocusTarget({
                          lat: first.commission.lat,
                          lng: first.commission.lng,
                          zoom: 14,
                          seq: Date.now(),
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded border bg-amber-950/90 border-amber-500/60 text-amber-200 hover:bg-amber-900/90 transition-colors cursor-pointer whitespace-nowrap"
                      title="Comisiones activas sin actualización reciente o abiertas hace más de 6 horas"
                    >
                      <Clock className="w-3 h-3 text-amber-400" />
                      {staleCommissions.length} sin reporte
                    </button>
                  )}
                </div>

                {/* Sala Situacional Command & Control Panel (No device GPS or field deployment for fixed HQ) */}
                {canViewOperationalOverview ? (
                  <div className="rounded-md border border-slate-800 bg-[#0B1117] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Sala Situacional SSC Falcón</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-[10px] font-bold text-amber-200">
                        Mando Superior
                      </span>
                    </div>

                    {/* Live HQ Compact Counters */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded bg-[#111822] border border-slate-800/90 px-1.5 py-1">
                        <div className="text-[9px] uppercase text-slate-400">Nov. 24h</div>
                        <div className="font-mono-tabular text-xs font-bold text-rose-300">
                          {liveIncidents24h.length}
                        </div>
                      </div>
                      <div className="rounded bg-[#111822] border border-slate-800/90 px-1.5 py-1">
                        <div className="text-[9px] uppercase text-slate-400">Candado</div>
                        <div className="font-mono-tabular text-xs font-bold text-amber-300">
                          {activePlanCandadoAlerts.length}
                        </div>
                      </div>
                      <div className="rounded bg-[#111822] border border-slate-800/90 px-1.5 py-1">
                        <div className="text-[9px] uppercase text-slate-400">OSINT</div>
                        <div className="font-mono-tabular text-xs font-bold text-sky-300">
                          {effectiveOsintAlerts.length}
                        </div>
                      </div>
                    </div>

                    {isCommandAdmin && pendingOfficers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openAuditModal('usuarios')}
                        className="w-full py-1.5 px-2.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <UserCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="truncate">
                            {pendingOfficers.length} acceso(s) por autorizar
                          </span>
                        </span>
                        <span className="text-[10px] uppercase tracking-wider shrink-0">
                          Revisar →
                        </span>
                      </button>
                    )}

                    {/* Clean 2x2 Non-Duplicated HQ Command Actions */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDirectIncidentModalOpen(true)}
                        className="py-1.5 px-2 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-100 rounded text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Registrar incidencia recibida en Sala Situacional"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">Incidencia Sala</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanCandadoModal({ open: true, liftingAlert: null })}
                        className="py-1.5 px-2 bg-amber-950/75 hover:bg-amber-900/80 border border-amber-500/55 text-amber-100 rounded text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Activar cierre perimetral Plan Candado"
                      >
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Plan Candado</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('vial')}
                        className="py-1.5 px-2 bg-[#121D2B] hover:bg-[#1A2A3D] border border-slate-700/90 text-sky-200 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Abrir Control Vial y PAC"
                      >
                        <TrafficCone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="truncate">Control Vial</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('monitor')}
                        className="py-1.5 px-2 bg-[#10201A] hover:bg-[#163026] border border-emerald-700/70 text-emerald-200 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Abrir Monitor HidroMeteo & OSINT en vivo"
                      >
                        <Radar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">Clima & OSINT</span>
                      </button>
                    </div>
                  </div>
                ) : canOperateField ? (
                  <div
                    className={`rounded-md border p-2.5 space-y-2 ${
                      myLiveGpsActive
                        ? 'bg-cyan-950/35 border-cyan-500/50'
                        : 'bg-[#0B1117] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200 min-w-0">
                        <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Posición GPS en Comisión</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleMyLiveGps()}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          myLiveGpsActive
                            ? 'bg-red-700 hover:bg-red-600 text-white'
                            : 'bg-cyan-700 hover:bg-cyan-600 text-white'
                        }`}
                      >
                        {myLiveGpsActive ? 'Detener' : 'Activar GPS'}
                      </button>
                    </div>

                    <select
                      aria-label="Asociar mi GPS a comisión"
                      value={myLiveCommissionId}
                      onChange={(e) => setMyLiveCommissionId(e.target.value)}
                      className="w-full bg-[#111822] border border-slate-700/80 rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400"
                    >
                      <option value="">Patrullaje Independiente (Solo mi usuario)</option>
                      {commissions
                        .filter((c) => c.estado !== 'finalizada')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            Enlazar con {c.codigo} — {c.jefeGrado} {c.jefeNombre}
                          </option>
                        ))}
                    </select>

                    {myLiveGpsActive && myLivePos && (
                      <div className="space-y-1.5 pt-1 border-t border-cyan-900/60">
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-cyan-200">
                          <span>{formatCoords(myLivePos.lat, myLivePos.lng)}</span>
                          <span>±{Math.round(myLivePos.accuracyMeters)}m</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => focusOnCoords(myLivePos.lat, myLivePos.lng, 15)}
                            className="py-1 text-[11px] font-semibold bg-[#162332] hover:bg-[#1E3044] text-cyan-100 rounded cursor-pointer"
                          >
                            Ubicarme
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPatrolModal({
                                open: true,
                                coords: { lat: myLivePos.lat, lng: myLivePos.lng },
                                commissionId: myLiveCommissionId || selectedCommissionId || '',
                              })
                            }
                            className="inline-flex items-center justify-center gap-1 py-1 text-[11px] font-semibold bg-teal-700 hover:bg-teal-600 text-white rounded cursor-pointer"
                          >
                            <ClipboardCheck className="w-3 h-3" />
                            Patrullaje Aquí
                          </button>
                        </div>
                      </div>
                    )}

                    {liveLocations.filter((l) => l.enComision).length > 0 && (
                      <div className="pt-1.5 border-t border-slate-800/80 space-y-1">
                        <div className="text-[10px] text-slate-400 font-semibold">
                          Usuarios Transmitiendo en Vivo ({liveLocations.filter((l) => l.enComision).length})
                        </div>
                        {liveLocations
                          .filter((l) => l.enComision)
                          .map((loc) => (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() => focusOnCoords(loc.lat, loc.lng, 15)}
                              className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#111822] hover:bg-[#192434] text-[11px] text-left cursor-pointer"
                            >
                              <span className="text-cyan-200 font-medium truncate">
                                {loc.displayName}
                                {loc.commissionCodigo ? ` (${loc.commissionCodigo})` : ''}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
                                Ver
                              </span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-md border border-slate-800 bg-[#0B1117] p-2.5 text-[11px] text-slate-400">
                    <div className="font-semibold text-slate-200">Modo Solo Consulta</div>
                    <p className="mt-0.5 text-[10px] leading-relaxed">
                      Tu cuenta tiene permiso de lectura. El Administrador puede ampliar tus privilegios si necesitas operar en campo.
                    </p>
                  </div>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={railSearch}
                    onChange={(e) => setRailSearch(e.target.value)}
                    placeholder="Buscar comisión, unidad, jefe o serial..."
                    className="w-full bg-[#0B1117] border border-slate-800 rounded-md pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* SSC Falcón / Polifalcón Region Filter Bar */}
                <div className="flex flex-wrap gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDestacamento('ALL')}
                    className={`flex-1 min-w-[54px] py-1 px-1.5 text-[10px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      selectedDestacamento === 'ALL'
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    SSC Falcón
                  </button>
                  {OPERATIONAL_DESTACAMENTOS.map((destId) => {
                    const meta = getDestacamentoMeta(destId);
                    const active = selectedDestacamento === destId;
                    return (
                      <button
                        key={destId}
                        type="button"
                        onClick={() => setSelectedDestacamento(destId)}
                        className={`flex-1 min-w-[58px] py-1 px-1.5 text-[10px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? meta.badgeClass
                            : 'text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                        title={meta.nombreCompleto}
                      >
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-4 gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'terrestre', label: 'Terrestre' },
                      { id: 'lacustre', label: 'Marítima' },
                      { id: 'aereo_dron', label: 'Dron' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setRailModeFilter(m.id)}
                      className={`py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                        railModeFilter === m.id
                          ? 'bg-[#1F2D40] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                  </>
                )}
              </div>

              {canViewOperationalOverview && leftRailTab === 'directorio' ? (
                <CommandDirectorySidebarPanel
                  zoneUnits={effectiveZoneUnits}
                  canManageUnits={canManageInfrastructure}
                  onLocateUnit={(unit) => {
                    setLayers((prev) => ({ ...prev, zoneUnits: true }));
                    setActiveTab('mapa');
                    setMobileMapPane('mapa');
                    focusOnCoords(unit.lat, unit.lng, 15);
                  }}
                  onEditUnit={(unit) => {
                    if (!canManageInfrastructure) return;
                    setZoneUnitModal({
                      open: true,
                      editing: unit,
                      defaultDestacamento: unit.destacamento,
                      defaultNivel: unit.nivel,
                      defaultCompania: unit.compania,
                      defaultOrganismo: unit.organismo,
                      defaultAdiDetalle: unit.adiDetalle,
                      defaultCoords: { lat: unit.lat, lng: unit.lng },
                    });
                  }}
                  onCreateUnit={() => {
                    if (!canManageInfrastructure) return;
                    setZoneUnitModal({
                      open: true,
                      editing: null,
                      defaultDestacamento:
                        selectedDestacamento === 'ALL' ? 'REG-CENTRAL' : selectedDestacamento,
                      defaultNivel: 'destacamento',
                      defaultCompania: undefined,
                      defaultOrganismo: 'POLIFALCON',
                      defaultAdiDetalle: undefined,
                      defaultCoords: null,
                    });
                  }}
                  onOpenExcelImport={() => setExcelImportModalOpen(true)}
                />
              ) : (
              /* Scrollable Commission Rows */
              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
                {dataLoading ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-20 bg-[#161F2C] rounded animate-pulse" />
                    ))}
                  </div>
                ) : railCommissions.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-xs text-slate-400">
                      {canViewOperationalOverview
                        ? 'Sin comisiones activas reportadas por los OSC.'
                        : 'No hay comisiones que coincidan.'}
                    </p>
                    {canDeployCommissions && (
                      <button
                        type="button"
                        onClick={() => setCommissionModal({ open: true, editing: null })}
                        className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                      >
                        + Desplegar primera comisión
                      </button>
                    )}
                  </div>
                ) : (
                  railCommissions.map((comm) => {
                    const isSelected = comm.id === selectedCommissionId;
                    const isSos = comm.alertaApoyo || comm.estado === 'apoyo_requerido';
                    const isLacustre = comm.modalidad === 'lacustre';
                    const isGps = liveGpsCommissionId === comm.id;
                    const deviation = evaluateCommissionDeviation(
                      comm,
                      patrolRadiusKm,
                      effectiveCuadrantes
                    );
                    const isDeviated = Boolean(deviation?.isDeviated);
                    const inactivity = inactivityMap.get(comm.id);

                    return (
                      <div
                        key={comm.id}
                        onClick={() => {
                          setSelectedCommissionId(comm.id);
                          setMobileMapPane('detalle');
                          setFocusTarget({
                            lat: comm.lat,
                            lng: comm.lng,
                            zoom: 13,
                            seq: Date.now(),
                          });
                        }}
                        className={`p-3.5 transition-colors cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-[#182434]'
                            : 'hover:bg-[#151E2B]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                              <span className="font-mono-tabular font-bold text-white">
                                {comm.codigo}
                              </span>
                              {comm.destacamento && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    getDestacamentoMeta(comm.destacamento, 'REG-CENTRAL').badgeClass
                                  }`}
                                >
                                  {getDestacamentoMeta(comm.destacamento, 'REG-CENTRAL').shortLabel}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 font-medium ${
                                  comm.modalidad === 'aereo_dron'
                                    ? 'text-violet-300'
                                    : isLacustre
                                      ? 'text-sky-400'
                                      : 'text-emerald-400'
                                }`}
                              >
                                {comm.modalidad === 'aereo_dron' ? (
                                  <DroneIcon className="w-3 h-3" />
                                ) : isLacustre ? (
                                  <Anchor className="w-3 h-3" />
                                ) : (
                                  <Truck className="w-3 h-3" />
                                )}
                                {comm.modalidad === 'aereo_dron'
                                  ? 'Dron (VANT)'
                                  : OPERATION_MODE_LABELS[comm.modalidad]}
                              </span>
                              {isGps && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5 text-sky-300 font-semibold">
                                    <Navigation className="w-2.5 h-2.5" />
                                    GPS
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="text-xs font-semibold text-slate-100 truncate mt-0.5">
                              {comm.nombre}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {comm.jefeGrado} {comm.jefeNombre} · {comm.efectivos.length} eff. ·{' '}
                              {comm.armamento.length} armas
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            {isSos && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-300 bg-red-950/90 border border-red-500/60 px-1.5 py-0.5 rounded">
                                <AlertTriangle className="w-3 h-3" />
                                SOS
                              </span>
                            )}
                            {isDeviated && deviation && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-200 bg-orange-950/90 border border-orange-500/60 px-1.5 py-0.5 rounded font-mono-tabular"
                                title={`Fuera de sector asignado: ${deviation.distanceKm.toFixed(1)} km (límite ${deviation.maxRadiusKm} km)`}
                              >
                                DESVÍO {deviation.distanceKm.toFixed(1)} km
                              </span>
                            )}
                            {inactivity && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border font-mono-tabular ${
                                  inactivity.severity === 'critical'
                                    ? 'bg-red-950/90 border-red-500/60 text-red-200'
                                    : 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                                }`}
                                title={inactivity.label}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {inactivity.isStaleUpdate ? 'Sin reporte' : 'Abierta 6h+'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500 truncate">{comm.sector}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={
                                isSos
                                  ? 'text-red-400 font-semibold'
                                  : comm.estado === 'finalizada'
                                    ? 'text-slate-500'
                                    : 'text-slate-400'
                              }
                            >
                              {COMMISSION_STATUS_LABELS[comm.estado]}
                            </span>
                            <a
                              href={`tel:${sanitizePhoneForTel(comm.jefeTelefono)}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-700/90 hover:bg-emerald-600 text-white font-semibold rounded text-[10px]"
                              title={`Llamar a ${comm.jefeGrado} ${comm.jefeNombre}`}
                            >
                              <Phone className="w-2.5 h-2.5" />
                              Llamar
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              )}
                </>
              )}

              {/* Operator Session & Share Footer inside Left Rail */}
              <div className="p-3 border-t border-slate-800 bg-[#0E151E] space-y-2.5 shrink-0">
                <ShareAppButton canEditShareLink={isCommandAdmin} />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSettingsModal({ open: true, initialTab: 'perfil' })}
                    className="min-w-0 text-left hover:opacity-90 cursor-pointer"
                    title="Abrir mi perfil y preferencias de notificaciones push"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-medium text-slate-200 truncate">
                        {myOfficerDisplayLabel}
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold mt-0.5 truncate">
                      {!isOperatorPreviewActive && isPrimaryAdmin ? (
                        <span className="text-amber-300">Administrador Principal</span>
                      ) : isCommandAdmin ? (
                        <span className="text-amber-300">Administrador</span>
                      ) : (
                        <span className="text-emerald-400">
                          Modo Usuario · {OFFICER_PRIVILEGE_LABELS[effectivePrivilege]}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {myOfficerProfile?.cedula ? `C.I. ${myOfficerProfile.cedula} · ` : ''}
                      {user.email}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsModal({ open: true, initialTab: 'notificaciones' })
                      }
                      className="p-1.5 text-slate-300 hover:text-emerald-300 bg-[#192332] hover:bg-[#243247] rounded cursor-pointer"
                      title="Ajustes de notificaciones push"
                      aria-label="Ajustes de notificaciones push"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-[#192332] hover:bg-[#243247] rounded cursor-pointer"
                      title="Cerrar sesión"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Salir
                    </button>
                  </div>
                </div>
              </div>
            </aside>

            {/* Center Tactical Google Map */}
            <section
              className={`${
                mobileMapPane === 'mapa' ? 'block' : 'hidden'
              } lg:block ${mapColSpanClass} h-full min-h-[380px]`}
            >
              <TacticalMap
                commissions={canViewOperationalOverview ? filteredMapCommissions : []}
                incidents={canViewOperationalOverview ? liveIncidents24h : []}
                allIncidentsForHeatmap={canViewOperationalOverview ? incidents : []}
                liveIncidentsWindowHours={24}
                archivedIncidentsCount={canViewOperationalOverview ? archivedIncidentsCount : 0}
                onOpenIncidentHistory={
                  canViewOperationalOverview ? handleOpenIncidentHistory : undefined
                }
                patrolPoints={patrolPoints}
                preventionActivities={preventionActivities}
                onOpenCreatePrevention={
                  canOperateField
                    ? () =>
                        setPreventionModal({
                          open: true,
                          editing: null,
                          initialCoords: null,
                        })
                    : undefined
                }
                onEditPreventionActivity={
                  canEditCatalogs
                    ? (act) =>
                        setPreventionModal({
                          open: true,
                          editing: act,
                          initialCoords: null,
                        })
                    : undefined
                }
                onDeletePreventionActivity={
                  canEditCatalogs ? (act) => void handleDeletePreventionActivity(act) : undefined
                }
                canManagePrevention={canEditCatalogs}
                liveLocations={liveLocations}
                gangZones={gangZones}
                friendlyForces={effectiveFriendlyForces}
                zoneUnits={filteredMapZoneUnits}
                cuadrantes={effectiveCuadrantes}
                currentUserUid={user.uid}
                myLiveGpsActive={myLiveGpsActive}
                selectedCommissionId={canViewOperationalOverview ? selectedCommissionId : null}
                patrolRadiusKm={patrolRadiusKm}
                canOperate={canOperateField}
                isRestrictedOperator={isStrictOperator}
                canModerateIntelligence={canEditCatalogs}
                canConfigureStructure={isCommandAdmin}
                onChangePatrolRadiusKm={handleChangePatrolRadiusKm}
                focusTarget={focusTarget}
                mapMode={mapMode}
                layers={layers}
                onToggleLayer={(key) => {
                  if (
                    isStrictOperator &&
                    (key === 'commissions' ||
                      key === 'sectorGeofence' ||
                      key === 'incidents' ||
                      key === 'heatmap' ||
                      key === 'crimeZones' ||
                      key === 'ovsChoropleth')
                  ) {
                    return;
                  }
                  if (key === 'weatherRisk' && !layers.weatherRisk && (!hydroDataset || hydroError)) {
                    void loadHydroMeteo(true);
                  }
                  setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
                }}
                onResetLayers={() =>
                  setLayers(
                    isStrictOperator
                      ? {
                          ...DEFAULT_MAP_LAYERS,
                          commissions: false,
                          sectorGeofence: false,
                          incidents: false,
                          heatmap: false,
                          crimeZones: false,
                          ovsChoropleth: false,
                        }
                      : { ...DEFAULT_MAP_LAYERS }
                  )
                }
                onOpenCreateCommission={
                  canDeployCommissions
                    ? () => setCommissionModal({ open: true, editing: null })
                    : undefined
                }
                onSelectCommission={(id) => {
                  if (!canViewOperationalOverview) return;
                  setSelectedCommissionId(id);
                }}
                onMapModeChange={(nextMode) => {
                  if (!canOperateField && nextMode !== 'inspect') return;
                  if (
                    isStrictOperator &&
                    nextMode !== 'inspect' &&
                    nextMode !== 'mark_incident' &&
                    nextMode !== 'mark_patrol' &&
                    nextMode !== 'mark_drone' &&
                    nextMode !== 'relocate_patrol' &&
                    nextMode !== 'create_osint'
                  ) {
                    return;
                  }
                  if (nextMode !== 'relocate_unit') {
                    setRelocatingUnit(null);
                  }
                  if (nextMode !== 'relocate_incident') {
                    setRelocatingIncident(null);
                  }
                  if (nextMode !== 'relocate_cuadrante') {
                    setRelocatingCuadrante(null);
                  }
                  if (nextMode !== 'relocate_friendly') {
                    setRelocatingFriendly(null);
                  }
                  if (nextMode !== 'relocate_gang') {
                    setRelocatingGang(null);
                  }
                  if (nextMode !== 'relocate_patrol') {
                    setRelocatingPatrol(null);
                  }
                  setMapMode(nextMode);
                }}
                onToggleMyLiveGps={() => void handleToggleMyLiveGps()}
                onMapClickForIncident={(coords, defaultTipo, cuadrante) => {
                  if (!canOperateField) return;
                  setIncidentModal({
                    open: true,
                    coords,
                    commissionId: canViewOperationalOverview ? (selectedCommissionId ?? '') : '',
                    editing: null,
                    defaultTipo,
                    defaultCuadrantePaz: cuadrante?.codigo,
                    defaultMunicipio: cuadrante?.municipio,
                    defaultSector: cuadrante?.sectores.split(',')[0]?.trim(),
                  });
                }}
                onMapClickForPatrol={(coords, cuadrante) => {
                  if (!canOperateField) return;
                  setPatrolModal({
                    open: true,
                    coords,
                    commissionId: canViewOperationalOverview
                      ? myLiveCommissionId || selectedCommissionId || ''
                      : '',
                    editing: null,
                    defaultCuadrantePaz: cuadrante?.codigo,
                    defaultMunicipio: cuadrante?.municipio,
                    defaultSector: cuadrante?.sectores.split(',')[0]?.trim(),
                    defaultModalidad: cuadrante?.modalidad,
                  });
                }}
                onMapClickForDronePatrol={(coords, cuadrante) => {
                  if (!canOperateField) return;
                  setPatrolModal({
                    open: true,
                    coords,
                    commissionId: canViewOperationalOverview
                      ? myLiveCommissionId || selectedCommissionId || ''
                      : '',
                    editing: null,
                    defaultCuadrantePaz: cuadrante?.codigo,
                    defaultMunicipio: cuadrante?.municipio,
                    defaultSector: cuadrante?.sectores.split(',')[0]?.trim(),
                    defaultModalidad: 'aereo_dron',
                  });
                }}
                onOpenPatrolMedia={(pt) => setMediaGalleryPatrol(pt)}
                onStartRelocateCommission={
                  canManageCommissions ? handleStartRelocateCommission : undefined
                }
                onMapClickForRelocate={(coords, commOverride) =>
                  void handleRelocateCommission(coords, commOverride)
                }
                onOpenPublicOrderReport={(inc) =>
                  setPublicOrderReportModal({
                    incident: inc,
                    phase: inc.estado === 'cerrada' ? 'finalizo' : 'en_proceso',
                  })
                }
                relocatingUnit={canManageInfrastructure ? relocatingUnit : null}
                onMapClickForRelocateUnit={(coords, unitOverride) =>
                  void handleRelocateZoneUnitCoords(coords, unitOverride)
                }
                relocatingIncident={canViewOperationalOverview ? relocatingIncident : null}
                onMapClickForRelocateIncident={(coords, incOverride) =>
                  void handleRelocateIncidentCoords(coords, incOverride)
                }
                relocatingCuadrante={canEditCatalogs ? relocatingCuadrante : null}
                onStartRelocateCuadrante={
                  canEditCatalogs ? handleStartRelocateCuadrante : undefined
                }
                onMapClickForRelocateCuadrante={(coords, cuadOverride) =>
                  void handleRelocateCuadranteCoords(coords, cuadOverride)
                }
                relocatingFriendly={canManageInfrastructure ? relocatingFriendly : null}
                onStartRelocateFriendlyForce={
                  canManageInfrastructure ? handleStartRelocateFriendlyForce : undefined
                }
                onMapClickForRelocateFriendly={(coords, forceOverride) =>
                  void handleRelocateFriendlyForceCoords(coords, forceOverride)
                }
                relocatingGang={canManageInfrastructure ? relocatingGang : null}
                onStartRelocateGangZone={
                  canManageInfrastructure ? handleStartRelocateGangZone : undefined
                }
                onMapClickForRelocateGang={(coords, gangOverride) =>
                  void handleRelocateGangZoneCoords(coords, gangOverride)
                }
                relocatingPatrol={isCommandAdmin ? relocatingPatrol : null}
                onStartRelocatePatrolPoint={
                  isCommandAdmin ? handleStartRelocatePatrolPoint : undefined
                }
                onMapClickForRelocatePatrol={(coords, patrolOverride) =>
                  void handleRelocatePatrolPointCoords(coords, patrolOverride)
                }
                onMapClickForCreateUnit={
                  canManageInfrastructure
                    ? (coords) => {
                        setMapMode('inspect');
                        setZoneUnitModal({
                          open: true,
                          editing: null,
                          defaultDestacamento:
                            selectedDestacamento === 'ALL' ? 'REG-CENTRAL' : selectedDestacamento,
                          defaultNivel: 'puesto_pac',
                          defaultCoords: coords,
                        });
                      }
                    : undefined
                }
                onMapClickForCreateCuadrante={
                  canEditCatalogs
                    ? (coords) => {
                        setMapMode('inspect');
                        setCuadranteModal({
                          open: true,
                          editing: null,
                          defaultCoords: coords,
                        });
                      }
                    : undefined
                }
                onMapClickForCreateFriendly={
                  canManageInfrastructure
                    ? (coords) => {
                        setMapMode('inspect');
                        setFriendlyModal({
                          open: true,
                          editing: null,
                          defaultCoords: coords,
                        });
                      }
                    : undefined
                }
                onMapClickForCreateGang={
                  canManageInfrastructure
                    ? (coords) => {
                        setMapMode('inspect');
                        setGangModal({
                          open: true,
                          editing: null,
                          defaultCoords: coords,
                        });
                      }
                    : undefined
                }
                onEditCuadrante={
                  canEditCatalogs
                    ? (q) =>
                        setCuadranteModal({
                          open: true,
                          editing: q,
                          defaultCoords: null,
                        })
                    : undefined
                }
                onEditPatrolPoint={
                  isCommandAdmin ? handleStartEditPatrolPoint : undefined
                }
                onEditGangZone={
                  canManageInfrastructure
                    ? (zone) => setGangModal({ open: true, editing: zone, defaultCoords: null })
                    : undefined
                }
                onEditFriendlyForce={
                  canManageInfrastructure
                    ? (force) => setFriendlyModal({ open: true, editing: force, defaultCoords: null })
                    : undefined
                }
                onEditZoneUnit={
                  canManageInfrastructure
                    ? (unit) =>
                        setZoneUnitModal({
                          open: true,
                          editing: unit,
                          defaultDestacamento: unit.destacamento,
                        })
                    : undefined
                }
                onStartRelocateZoneUnit={
                  canManageInfrastructure ? handleStartRelocateZoneUnit : undefined
                }
                onDeleteZoneUnit={
                  canEditCatalogs ? handleRequestDeleteZoneUnit : undefined
                }
                onDeployCommissionAtUnit={
                  canDeployCommissions ? handleDeployCommissionFromUnit : undefined
                }
                onEditIncident={
                  isCommandAdmin ? handleStartEditIncident : undefined
                }
                onStartRelocateIncident={
                  isCommandAdmin
                    ? handleStartRelocateIncident
                    : undefined
                }
                isCommandAdmin={isCommandAdmin}
                showLeftPanel={showLeftPanel}
                showRightPanel={effectiveShowRightPanel}
                onToggleLeftPanel={() => setShowLeftPanel((v) => !v)}
                onToggleRightPanel={
                  canViewOperationalOverview ? () => setShowRightPanel((v) => !v) : undefined
                }
                onToggleWideMap={() => {
                  const shouldExpand = showLeftPanel || effectiveShowRightPanel;
                  setShowLeftPanel(!shouldExpand);
                  if (canViewOperationalOverview) {
                    setShowRightPanel(!shouldExpand);
                  }
                }}
                heatmapTimeRange={mainHeatmapRange}
                onChangeHeatmapTimeRange={setMainHeatmapRange}
                recentHeatmapBurst={canViewOperationalOverview ? recentHeatmapBurst : null}
                activeOvsReport={canViewOperationalOverview ? activeOvsReport : null}
                ovsMetric={ovsChoroplethMetric}
                onChangeOvsMetric={setOvsChoroplethMetric}
                pacCheckpoints={effectivePacCheckpoints}
                planCandadoAlerts={planCandadoAlerts}
                onQuickPacRoadStatus={isCommandAdmin ? handleQuickPacRoadStatus : undefined}
                onEditPacCheckpoint={
                  isCommandAdmin
                    ? (pac) =>
                        setPacModal({
                          open: true,
                          editing: pac,
                          defaultCorredor: pac.corredor,
                        })
                    : undefined
                }
                onLiftPlanCandado={(alert) => {
                  if (isCommandAdmin) {
                    setPlanCandadoModal({ open: true, liftingAlert: alert });
                  }
                }}
                osintAlerts={effectiveOsintAlerts}
                onMapClickForOsint={
                  canOperateField
                    ? (coords) => {
                        setMapMode('inspect');
                        setOsintModal((prev) => ({
                          open: true,
                          editing: prev.editing,
                          initialCoords: coords,
                          draft: prev.draft
                            ? { ...prev.draft, lat: coords.lat, lng: coords.lng }
                            : null,
                        }));
                      }
                    : undefined
                }
                onEscalateOsintAlert={canOperateField ? handleEscalateOsintAlert : undefined}
                onUpdateOsintVerification={
                  canOperateField ? handleQuickVerifyOsintAlert : undefined
                }
                onEditOsintAlert={
                  canOperateField
                    ? (alert) =>
                        setOsintModal({
                          open: true,
                          editing: alert,
                          initialCoords: null,
                          draft: null,
                        })
                    : undefined
                }
                hydroMeteoNodes={hydroDataset?.nodes ?? []}
                hydroMeteoLoading={hydroLoading}
                hydroMeteoError={hydroError}
                hydroMeteoUpdatedAtMs={hydroDataset?.fetchedAtMs ?? null}
                onRefreshHydroMeteo={() => void loadHydroMeteo(true)}
                onDeployHydroPreventive={canOperateField ? handleDeployHydroPreventive : undefined}
              />
            </section>

            {/* Right Real-Time Commission Inspector & Zone Intelligence — Hidden for strict Operador */}
            {canViewOperationalOverview && (
              <div
                className={`${
                  mobileMapPane === 'detalle' ? 'block' : 'hidden'
                } ${
                  showRightPanel ? 'lg:block lg:col-span-3 xl:col-span-3' : 'lg:hidden'
                } h-full overflow-hidden`}
              >
                <CommissionDetailDrawer
                  commission={selectedCommission}
                  allCommissions={commissions}
                  gangZones={gangZones}
                  friendlyForces={effectiveFriendlyForces}
                  incidents={incidents}
                  cuadrantes={effectiveCuadrantes}
                  liveGpsCommissionId={liveGpsCommissionId}
                  patrolRadiusKm={patrolRadiusKm}
                  canOperate={canManageCommissions}
                  canModifyCommission={Boolean(selectedCommission && isCommandAdmin)}
                  canFinalize={
                    selectedCommission ? canUserFinalizeCommission(selectedCommission) : false
                  }
                  canGiveVistoBueno={canEditCatalogs}
                  canManageGuardShift={canEditCatalogs}
                  currentGuardSchedule={
                    shiftHandovers[0]?.turno === 'diurno'
                      ? '07:00 - 19:00'
                      : shiftHandovers[0]?.turno === 'nocturno'
                        ? '19:00 - 07:00'
                        : '08:00 - 08:00'
                  }
                  currentGuardOfficer={
                    shiftHandovers[0]?.oficialEntrante?.trim() || myOfficerDisplayLabel
                  }
                  openIncidentsCount={incidents.filter((i) => i.estado !== 'cerrada').length}
                  totalDetaineesCount={effectiveZoneUnits.reduce(
                    (acc, u) => acc + (u.detenidosResguardo ?? 0),
                    0
                  )}
                  onOpenShiftHandover={() => setQuickShiftHandoverOpen(true)}
                  inactivityInfo={
                    selectedCommission ? (inactivityMap.get(selectedCommission.id) ?? null) : null
                  }
                  onToggleLiveGps={(id) => {
                    if (!canManageCommissions) return;
                    setLiveGpsCommissionId((curr) => (curr === id ? null : id));
                  }}
                  onStartRelocate={() => {
                    if (!canManageCommissions) return;
                    setMapMode('relocate_commission');
                    setMobileMapPane('mapa');
                  }}
                  onMarkIncidentHere={(coords, commissionId) => {
                    if (!canOperateField) return;
                    setIncidentModal({ open: true, coords, commissionId });
                  }}
                  onOpenSupportModal={(comm) => {
                    if (!canManageCommissions) return;
                    setSupportModalCommission(comm);
                  }}
                  onFinalizeCommission={(comm) => {
                    if (!canUserFinalizeCommission(comm)) return;
                    setFinalizeModalCommission(comm);
                  }}
                  onGiveVistoBueno={(comm) => void handleGiveCommissionVistoBueno(comm)}
                  onEditCommission={(comm) => {
                    if (!canManageCommissions) return;
                    setCommissionModal({ open: true, editing: comm });
                  }}
                  onShareCommission={(comm) => setShareCommission(comm)}
                  onFocusCoords={(lat, lng, zoom) => focusOnCoords(lat, lng, zoom)}
                />
              </div>
            )}
          </div>
        </div>

        {activeTab !== 'mapa' && (
          <div className="w-full h-full overflow-y-auto pb-16 md:pb-0">
            {(activeTab === 'monitor' || activeTab === 'osint') && (
              <FalconMonitorView
                incidents={canViewOperationalOverview ? incidents : []}
                liveIncidents24h={canViewOperationalOverview ? liveIncidents24h : []}
                commissions={canViewOperationalOverview ? commissions : []}
                gangZones={gangZones}
                patrolPoints={patrolPoints}
                osintAlerts={effectiveOsintAlerts}
                canUseGeminiAi={canUseGeminiAi}
                canOperateOsint={canOperateField}
                canEditOsintAlert={() => isCommandAdmin}
                canDeleteOsintAlert={() => isCommandAdmin}
                canVerifyOsint={() => isCommandAdmin}
                canEscalateOsint={isCommandAdmin}
                onOpenCreateOsint={() =>
                  setOsintModal({
                    open: true,
                    editing: null,
                    initialCoords: null,
                    draft: null,
                  })
                }
                onEditOsintAlert={(alert) =>
                  setOsintModal({
                    open: true,
                    editing: alert,
                    initialCoords: null,
                    draft: null,
                  })
                }
                onDeleteOsintAlert={(alert) => void handleDeleteOsintAlert(alert)}
                onUpdateOsintVerification={handleQuickVerifyOsintAlert}
                onEscalateOsintToIncident={handleEscalateOsintAlert}
                onFocusOsintOnMap={(alert) => {
                  setLayers((prev) => ({ ...prev, osintAlerts: true }));
                  focusOnCoords(alert.lat, alert.lng, 14);
                }}
                onOpenOsintMapLayer={() => {
                  setLayers((prev) => ({ ...prev, osintAlerts: true }));
                  setActiveTab('mapa');
                  setMobileMapPane('mapa');
                }}
                onRegisterLiveOsintItem={handleRegisterLiveOsintItem}
                onSyncLiveOsintBatch={handleSyncLiveOsintBatch}
                onLocateOnMainMap={(lat, lng, zoom) => {
                  setLayers((prev) => ({
                    ...prev,
                    boundaries: true,
                    ...(canViewOperationalOverview
                      ? { incidents: true, commissions: true }
                      : {}),
                  }));
                  focusOnCoords(lat, lng, zoom ?? 13);
                }}
              />
            )}

            {activeTab === 'radar_aereo_maritimo' && (
              <div className="p-3 sm:p-5 max-w-[1680px] mx-auto">
                <AeroMarMonitorView
                  isCommandAdmin={isCommandAdmin}
                  officerLabel={myOfficerDisplayLabel}
                  captures={aeromarCaptures}
                  onSaveCapture={isCommandAdmin ? handleSaveAeroMarCapture : undefined}
                  onDeleteCapture={isCommandAdmin ? handleDeleteAeroMarCapture : undefined}
                  onLocateOnMainMap={(lat, lng, zoom) => {
                    focusOnCoords(lat, lng, zoom ?? 10);
                  }}
                />
              </div>
            )}

            {activeTab === 'comando' && canViewOperationalOverview && (
              <CommandDashboardView
                commissions={commissions}
                incidents={incidents}
                zoneUnits={effectiveZoneUnits}
                patrolPoints={patrolPoints}
                preventionActivities={preventionActivities}
                verificationLogs={verificationLogs}
                gangZones={gangZones}
                friendlyForces={effectiveFriendlyForces}
                shiftHandovers={shiftHandovers}
                inactivityMap={inactivityMap}
                selectedDestacamento={selectedDestacamento}
                onSelectDestacamento={setSelectedDestacamento}
                officerLabel={myOfficerDisplayLabel}
                officerCedula={myOfficerProfile?.cedula || ''}
                currentUserUid={user.uid}
                canOperate={canOperateField}
                isCommandAdmin={isCommandAdmin}
                onOpenDailyReport={() => setDailyReportOpen(true)}
                onOpenSitrep={() => setSitrepModalOpen(true)}
                onCreateShiftHandover={handleCreateShiftHandover}
                onReceiveShiftHandover={handleReceiveShiftHandover}
                onExportFullBackup={isCommandAdmin ? handleExportFullBackup : undefined}
                onRunDataAudit={isCommandAdmin ? () => void handleRunDataAudit() : undefined}
                onLocateCoords={focusOnCoords}
                ovsReports={effectiveOvsReports}
                onOpenOvsSection={() => {
                  setActiveTab('estadisticas');
                  setBiSectionRequest({ section: 'ovs', seq: Date.now() });
                }}
                onOpenPreventionModule={() => setActiveTab('prevencion')}
              />
            )}

            {activeTab === 'estadisticas' && canViewOperationalOverview && (
              <BiIntelligenceDashboardView
                incidents={incidents}
                commissions={commissions}
                patrolPoints={patrolPoints}
                preventionActivities={preventionActivities}
                verificationLogs={verificationLogs}
                zoneUnits={effectiveZoneUnits}
                pacCheckpoints={effectivePacCheckpoints}
                fleetVehicles={effectiveFleetVehicles}
                officerLabel={myOfficerDisplayLabel}
                canCreatePrevention={canOperateField}
                onDeployPreventionForMunicipality={(municipio, coords) =>
                  setPreventionModal({
                    open: true,
                    editing: null,
                    initialCoords: coords,
                    defaultMunicipio: municipio,
                  })
                }
                onOpenCreateIncident={
                  canOperateField ? () => setDirectIncidentModalOpen(true) : undefined
                }
                onOpenCreatePrevention={
                  canOperateField
                    ? () =>
                        setPreventionModal({
                          open: true,
                          editing: null,
                          initialCoords: null,
                          defaultMunicipio: null,
                        })
                    : undefined
                }
                requestedSection={biSectionRequest}
                ovsReports={effectiveOvsReports}
                selectedOvsYear={selectedOvsYear}
                selectedOvsReportId={selectedOvsReportId}
                onSelectOvsYear={handleSelectOvsYear}
                onSelectOvsReportId={handleSelectOvsReportId}
                canUploadOvs={canEditCatalogs}
                canDeleteOvs={canEditCatalogs}
                onOpenOvsUploadModal={() => setOvsUploadModalOpen(true)}
                onDeleteOvsReport={canEditCatalogs ? handleDeleteOvsReport : undefined}
                onOpenOvsMap={handleOpenOvsMap}
                onFocusOvsMunicipality={handleFocusOvsMunicipality}
              />
            )}

            {activeTab === 'prevencion' && (
              <PreventionView
                activities={preventionActivities}
                incidents={canViewOperationalOverview ? incidents : []}
                isStrictOperator={isStrictOperator}
                canCreate={canOperateField}
                canManage={canEditCatalogs}
                canViewGlobalStats={canViewOperationalOverview}
                onOpenCreate={() =>
                  setPreventionModal({
                    open: true,
                    editing: null,
                    initialCoords: null,
                  })
                }
                onEdit={(act) =>
                  setPreventionModal({
                    open: true,
                    editing: act,
                    initialCoords: null,
                  })
                }
                onDelete={handleDeletePreventionActivity}
                onLocateOnMap={handleLocatePreventionOnMap}
              />
            )}

            {(activeTab === 'unidades' || activeTab === 'inteligencia') && (
              <ZoneUnitsView
                zoneUnits={effectiveZoneUnits}
                commissions={canViewOperationalOverview ? commissions : []}
                incidents={canViewOperationalOverview ? incidents : []}
                currentUserUid={user.uid}
                canOperate={canManageInfrastructure}
                canModerate={canEditCatalogs}
                isCommandAdmin={isCommandAdmin}
                isRestrictedOperator={isStrictOperator}
                selectedDestacamento={selectedDestacamento}
                customOscAgencies={customOscAgencies}
                onRegisterCustomOsc={handleRegisterCustomOsc}
                onRemoveCustomOsc={handleRemoveCustomOsc}
                onSelectDestacamento={setSelectedDestacamento}
                onLocateUnitOnMap={handleLocateZoneUnitOnMap}
                onRelocateUnitOnMap={handleStartRelocateZoneUnit}
                onDeployCommissionFromUnit={
                  canDeployCommissions ? handleDeployCommissionFromUnit : undefined
                }
                onAddZoneUnit={(preset) => {
                  if (!canManageInfrastructure) return;
                  setZoneUnitModal({
                    open: true,
                    editing: null,
                    defaultDestacamento:
                      preset?.destacamento ??
                      (selectedDestacamento === 'ALL' ? 'REG-CENTRAL' : selectedDestacamento),
                    defaultNivel: preset?.nivel ?? 'puesto_pac',
                    defaultCompania: preset?.compania,
                    defaultOrganismo: preset?.organismo,
                    defaultAdiDetalle: preset?.adiDetalle,
                    defaultCoords: null,
                  });
                }}
                onEditZoneUnit={(unit) => {
                  if (!canManageInfrastructure) return;
                  setZoneUnitModal({
                    open: true,
                    editing: unit,
                    defaultDestacamento: unit.destacamento,
                  });
                }}
                onChangeUnitStatus={handleChangeZoneUnitStatus}
                onDeleteZoneUnit={handleRequestDeleteZoneUnit}
                onOpenExcelImport={
                  canManageInfrastructure ? () => setExcelImportModalOpen(true) : undefined
                }
                onOpenSitrep={
                  canViewOperationalOverview ? () => setSitrepModalOpen(true) : undefined
                }
                fleetVehicles={effectiveFleetVehicles}
                canOperateFleet={isCommandAdmin}
                canDeleteFleet={isCommandAdmin}
                onSaveFleetVehicle={handleSaveFleetVehicle}
                onQuickFleetStatus={handleQuickFleetStatus}
                onDeleteFleetVehicle={handleDeleteFleetVehicle}
                friendlyForces={effectiveFriendlyForces}
                gangZones={gangZones}
                onAddGangZone={() => {
                  if (!canManageInfrastructure) return;
                  setGangModal({ open: true, editing: null, defaultCoords: null });
                }}
                onEditGangZone={(z) => {
                  if (!canManageInfrastructure) return;
                  setGangModal({ open: true, editing: z, defaultCoords: null });
                }}
                onAddFriendlyForce={() => {
                  if (!canManageInfrastructure) return;
                  setFriendlyModal({ open: true, editing: null, defaultCoords: null });
                }}
                onEditFriendlyForce={(f) => {
                  if (!canManageInfrastructure) return;
                  setFriendlyModal({ open: true, editing: f, defaultCoords: null });
                }}
                onToggleGangActive={handleToggleGangActive}
                onToggleForceAvailable={handleToggleForceAvailable}
                onDeleteGangZone={(z) => void handleDeleteGangZone(z)}
                onDeleteFriendlyForce={(f) => void handleDeleteFriendlyForce(f)}
                onLocateCoords={(lat, lng, zoom) => {
                  setLayers((prev) => ({
                    ...prev,
                    gangZones: true,
                    friendlyForces: true,
                    fanbForces: true,
                  }));
                  focusOnCoords(lat, lng, zoom);
                }}
                initialSubTab={activeTab === 'inteligencia' ? 'gedo' : undefined}
                onOpenHydroMonitor={() => setActiveTab('monitor')}
              />
            )}

            {activeTab === 'vial' && (
              <RoadControlView
                pacCheckpoints={effectivePacCheckpoints}
                planCandadoAlerts={planCandadoAlerts}
                zoneUnits={effectiveZoneUnits}
                commissions={canViewOperationalOverview ? commissions : []}
                canOperate={isCommandAdmin}
                canEditPac={() => isCommandAdmin}
                canDeletePac={(pac) => isCommandAdmin && !pac.id.startsWith('seed_pac_')}
                canLiftAlert={() => isCommandAdmin}
                onOpenCreatePac={(defaultCorredor = 'troncal_003') =>
                  setPacModal({ open: true, editing: null, defaultCorredor })
                }
                onEditPac={(pac) =>
                  setPacModal({ open: true, editing: pac, defaultCorredor: pac.corredor })
                }
                onDeletePac={(pac) => void handleDeletePacCheckpoint(pac)}
                onQuickPacStatus={handleQuickPacRoadStatus}
                onFocusPacOnMap={(pac) => {
                  setLayers((prev) => ({ ...prev, roadControl: true }));
                  focusOnCoords(pac.lat, pac.lng, 14);
                }}
                onFocusCorridorOnMap={(corredorId) => {
                  const spec = ROAD_CORRIDOR_MAP[corredorId];
                  const mid =
                    spec?.coordinates[Math.floor((spec.coordinates.length || 1) / 2)];
                  setLayers((prev) => ({ ...prev, roadControl: true }));
                  focusOnCoords(mid?.lat ?? 11.24, mid?.lng ?? -69.72, 10);
                }}
                onOpenActivatePlanCandado={() =>
                  setPlanCandadoModal({ open: true, liftingAlert: null })
                }
                onRequestLiftPlanCandado={(alert) =>
                  setPlanCandadoModal({ open: true, liftingAlert: alert })
                }
                onFocusAlertOnMap={(alert) => {
                  setLayers((prev) => ({
                    ...prev,
                    roadControl: true,
                    zoneUnits: true,
                    ...(isStrictOperator ? {} : { commissions: true }),
                  }));
                  focusOnCoords(alert.lat, alert.lng, 11);
                }}
              />
            )}

            {activeTab === 'comisiones' && canViewOperationalOverview && (
              <CommissionsView
                commissions={commissions}
                currentUserUid={user.uid}
                canOperate={canDeployCommissions}
                canEditAll={canEditCatalogs}
                isCommandAdmin={isCommandAdmin}
                canDelete={canDeleteRecords}
                canFinalizeCommission={canUserFinalizeCommission}
                canGiveVistoBueno={canEditCatalogs}
                inactivityMap={inactivityMap}
                selectedDestacamento={selectedDestacamento}
                onSelectDestacamento={setSelectedDestacamento}
                onNewCommission={() =>
                  setCommissionModal({ open: true, editing: null, prefillUnit: null })
                }
                onEditCommission={(comm) =>
                  setCommissionModal({ open: true, editing: comm, prefillUnit: null })
                }
                onFinalizeCommission={(comm) => {
                  if (!canUserFinalizeCommission(comm)) return;
                  setFinalizeModalCommission(comm);
                }}
                onGiveVistoBueno={(comm) => void handleGiveCommissionVistoBueno(comm)}
                onOpenDailyReport={() => setDailyReportOpen(true)}
                onLocateCommission={(comm) => {
                  setSelectedCommissionId(comm.id);
                  setLayers((prev) => ({ ...prev, commissions: true }));
                  focusOnCoords(comm.lat, comm.lng, 14);
                }}
                onOpenSupportModal={(comm) => setSupportModalCommission(comm)}
                onShareCommission={(comm) => setShareCommission(comm)}
                onDeleteCommission={(comm) => void handleDeleteCommission(comm)}
              />
            )}

            {activeTab === 'verificacion' && (
              <VerificationView
                wantedRecords={effectiveWantedRecords}
                verificationLogs={verificationLogs}
                commissions={canViewOperationalOverview ? commissions : []}
                friendlyForces={effectiveFriendlyForces}
                defaultOfficerName={myOfficerDisplayLabel}
                myLivePos={myLivePos ? { lat: myLivePos.lat, lng: myLivePos.lng } : null}
                currentUserUid={user.uid}
                canOperate={canOperateField}
                canEditCatalogs={canEditCatalogs}
                isCommandAdmin={isCommandAdmin}
                canDelete={canDeleteRecords}
                onSaveVerificationLog={handleSaveVerificationLog}
                onUpdateVerificationResult={handleUpdateVerificationResult}
                onDeleteVerificationLog={handleDeleteVerificationLog}
                onSaveWantedRecord={handleSaveWantedRecord}
                onToggleWantedStatus={handleToggleWantedStatus}
                onDeleteWantedRecord={handleDeleteWantedRecord}
                onLocateCoords={(lat, lng, zoom) => focusOnCoords(lat, lng, zoom)}
              />
            )}

            {activeTab === 'criminalidad' && canViewOperationalOverview && (
              <CrimeMapView
                incidents={incidents}
                patrolPoints={patrolPoints}
                commissions={commissions}
                zoneUnits={effectiveZoneUnits}
                gangZones={gangZones}
                friendlyForces={effectiveFriendlyForces}
                liveLocations={liveLocations}
                cuadrantes={effectiveCuadrantes}
                currentUserUid={user.uid}
                canOperate={canOperateField}
                canEditAll={canEditCatalogs}
                isCommandAdmin={isCommandAdmin}
                canDelete={canDeleteRecords}
                canManageCuadrantes={canEditCatalogs}
                requestedSection={crimeSectionRequest}
                onOpenHeatmapInMainMap={(timeRange) => {
                  setMainHeatmapRange(timeRange);
                  setLayers((prev) => ({ ...prev, heatmap: true }));
                  setActiveTab('mapa');
                  setMobileMapPane('mapa');
                }}
                onStartMarkOnMap={() => {
                  if (!canOperateField) return;
                  setActiveTab('mapa');
                  setMobileMapPane('mapa');
                  setMapMode('mark_incident');
                }}
                onStartMarkPatrolOnMap={() => {
                  if (!canOperateField) return;
                  setActiveTab('mapa');
                  setMobileMapPane('mapa');
                  setMapMode('mark_patrol');
                }}
                onStartMarkDroneOnMap={() => {
                  if (!canOperateField) return;
                  setActiveTab('mapa');
                  setMobileMapPane('mapa');
                  setMapMode('mark_drone');
                }}
                onOpenPatrolMedia={(pt) => setMediaGalleryPatrol(pt)}
                onQuickRegisterIncident={(defaultTipo, cuadrante) => {
                  if (!canOperateField) return;
                  const baseCoords = cuadrante
                    ? { lat: cuadrante.lat, lng: cuadrante.lng }
                    : myLivePos
                      ? { lat: myLivePos.lat, lng: myLivePos.lng }
                      : { lat: 11.4045, lng: -69.6734 };
                  setIncidentModal({
                    open: true,
                    coords: baseCoords,
                    commissionId: selectedCommissionId ?? '',
                    editing: null,
                    defaultTipo,
                    defaultCuadrantePaz: cuadrante?.codigo,
                    defaultMunicipio: cuadrante?.municipio,
                    defaultSector: cuadrante?.sectores.split(',')[0]?.trim(),
                  });
                }}
                onQuickPatrolCuadrante={(cuadrante: CuadrantePaz) => {
                  if (!canOperateField) return;
                  setPatrolModal({
                    open: true,
                    coords: { lat: cuadrante.lat, lng: cuadrante.lng },
                    commissionId: myLiveCommissionId || selectedCommissionId || '',
                    editing: null,
                    defaultCuadrantePaz: cuadrante.codigo,
                    defaultMunicipio: cuadrante.municipio,
                    defaultSector: cuadrante.sectores.split(',')[0]?.trim(),
                    defaultModalidad: cuadrante.modalidad,
                  });
                }}
                onLocateCuadrante={(cuadrante: CuadrantePaz) => {
                  setLayers((prev) => ({ ...prev, cuadrantesPaz: true }));
                  focusOnCoords(cuadrante.lat, cuadrante.lng, 13);
                }}
                onAddCuadrante={
                  canEditCatalogs
                    ? () =>
                        setCuadranteModal({
                          open: true,
                          editing: null,
                          defaultCoords: myLivePos
                            ? { lat: myLivePos.lat, lng: myLivePos.lng }
                            : null,
                        })
                    : undefined
                }
                onEditCuadrante={
                  canEditCatalogs
                    ? (q) =>
                        setCuadranteModal({
                          open: true,
                          editing: q,
                          defaultCoords: null,
                        })
                    : undefined
                }
                onDeleteCuadrante={
                  canEditCatalogs
                    ? (q) => void handleDeleteCuadrante(q)
                    : undefined
                }
                onLocateIncident={(inc) => {
                  setLayers((prev) => ({ ...prev, incidents: true }));
                  focusOnCoords(inc.lat, inc.lng, 14);
                }}
                onEditIncident={isCommandAdmin ? handleStartEditIncident : undefined}
                onRelocateIncident={isCommandAdmin ? handleStartRelocateIncident : undefined}
                onLocatePatrolPoint={(pt) => {
                  setLayers((prev) => ({
                    ...prev,
                    ...(pt.modalidad === 'aereo_dron'
                      ? { dronePatrols: true }
                      : { patrolPoints: true }),
                  }));
                  focusOnCoords(pt.lat, pt.lng, 15);
                }}
                onEditPatrolPoint={
                  isCommandAdmin ? handleStartEditPatrolPoint : undefined
                }
                onOpenPublicOrderReport={(inc) =>
                  setPublicOrderReportModal({
                    incident: inc,
                    phase: inc.estado === 'cerrada' ? 'finalizo' : 'en_proceso',
                  })
                }
                onUpdateStatus={handleUpdateIncidentStatus}
                onDeleteIncident={(inc) => void handleDeleteIncident(inc)}
                onDeletePatrolPoint={(pt) => void handleDeletePatrolPoint(pt)}
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation Dock (4 tactile buttons with central Report (+) button) */}
      <nav
        aria-label="Navegación principal móvil"
        className={`${
          isExpandedFallback ? 'hidden' : 'grid md:hidden'
        } h-16 bg-[#0C131C]/95 backdrop-blur-md border-t border-slate-800/90 grid-cols-4 items-center shrink-0 z-30 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(0,0,0,0.4)] px-2`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('mapa');
            setMobileMapPane('mapa');
          }}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'mapa' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {activeTab === 'mapa' && <span className="absolute top-0 w-7 h-0.5 rounded-full bg-emerald-400" />}
          <MapPin className="w-[21px] h-[21px]" />
          <span>Mapa</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isStrictOperator && canOperateField) {
              setMobileFieldReportOpen(true);
            } else if (canViewOperationalOverview) {
              setDirectIncidentModalOpen(true);
            }
          }}
          className="relative -top-3 w-12 h-12 mx-auto rounded-full bg-gradient-to-tr from-red-600 to-rose-500 text-white shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer border-2 border-[#0C131C]"
          title="Reportar novedad o emergencia"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (canViewOperationalOverview) {
              setActiveTab('comisiones');
              setMobileMapPane('lista');
            } else {
              setActiveTab('monitor');
            }
          }}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
            (canViewOperationalOverview ? activeTab === 'comisiones' : activeTab === 'monitor')
              ? 'text-emerald-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {(canViewOperationalOverview ? activeTab === 'comisiones' : activeTab === 'monitor') && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-emerald-400" />
          )}
          {canViewOperationalOverview ? (
            <>
              <Radio className="w-[21px] h-[21px]" />
              <span>Comisiones</span>
            </>
          ) : (
            <>
              <Radar className="w-[21px] h-[21px]" />
              <span>Clima/OSINT</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileMoreSheetOpen(true)}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
            mobileMoreSheetOpen ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {mobileMoreSheetOpen && <span className="absolute top-0 w-7 h-0.5 rounded-full bg-emerald-400" />}
          <BarChart3 className="w-[21px] h-[21px]" />
          <span>Módulos</span>
        </button>
      </nav>

      {/* Mobile "Más" Navigation & Quick Tools Bottom Sheet */}
      {mobileMoreSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setMobileMoreSheetOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#101824] border-t border-slate-700/80 rounded-t-3xl shadow-2xl max-h-[82dvh] flex flex-col animate-sheet-up pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-600/80" />
            </div>

            <div className="px-5 py-2.5 border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="font-display text-xl font-bold text-white leading-tight">
                  Menú Operativo SSC Falcón
                </h3>
                <p className="text-[11px] text-slate-400">
                  Módulos de Secretaría de Seguridad Ciudadana y Órganos de Seguridad Ciudadana (OSC)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreSheetOpen(false)}
                aria-label="Cerrar menú"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* Secondary Operational Modules */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">Módulos Operativos</p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      ...(canViewOperationalOverview
                        ? [
                            {
                              id: 'comando' as const,
                              title: 'Comando C2 / Sala Situacional',
                              subtitle: 'Tablero ejecutivo, OVS semanal y libro de relevo de guardia',
                              Icon: BarChart3,
                              accent: 'text-amber-300 bg-amber-500/12 border-amber-500/30',
                            },
                            {
                              id: 'estadisticas' as const,
                              title: 'Estadísticas e Inteligencia BI',
                              subtitle: 'KPIs operativos, Estadísticas OVS semanales, OSC y exportación',
                              Icon: TrendingUp,
                              accent: 'text-emerald-300 bg-emerald-500/12 border-emerald-500/30',
                            },
                            {
                              id: 'comisiones' as const,
                              title: 'Comisiones Activas',
                              subtitle: 'Supervisión de despliegues terrestres, marítimos y dron',
                              Icon: Users,
                              accent: 'text-emerald-300 bg-emerald-500/12 border-emerald-500/30',
                            },
                            {
                              id: 'criminalidad' as const,
                              title: 'Delitos & Histórico',
                              subtitle: 'Incidencia delictiva, siniestros viales y mapa de calor',
                              Icon: Flame,
                              accent: 'text-rose-300 bg-rose-500/12 border-rose-500/30',
                            },
                          ]
                        : []),
                      {
                        id: 'monitor' as const,
                        title: 'Monitor HidroMeteo & OSINT',
                        subtitle: 'Telemetría Open-Meteo, prensa en vivo y alertas OSINT',
                        Icon: Radar,
                        accent: 'text-cyan-300 bg-cyan-500/12 border-cyan-500/30',
                      },
                      {
                        id: 'radar_aereo_maritimo' as const,
                        title: 'AeroMar Monitor',
                        subtitle: 'Radar aéreo ADS-B OpenSky y tráfico marítimo Golfo/Lago',
                        Icon: Anchor,
                        accent: 'text-sky-300 bg-sky-500/12 border-sky-500/30',
                      },
                      {
                        id: 'unidades' as const,
                        title: 'Fuerza OSC & GEDO',
                        subtitle: 'Despliegue táctico OSC, amenazas GEDO, salud y apresto',
                        Icon: Building2,
                        accent: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30',
                      },
                      {
                        id: 'prevencion' as const,
                        title: 'Prevención del Delito',
                        subtitle: 'Despliegues, patrullajes, jornadas preventivas, KPIs y exportación',
                        Icon: ShieldCheck,
                        accent: 'text-lime-300 bg-lime-500/12 border-lime-500/30',
                      },
                      {
                        id: 'vial' as const,
                        title: 'Control Vial, PAC y Plan Candado',
                        subtitle: 'Troncales 003/004, Corredor Paraguaná, Costa Oriental y cierres',
                        Icon: TrafficCone,
                        accent: 'text-sky-400 bg-sky-500/12 border-sky-500/30',
                      },
                      {
                        id: 'verificacion' as const,
                        title: 'Verificación SIIPOL',
                        subtitle: 'Chequeo de ciudadanos, vehículos y solicitados',
                        Icon: UserCheck,
                        accent: 'text-sky-400 bg-sky-500/12 border-sky-500/30',
                      },
                    ]
                  ).map(({ id, title, subtitle, Icon, accent }) => {
                    const isCurrent = activeTab === id || (id === 'monitor' && activeTab === 'osint');
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setActiveTab(id);
                          setMobileMoreSheetOpen(false);
                        }}
                        className={`min-h-[58px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-3 text-left transition-all active:scale-[0.98] cursor-pointer ${
                          isCurrent
                            ? 'bg-[#19283B] border-emerald-500/70 text-white'
                            : 'bg-[#0B1117] border-slate-800/90 text-slate-200'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-white truncate">
                            {title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions Grid */}
              <div className="space-y-2 pt-2 border-t border-slate-800/90">
                <p className="text-xs font-semibold text-slate-300">Acciones Rápidas</p>
                <div className="grid grid-cols-2 gap-2">
                  {canDeployCommissions && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreSheetOpen(false);
                        setCommissionModal({ open: true, editing: null });
                      }}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/50 text-emerald-100 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">Nueva Comisión</span>
                    </button>
                  )}

                  {canViewOperationalOverview && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreSheetOpen(false);
                        setDirectIncidentModalOpen(true);
                      }}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-rose-950/75 border border-rose-500/60 text-rose-100 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="truncate">Incidencia en Sala</span>
                    </button>
                  )}

                  {canOperateField && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreSheetOpen(false);
                        setPlanCandadoModal({ open: true, liftingAlert: null });
                      }}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-rose-600/25 border border-rose-500/60 text-rose-100 text-xs font-bold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                    >
                      <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="truncate">Activar Plan Candado</span>
                    </button>
                  )}

                  {canViewOperationalOverview && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreSheetOpen(false);
                        setSitrepModalOpen(true);
                      }}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/45 text-emerald-100 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">Parte Situacional (24h)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreSheetOpen(false);
                      void handleToggleViewMode();
                    }}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-[#0B1117] border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4 text-amber-300 shrink-0" />
                    ) : (
                      <Maximize2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">
                      {isFullscreen ? 'Ver en ventana' : 'Pantalla completa'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreSheetOpen(false);
                      setSettingsModal({ open: true, initialTab: 'notificaciones' });
                    }}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-[#0B1117] border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">Perfil y Ajustes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreSheetOpen(false);
                      setHelpModalOpen(true);
                    }}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-[#0B1117] border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="truncate">Manual / PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Real-Time Push Alert Toasts */}
      <LiveAlertToastStack
        toasts={liveToasts}
        onDismiss={(id) => setLiveToasts((curr) => curr.filter((t) => t.id !== id))}
        onLocate={focusAlertOnMap}
        onOpenAccessControl={
          isCommandAdmin ? () => openAuditModal('control_acceso') : undefined
        }
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Modals */}
      {canManageCommissions && commissionModal.open && (
        <CommissionFormModal
          initial={commissionModal.editing}
          nextCode={nextCommissionCode}
          zoneUnits={effectiveZoneUnits}
          cuadrantes={effectiveCuadrantes}
          existingCommissions={commissions}
          prefillUnit={commissionModal.prefillUnit}
          defaultDestacamento={
            selectedDestacamento === 'ALL' ? 'REG-CENTRAL' : selectedDestacamento
          }
          defaultAuthorizer={myOfficerDisplayLabel}
          customOscAgencies={customOscAgencies}
          onRegisterCustomOsc={handleRegisterCustomOsc}
          onClose={() =>
            setCommissionModal({ open: false, editing: null, prefillUnit: null })
          }
          onSave={handleSaveCommission}
        />
      )}

      {canManageInfrastructure && zoneUnitModal.open && (
        <ZoneUnitFormModal
          open={zoneUnitModal.open}
          existingUnit={zoneUnitModal.editing}
          defaultDestacamento={zoneUnitModal.defaultDestacamento}
          defaultNivel={zoneUnitModal.defaultNivel}
          defaultCompania={zoneUnitModal.defaultCompania}
          defaultOrganismo={zoneUnitModal.defaultOrganismo}
          defaultAdiDetalle={zoneUnitModal.defaultAdiDetalle}
          defaultCoords={zoneUnitModal.defaultCoords}
          customOscAgencies={customOscAgencies}
          onRegisterCustomOsc={handleRegisterCustomOsc}
          canEditCatalogs={canEditCatalogs}
          isCommandAdmin={isCommandAdmin}
          hideGpsButton={canViewOperationalOverview}
          canDelete={Boolean(
            zoneUnitModal.editing &&
              !zoneUnitModal.editing.id.startsWith('cz23_ref_') &&
              !zoneUnitModal.editing.id.startsWith('ssc_falcon_ref_') &&
              zoneUnitModal.editing.nivel !== 'comando_zona' &&
              (isCommandAdmin ||
                (canEditCatalogs && zoneUnitModal.editing.ownerId === user.uid))
          )}
          allUnits={effectiveZoneUnits}
          onClose={() =>
            setZoneUnitModal({
              open: false,
              editing: null,
              defaultDestacamento: 'REG-CENTRAL',
              defaultNivel: 'puesto_pac',
              defaultCompania: undefined,
              defaultOrganismo: undefined,
              defaultAdiDetalle: undefined,
              defaultCoords: null,
            })
          }
          onStartRelocateOnMap={handleStartRelocateZoneUnit}
          onRequestDelete={handleRequestDeleteZoneUnit}
          onSubmit={handleSaveZoneUnit}
        />
      )}

      {/* Excel Batch Import & Official Template Modal for ZoneUnits */}
      {canManageInfrastructure && excelImportModalOpen && (
        <ZoneUnitsExcelImportModal
          open={excelImportModalOpen}
          existingUnits={effectiveZoneUnits}
          onClose={() => setExcelImportModalOpen(false)}
          onImportUnits={async (rows) => {
            let created = 0;
            let updated = 0;
            let failed = 0;
            const byCode = new Map(
              zoneUnits.map((u) => [u.codigo.trim().toUpperCase(), u])
            );
            for (const row of rows) {
              const existing = byCode.get(row.codigo.trim().toUpperCase());
              try {
                await handleSaveZoneUnit(row, existing?.id);
                if (existing) {
                  updated += 1;
                } else {
                  created += 1;
                }
              } catch (err) {
                console.warn(`Error importando unidad ${row.codigo}:`, err);
                failed += 1;
              }
            }
            if (created + updated > 0) {
              showNotice(
                `Importación Excel completada: ${created} creadas, ${updated} actualizadas${failed > 0 ? `, ${failed} fallidas` : ''}.`
              );
            }
            return { created, updated, failed };
          }}
        />
      )}

      {/* Quick Guard Shift Handover / Cierre de Turno Modal (Supervisor / Admin) */}
      {canEditCatalogs && quickShiftHandoverOpen && (
        <QuickShiftHandoverModal
          open={quickShiftHandoverOpen}
          outgoingOfficerName={myOfficerDisplayLabel}
          outgoingOfficerCedula={myOfficerProfile?.cedula ?? ''}
          commissions={commissions}
          incidents={incidents}
          zoneUnits={effectiveZoneUnits}
          recentHandovers={shiftHandovers}
          onClose={() => setQuickShiftHandoverOpen(false)}
          onSubmit={handleCreateShiftHandover}
        />
      )}

      {/* Safe In-App Confirmation Modal for Deleting Estación Policial / PAC */}
      {deleteUnitCandidate && (() => {
        const linkedPuestosCount =
          deleteUnitCandidate.nivel === 'compania'
            ? effectiveZoneUnits.filter(
                (u) =>
                  u.nivel === 'puesto_pac' &&
                  u.destacamento === deleteUnitCandidate.destacamento &&
                  (u.compania === deleteUnitCandidate.compania ||
                    u.compania === deleteUnitCandidate.nombre)
              ).length
            : 0;
        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111822] border border-red-500/50 rounded-lg shadow-2xl overflow-hidden">
              <div className="px-4 py-3 bg-red-950/70 border-b border-red-500/40 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wide">
                  Confirmar Eliminación de Unidad
                </h3>
              </div>
              <div className="p-4 space-y-3 text-xs text-slate-200">
                <p>
                  ¿Confirmas eliminar{' '}
                  <strong className="text-white">
                    {deleteUnitCandidate.codigo} — {deleteUnitCandidate.nombre}
                  </strong>{' '}
                  ({ZONE_UNIT_LEVEL_LABELS[deleteUnitCandidate.nivel]} ·{' '}
                  {getDestacamentoMeta(deleteUnitCandidate.destacamento).shortLabel}) del
                  despliegue consolidado de Órganos de Seguridad Ciudadana (OSC)?
                </p>
                {linkedPuestosCount > 0 && (
                  <div className="p-2.5 bg-amber-950/60 border border-amber-500/50 rounded text-amber-200 text-[11px]">
                    Esta estación/coordinación tiene <strong>{linkedPuestosCount}</strong> PAC(s)/puesto(s)
                    adscritos. No se borrarán automáticamente y seguirán visibles
                    para ser reasignados o eliminados por separado.
                  </div>
                )}
                <p className="text-[11px] text-slate-400">
                  Esta acción se sincroniza de inmediato para todos los usuarios autorizados y
                  queda registrada en la auditoría.
                </p>
              </div>
              <div className="px-4 py-3 bg-[#0E151E] border-t border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deletingUnitBusy}
                  onClick={() => setDeleteUnitCandidate(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingUnitBusy}
                  onClick={async () => {
                    setDeletingUnitBusy(true);
                    try {
                      await handleDeleteZoneUnit(deleteUnitCandidate);
                      setDeleteUnitCandidate(null);
                    } finally {
                      setDeletingUnitBusy(false);
                    }
                  }}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded cursor-pointer"
                >
                  {deletingUnitBusy ? 'Eliminando...' : 'Eliminar Definitivamente'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {canOperateField && incidentModal?.open && (
        <IncidentFormModal
          key={incidentModal.editing?.id ?? 'new-incident'}
          initialCoords={incidentModal.coords}
          commissions={canViewOperationalOverview ? commissions : []}
          cuadrantes={effectiveCuadrantes}
          existingIncident={incidentModal.editing ?? null}
          defaultCommissionId={canViewOperationalOverview ? incidentModal.commissionId : ''}
          defaultTipo={incidentModal.defaultTipo}
          defaultSeveridad={incidentModal.defaultSeveridad}
          defaultOrganismo={incidentModal.defaultOrganismo}
          defaultTitulo={incidentModal.defaultTitulo}
          defaultDescripcion={incidentModal.defaultDescripcion}
          defaultCuadrantePaz={incidentModal.defaultCuadrantePaz}
          defaultMunicipio={incidentModal.defaultMunicipio}
          defaultSector={incidentModal.defaultSector}
          osintSourceMeta={incidentModal.osintSourceMeta ?? null}
          customOscAgencies={customOscAgencies}
          onRegisterCustomOsc={handleRegisterCustomOsc}
          onStartRelocateOnMap={
            canViewOperationalOverview ? handleStartRelocateIncident : undefined
          }
          onClose={() => setIncidentModal(null)}
          onSave={handleSaveIncident}
        />
      )}

      {canOperateField && patrolModal?.open && (
        <PatrolPointFormModal
          key={patrolModal.editing?.id ?? `new-patrol-${patrolModal.defaultModalidad ?? 'std'}`}
          initialCoords={patrolModal.coords}
          commissions={canViewOperationalOverview ? commissions : []}
          cuadrantes={effectiveCuadrantes}
          existingPatrol={patrolModal.editing ?? null}
          defaultCommissionId={canViewOperationalOverview ? patrolModal.commissionId : ''}
          defaultOfficerName={myOfficerDisplayLabel}
          defaultCuadrantePaz={patrolModal.defaultCuadrantePaz}
          defaultMunicipio={patrolModal.defaultMunicipio}
          defaultSector={patrolModal.defaultSector}
          defaultModalidad={patrolModal.defaultModalidad}
          onClose={() => setPatrolModal(null)}
          onSave={handleSavePatrolPoint}
        />
      )}

      {mediaGalleryPatrol && (
        <PatrolMediaGalleryModal
          patrol={
            patrolPoints.find((p) => p.id === mediaGalleryPatrol.id) ?? mediaGalleryPatrol
          }
          canDeleteMedia={
            isCommandAdmin ||
            canEditCatalogs ||
            (canOperateField && mediaGalleryPatrol.ownerId === user.uid)
          }
          onMediaDeleted={(pointId, remainingCount, hasVideo) => {
            void updateDoc(doc(db, 'patrolPoints', pointId), {
              mediaCount: remainingCount,
              hasVideo,
              updatedAt: serverTimestamp(),
            }).catch(() => {
              // Ignore silent metadata sync errors if point was already deleted
            });
          }}
          onClose={() => setMediaGalleryPatrol(null)}
        />
      )}

      {canManageCommissions && supportModalCommission && (
        <SupportAlertModal
          commission={supportModalCommission}
          friendlyForces={effectiveFriendlyForces}
          onClose={() => setSupportModalCommission(null)}
          onConfirm={(activate, motivo) =>
            handleConfirmSupportAlert(supportModalCommission, activate, motivo)
          }
        />
      )}

      {canManageCommissions && finalizeModalCommission && (
        <FinalizeCommissionModal
          commission={finalizeModalCommission}
          defaultCloserName={myOfficerDisplayLabel}
          onClose={() => setFinalizeModalCommission(null)}
          onConfirm={(payload) =>
            handleConfirmFinalizeCommission(finalizeModalCommission, payload)
          }
        />
      )}

      {canManageInfrastructure && gangModal.open && (
        <GangZoneFormModal
          key={gangModal.editing?.id ?? 'new-gang'}
          initial={gangModal.editing}
          defaultCoords={gangModal.defaultCoords ?? null}
          onClose={() =>
            setGangModal({ open: false, editing: null, defaultCoords: null })
          }
          onSave={async (payload, existingId) => {
            await handleSaveGangZone(payload, existingId);
            setLayers((prev) => ({ ...prev, gangZones: true }));
          }}
        />
      )}

      {canManageInfrastructure && friendlyModal.open && (
        <FriendlyForceFormModal
          key={friendlyModal.editing?.id ?? 'new-friendly'}
          initial={friendlyModal.editing}
          defaultCoords={friendlyModal.defaultCoords ?? null}
          onClose={() =>
            setFriendlyModal({ open: false, editing: null, defaultCoords: null })
          }
          onSave={async (payload, existingId) => {
            await handleSaveFriendlyForce(payload, existingId);
            const isFanb = getFriendlyAgencyGroup(payload.organismo) === 'fanb';
            setLayers((prev) => ({
              ...prev,
              ...(isFanb ? { fanbForces: true } : { friendlyForces: true }),
            }));
          }}
        />
      )}

      {canEditCatalogs && cuadranteModal.open && (
        <CuadrantePazFormModal
          key={cuadranteModal.editing?.codigo ?? 'new-cuadrante'}
          existingCuadrante={cuadranteModal.editing}
          defaultCoords={cuadranteModal.defaultCoords ?? null}
          existingCodes={effectiveCuadrantes.map((q) => q.codigo)}
          canDelete={canEditCatalogs && Boolean(cuadranteModal.editing)}
          onClose={() =>
            setCuadranteModal({ open: false, editing: null, defaultCoords: null })
          }
          onSave={handleSaveCuadrante}
          onDelete={handleDeleteCuadrante}
        />
      )}

      {shareCommission && (
        <ShareModal
          title={
            shareCommission.alertaApoyo || shareCommission.estado === 'apoyo_requerido'
              ? `Reporte Alerta SOS — ${shareCommission.codigo}`
              : `Reporte de Comisión — ${shareCommission.codigo}`
          }
          subtitle={`${shareCommission.jefeGrado} ${shareCommission.jefeNombre} · ${shareCommission.sector}`}
          shareText={formatCommissionShareText(shareCommission)}
          commission={shareCommission}
          canEditShareLink={isCommandAdmin}
          onClose={() => setShareCommission(null)}
        />
      )}

      {isCommandAdmin && auditModalOpen && (
        <AuditRegistryModal
          officers={officers}
          auditLogs={auditLogs}
          accessCodes={accessCodes}
          currentUserUid={user.uid}
          currentUserEmail={user.email || ''}
          isCommandAdmin={isCommandAdmin}
          isPrimaryAdmin={isPrimaryAdmin}
          canUseGeminiAi={canUseGeminiAi}
          myProfile={myOfficerProfile}
          initialTab={auditModalInitialTab}
          onUpdateMyProfile={handleSaveOfficerProfile}
          onApproveOfficer={handleApproveOfficer}
          onChangeOfficerPrivilege={handleChangeOfficerPrivilege}
          onExpelOfficer={handleExpelOfficer}
          onRehabilitateOfficer={handleRehabilitateOfficer}
          onCreateAccessCode={handleCreateAccessCode}
          onUpdateAccessCodeMaxUses={handleUpdateAccessCodeMaxUses}
          onToggleAccessCodeActive={handleToggleAccessCodeActive}
          onDeleteAccessCode={handleDeleteAccessCode}
          onClose={() => {
            setAuditModalOpen(false);
            setAuditModalInitialTab(undefined);
          }}
        />
      )}

      {isCommandAdmin && dataAuditModalOpen && (
        <DataAuditModal
          report={dataAuditReport}
          running={dataAuditRunning}
          executedBy={myOfficerDisplayLabel}
          onReRunAudit={handleRunDataAudit}
          onDeleteOrphanLiveLocation={handleDeleteOrphanLiveLocation}
          onCleanAllOrphanLiveLocations={handleCleanAllOrphanLiveLocations}
          onLocateCoords={focusOnCoords}
          onClose={() => setDataAuditModalOpen(false)}
        />
      )}

      {helpModalOpen && (
        <HelpGuideModal
          isCommandAdmin={isCommandAdmin}
          isRestrictedOperator={isStrictOperator}
          generatedBy={myOfficerDisplayLabel}
          userRoleLabel={
            isCommandAdmin
              ? 'Administrador Principal / Mando Superior'
              : canEditCatalogs
                ? 'Supervisor / Sala Situacional'
                : isStrictOperator
                  ? 'Operador OSC (Campo)'
                  : 'Solo Consulta'
          }
          onClose={() => setHelpModalOpen(false)}
          onNavigateTab={(tab) => {
            if (
              isStrictOperator &&
              (tab === 'comando' ||
                tab === 'estadisticas' ||
                tab === 'comisiones' ||
                tab === 'criminalidad')
            ) {
              setHelpModalOpen(false);
              return;
            }
            setActiveTab(tab);
            if (tab === 'mapa') {
              setMobileMapPane('mapa');
            }
            setHelpModalOpen(false);
          }}
        />
      )}

      {publicOrderReportModal && isAccessAuthorized && (
        <PublicOrderReportModal
          incident={publicOrderReportModal.incident}
          initialPhase={publicOrderReportModal.phase}
          onClose={() => setPublicOrderReportModal(null)}
        />
      )}

      {ovsUploadModalOpen && isAccessAuthorized && canEditCatalogs && (
        <OvsUploadModal
          open={ovsUploadModalOpen}
          existingReports={effectiveOvsReports}
          onClose={() => setOvsUploadModalOpen(false)}
          onSaveReport={handleSaveOvsReport}
        />
      )}

      {canViewOperationalOverview && dailyReportOpen && isAccessAuthorized && (
        <DailyCommandReportModal
          commissions={commissions}
          incidents={incidents}
          patrolPoints={patrolPoints}
          verificationLogs={verificationLogs}
          initialDestacamento={selectedDestacamento}
          officerLabel={myOfficerDisplayLabel}
          onClose={() => setDailyReportOpen(false)}
        />
      )}

      {canViewOperationalOverview && sitrepModalOpen && isAccessAuthorized && (
        <SitrepGeneratorModal
          incidents={incidents}
          commissions={commissions}
          zoneUnits={effectiveZoneUnits}
          patrolPoints={patrolPoints}
          verificationLogs={verificationLogs}
          initialDestacamento={selectedDestacamento}
          customOscAgencies={customOscAgencies}
          officerLabel={myOfficerDisplayLabel}
          onClose={() => setSitrepModalOpen(false)}
        />
      )}

      {isAccessAuthorized && (
        <PacCheckpointFormModal
          open={pacModal.open}
          existingPac={pacModal.editing}
          defaultCorredor={pacModal.defaultCorredor}
          suggestedCode={`PAC-VIAL-${String(effectivePacCheckpoints.length + 1).padStart(2, '0')}`}
          onClose={() =>
            setPacModal({ open: false, editing: null, defaultCorredor: 'troncal_003' })
          }
          onSubmit={handleSavePacCheckpoint}
        />
      )}

      {isAccessAuthorized && (
        <PlanCandadoModal
          open={planCandadoModal.open}
          liftingAlert={planCandadoModal.liftingAlert}
          pacCheckpoints={effectivePacCheckpoints}
          zoneUnits={effectiveZoneUnits}
          commissions={canViewOperationalOverview ? commissions : []}
          onClose={() => setPlanCandadoModal({ open: false, liftingAlert: null })}
          onActivate={handleActivatePlanCandado}
          onLift={handleLiftPlanCandado}
        />
      )}

      {canOperateField && osintModal.open && (
        <OsintAlertFormModal
          key={
            osintModal.editing?.id ??
            `new-osint-${osintModal.initialCoords?.lat ?? 'default'}-${osintModal.initialCoords?.lng ?? 'default'}`
          }
          existingAlert={osintModal.editing}
          initialCoords={osintModal.initialCoords ?? null}
          initialDraft={osintModal.draft ?? null}
          defaultReporterName={myOfficerDisplayLabel || user.email || 'Analista OSINT'}
          customOscAgencies={customOscAgencies}
          onRegisterCustomOsc={handleRegisterCustomOsc}
          onRequestPickOnMainMap={(draft) => {
            setOsintModal({
              open: false,
              editing: osintModal.editing,
              initialCoords: osintModal.initialCoords ?? null,
              draft,
            });
            setLayers((prev) => ({ ...prev, osintAlerts: true }));
            setActiveTab('mapa');
            setMobileMapPane('mapa');
            setMapMode('create_osint');
            showNotice('Toca el punto exacto en el mapa para georreferenciar la alerta OSINT.');
          }}
          onClose={() =>
            setOsintModal({
              open: false,
              editing: null,
              initialCoords: null,
              draft: null,
            })
          }
          onSave={handleSaveOsintAlert}
        />
      )}

      {settingsModal.open && isAccessAuthorized && (
        <UserSettingsModal
          initialTab={settingsModal.initialTab}
          email={user.email || ''}
          displayLabel={myOfficerDisplayLabel}
          officerProfile={myOfficerProfile}
          privilege={effectivePrivilege}
          isPrimaryAdmin={isPrimaryAdmin && !isOperatorPreviewActive}
          isCommandAdmin={isCommandAdmin}
          pushPermission={pushPermission}
          pushPrefs={pushPrefs}
          onRequestPushPermission={handleRequestPushPermission}
          onUpdatePushPrefs={handleUpdatePushPrefs}
          onSendTestAlert={handleSendTestPushAlert}
          onEditOfficerProfile={() => setProfileModalOpen(true)}
          onOpenAdminUsers={
            isCommandAdmin ? () => openAuditModal('usuarios') : undefined
          }
          demoSeedTotal={demoSeedSummary.total}
          demoSeedBreakdown={demoSeedBreakdownText}
          onPurgeDemoData={isCommandAdmin ? handlePurgeDemoData : undefined}
          onSignOut={handleSignOut}
          onClose={() =>
            setSettingsModal({ open: false, initialTab: 'notificaciones' })
          }
        />
      )}

      {profileModalOpen && isAccessAuthorized && (
        <OfficerRegistrationModal
          email={user.email || ''}
          initialProfile={myOfficerProfile}
          defaultDisplayName={user.displayName || ''}
          mandatory={false}
          onClose={() => setProfileModalOpen(false)}
          onSave={async (payload) => {
            await handleSaveOfficerProfile(payload);
            setProfileModalOpen(false);
          }}
        />
      )}

      {isAccessAuthorized &&
        officerProfileLoaded &&
        myOfficerProfile &&
        !myOfficerProfile.perfilCompleto && (
          <OfficerRegistrationModal
            email={user.email || ''}
            initialProfile={myOfficerProfile}
            defaultDisplayName={user.displayName || ''}
            mandatory
            onSave={handleSaveOfficerProfile}
          />
        )}
      {directIncidentModalOpen && (
        <DirectIncidentModal
          open={directIncidentModalOpen}
          onClose={() => setDirectIncidentModalOpen(false)}
          onSubmit={handleSaveDirectIncident}
        />
      )}
      {mobileFieldReportOpen && (
        <MobileFieldReportModal
          open={mobileFieldReportOpen}
          userOrganismo={myOfficerProfile?.organismoAsignado || myOfficerProfile?.unit || 'POLIFALCON'}
          userDisplayName={myOfficerDisplayLabel}
          userUid={user.uid}
          onClose={() => setMobileFieldReportOpen(false)}
          onSubmitted={() => {}}
          showNotice={showNotice}
          onSubmitOnline={async (payload) => {
            await handleSaveIncident({
              ...payload,
              estado: 'abierta',
              reportadoPor: myOfficerDisplayLabel,
              commissionId: '',
              cuadrantePaz: payload.cuadrantePaz || '',
              modalidad: 'terrestre',
            });
          }}
        />
      )}
      {preventionModal.open && (
        <PreventionActivityFormModal
          open={preventionModal.open}
          editing={preventionModal.editing}
          initialCoords={preventionModal.initialCoords}
          defaultMunicipio={preventionModal.defaultMunicipio}
          liveGpsCoords={(() => {
            const mine = liveLocations.find((l) => l.uid === user.uid || l.ownerId === user.uid);
            return mine && Number.isFinite(mine.lat) && Number.isFinite(mine.lng)
              ? { lat: mine.lat, lng: mine.lng }
              : null;
          })()}
          cuadrantes={effectiveCuadrantes}
          defaultReporterName={myOfficerDisplayLabel}
          onClose={() =>
            setPreventionModal({
              open: false,
              editing: null,
              initialCoords: null,
              defaultMunicipio: null,
            })
          }
          onSubmit={handleSavePreventionActivity}
        />
      )}
    </div>
  );
}
