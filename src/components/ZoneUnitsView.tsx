import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bike,
  Building2,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  Edit3,
  FileText,
  Filter,
  Gauge,
  Layers,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Radio,
  Search,
  Shield,
  ShieldAlert,
  Skull,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DESTACAMENTO_META,
  OPERATIONAL_DESTACAMENTOS,
  ZONE_UNIT_LEVEL_LABELS,
  ZONE_UNIT_STATUS_LABELS,
  getDestacamentoMeta,
  type Commission,
  type DestacamentoId,
  type FleetReadinessStatus,
  type FleetVehicle,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type OscCategoryId,
  type ZoneUnit,
  type ZoneUnitLevel,
  type ZoneUnitStatus,
} from '../types/operations';
import {
  BUILT_IN_OSC_AGENCIES,
  OSC_CATEGORIES,
  OSC_CATEGORY_MAP,
  formatOscDisplayBadge,
  getOscAgencyMeta,
  isBuiltInOscAgency,
  resolveZoneUnitOsc,
  type OscAgencyMeta,
} from '../data/oscCatalog';
import { formatCoords, sanitizePhoneForTel } from '../lib/geo';
import { FleetReadinessView } from './FleetReadinessView';
import type { FleetVehicleFormPayload } from './FleetVehicleFormModal';
import { HydroMeteoRiskPanel } from './HydroMeteoRiskPanel';
import type { HydroMeteoNodeReading } from '../lib/hydroMeteo';
import { IntelligenceView } from './IntelligenceView';
import { useAuth } from '../contexts/AuthContext';
import {
  canDeleteScopedRecord,
  canEditScopedRecord,
  formatTraceabilityLine,
} from '../lib/rbac';

interface ZoneUnitsViewProps {
  zoneUnits: ZoneUnit[];
  commissions: Commission[];
  incidents: Incident[];
  currentUserUid: string;
  canOperate: boolean;
  canModerate: boolean;
  isCommandAdmin: boolean;
  isRestrictedOperator?: boolean;
  selectedDestacamento: DestacamentoId | 'ALL';
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onRemoveCustomOsc?: (name: string) => void;
  onSelectDestacamento: (dest: DestacamentoId | 'ALL') => void;
  onLocateUnitOnMap: (unit: ZoneUnit) => void;
  onRelocateUnitOnMap?: (unit: ZoneUnit) => void;
  onDeployCommissionFromUnit: (unit: ZoneUnit) => void;
  onAddZoneUnit: (preset?: {
    destacamento?: DestacamentoId;
    nivel?: ZoneUnitLevel;
    compania?: string;
    organismo?: string;
    adiDetalle?: string;
  }) => void;
  onEditZoneUnit: (unit: ZoneUnit) => void;
  onChangeUnitStatus: (unit: ZoneUnit, nextStatus: ZoneUnitStatus) => void;
  onDeleteZoneUnit: (unit: ZoneUnit) => void;
  onOpenSitrep?: () => void;
  fleetVehicles?: FleetVehicle[];
  canOperateFleet?: boolean;
  canDeleteFleet?: boolean;
  onSaveFleetVehicle?: (
    payload: FleetVehicleFormPayload,
    editing?: FleetVehicle | null
  ) => Promise<void>;
  onQuickFleetStatus?: (
    vehicle: FleetVehicle,
    nextStatus: FleetReadinessStatus,
    observacionFalla?: string
  ) => Promise<void>;
  onDeleteFleetVehicle?: (vehicle: FleetVehicle) => Promise<void>;
  friendlyForces?: FriendlyForce[];
  hydroMeteoNodes?: HydroMeteoNodeReading[];
  hydroMeteoLoading?: boolean;
  hydroMeteoError?: string | null;
  hydroMeteoUpdatedAtMs?: number | null;
  hydroMeteoFromCache?: boolean;
  onRefreshHydroMeteo?: () => void;
  onFocusHydroNodeOnMap?: (reading: HydroMeteoNodeReading) => void;
  onDeployHydroPreventive?: (reading: HydroMeteoNodeReading) => void;
  gangZones?: GangZone[];
  onAddGangZone?: () => void;
  onEditGangZone?: (zone: GangZone) => void;
  onToggleGangActive?: (zone: GangZone) => Promise<void>;
  onDeleteGangZone?: (zone: GangZone) => void;
  onAddFriendlyForce?: () => void;
  onEditFriendlyForce?: (force: FriendlyForce) => void;
  onToggleForceAvailable?: (force: FriendlyForce) => Promise<void>;
  onDeleteFriendlyForce?: (force: FriendlyForce) => void;
  onLocateCoords?: (lat: number, lng: number, zoom?: number) => void;
  initialSubTab?: 'despliegue' | 'gedo' | 'civico_salud' | 'apresto';
}

const STATUS_STYLE: Record<ZoneUnitStatus, string> = {
  operativo: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/45',
  reforzado: 'bg-sky-950/90 text-sky-300 border-sky-500/45',
  alerta: 'bg-amber-950/90 text-amber-200 border-amber-500/55',
  inactivo: 'bg-slate-800/90 text-slate-400 border-slate-600/55',
};

const LEVEL_SORT_ORDER: Record<ZoneUnitLevel, number> = {
  comando_zona: 0,
  destacamento: 1,
  compania: 2,
  puesto_pac: 3,
};

export type OscModuleSubTab = 'despliegue' | 'gedo' | 'civico_salud' | 'apresto';

export const ZoneUnitsView: React.FC<ZoneUnitsViewProps> = ({
  zoneUnits,
  commissions,
  incidents,
  currentUserUid,
  canOperate,
  canModerate,
  isCommandAdmin,
  isRestrictedOperator = false,
  selectedDestacamento,
  customOscAgencies = [],
  onRegisterCustomOsc,
  onRemoveCustomOsc,
  onSelectDestacamento,
  onLocateUnitOnMap,
  onRelocateUnitOnMap,
  onDeployCommissionFromUnit,
  onAddZoneUnit,
  onEditZoneUnit,
  onChangeUnitStatus,
  onDeleteZoneUnit,
  onOpenSitrep,
  fleetVehicles = [],
  canOperateFleet = false,
  canDeleteFleet = false,
  onSaveFleetVehicle,
  onQuickFleetStatus,
  onDeleteFleetVehicle,
  friendlyForces = [],
  hydroMeteoNodes = [],
  hydroMeteoLoading = false,
  hydroMeteoError = null,
  hydroMeteoUpdatedAtMs = null,
  hydroMeteoFromCache = false,
  onRefreshHydroMeteo,
  onFocusHydroNodeOnMap,
  onDeployHydroPreventive,
  gangZones = [],
  onAddGangZone,
  onEditGangZone,
  onToggleGangActive,
  onDeleteGangZone,
  onAddFriendlyForce,
  onEditFriendlyForce,
  onToggleForceAvailable,
  onDeleteFriendlyForce,
  onLocateCoords,
  initialSubTab = 'despliegue',
}) => {
  const { activeSession, permissions } = useAuth();
  const [oscSubTab, setOscSubTab] = useState<OscModuleSubTab>(initialSubTab);
  const [selectedCategory, setSelectedCategory] = useState<OscCategoryId | 'ALL'>('ALL');
  const [selectedAgency, setSelectedAgency] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<ZoneUnitLevel | 'ALL'>('ALL');
  const [groupMode, setGroupMode] = useState<'organismo' | 'eje'>('organismo');
  const [showCustomOscForm, setShowCustomOscForm] = useState(false);
  const [newCustomOscName, setNewCustomOscName] = useState('');

  const fleetReadinessPct = useMemo(() => {
    if (fleetVehicles.length === 0) return 0;
    const ops = fleetVehicles.filter((v) => v.estatus === 'operativa').length;
    return Math.round((ops / fleetVehicles.length) * 100);
  }, [fleetVehicles]);

  // Enrich every unit with resolved OSC metadata (backward compatible with legacy Polifalcón units)
  const enrichedUnits = useMemo(
    () =>
      zoneUnits.map((unit) => ({
        unit,
        osc: resolveZoneUnitOsc(unit),
      })),
    [zoneUnits]
  );

  // Dynamic list of all custom "Otros OSC" agencies (from localStorage + saved units)
  const allCustomAgencies = useMemo(() => {
    const set = new Set<string>();
    for (const name of customOscAgencies) {
      const clean = name.trim();
      if (clean.length >= 2 && !isBuiltInOscAgency(clean)) set.add(clean);
    }
    for (const { osc } of enrichedUnits) {
      if (osc.isCustom) set.add(osc.id);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [customOscAgencies, enrichedUnits]);

  // Agencies visible in the filter strip based on active category
  const visibleAgenciesForStrip = useMemo<OscAgencyMeta[]>(() => {
    const customMetas = allCustomAgencies.map((name) => getOscAgencyMeta(name, 'otros_osc'));
    if (selectedCategory === 'ALL') {
      return [...BUILT_IN_OSC_AGENCIES, ...customMetas];
    }
    if (selectedCategory === 'otros_osc') {
      return customMetas;
    }
    return BUILT_IN_OSC_AGENCIES.filter((a) => a.category === selectedCategory);
  }, [selectedCategory, allCustomAgencies]);

  // Unit count per agency (for badges on filter buttons)
  const unitCountByAgency = useMemo(() => {
    const map = new Map<string, number>();
    for (const { osc } of enrichedUnits) {
      map.set(osc.id, (map.get(osc.id) ?? 0) + 1);
    }
    return map;
  }, [enrichedUnits]);

  const unitCountByCategory = useMemo(() => {
    const map: Record<OscCategoryId, number> = {
      militar_defensa: 0,
      policial_investigacion: 0,
      gestion_riesgo: 0,
      otros_osc: 0,
    };
    for (const { osc } of enrichedUnits) {
      map[osc.category] = (map[osc.category] ?? 0) + 1;
    }
    return map;
  }, [enrichedUnits]);

  // Filtered units based on Category + Individual OSC + ADI + Eje Territorial + Level + Search
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedUnits
      .filter(({ unit, osc }) => {
        if (selectedCategory !== 'ALL' && osc.category !== selectedCategory) {
          return false;
        }
        if (selectedAgency !== 'ALL' && osc.id !== selectedAgency) {
          return false;
        }
        if (selectedDestacamento !== 'ALL' && unit.destacamento !== selectedDestacamento) {
          return false;
        }
        if (levelFilter !== 'ALL' && unit.nivel !== levelFilter) {
          return false;
        }
        if (!q) return true;
        return (
          unit.codigo.toLowerCase().includes(q) ||
          unit.nombre.toLowerCase().includes(q) ||
          unit.compania.toLowerCase().includes(q) ||
          unit.municipio.toLowerCase().includes(q) ||
          unit.sector.toLowerCase().includes(q) ||
          unit.comandante.toLowerCase().includes(q) ||
          osc.shortLabel.toLowerCase().includes(q) ||
          osc.fullName.toLowerCase().includes(q) ||
          (unit.adiDetalle || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const lvlDiff = LEVEL_SORT_ORDER[a.unit.nivel] - LEVEL_SORT_ORDER[b.unit.nivel];
        if (lvlDiff !== 0) return lvlDiff;
        return a.unit.codigo.localeCompare(b.unit.codigo);
      });
  }, [
    enrichedUnits,
    selectedCategory,
    selectedAgency,
    selectedDestacamento,
    levelFilter,
    search,
  ]);

  // Active commissions matching current OSC/Eje filter
  const matchingActiveCommissions = useMemo(() => {
    return commissions.filter((c) => {
      if (c.estado === 'finalizada') return false;
      if (selectedDestacamento !== 'ALL' && c.destacamento !== selectedDestacamento) {
        return false;
      }
      const cOsc = getOscAgencyMeta(c.organismo || 'POLIFALCON');
      if (selectedCategory !== 'ALL' && cOsc.category !== selectedCategory) return false;
      if (selectedAgency !== 'ALL' && cOsc.id !== selectedAgency) return false;
      return true;
    });
  }, [commissions, selectedDestacamento, selectedCategory, selectedAgency]);

  // Incidents matching current OSC/Eje filter
  const matchingOpenIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (inc.estado === 'cerrada') return false;
      if (selectedDestacamento !== 'ALL' && inc.destacamento !== selectedDestacamento) {
        return false;
      }
      if (inc.organismo) {
        const incOsc = getOscAgencyMeta(inc.organismo);
        if (selectedCategory !== 'ALL' && incOsc.category !== selectedCategory) return false;
        if (selectedAgency !== 'ALL' && incOsc.id !== selectedAgency) return false;
      } else if (selectedAgency !== 'ALL' && selectedAgency !== 'POLIFALCON') {
        return false;
      }
      return true;
    });
  }, [incidents, selectedDestacamento, selectedCategory, selectedAgency]);

  // Consolidated KPIs (strictly responsive to active OSC / Category / Eje filter)
  const kpis = useMemo(() => {
    let efectivos = 0;
    let patrullas = 0;
    let motos = 0;
    let procedimientos = 0;
    let operativas = 0;

    for (const { unit } of filteredEntries) {
      efectivos += unit.efectivosGuardia || 0;
      patrullas += unit.patrullasActivas ?? (unit.nivel === 'puesto_pac' ? 1 : 2);
      motos += unit.motosActivas ?? (unit.nivel === 'puesto_pac' ? 2 : 4);
      procedimientos += unit.procedimientosRealizados ?? 0;
      if (unit.estadoOperativo !== 'inactivo') operativas += 1;
    }

    const commissionEfectivos = matchingActiveCommissions.reduce(
      (sum, c) => sum + 1 + (c.efectivos?.length || 0),
      0
    );

    return {
      efectivos: efectivos + commissionEfectivos,
      efectivosUnidades: efectivos,
      efectivosComisiones: commissionEfectivos,
      patrullas: patrullas + matchingActiveCommissions.length,
      motos,
      procedimientos,
      unidadesTotales: filteredEntries.length,
      unidadesOperativas: operativas,
      comisionesActivas: matchingActiveCommissions.length,
      novedadesAbiertas: matchingOpenIncidents.length,
    };
  }, [filteredEntries, matchingActiveCommissions, matchingOpenIncidents]);

  // Per-Organism Breakdown for the interactive comparison strip
  const organismBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        osc: OscAgencyMeta;
        unidades: number;
        efectivos: number;
        patrullas: number;
        motos: number;
        procedimientos: number;
      }
    >();

    for (const { unit, osc } of filteredEntries) {
      const prev = map.get(osc.id) ?? {
        osc,
        unidades: 0,
        efectivos: 0,
        patrullas: 0,
        motos: 0,
        procedimientos: 0,
      };
      prev.unidades += 1;
      prev.efectivos += unit.efectivosGuardia || 0;
      prev.patrullas += unit.patrullasActivas ?? (unit.nivel === 'puesto_pac' ? 1 : 2);
      prev.motos += unit.motosActivas ?? (unit.nivel === 'puesto_pac' ? 2 : 4);
      prev.procedimientos += unit.procedimientosRealizados ?? 0;
      map.set(osc.id, prev);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.osc.isRector) return -1;
      if (b.osc.isRector) return 1;
      if (a.osc.isPrimaryPolice) return -1;
      if (b.osc.isPrimaryPolice) return 1;
      return b.efectivos - a.efectivos;
    });
  }, [filteredEntries]);

  const maxBreakdownEfectivos = useMemo(
    () => Math.max(1, ...organismBreakdown.map((b) => b.efectivos)),
    [organismBreakdown]
  );

  // Group cards either by Organismo (OSC) or by Eje Territorial
  const groupedSections = useMemo(() => {
    if (groupMode === 'organismo') {
      const byAgency = new Map<string, { osc: OscAgencyMeta; items: ZoneUnit[] }>();
      for (const { unit, osc } of filteredEntries) {
        const entry = byAgency.get(osc.id) ?? { osc, items: [] };
        entry.items.push(unit);
        byAgency.set(osc.id, entry);
      }
      return Array.from(byAgency.values()).sort((a, b) => {
        if (a.osc.isRector) return -1;
        if (b.osc.isRector) return 1;
        if (a.osc.isPrimaryPolice) return -1;
        if (b.osc.isPrimaryPolice) return 1;
        return b.items.length - a.items.length;
      });
    }

    const ejeOrder: DestacamentoId[] = ['SSC-FALCON', ...OPERATIONAL_DESTACAMENTOS];
    const byEje = new Map<DestacamentoId, ZoneUnit[]>();
    for (const { unit } of filteredEntries) {
      const list = byEje.get(unit.destacamento) ?? [];
      list.push(unit);
      byEje.set(unit.destacamento, list);
    }
    return ejeOrder
      .filter((destId) => (byEje.get(destId)?.length ?? 0) > 0)
      .map((destId) => ({
        destId,
        meta: getDestacamentoMeta(destId),
        items: byEje.get(destId)!,
      }));
  }, [filteredEntries, groupMode]);

  const activeScopeLabel = useMemo(() => {
    if (selectedAgency !== 'ALL') {
      const meta = getOscAgencyMeta(selectedAgency);
      return meta.fullName;
    }
    if (selectedCategory !== 'ALL') {
      return OSC_CATEGORY_MAP[selectedCategory].label;
    }
    return 'Consolidado Estadal — Todos los Órganos de Seguridad Ciudadana (OSC)';
  }, [selectedAgency, selectedCategory]);

  const canModifyUnit = (u: ZoneUnit) => {
    if (!canOperate || !activeSession) return false;
    if (u.nivel === 'comando_zona') return isCommandAdmin;
    if (isCommandAdmin) return true;
    return canEditScopedRecord(activeSession, u, {
      allowSystemRefForAdminOrMilitary: true,
    });
  };

  const canDeleteUnit = (u: ZoneUnit) =>
    Boolean(
      !isRestrictedOperator &&
      activeSession &&
      !u.id.startsWith('cz23_ref_') &&
      !u.id.startsWith('ssc_falcon_ref_') &&
      u.nivel !== 'comando_zona' &&
      (isCommandAdmin || canDeleteScopedRecord(activeSession!, u))
    );

  const handleSelectCategory = (cat: OscCategoryId | 'ALL') => {
    setSelectedCategory(cat);
    setSelectedAgency('ALL');
  };

  const handleSelectAgency = (agencyId: string) => {
    if (selectedAgency === agencyId) {
      setSelectedAgency('ALL');
    } else {
      setSelectedAgency(agencyId);
      const meta = getOscAgencyMeta(agencyId);
      if (selectedCategory !== 'ALL' && selectedCategory !== meta.category) {
        setSelectedCategory(meta.category);
      }
    }
  };

  const handleCreateCustomOsc = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCustomOscName.trim().slice(0, 60);
    if (clean.length < 2) return;
    onRegisterCustomOsc?.(clean);
    setNewCustomOscName('');
    setShowCustomOscForm(false);
    setSelectedCategory('otros_osc');
    setSelectedAgency(clean);
  };

  const renderUnitCard = (unit: ZoneUnit) => {
    const osc = resolveZoneUnitOsc(unit);
    const destMeta = getDestacamentoMeta(unit.destacamento);
    const editable = canModifyUnit(unit);
    const deletable = canDeleteUnit(unit);
    const isRefSeed =
      unit.id.startsWith('cz23_ref_') || unit.id.startsWith('ssc_falcon_ref_');
    const patrullas = unit.patrullasActivas ?? (unit.nivel === 'puesto_pac' ? 1 : 2);
    const motos = unit.motosActivas ?? (unit.nivel === 'puesto_pac' ? 2 : 4);
    const procedimientos = unit.procedimientosRealizados ?? 0;

    return (
      <div
        key={unit.id}
        className={`rounded-lg bg-[#0D141F] border ${osc.borderClass} p-3.5 flex flex-col justify-between gap-2.5 shadow-sm hover:border-slate-500/80 transition-colors`}
      >
        <div className="space-y-2">
          {/* Top badges row: Distinctive OSC Badge + ADI + Eje + Status */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${osc.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${osc.dotClass}`} />
                {formatOscDisplayBadge(osc.id, unit.adiDetalle)}
                {osc.isPrimaryPolice && (
                  <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300 shrink-0" />
                )}
              </span>
              <span className="font-mono-tabular text-[10px] font-bold text-slate-300 bg-slate-900/90 border border-slate-700/80 px-1.5 py-0.5 rounded">
                {unit.codigo}
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${destMeta.badgeClass}`}
              >
                {destMeta.shortLabel}
              </span>
            </div>

            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 ${
                STATUS_STYLE[unit.estadoOperativo]
              }`}
            >
              {ZONE_UNIT_STATUS_LABELS[unit.estadoOperativo]}
            </span>
          </div>

          {/* Unit Name & Level */}
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-sm font-bold text-white leading-snug">{unit.nombre}</h4>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {ZONE_UNIT_LEVEL_LABELS[unit.nivel]}
              {unit.compania ? ` · ${unit.compania}` : ''}
            </p>
          </div>

          {/* Per-Unit Operational Metrics Strip */}
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            <div className="rounded bg-[#090F17] border border-slate-800/90 px-2 py-1.5 text-center">
              <div className="text-[9px] uppercase text-slate-400">Efectivos</div>
              <div className="font-mono-tabular text-xs font-bold text-emerald-300">
                {unit.efectivosGuardia}
              </div>
            </div>
            <div className="rounded bg-[#090F17] border border-slate-800/90 px-2 py-1.5 text-center">
              <div className="text-[9px] uppercase text-slate-400">Patrullas</div>
              <div className="font-mono-tabular text-xs font-bold text-sky-300">
                {patrullas}
              </div>
            </div>
            <div className="rounded bg-[#090F17] border border-slate-800/90 px-2 py-1.5 text-center">
              <div className="text-[9px] uppercase text-slate-400">Motos</div>
              <div className="font-mono-tabular text-xs font-bold text-amber-300">
                {motos}
              </div>
            </div>
            <div className="rounded bg-[#090F17] border border-slate-800/90 px-2 py-1.5 text-center">
              <div className="text-[9px] uppercase text-slate-400">Proced.</div>
              <div className="font-mono-tabular text-xs font-bold text-violet-300">
                {procedimientos}
              </div>
            </div>
          </div>

          {/* Location, Commander & Radio */}
          <div className="text-[11px] text-slate-300 space-y-0.5 pt-1">
            <div className="flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-200">{unit.municipio}</strong> — {unit.sector}
              </span>
            </div>
            {unit.comandante && (
              <div className="text-slate-400 truncate">
                Jefe / Comandante: <span className="text-slate-200">{unit.comandante}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
              {unit.frecuenciaRadio && (
                <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-300">
                  <Radio className="w-3 h-3 text-emerald-400" />
                  {unit.frecuenciaRadio}
                </span>
              )}
              <span className="font-mono-tabular">{formatCoords(unit.lat, unit.lng)}</span>
            </div>
          </div>

          {unit.notas && (
            <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2 border-t border-slate-800/80 pt-1.5">
              {unit.notas}
            </p>
          )}
          <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
            {formatTraceabilityLine({
              ...unit,
              organismoOrigen: unit.organismoOrigen || osc.id,
              creadoPor: unit.creadoPor || unit.comandante,
            })}
          </div>
        </div>

        {/* Action Bar */}
        <div className="pt-2 border-t border-slate-800/90 flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {unit.telefono && (
              <a
                href={`tel:${sanitizePhoneForTel(unit.telefono)}`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700/90 hover:bg-emerald-600 text-white text-[11px] font-semibold no-underline"
              >
                <Phone className="w-3 h-3" />
                Llamar
              </a>
            )}
            <button
              type="button"
              onClick={() => onLocateUnitOnMap(unit)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#182436] hover:bg-[#22334C] text-slate-200 text-[11px] font-semibold cursor-pointer"
            >
              <MapPin className="w-3 h-3 text-sky-400" />
              Mapa
            </button>
            {canOperate && permissions.canManageCommissions && (
              <button
                type="button"
                onClick={() => onDeployCommissionFromUnit(unit)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-900/70 hover:bg-sky-800 border border-sky-500/40 text-sky-100 text-[11px] font-semibold cursor-pointer"
                title="Desplegar comisión asignada a este organismo OSC"
              >
                <Navigation className="w-3 h-3" />
                Desplegar
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {editable && !isRefSeed && (
              <select
                aria-label={`Estado operativo de ${unit.codigo}`}
                value={unit.estadoOperativo}
                onChange={(e) =>
                  onChangeUnitStatus(unit, e.target.value as ZoneUnitStatus)
                }
                className="bg-[#090F17] border border-slate-700 rounded px-1.5 py-1 text-[10px] text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="operativo">Operativo</option>
                <option value="reforzado">Reforzado</option>
                <option value="alerta">En Alerta</option>
                <option value="inactivo">Inactivo</option>
              </select>
            )}
            {editable && onRelocateUnitOnMap && (
              <button
                type="button"
                onClick={() => onRelocateUnitOnMap(unit)}
                className="p-1.5 rounded bg-[#182436] hover:bg-indigo-900/70 text-indigo-300 cursor-pointer"
                title="Reubicar en mapa"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
            )}
            {editable && (
              <button
                type="button"
                onClick={() => onEditZoneUnit(unit)}
                className="p-1.5 rounded bg-[#182436] hover:bg-amber-900/60 text-amber-300 cursor-pointer"
                title="Editar unidad OSC"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
            {deletable && (
              <button
                type="button"
                onClick={() => onDeleteZoneUnit(unit)}
                className="p-1.5 rounded bg-[#182436] hover:bg-red-900/70 text-red-400 cursor-pointer"
                title="Eliminar unidad OSC"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-5 md:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* 1. Institutional Header — Secretaría de Seguridad Ciudadana (Ente Rector) + Articulación ZODI / ADI */}
      <div className="rounded-xl bg-gradient-to-r from-[#0F2347] via-[#111C2D] to-[#13251B] border border-sky-500/35 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <img
              src="/assets/escudo-ssc-falcon.png"
              alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0 drop-shadow-md"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0F295C] border border-amber-400/70 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  <Shield className="w-3 h-3 text-amber-300" />
                  Ente Rector · Secretaría de Seguridad Ciudadana del Estado Falcón
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2F4423] border border-lime-500/60 text-[10px] font-bold uppercase tracking-wider text-lime-200">
                  Fusión Popular-Militar-Policial · ZODI-12 Falcón &amp; FANB
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                Fuerza OSC &amp; Amenazas GEDO — Estado Falcón
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
                Centro de comando, control y despliegue integral coordinado por la Secretaría de Seguridad Ciudadana: articulación con{' '}
                <strong className="text-lime-200">ZODI Nro. 12, GNB y CONAS</strong>, brazo policial principal{' '}
                <strong className="text-sky-200">Polifalcón</strong>, cuerpos de seguridad e investigación (
                <strong className="text-slate-100">PNB, Polimiranda, Policarirubana, CICPC, GOES, SIPEF</strong>), Gestión de Riesgo (
                <strong className="text-orange-200">Bomberos y Protección Civil</strong>) y monitoreo georreferenciado de bandas delictivas (GEDO).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {onOpenSitrep && (
              <button
                type="button"
                onClick={onOpenSitrep}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F295C] hover:bg-[#173A7D] border border-sky-400/70 text-sky-50 text-xs font-bold shadow-md cursor-pointer transition-colors"
                title="Abrir Generador de Parte Situacional Automatizado (SITREP)"
              >
                <FileText className="w-3.5 h-3.5 text-amber-300" />
                Generar Parte Situacional (24h)
              </button>
            )}
            {canOperate && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCustomOscForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-950/80 hover:bg-violet-900 border border-violet-500/60 text-violet-100 text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Gestionar Otros OSC
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAddZoneUnit({
                      destacamento:
                        selectedDestacamento === 'ALL'
                          ? 'REG-CENTRAL'
                          : selectedDestacamento,
                      nivel: 'compania',
                      organismo:
                        selectedAgency !== 'ALL' ? selectedAgency : 'POLIFALCON',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Unidad / Despliegue OSC
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dynamic "Otros OSC" Manager Drawer */}
        {showCustomOscForm && (
          <div className="mt-4 pt-3.5 border-t border-slate-700/70 bg-[#0B121D]/90 rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-violet-200 uppercase tracking-wide">
                  Gestión Dinámica de &ldquo;Otros OSC&rdquo; / Entes Articulados
                </h3>
                <p className="text-[11px] text-slate-400">
                  Agrega organismos adicionales (ej. INTT, Guardacostas, Milicia Bolivariana, SEBIN, DGCIM, Policías Municipales) para filtrarlos y asignarlos en formularios.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomOscForm(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="Cerrar panel Otros OSC"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomOsc} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                minLength={2}
                maxLength={60}
                value={newCustomOscName}
                onChange={(e) => setNewCustomOscName(e.target.value)}
                placeholder="Ej. Guardacostas Paraguaná, INTT Falcón, SEBIN Coro, Policía Municipal Silva..."
                className="flex-1 bg-[#090F17] border border-violet-600/60 rounded-md px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
              <button
                type="submit"
                disabled={newCustomOscName.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar Organismo
              </button>
            </form>

            {allCustomAgencies.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-400">Registrados:</span>
                {allCustomAgencies.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-violet-950/90 border border-violet-500/50 text-xs text-violet-100"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('otros_osc');
                        setSelectedAgency(name);
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {name}
                    </button>
                    {onRemoveCustomOsc && (unitCountByAgency.get(name) ?? 0) === 0 && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomOsc(name)}
                        className="text-violet-300 hover:text-red-300 cursor-pointer"
                        title="Quitar de la lista"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        {/* Sub-module Switcher: Despliegue OSC vs GEDO vs Sedes Cívicas vs Apresto Flota */}
        <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center bg-[#0B1117] border border-slate-800 rounded-lg p-1 gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setOscSubTab('despliegue')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                oscSubTab === 'despliegue'
                  ? 'bg-[#103D88] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Despliegue Policial OSC ({zoneUnits.length})
            </button>
            <button
              type="button"
              onClick={() => setOscSubTab('gedo')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                oscSubTab === 'gedo'
                  ? 'bg-red-900/90 text-white shadow-sm border border-red-500/50'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Skull className="w-3.5 h-3.5 text-red-400" />
              Amenazas GEDO ({gangZones.length})
            </button>
            <button
              type="button"
              onClick={() => setOscSubTab('civico_salud')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                oscSubTab === 'civico_salud'
                  ? 'bg-sky-800 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-sky-400" />
              Sedes Cívicas y Salud ({friendlyForces.length})
            </button>
            <button
              type="button"
              onClick={() => setOscSubTab('apresto')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                oscSubTab === 'apresto'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              Apresto Flota
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded font-mono-tabular text-[10px] ${
                  oscSubTab === 'apresto'
                    ? 'bg-black/30 text-emerald-100'
                    : fleetReadinessPct >= 75
                      ? 'bg-emerald-950 text-emerald-300'
                      : fleetReadinessPct >= 50
                        ? 'bg-amber-950 text-amber-300'
                        : 'bg-red-950 text-red-300'
                }`}
              >
                {fleetReadinessPct}%
              </span>
            </button>
          </div>
          <span className="text-[11px] text-slate-400">
            {oscSubTab === 'apresto'
              ? 'Parque Automotor, Semáforo de Flota y Disponibilidad'
              : oscSubTab === 'gedo'
                ? 'Monitoreo de Bandas Criminales, Radios de Acción y Nivel de Amenaza'
                : oscSubTab === 'civico_salud'
                  ? 'Hospitales de Referencia, CDIs, Puertos, Base Naval y Alcaldías'
                  : 'Unidades Orgánicas, Efectivos Desplegados y Cuadrantes Articulados'}
          </span>
        </div>
      </div>

      {oscSubTab === 'apresto' ? (
        <FleetReadinessView
          fleetVehicles={fleetVehicles}
          currentUserUid={currentUserUid}
          canOperate={canOperateFleet}
          canDelete={canDeleteFleet}
          isCommandAdmin={isCommandAdmin}
          selectedDestacamento={selectedDestacamento}
          customOscAgencies={allCustomAgencies}
          onRegisterCustomOsc={onRegisterCustomOsc}
          onSaveFleetVehicle={onSaveFleetVehicle ?? (async () => {})}
          onQuickUpdateStatus={onQuickFleetStatus ?? (async () => {})}
          onDeleteFleetVehicle={onDeleteFleetVehicle ?? (async () => {})}
        />
      ) : oscSubTab === 'gedo' ? (
        <IntelligenceView
          gangZones={gangZones}
          friendlyForces={friendlyForces}
          currentUserUid={currentUserUid}
          canAdd={canOperate}
          canEditAll={canModerate}
          canDeleteOwn={canModerate}
          canDeleteAll={isCommandAdmin}
          onAddGangZone={onAddGangZone ?? (() => {})}
          onEditGangZone={onEditGangZone ?? (() => {})}
          onAddFriendlyForce={onAddFriendlyForce ?? (() => {})}
          onEditFriendlyForce={onEditFriendlyForce ?? (() => {})}
          onToggleGangActive={onToggleGangActive ?? (async () => {})}
          onToggleForceAvailable={onToggleForceAvailable ?? (async () => {})}
          onDeleteGangZone={onDeleteGangZone ?? (() => {})}
          onDeleteFriendlyForce={onDeleteFriendlyForce ?? (() => {})}
          onLocateCoords={onLocateCoords ?? ((lat, lng) => onLocateUnitOnMap({ lat, lng } as any))}
          viewMode="gangs_only"
        />
      ) : oscSubTab === 'civico_salud' ? (
        <IntelligenceView
          gangZones={gangZones}
          friendlyForces={friendlyForces}
          currentUserUid={currentUserUid}
          canAdd={canOperate}
          canEditAll={canModerate}
          canDeleteOwn={canModerate}
          canDeleteAll={isCommandAdmin}
          onAddGangZone={onAddGangZone ?? (() => {})}
          onEditGangZone={onEditGangZone ?? (() => {})}
          onAddFriendlyForce={onAddFriendlyForce ?? (() => {})}
          onEditFriendlyForce={onEditFriendlyForce ?? (() => {})}
          onToggleGangActive={onToggleGangActive ?? (async () => {})}
          onToggleForceAvailable={onToggleForceAvailable ?? (async () => {})}
          onDeleteGangZone={onDeleteGangZone ?? (() => {})}
          onDeleteFriendlyForce={onDeleteFriendlyForce ?? (() => {})}
          onLocateCoords={onLocateCoords ?? ((lat, lng) => onLocateUnitOnMap({ lat, lng } as any))}
          viewMode="forces_only"
        />
      ) : (
        <>
      {/* 2. Multi-Agency Category Tabs & Individual Organism Filter */}
      <div className="rounded-xl bg-[#101824] border border-slate-800/90 p-3.5 sm:p-4 space-y-3.5">
        {/* Category Selector Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleSelectCategory('ALL')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#0F295C] border-sky-400 text-white shadow-sm'
                : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-sky-300" />
            Consolidado Todos los OSC
            <span className="ml-1 font-mono-tabular text-[11px] px-1.5 py-0.5 rounded bg-black/30">
              {zoneUnits.length}
            </span>
          </button>

          {OSC_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = unitCountByCategory[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? `${cat.activeTabClass} shadow-sm`
                    : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                <span className="hidden sm:inline">{cat.label}</span>
                <span className="sm:hidden">{cat.shortLabel}</span>
                <span className="ml-1 font-mono-tabular text-[11px] px-1.5 py-0.5 rounded bg-black/30">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Individual Organism Selector Bar */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              Filtrar por Organismo / Ente Articulado:
            </span>
            {(selectedCategory !== 'ALL' ||
              selectedAgency !== 'ALL' ||
              selectedDestacamento !== 'ALL' ||
              levelFilter !== 'ALL' ||
              search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedAgency('ALL');
                  onSelectDestacamento('ALL');
                  setLevelFilter('ALL');
                  setSearch('');
                }}
                className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setSelectedAgency('ALL');
              }}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                selectedAgency === 'ALL'
                  ? 'bg-slate-200 text-slate-950 border-white'
                  : 'bg-[#0B1117] text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              Todos
            </button>

            {visibleAgenciesForStrip.map((agency) => {
              const active = selectedAgency === agency.id;
              const count = unitCountByAgency.get(agency.id) ?? 0;
              return (
                <button
                  key={agency.id}
                  type="button"
                  onClick={() => handleSelectAgency(agency.id)}
                  title={agency.fullName}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? `${agency.badgeClass} ring-2 ring-white/70 scale-[1.02]`
                      : 'bg-[#0B1117] text-slate-200 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${agency.dotClass}`} />
                  <span>{agency.shortLabel}</span>
                  {agency.isPrimaryPolice && (
                    <span className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-sky-500/25 text-sky-200 border border-sky-400/40">
                      Principal
                    </span>
                  )}
                  <span className="font-mono-tabular text-[10px] opacity-80">({count})</span>
                </button>
              );
            })}

            {selectedCategory === 'otros_osc' && visibleAgenciesForStrip.length === 0 && (
              <span className="text-xs text-slate-400 italic">
                Aún no hay organismos en &ldquo;Otros OSC&rdquo;. Pulsa &ldquo;Gestionar Otros OSC&rdquo; para añadir uno dinámicamente.
              </span>
            )}
          </div>
        </div>

        {/* Territorial Axis + Search + Group Mode Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800/80">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por organismo, código, municipio, sector o comandante..."
              className="w-full bg-[#0B1117] border border-slate-700/80 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filtrar por eje territorial"
              value={selectedDestacamento}
              onChange={(e) =>
                onSelectDestacamento(e.target.value as DestacamentoId | 'ALL')
              }
              className="w-full bg-[#0B1117] border border-slate-700/80 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todos los Ejes Territoriales</option>
              <option value="SSC-FALCON">{DESTACAMENTO_META['SSC-FALCON'].shortLabel} (Ente Rector)</option>
              {OPERATIONAL_DESTACAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {DESTACAMENTO_META[d].shortLabel} — {DESTACAMENTO_META[d].municipioSede}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filtrar por nivel de unidad"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as ZoneUnitLevel | 'ALL')}
              className="w-full bg-[#0B1117] border border-slate-700/80 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todos los Niveles</option>
              <option value="comando_zona">Ente Rector</option>
              <option value="destacamento">Comando / Región / CCP</option>
              <option value="compania">Estación / Delegación</option>
              <option value="puesto_pac">Puesto / PAC</option>
            </select>
          </div>

          <div className="md:col-span-2 flex rounded-lg bg-[#0B1117] border border-slate-700/80 p-0.5">
            <button
              type="button"
              onClick={() => setGroupMode('organismo')}
              className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                groupMode === 'organismo'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Por OSC
            </button>
            <button
              type="button"
              onClick={() => setGroupMode('eje')}
              className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                groupMode === 'eje'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Por Eje
            </button>
          </div>
        </div>
      </div>

      {/* 2B. Monitor Hidrometeorológico y Alertas Preventivas PC / Bomberos */}
      <HydroMeteoRiskPanel
        nodes={hydroMeteoNodes}
        loading={hydroMeteoLoading}
        error={hydroMeteoError}
        updatedAtMs={hydroMeteoUpdatedAtMs}
        fromCache={hydroMeteoFromCache}
        zoneUnits={zoneUnits}
        friendlyForces={friendlyForces}
        isRiskManagementFocused={
          permissions.isRiskFocused ||
          selectedCategory === 'gestion_riesgo' ||
          selectedAgency === 'PROTECCION_CIVIL' ||
          selectedAgency === 'BOMBEROS'
        }
        canOperate={canOperate}
        onRefresh={onRefreshHydroMeteo ?? (() => {})}
        onFocusMapWeatherNode={onFocusHydroNodeOnMap ?? (() => {})}
        onDeployPreventiveUnit={onDeployHydroPreventive ?? (() => {})}
      />

      {/* 3. KPI Summary Cards (Consolidated or Filtered by Selected OSC/Component) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Métricas de Despliegue:</span>
            <span className="text-white font-bold">{activeScopeLabel}</span>
          </div>
          {!isRestrictedOperator && kpis.novedadesAbiertas > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
              <ShieldAlert className="w-3.5 h-3.5" />
              {kpis.novedadesAbiertas} novedades abiertas asociadas
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl bg-[#101824] border border-emerald-500/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Efectivos Desplegados</span>
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-bold text-white">
              {kpis.efectivos.toLocaleString('es-VE')}
            </div>
            <p className="text-[11px] text-emerald-300/90 mt-0.5">
              {kpis.efectivosUnidades} en unidades
              {kpis.efectivosComisiones > 0 ? ` + ${kpis.efectivosComisiones} en comisiones` : ''}
            </p>
          </div>

          <div className="rounded-xl bg-[#101824] border border-sky-500/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Patrullas / Unidades</span>
              <Car className="w-4 h-4 text-sky-400" />
            </div>
            <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-bold text-white">
              {kpis.patrullas.toLocaleString('es-VE')}
            </div>
            <p className="text-[11px] text-sky-300/90 mt-0.5">
              Vehículos y unidades móviles activas
            </p>
          </div>

          <div className="rounded-xl bg-[#101824] border border-amber-500/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Motos Desplegadas</span>
              <Bike className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-bold text-white">
              {kpis.motos.toLocaleString('es-VE')}
            </div>
            <p className="text-[11px] text-amber-300/90 mt-0.5">
              Patrullaje motorizado y respuesta rápida
            </p>
          </div>

          <div className="rounded-xl bg-[#101824] border border-violet-500/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Procedimientos</span>
              <ClipboardCheck className="w-4 h-4 text-violet-400" />
            </div>
            <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-bold text-white">
              {kpis.procedimientos.toLocaleString('es-VE')}
            </div>
            <p className="text-[11px] text-violet-300/90 mt-0.5">
              Actuaciones consolidadas en la entidad
            </p>
          </div>

          <div className="rounded-xl bg-[#101824] border border-slate-700/80 p-3.5 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Sedes / Puestos OSC</span>
              <Building2 className="w-4 h-4 text-slate-300" />
            </div>
            <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-bold text-white">
              {kpis.unidadesOperativas}
              <span className="text-sm font-normal text-slate-400">/{kpis.unidadesTotales}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              {kpis.comisionesActivas} comisiones activas
            </p>
          </div>
        </div>
      </div>

      {/* 4. Interactive Per-Organism Breakdown Strip */}
      {organismBreakdown.length > 1 && (
        <div className="rounded-xl bg-[#101824] border border-slate-800/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Desglose Consolidado por Organismo (OSC)
              </h2>
              <p className="text-[11px] text-slate-400">
                Haz clic en cualquier organismo para filtrar instantáneamente sus sedes, efectivos, patrullas, motos y procedimientos.
              </p>
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              {organismBreakdown.length} entes con despliegue activo
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {organismBreakdown.map((row) => {
              const pct = Math.max(8, Math.round((row.efectivos / maxBreakdownEfectivos) * 100));
              const isSelected = selectedAgency === row.osc.id;
              return (
                <button
                  key={row.osc.id}
                  type="button"
                  onClick={() => handleSelectAgency(row.osc.id)}
                  className={`text-left rounded-lg bg-[#0B1117] border p-3 transition-all cursor-pointer hover:border-slate-500 ${
                    isSelected
                      ? `${row.osc.borderClass} ring-2 ring-white/50`
                      : 'border-slate-800/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold ${row.osc.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${row.osc.dotClass}`} />
                      {row.osc.shortLabel}
                      {row.osc.isPrimaryPolice && ' ★'}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {row.unidades} {row.unidades === 1 ? 'unidad' : 'unidades'}
                    </span>
                  </div>

                  {/* Proportional visual bar */}
                  <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden mb-2">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: row.osc.hexColor,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div>
                      <div className="text-[9px] text-slate-500">Eff.</div>
                      <div className="font-mono-tabular text-xs font-bold text-emerald-300">
                        {row.efectivos}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-500">Patr.</div>
                      <div className="font-mono-tabular text-xs font-bold text-sky-300">
                        {row.patrullas}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-500">Motos</div>
                      <div className="font-mono-tabular text-xs font-bold text-amber-300">
                        {row.motos}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-500">Proc.</div>
                      <div className="font-mono-tabular text-xs font-bold text-violet-300">
                        {row.procedimientos}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Deployment Directory (Grouped by Organismo OSC or by Eje Territorial) */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl bg-[#101824] border border-slate-800 p-8 text-center space-y-3">
          <Shield className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-200">
            No se encontraron unidades OSC con los filtros actuales
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Puedes limpiar los filtros activos o registrar un nuevo despliegue operativo para el organismo seleccionado.
          </p>
          {canOperate && (
            <button
              type="button"
              onClick={() =>
                onAddZoneUnit({
                  destacamento:
                    selectedDestacamento === 'ALL'
                      ? 'REG-CENTRAL'
                      : selectedDestacamento,
                  nivel: 'compania',
                  organismo: selectedAgency !== 'ALL' ? selectedAgency : 'POLIFALCON',
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar Unidad para este Organismo
            </button>
          )}
        </div>
      ) : groupMode === 'organismo' ? (
        <div className="space-y-5">
          {(groupedSections as Array<{ osc: OscAgencyMeta; items: ZoneUnit[] }>).map(
            ({ osc, items }) => {
              const secEfectivos = items.reduce((s, u) => s + (u.efectivosGuardia || 0), 0);
              const secPatrullas = items.reduce(
                (s, u) => s + (u.patrullasActivas ?? (u.nivel === 'puesto_pac' ? 1 : 2)),
                0
              );
              const secMotos = items.reduce(
                (s, u) => s + (u.motosActivas ?? (u.nivel === 'puesto_pac' ? 2 : 4)),
                0
              );
              const secProc = items.reduce(
                (s, u) => s + (u.procedimientosRealizados ?? 0),
                0
              );

              return (
                <section
                  key={osc.id}
                  className="rounded-xl bg-[#101824] border border-slate-800/90 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#0C131D] border-b border-slate-800/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${osc.badgeClass}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${osc.dotClass}`} />
                        {osc.shortLabel}
                        {osc.isPrimaryPolice && ' ★ Brazo Policial Principal'}
                        {osc.isRector && ' · Ente Rector'}
                      </span>
                      <div>
                        <h3 className="font-display text-base font-bold text-white leading-tight">
                          {osc.fullName}
                        </h3>
                        <p className="text-[11px] text-slate-400">{osc.roleSummary}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-mono-tabular shrink-0 flex-wrap">
                      <span className="text-emerald-300 font-bold">{secEfectivos} eff.</span>
                      <span className="text-sky-300 font-bold">{secPatrullas} patr.</span>
                      <span className="text-amber-300 font-bold">{secMotos} motos</span>
                      <span className="text-violet-300 font-bold">{secProc} proc.</span>
                      {canOperate && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddZoneUnit({
                              destacamento:
                                selectedDestacamento === 'ALL'
                                  ? 'REG-CENTRAL'
                                  : selectedDestacamento,
                              nivel: 'compania',
                              organismo: osc.id,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#182436] hover:bg-emerald-700 text-emerald-200 text-[11px] font-sans font-semibold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Añadir
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {items.map((unit) => renderUnitCard(unit))}
                  </div>
                </section>
              );
            }
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {(
            groupedSections as Array<{
              destId: DestacamentoId;
              meta: ReturnType<typeof getDestacamentoMeta>;
              items: ZoneUnit[];
            }>
          ).map(({ destId, meta, items }) => {
            const secEfectivos = items.reduce((s, u) => s + (u.efectivosGuardia || 0), 0);
            const secPatrullas = items.reduce(
              (s, u) => s + (u.patrullasActivas ?? (u.nivel === 'puesto_pac' ? 1 : 2)),
              0
            );
            const secMotos = items.reduce(
              (s, u) => s + (u.motosActivas ?? (u.nivel === 'puesto_pac' ? 2 : 4)),
              0
            );
            return (
              <section
                key={destId}
                className="rounded-xl bg-[#101824] border border-slate-800/90 overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#0C131D] border-b border-slate-800/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className={`px-2.5 py-1 rounded text-xs font-bold ${meta.badgeClass}`}>
                      {meta.shortLabel}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-white leading-tight">
                        {meta.nombreCompleto}
                      </h3>
                      <p className="text-[11px] text-slate-400">{meta.sede}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono-tabular shrink-0">
                    <span className="text-emerald-300 font-bold">{secEfectivos} eff.</span>
                    <span className="text-sky-300 font-bold">{secPatrullas} patr.</span>
                    <span className="text-amber-300 font-bold">{secMotos} motos</span>
                    <span className="text-slate-400">{items.length} unid.</span>
                  </div>
                </div>
                <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {items.map((unit) => renderUnitCard(unit))}
                </div>
              </section>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};
