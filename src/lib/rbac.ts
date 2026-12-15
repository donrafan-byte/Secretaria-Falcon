import type {
  OfficerPrivilege,
  OfficerProfile,
  RbacRole,
} from '../types/operations';
import { getOscAgencyMeta, normalizeOscAgencyId } from '../data/oscCatalog';
import type { MapLayerVisibility } from '../components/TacticalMap';

export type AppNavigationTab =
  | 'mapa'
  | 'monitor'
  | 'unidades'
  | 'control_vial'
  | 'osint'
  | 'comisiones'
  | 'comando'
  | 'estadisticas'
  | 'criminalidad'
  | 'verificacion';

export const ACTIVE_SHIFT_HOURS = 12;
export const ACTIVE_SHIFT_WINDOW_MS = ACTIVE_SHIFT_HOURS * 60 * 60 * 1000;

export interface RbacRoleMeta {
  id: RbacRole;
  levelNumber: 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  summary: string;
  badgeClass: string;
  dotClass: string;
}

export const RBAC_ROLE_META: Record<RbacRole, RbacRoleMeta> = {
  administrador_mando: {
    id: 'administrador_mando',
    levelNumber: 1,
    label: 'Administrador / Mando Superior (SSC Falcón)',
    shortLabel: 'Mando Superior',
    summary:
      'Acceso total al estado, consolidación SITREP, gestión de usuarios/roles, Plan Candado, OSINT y auditoría completa.',
    badgeClass: 'bg-[#0F295C] text-amber-100 border-amber-400/75',
    dotClass: 'bg-amber-400',
  },
  articulacion_militar: {
    id: 'articulacion_militar',
    levelNumber: 2,
    label: 'Articulación Militar / Defensa Integral (ZODI / ADI)',
    shortLabel: 'Defensa Integral',
    summary:
      'Vista estratégica consolidada cívico-militar-policial, despliegue ZODI/ADI, PAC bajo control militar y Plan Candado.',
    badgeClass: 'bg-[#2F4423] text-lime-100 border-lime-400/75',
    dotClass: 'bg-lime-400',
  },
  operador_policial: {
    id: 'operador_policial',
    levelNumber: 3,
    label: 'Operador Policial / Investigación',
    shortLabel: 'Operador Policial',
    summary:
      'Mapa situacional, alertas críticas y carga/gestión compartimentada exclusiva de su organismo durante el turno activo (12h).',
    badgeClass: 'bg-[#103D88] text-sky-100 border-sky-400/75',
    dotClass: 'bg-sky-400',
  },
  operador_riesgo: {
    id: 'operador_riesgo',
    levelNumber: 4,
    label: 'Gestión de Riesgo y Emergencias (PC / Bomberos)',
    shortLabel: 'Riesgo / Emergencias',
    summary:
      'Monitor hidrometeorológico, zonas vulnerables, refugios temporales, centros de acopio y flota de ambulancias/rescate.',
    badgeClass: 'bg-orange-950/90 text-orange-100 border-orange-400/80',
    dotClass: 'bg-orange-400',
  },
};

export const RBAC_ROLE_ORDER: RbacRole[] = [
  'administrador_mando',
  'articulacion_militar',
  'operador_policial',
  'operador_riesgo',
];

export interface DemoRolePreset {
  id: string;
  credencial: string;
  role: RbacRole;
  organismo: string;
  adiDetalle?: string;
  displayName: string;
  rank: string;
  cargo: string;
  unitLabel: string;
  description: string;
}

export const DEMO_ROLE_PRESETS: DemoRolePreset[] = [
  // Rol 1: Administrador / Mando Superior
  {
    id: 'demo_ssc_admin',
    credencial: 'ssc.mando',
    role: 'administrador_mando',
    organismo: 'SSC_FALCON',
    displayName: 'G/B Miguel Morales Miranda',
    rank: 'Secretario / Director SSC',
    cargo: 'Secretario de Seguridad Ciudadana del Estado Falcón',
    unitLabel: 'Sala Situacional SSC Falcón',
    description: 'Control total 100%: SITREP, usuarios, Plan Candado, OSINT, BI y CRUD global.',
  },
  // Rol 2: Articulación Militar / Defensa Integral
  {
    id: 'demo_zodi_12',
    credencial: 'zodi12.falcon',
    role: 'articulacion_militar',
    organismo: 'ZODI',
    displayName: 'G/D Félix Arnos Rodríguez',
    rank: 'G/B',
    cargo: 'Estado Mayor ZODI Nro. 12 Falcón',
    unitLabel: 'ZODI Nro. 12 Falcón',
    description: 'Vista estratégica consolidada, unidades ZODI/ADI, PAC militares y Plan Candado.',
  },
  {
    id: 'demo_adi_121',
    credencial: 'adi121.manaure',
    role: 'articulacion_militar',
    organismo: 'ADI',
    adiDetalle: 'ADI 121 Manaure (Eje Central — Coro / Miranda)',
    displayName: 'Cnel. Ramón Chirinos',
    rank: 'Cnel.',
    cargo: 'Comandante ADI 121 Manaure',
    unitLabel: 'ADI 121 Manaure',
    description: 'Despliegue territorial ADI 121 y coordinación cívico-militar-policial.',
  },
  // Rol 3: Operadores Policiales / Investigación
  {
    id: 'demo_polifalcon',
    credencial: 'polifalcon.op',
    role: 'operador_policial',
    organismo: 'POLIFALCON',
    displayName: 'Com. Jefe Carlos Méndez',
    rank: 'Comisario Jefe',
    cargo: 'Sala Situacional Polifalcón',
    unitLabel: 'Polifalcón — CCP Central Coro',
    description: 'Organismo bloqueado a Polifalcón. Edición/borrado limitado al turno activo.',
  },
  {
    id: 'demo_gnb_cz13',
    credencial: 'gnb.cz13',
    role: 'operador_policial',
    organismo: 'GNB',
    displayName: 'May. José Gregorio Colina',
    rank: 'May.',
    cargo: 'Oficial de Operaciones CZ-13 Falcón',
    unitLabel: 'GNB — Comando de Zona Nro. 13',
    description: 'Organismo bloqueado a GNB CZ-13. Control PAC vial y novedades propias.',
  },
  {
    id: 'demo_pnb',
    credencial: 'pnb.falcon',
    role: 'operador_policial',
    organismo: 'PNB',
    displayName: 'Insp. Jefe Luisana Primera',
    rank: 'Inspector Jefe',
    cargo: 'Coordinación Operativa CPNB Falcón',
    unitLabel: 'CPNB — Falcón',
    description: 'Organismo bloqueado a PNB. Patrullaje, novedades y flota propia.',
  },
  {
    id: 'demo_cicpc',
    credencial: 'cicpc.coro',
    role: 'operador_policial',
    organismo: 'CICPC',
    displayName: 'Com. Héctor Gutiérrez',
    rank: 'Comisario',
    cargo: 'Delegación Estadal CICPC Falcón',
    unitLabel: 'CICPC — Coro / Punto Fijo',
    description: 'Organismo bloqueado a CICPC. Levantamiento de sucesos y SIIPOL.',
  },
  {
    id: 'demo_conas',
    credencial: 'conas.gaes13',
    role: 'operador_policial',
    organismo: 'CONAS',
    displayName: 'Cap. Víctor Lugo',
    rank: 'Cap.',
    cargo: 'GAES-13 Falcón (CONAS)',
    unitLabel: 'CONAS — GAES-13 Falcón',
    description: 'Organismo bloqueado a CONAS. Procedimientos antiextorsión y flota.',
  },
  {
    id: 'demo_polimiranda',
    credencial: 'polimiranda.coro',
    role: 'operador_policial',
    organismo: 'POLIMIRANDA',
    displayName: 'Of. Jefe Rafael Hidalgo',
    rank: 'Oficial Jefe',
    cargo: 'Centro de Operaciones Polimiranda',
    unitLabel: 'Polimiranda — Coro',
    description: 'Organismo bloqueado a Polimiranda. Patrullaje municipal en Miranda.',
  },
  {
    id: 'demo_policarirubana',
    credencial: 'policarirubana.pf',
    role: 'operador_policial',
    organismo: 'POLICARIRUBANA',
    displayName: 'Insp. Agr. Yenny Salas',
    rank: 'Inspector Agregado',
    cargo: 'Sala Situacional Policarirubana',
    unitLabel: 'Policarirubana — Punto Fijo',
    description: 'Organismo bloqueado a Policarirubana. Eje Península de Paraguaná.',
  },
  {
    id: 'demo_goes',
    credencial: 'goes.falcon',
    role: 'operador_policial',
    organismo: 'GOES',
    displayName: 'Insp. Douglas Navarro',
    rank: 'Inspector',
    cargo: 'Unidad Táctica GOES Falcón',
    unitLabel: 'GOES — Falcón',
    description: 'Organismo bloqueado a GOES. Unidades tácticas y procedimientos especiales.',
  },
  {
    id: 'demo_sipef',
    credencial: 'sipef.falcon',
    role: 'operador_policial',
    organismo: 'SIPEF',
    displayName: 'Insp. Agr. Maribel Reyes',
    rank: 'Inspector Agregado',
    cargo: 'Investigación Penal SIPEF',
    unitLabel: 'SIPEF — Falcón',
    description: 'Organismo bloqueado a SIPEF. Inteligencia e investigación estadal.',
  },
  // Rol 4: Gestión de Riesgo y Emergencias
  {
    id: 'demo_proteccion_civil',
    credencial: 'pc.zoedan',
    role: 'operador_riesgo',
    organismo: 'PROTECCION_CIVIL',
    displayName: 'Dir. Yoe Cabos',
    rank: 'Personal Civil / Analista',
    cargo: 'Sala de Riesgo ZOEDAN Protección Civil',
    unitLabel: 'Protección Civil Falcón (ZOEDAN)',
    description:
      'Capa clima activa, refugios temporales, centros de acopio y ambulancias/rescate PC.',
  },
  {
    id: 'demo_bomberos',
    credencial: 'bomberos.falcon',
    role: 'operador_riesgo',
    organismo: 'BOMBEROS',
    displayName: 'Cnel. (B) Paulo Zavala',
    rank: 'Cnel.',
    cargo: 'Comandancia Cuerpo de Bomberos Falcón',
    unitLabel: 'Bomberos del Estado Falcón',
    description:
      'Control de incendios, ambulancias/rescate, alertas hidrometeorológicas y refugios.',
  },
];

export interface ActiveSession {
  uid: string;
  email: string;
  displayName: string;
  rank: string;
  cargo: string;
  role: RbacRole;
  organismo: string;
  adiDetalle?: string;
  isDemo: boolean;
  isRealAdmin: boolean;
  isAuditingAsRole: boolean;
  auditPresetId: string | null;
}

export interface RbacPermissions {
  role: RbacRole;
  organismo: string;
  adiDetalle?: string;
  isGlobalAdmin: boolean;
  isMilitaryArticulation: boolean;
  isPoliceOperator: boolean;
  isRiskOperator: boolean;
  lockedOrganismo: string | null;
  allowedOrganismos: string[] | null;
  canAccessTab: (tab: AppNavigationTab) => boolean;
  canViewAllStatsAndCommand: boolean;
  canManageUsersAndRoles: boolean;
  canGenerateFullSitrep: boolean;
  canManageAllRecords: boolean;
  canOperateField: boolean;
  canActivatePlanCandado: boolean;
  canLiftPlanCandado: boolean;
  canVerifyOsint: boolean;
  canEscalateOsint: boolean;
  canManageInfraCatalogs: boolean;
  canManageCommissions: boolean;
  canUseGeminiAi: boolean;
  isRiskFocused: boolean;
}

export function inferOrganismoFromOfficerProfile(profile?: OfficerProfile | null): string {
  if (!profile) return 'POLIFALCON';
  if (profile.organismoAsignado && profile.organismoAsignado.trim()) {
    return normalizeOscAgencyId(profile.organismoAsignado);
  }
  const haystack = `${profile.unit || ''} ${profile.cargo || ''} ${profile.compania || ''} ${profile.puesto || ''}`.toUpperCase();
  if (haystack.includes('SSC') || haystack.includes('SECRETAR')) return 'SSC_FALCON';
  if (haystack.includes('ZODI')) return 'ZODI';
  if (/\bADI\b/.test(haystack)) return 'ADI';
  if (haystack.includes('CONAS') || haystack.includes('GAES')) return 'CONAS';
  if (haystack.includes('GNB') || haystack.includes('CZ-13')) return 'GNB';
  if (haystack.includes('PNB') || haystack.includes('CPNB')) return 'PNB';
  if (haystack.includes('POLIMIRANDA')) return 'POLIMIRANDA';
  if (haystack.includes('POLICARIRUBANA')) return 'POLICARIRUBANA';
  if (haystack.includes('CICPC')) return 'CICPC';
  if (haystack.includes('GOES')) return 'GOES';
  if (haystack.includes('SIPEF')) return 'SIPEF';
  if (haystack.includes('BOMBERO')) return 'BOMBEROS';
  if (
    haystack.includes('PROTECCIÓN CIVIL') ||
    haystack.includes('PROTECCION CIVIL') ||
    haystack.includes('ZOEDAN')
  ) {
    return 'PROTECCION_CIVIL';
  }
  return 'POLIFALCON';
}

export function resolveRbacRoleFromOfficer(
  profile: OfficerProfile | null | undefined,
  isPrimaryAdmin: boolean
): { role: RbacRole; organismo: string } {
  if (isPrimaryAdmin) {
    return { role: 'administrador_mando', organismo: 'SSC_FALCON' };
  }
  const organismo = inferOrganismoFromOfficerProfile(profile);
  if (profile?.rbacRole && RBAC_ROLE_META[profile.rbacRole]) {
    return { role: profile.rbacRole, organismo };
  }
  if (profile?.privilegio === 'administrador') {
    return { role: 'administrador_mando', organismo: 'SSC_FALCON' };
  }
  if (organismo === 'ZODI' || organismo === 'ADI') {
    return { role: 'articulacion_militar', organismo };
  }
  if (organismo === 'PROTECCION_CIVIL' || organismo === 'BOMBEROS') {
    return { role: 'operador_riesgo', organismo };
  }
  if (profile?.privilegio === 'supervisor') {
    return { role: 'articulacion_militar', organismo };
  }
  return { role: 'operador_policial', organismo };
}

export function mapRbacRoleToLegacyPrivilege(role: RbacRole): OfficerPrivilege {
  switch (role) {
    case 'administrador_mando':
      return 'administrador';
    case 'articulacion_militar':
      return 'supervisor';
    default:
      return 'operador';
  }
}

export function matchesUserOrganismo(
  recordOrganismo: string | undefined | null,
  userOrganismo: string,
  role: RbacRole
): boolean {
  if (role === 'administrador_mando') return true;
  const normalizedUser = normalizeOscAgencyId(userOrganismo);
  const normalizedRec = normalizeOscAgencyId(recordOrganismo || 'POLIFALCON');
  if (role === 'articulacion_militar') {
    return normalizedRec === 'ZODI' || normalizedRec === 'ADI';
  }
  return normalizedRec === normalizedUser;
}

export function extractRecordTimestampMs(record: {
  createdAt?: unknown;
  fechaHoraRegistro?: string;
}): number | null {
  const ts = record.createdAt as
    | { toMillis?: () => number; seconds?: number }
    | number
    | string
    | undefined;
  if (ts && typeof ts === 'object') {
    if (typeof ts.toMillis === 'function') {
      const ms = ts.toMillis();
      if (Number.isFinite(ms)) return ms;
    }
    if (typeof ts.seconds === 'number' && Number.isFinite(ts.seconds)) {
      return ts.seconds * 1000;
    }
  } else if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts;
  } else if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (record.fechaHoraRegistro) {
    const parsed = Date.parse(record.fechaHoraRegistro);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function isWithinActiveShift(
  record: { createdAt?: unknown; fechaHoraRegistro?: string },
  nowMs = Date.now()
): boolean {
  const tsMs = extractRecordTimestampMs(record);
  if (tsMs === null) return false;
  return nowMs - tsMs <= ACTIVE_SHIFT_WINDOW_MS;
}

export function getRbacPermissions(
  role: RbacRole,
  organismo: string,
  adiDetalle?: string,
  options?: { isRealAdmin?: boolean; accessStatus?: 'loading' | 'autorizado' | 'pendiente' | 'expulsado' }
): RbacPermissions {
  const normalizedOrg = normalizeOscAgencyId(organismo);
  const isGlobalAdmin = role === 'administrador_mando';
  const isMilitaryArticulation = role === 'articulacion_militar';
  const isPoliceOperator = role === 'operador_policial';
  const isRiskOperator = role === 'operador_riesgo';

  const lockedOrganismo =
    isPoliceOperator || isRiskOperator ? normalizedOrg : null;
  const allowedOrganismos = isMilitaryArticulation
    ? ['ZODI', 'ADI']
    : lockedOrganismo
      ? [lockedOrganismo]
      : null;

  const canAccessTab = (tab: AppNavigationTab): boolean => {
    if (isGlobalAdmin) return true;
    if (isMilitaryArticulation) {
      // Military Defense Integral has consolidated strategic view across modules
      return true;
    }
    if (isPoliceOperator) {
      // Police operators access Map, Units/Fleet, Road Control, OSINT, Novedades/Patrullaje, Verification.
      // Strategic consolidated command/BI/monitor views remain reserved for Mando Superior & ZODI/ADI.
      return (
        tab === 'mapa' ||
        tab === 'unidades' ||
        tab === 'control_vial' ||
        tab === 'osint' ||
        tab === 'criminalidad' ||
        tab === 'verificacion'
      );
    }
    // Rol 4: Risk & Emergency operators focus on Map, Hydro/Emergencies/Fleet (Unidades), Road Control, OSINT, Novedades
    return (
      tab === 'mapa' ||
      tab === 'unidades' ||
      tab === 'control_vial' ||
      tab === 'osint' ||
      tab === 'criminalidad'
    );
  };

  return {
    role,
    organismo: normalizedOrg,
    adiDetalle,
    isGlobalAdmin,
    isMilitaryArticulation,
    isPoliceOperator,
    isRiskOperator,
    lockedOrganismo,
    allowedOrganismos,
    canAccessTab,
    canViewAllStatsAndCommand: isGlobalAdmin || isMilitaryArticulation,
    canManageUsersAndRoles: isGlobalAdmin,
    canGenerateFullSitrep: isGlobalAdmin || isMilitaryArticulation,
    canManageAllRecords: isGlobalAdmin,
    canOperateField: true,
    canActivatePlanCandado:
      isGlobalAdmin || isMilitaryArticulation || isPoliceOperator,
    canLiftPlanCandado: isGlobalAdmin || isMilitaryArticulation,
    canVerifyOsint: isGlobalAdmin || isMilitaryArticulation || isPoliceOperator || isRiskOperator,
    canEscalateOsint: isGlobalAdmin || isMilitaryArticulation || isPoliceOperator || isRiskOperator,
    canManageInfraCatalogs: isGlobalAdmin || isMilitaryArticulation,
    canManageCommissions: isGlobalAdmin || isMilitaryArticulation,
    canUseGeminiAi:
      isGlobalAdmin &&
      Boolean(options?.isRealAdmin) &&
      options?.accessStatus === 'autorizado',
    isRiskFocused: isRiskOperator,
  };
}

export function canEditScopedRecord(
  session: Pick<ActiveSession, 'uid' | 'role' | 'organismo'>,
  record: {
    id?: string;
    ownerId?: string;
    organismo?: string;
    organismos?: string[];
    organismoOrigen?: string;
    createdAt?: unknown;
    fechaHoraRegistro?: string;
  },
  options?: { allowSystemRefForAdminOrMilitary?: boolean }
): boolean {
  if (session.role === 'administrador_mando') return true;
  if (record.ownerId === 'system_ref' || record.id?.startsWith('seed_')) {
    return Boolean(options?.allowSystemRefForAdminOrMilitary && session.role === 'articulacion_militar');
  }

  const recordOrg =
    record.organismoOrigen ||
    record.organismo ||
    (Array.isArray(record.organismos) ? record.organismos[0] : undefined);

  if (session.role === 'articulacion_militar') {
    const isMilitaryOrg =
      matchesUserOrganismo(recordOrg, 'ZODI', 'articulacion_militar') ||
      (Array.isArray(record.organismos) &&
        record.organismos.some((o) => ['ZODI', 'ADI', 'GNB'].includes(normalizeOscAgencyId(o))));
    return isMilitaryOrg || record.ownerId === session.uid;
  }

  // Rol 3 & Rol 4: Strictly own organism AND within active 12h shift (or created in-session by user within 12h)
  const sameOrg =
    matchesUserOrganismo(recordOrg, session.organismo, session.role) ||
    (Array.isArray(record.organismos) &&
      record.organismos.some(
        (o) => normalizeOscAgencyId(o) === normalizeOscAgencyId(session.organismo)
      ));
  if (!sameOrg && record.ownerId !== session.uid) return false;
  return isWithinActiveShift(record);
}

export function canDeleteScopedRecord(
  session: Pick<ActiveSession, 'uid' | 'role' | 'organismo'>,
  record: {
    id?: string;
    ownerId?: string;
    organismo?: string;
    organismos?: string[];
    organismoOrigen?: string;
    createdAt?: unknown;
    fechaHoraRegistro?: string;
  }
): boolean {
  if (session.role === 'administrador_mando') {
    return !record.id?.startsWith('seed_');
  }
  if (record.ownerId === 'system_ref' || record.id?.startsWith('seed_')) {
    return false;
  }
  if (session.role === 'articulacion_militar') {
    const recordOrg = record.organismoOrigen || record.organismo;
    return (
      matchesUserOrganismo(recordOrg, 'ZODI', 'articulacion_militar') ||
      record.ownerId === session.uid
    );
  }
  // Rol 3 & Rol 4: can delete only records created by their organism during active shift
  return canEditScopedRecord(session, record);
}

export function buildTraceabilityMetadata(session: Pick<ActiveSession, 'displayName' | 'rank' | 'organismo' | 'adiDetalle'>): {
  creadoPor: string;
  organismoOrigen: string;
  fechaHoraRegistro: string;
} {
  const cleanRank = session.rank && session.rank !== 'Personal Civil / Analista' ? session.rank : '';
  const creadoPor = [cleanRank, session.displayName].filter(Boolean).join(' ').trim() || 'Operador de Guardia';
  const organismoOrigen =
    session.organismo === 'ADI' && session.adiDetalle
      ? session.adiDetalle.split('(')[0].trim()
      : normalizeOscAgencyId(session.organismo);
  return {
    creadoPor,
    organismoOrigen,
    fechaHoraRegistro: new Date().toISOString(),
  };
}

export function formatTraceabilityTimestamp(isoOrDate?: string, createdAt?: unknown): string {
  const ms = extractRecordTimestampMs({ createdAt, fechaHoraRegistro: isoOrDate });
  if (!ms) return '';
  return new Date(ms).toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatTraceabilityLine(record: {
  creadoPor?: string;
  reportadoPor?: string;
  activadoPor?: string;
  comandantePunto?: string;
  organismoOrigen?: string;
  organismo?: string;
  organismos?: string[];
  fechaHoraRegistro?: string;
  createdAt?: unknown;
}): string {
  const orgRaw =
    record.organismoOrigen ||
    record.organismo ||
    (Array.isArray(record.organismos) ? record.organismos[0] : '') ||
    '';
  const orgLabel = orgRaw ? getOscAgencyMeta(orgRaw).shortLabel : '';
  const actor =
    record.creadoPor ||
    record.reportadoPor ||
    record.activadoPor ||
    record.comandantePunto ||
    'Sala Situacional';
  const when = formatTraceabilityTimestamp(record.fechaHoraRegistro, record.createdAt);

  const parts = [`Reportado por: ${orgLabel ? `${orgLabel} · ` : ''}${actor}`];
  if (when) parts.push(when);
  return parts.join(' · ');
}

export function getDefaultMapLayersForRole(role: RbacRole): MapLayerVisibility {
  if (role === 'operador_riesgo') {
    return {
      boundaries: true,
      ovsChoropleth: false,
      commissions: false,
      zoneUnits: false,
      sectorGeofence: false,
      cuadrantesPaz: false,
      incidents: true,
      heatmap: false,
      patrolPoints: false,
      dronePatrols: false,
      liveUsers: false,
      crimeZones: false,
      gangZones: false,
      friendlyForces: false,
      fanbForces: false,
      roadControl: true,
      osintAlerts: false,
      weatherRisk: true,
    };
  }
  if (role === 'operador_policial') {
    return {
      boundaries: true,
      ovsChoropleth: false,
      commissions: false,
      zoneUnits: true,
      sectorGeofence: false,
      cuadrantesPaz: false,
      incidents: true,
      heatmap: false,
      patrolPoints: true,
      dronePatrols: false,
      liveUsers: false,
      crimeZones: false,
      gangZones: false,
      friendlyForces: false,
      fanbForces: false,
      roadControl: true,
      osintAlerts: false,
      weatherRisk: false,
    };
  }
  if (role === 'articulacion_militar') {
    return {
      boundaries: true,
      ovsChoropleth: false,
      commissions: true,
      zoneUnits: true,
      sectorGeofence: false,
      cuadrantesPaz: false,
      incidents: true,
      heatmap: false,
      patrolPoints: false,
      dronePatrols: false,
      liveUsers: false,
      crimeZones: false,
      gangZones: false,
      friendlyForces: false,
      fanbForces: true,
      roadControl: true,
      osintAlerts: false,
      weatherRisk: false,
    };
  }
  // administrador_mando: clean default boundary + active situational layers
  return {
    boundaries: true,
    ovsChoropleth: false,
    commissions: false,
    zoneUnits: false,
    sectorGeofence: false,
    cuadrantesPaz: false,
    incidents: false,
    heatmap: false,
    patrolPoints: false,
    dronePatrols: false,
    liveUsers: false,
    crimeZones: false,
    gangZones: false,
    friendlyForces: false,
    fanbForces: false,
    roadControl: false,
    osintAlerts: false,
    weatherRisk: false,
  };
}
