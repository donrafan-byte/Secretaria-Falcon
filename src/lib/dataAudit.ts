import type {
  Commission,
  Incident,
  LiveLocation,
  OfficerProfile,
  PatrolPoint,
  VerificationLog,
} from '../types/operations';

export type AuditFindingSeverity = 'critica' | 'advertencia';

export interface OrphanLiveLocationFinding {
  locationId: string;
  uid: string;
  displayName: string;
  commissionId: string;
  commissionCodigo: string;
  enComision: boolean;
  reasonCode:
    | 'comision_inexistente'
    | 'comision_finalizada'
    | 'sin_comision_asociada'
    | 'ubicacion_obsoleta';
  reason: string;
  severity: AuditFindingSeverity;
  lastUpdatedMs: number;
  lat: number;
  lng: number;
}

export interface OrphanCommissionFinding {
  commissionId: string;
  codigo: string;
  nombre: string;
  destacamento: string;
  estado: Commission['estado'];
  ownerId: string;
  reasonCode:
    | 'propietario_inexistente'
    | 'propietario_expulsado'
    | 'sin_efectivos_ni_jefe'
    | 'activa_sin_reporte_24h';
  reason: string;
  severity: AuditFindingSeverity;
  lastUpdatedMs: number;
  lat: number;
  lng: number;
}

export interface BrokenCommissionRefFinding {
  collection: 'incidents' | 'patrolPoints' | 'verificationLogs';
  collectionLabel: string;
  recordId: string;
  titulo: string;
  missingCommissionId: string;
  lastUpdatedMs: number;
}

export interface DataAuditReport {
  executedAt: Date;
  summary: {
    totalCommissions: number;
    activeCommissions: number;
    totalLiveLocations: number;
    totalOfficers: number;
    totalIncidents: number;
    totalPatrolPoints: number;
    totalVerifications: number;
    orphanLiveLocationsCount: number;
    orphanCommissionsCount: number;
    brokenReferencesCount: number;
    criticalCount: number;
    warningCount: number;
    totalFindings: number;
  };
  orphanLiveLocations: OrphanLiveLocationFinding[];
  orphanCommissions: OrphanCommissionFinding[];
  brokenReferences: BrokenCommissionRefFinding[];
}

const STALE_LIVE_LOCATION_MS = 12 * 60 * 60 * 1000; // 12 hours
const STALE_ACTIVE_COMMISSION_MS = 24 * 60 * 60 * 1000; // 24 hours

function getTimestampMs(doc?: {
  updatedAt?: { toDate?: () => Date };
  createdAt?: { toDate?: () => Date };
}): number {
  if (doc?.updatedAt?.toDate) return doc.updatedAt.toDate().getTime();
  if (doc?.createdAt?.toDate) return doc.createdAt.toDate().getTime();
  return 0;
}

function formatAgeLabel(ms: number, nowMs: number): string {
  if (!ms || ms <= 0) return 'sin fecha';
  const diffMin = Math.max(0, Math.round((nowMs - ms) / 60_000));
  if (diffMin < 60) return `hace ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 48) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} d`;
}

/**
 * Ejecuta la auditoría integral de integridad de datos sobre comisiones,
 * ubicaciones GPS en vivo y referencias cruzadas.
 */
export function runDataIntegrityAudit(params: {
  commissions: Commission[];
  liveLocations: LiveLocation[];
  officers: OfficerProfile[];
  incidents: Incident[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  now?: Date;
}): DataAuditReport {
  const executedAt = params.now ?? new Date();
  const nowMs = executedAt.getTime();

  const commissionsById = new Map<string, Commission>();
  const activeCommissionsById = new Map<string, Commission>();
  for (const c of params.commissions) {
    commissionsById.set(c.id, c);
    if (c.estado !== 'finalizada') {
      activeCommissionsById.set(c.id, c);
    }
  }

  const officersByUid = new Map<string, OfficerProfile>();
  for (const off of params.officers) {
    officersByUid.set(off.uid || off.id, off);
  }

  // 1. Live locations without an associated active commission
  const orphanLiveLocations: OrphanLiveLocationFinding[] = [];
  const activeLiveByCommission = new Set<string>();

  for (const loc of params.liveLocations) {
    const lastUpdatedMs = getTimestampMs(loc);
    const commId = (loc.commissionId || '').trim();
    const ageMs = lastUpdatedMs > 0 ? nowMs - lastUpdatedMs : Number.POSITIVE_INFINITY;

    if (commId) {
      const targetComm = commissionsById.get(commId);
      if (!targetComm) {
        orphanLiveLocations.push({
          locationId: loc.id,
          uid: loc.uid,
          displayName: loc.displayName || loc.uid,
          commissionId: commId,
          commissionCodigo: loc.commissionCodigo || '—',
          enComision: Boolean(loc.enComision),
          reasonCode: 'comision_inexistente',
          reason: `Apunta a la comisión "${loc.commissionCodigo || commId}", la cual no existe en la base de datos.`,
          severity: 'critica',
          lastUpdatedMs,
          lat: loc.lat,
          lng: loc.lng,
        });
        continue;
      }

      if (targetComm.estado === 'finalizada') {
        orphanLiveLocations.push({
          locationId: loc.id,
          uid: loc.uid,
          displayName: loc.displayName || loc.uid,
          commissionId: commId,
          commissionCodigo: loc.commissionCodigo || targetComm.codigo,
          enComision: Boolean(loc.enComision),
          reasonCode: 'comision_finalizada',
          reason: `Vinculada a la comisión ${targetComm.codigo}, que ya fue finalizada.`,
          severity: loc.enComision ? 'critica' : 'advertencia',
          lastUpdatedMs,
          lat: loc.lat,
          lng: loc.lng,
        });
        continue;
      }

      // Associated with an active commission; check if GPS ping is stale (>12h)
      activeLiveByCommission.add(commId);
      if (ageMs > STALE_LIVE_LOCATION_MS) {
        orphanLiveLocations.push({
          locationId: loc.id,
          uid: loc.uid,
          displayName: loc.displayName || loc.uid,
          commissionId: commId,
          commissionCodigo: loc.commissionCodigo || targetComm.codigo,
          enComision: Boolean(loc.enComision),
          reasonCode: 'ubicacion_obsoleta',
          reason: `Sin señal GPS actualizada (${formatAgeLabel(lastUpdatedMs, nowMs)}) para la comisión activa ${targetComm.codigo}.`,
          severity: 'advertencia',
          lastUpdatedMs,
          lat: loc.lat,
          lng: loc.lng,
        });
      }
    } else {
      // No commissionId linked at all
      orphanLiveLocations.push({
        locationId: loc.id,
        uid: loc.uid,
        displayName: loc.displayName || loc.uid,
        commissionId: '',
        commissionCodigo: loc.commissionCodigo || 'Sin código',
        enComision: Boolean(loc.enComision),
        reasonCode: 'sin_comision_asociada',
        reason: loc.enComision
          ? 'Marcada en comisión pero sin ninguna comisión activa asociada (commissionId vacío).'
          : `Registro de ubicación en vivo sin comisión activa asociada (${formatAgeLabel(lastUpdatedMs, nowMs)}).`,
        severity: loc.enComision ? 'critica' : 'advertencia',
        lastUpdatedMs,
        lat: loc.lat,
        lng: loc.lng,
      });
    }
  }

  // 2. Orphaned or irregular commissions
  const orphanCommissions: OrphanCommissionFinding[] = [];
  for (const comm of params.commissions) {
    const lastUpdatedMs = getTimestampMs(comm);
    const owner = officersByUid.get(comm.ownerId);
    const isActive = comm.estado !== 'finalizada';

    if (!owner) {
      orphanCommissions.push({
        commissionId: comm.id,
        codigo: comm.codigo,
        nombre: comm.nombre,
        destacamento: comm.destacamento || 'Sin región',
        estado: comm.estado,
        ownerId: comm.ownerId,
        reasonCode: 'propietario_inexistente',
        reason: `Propietario (${comm.ownerId.slice(0, 12)}...) no tiene perfil registrado en el directorio de oficiales.`,
        severity: isActive ? 'critica' : 'advertencia',
        lastUpdatedMs,
        lat: comm.lat,
        lng: comm.lng,
      });
      continue;
    }

    if (owner.accessStatus === 'expulsado' && isActive) {
      orphanCommissions.push({
        commissionId: comm.id,
        codigo: comm.codigo,
        nombre: comm.nombre,
        destacamento: comm.destacamento || 'Sin región',
        estado: comm.estado,
        ownerId: comm.ownerId,
        reasonCode: 'propietario_expulsado',
        reason: `Comisión activa perteneciente al usuario expulsado ${owner.displayName || owner.email}.`,
        severity: 'critica',
        lastUpdatedMs,
        lat: comm.lat,
        lng: comm.lng,
      });
      continue;
    }

    if (
      isActive &&
      ((!comm.efectivos || comm.efectivos.length === 0) || !comm.jefeNombre?.trim())
    ) {
      orphanCommissions.push({
        commissionId: comm.id,
        codigo: comm.codigo,
        nombre: comm.nombre,
        destacamento: comm.destacamento || 'Sin región',
        estado: comm.estado,
        ownerId: comm.ownerId,
        reasonCode: 'sin_efectivos_ni_jefe',
        reason: 'Comisión activa sin jefe de comisión o sin lista de efectivos asignados.',
        severity: 'critica',
        lastUpdatedMs,
        lat: comm.lat,
        lng: comm.lng,
      });
      continue;
    }

    if (
      isActive &&
      lastUpdatedMs > 0 &&
      nowMs - lastUpdatedMs > STALE_ACTIVE_COMMISSION_MS &&
      !activeLiveByCommission.has(comm.id)
    ) {
      orphanCommissions.push({
        commissionId: comm.id,
        codigo: comm.codigo,
        nombre: comm.nombre,
        destacamento: comm.destacamento || 'Sin región',
        estado: comm.estado,
        ownerId: comm.ownerId,
        reasonCode: 'activa_sin_reporte_24h',
        reason: `Comisión abierta sin actualización ni ubicación en vivo (${formatAgeLabel(lastUpdatedMs, nowMs)}). Posible comisión olvidada sin cerrar.`,
        severity: 'advertencia',
        lastUpdatedMs,
        lat: comm.lat,
        lng: comm.lng,
      });
    }
  }

  // 3. Secondary broken commissionId references across incidents, patrolPoints, verificationLogs
  const brokenReferences: BrokenCommissionRefFinding[] = [];

  for (const inc of params.incidents) {
    const cid = (inc.commissionId || '').trim();
    if (cid && !commissionsById.has(cid)) {
      brokenReferences.push({
        collection: 'incidents',
        collectionLabel: 'Novedad / Incidente',
        recordId: inc.id,
        titulo: inc.titulo || inc.tipo,
        missingCommissionId: cid,
        lastUpdatedMs: getTimestampMs(inc),
      });
    }
  }

  for (const pt of params.patrolPoints) {
    const cid = (pt.commissionId || '').trim();
    if (cid && !commissionsById.has(cid)) {
      brokenReferences.push({
        collection: 'patrolPoints',
        collectionLabel: 'Punto de Patrullaje',
        recordId: pt.id,
        titulo: pt.titulo || pt.sector,
        missingCommissionId: cid,
        lastUpdatedMs: getTimestampMs(pt),
      });
    }
  }

  for (const vl of params.verificationLogs) {
    const cid = (vl.commissionId || '').trim();
    if (cid && !commissionsById.has(cid)) {
      brokenReferences.push({
        collection: 'verificationLogs',
        collectionLabel: 'Verificación SIIPOL',
        recordId: vl.id,
        titulo: `${vl.identificador} (${vl.nombreDescripcion})`,
        missingCommissionId: cid,
        lastUpdatedMs: getTimestampMs(vl),
      });
    }
  }

  const criticalCount =
    orphanLiveLocations.filter((f) => f.severity === 'critica').length +
    orphanCommissions.filter((f) => f.severity === 'critica').length;
  const warningCount =
    orphanLiveLocations.filter((f) => f.severity === 'advertencia').length +
    orphanCommissions.filter((f) => f.severity === 'advertencia').length +
    brokenReferences.length;

  return {
    executedAt,
    summary: {
      totalCommissions: params.commissions.length,
      activeCommissions: activeCommissionsById.size,
      totalLiveLocations: params.liveLocations.length,
      totalOfficers: params.officers.length,
      totalIncidents: params.incidents.length,
      totalPatrolPoints: params.patrolPoints.length,
      totalVerifications: params.verificationLogs.length,
      orphanLiveLocationsCount: orphanLiveLocations.length,
      orphanCommissionsCount: orphanCommissions.length,
      brokenReferencesCount: brokenReferences.length,
      criticalCount,
      warningCount,
      totalFindings:
        orphanLiveLocations.length + orphanCommissions.length + brokenReferences.length,
    },
    orphanLiveLocations,
    orphanCommissions,
    brokenReferences,
  };
}

export function formatDataAuditReportText(
  report: DataAuditReport,
  executedBy: string
): string {
  const dateStr = report.executedAt.toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const lines: string[] = [
    '====================================================================',
    'REPORTE DE AUDITORÍA DE INTEGRIDAD DE DATOS — SSC ESTADO FALCÓN',
    '====================================================================',
    `Fecha/Hora: ${dateStr} VET`,
    `Ejecutado por: ${executedBy}`,
    '',
    '--- RESUMEN DE ESCANEO ---',
    `• Comisiones analizadas: ${report.summary.totalCommissions} (${report.summary.activeCommissions} activas)`,
    `• Ubicaciones en vivo analizadas: ${report.summary.totalLiveLocations}`,
    `• Oficiales en directorio: ${report.summary.totalOfficers}`,
    `• Novedades / Patrullaje / Verificaciones: ${report.summary.totalIncidents} / ${report.summary.totalPatrolPoints} / ${report.summary.totalVerifications}`,
    `• Total hallazgos: ${report.summary.totalFindings} (${report.summary.criticalCount} críticos, ${report.summary.warningCount} advertencias)`,
    '',
  ];

  lines.push(
    `--- 1. UBICACIONES EN VIVO SIN COMISIÓN ACTIVA (${report.orphanLiveLocations.length}) ---`
  );
  if (report.orphanLiveLocations.length === 0) {
    lines.push('Sin anomalías detectadas.');
  } else {
    report.orphanLiveLocations.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${item.severity.toUpperCase()}] ${item.displayName} (ID: ${item.locationId}) · Comisión ref.: ${item.commissionCodigo || item.commissionId || 'Ninguna'} — ${item.reason}`
      );
    });
  }
  lines.push('');

  lines.push(`--- 2. COMISIONES HUÉRFANAS O IRREGULARES (${report.orphanCommissions.length}) ---`);
  if (report.orphanCommissions.length === 0) {
    lines.push('Sin anomalías detectadas.');
  } else {
    report.orphanCommissions.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${item.severity.toUpperCase()}] ${item.codigo} · ${item.nombre} (${item.destacamento}, estado: ${item.estado}) — ${item.reason}`
      );
    });
  }
  lines.push('');

  lines.push(
    `--- 3. REFERENCIAS ROTAS A COMISIONES (${report.brokenReferences.length}) ---`
  );
  if (report.brokenReferences.length === 0) {
    lines.push('Sin referencias rotas.');
  } else {
    report.brokenReferences.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${item.collectionLabel}] ${item.titulo} (ID: ${item.recordId}) -> commissionId inexistente: ${item.missingCommissionId}`
      );
    });
  }

  return lines.join('\n');
}
