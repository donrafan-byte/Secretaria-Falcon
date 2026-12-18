import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  FileBarChart2,
  FileCheck2,
  Maximize2,
  Minimize2,
  Printer,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  OPERATIONAL_DESTACAMENTOS,
  SHIFT_TURN_LABELS,
  getDestacamentoMeta,
  type Commission,
  type DestacamentoId,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type OvsWeeklyReport,
  type PatrolPoint,
  type PreventionActivity,
  type ShiftHandover,
  type ShiftTurnType,
  type VerificationLog,
  type ZoneUnit,
} from '../types/operations';
import type { CommissionInactivityInfo } from '../hooks/useCommissionInactivity';
import { printShiftHandoverActaOfficial } from '../lib/officialPrint';
import { SectorResponseAnalytics } from './SectorResponseAnalytics';
import { resolveSubregionFromMunicipioAndDest } from '../lib/biAnalytics';

export interface ShiftHandoverCreatePayload {
  destacamento: DestacamentoId;
  turno: ShiftTurnType;
  oficialSaliente: string;
  oficialSalienteCedula: string;
  oficialEntrante: string;
  oficialEntranteCedula: string;
  comisionesActivasCount: number;
  comisionesActivasResumen: string;
  efectivosEnCampo: number;
  armasEnCampo: number;
  novedadesAbiertasCount: number;
  armamentoNovedadCount: number;
  observacionesRelevo: string;
}

interface CommandDashboardViewProps {
  commissions: Commission[];
  incidents: Incident[];
  zoneUnits: ZoneUnit[];
  patrolPoints: PatrolPoint[];
  preventionActivities?: PreventionActivity[];
  verificationLogs: VerificationLog[];
  gangZones: GangZone[];
  friendlyForces: FriendlyForce[];
  shiftHandovers: ShiftHandover[];
  inactivityMap: Map<string, CommissionInactivityInfo>;
  selectedDestacamento: DestacamentoId | 'ALL';
  onSelectDestacamento: (d: DestacamentoId | 'ALL') => void;
  officerLabel: string;
  officerCedula: string;
  currentUserUid?: string;
  canOperate: boolean;
  isCommandAdmin: boolean;
  onOpenDailyReport: () => void;
  onOpenSitrep?: () => void;
  onCreateShiftHandover: (payload: ShiftHandoverCreatePayload) => Promise<void>;
  onReceiveShiftHandover: (handover: ShiftHandover) => Promise<void>;
  onExportFullBackup?: () => void;
  onRunDataAudit?: () => void;
  onLocateCoords?: (lat: number, lng: number, zoom?: number) => void;
  ovsReports?: OvsWeeklyReport[];
  onOpenOvsSection?: () => void;
  onOpenPreventionModule?: () => void;
}

function formatDateVE(date?: Date | null): string {
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export const CommandDashboardView: React.FC<CommandDashboardViewProps> = ({
  commissions,
  incidents,
  zoneUnits,
  patrolPoints,
  preventionActivities = [],
  verificationLogs,
  gangZones,
  friendlyForces,
  shiftHandovers,
  inactivityMap,
  selectedDestacamento,
  onSelectDestacamento,
  officerLabel,
  officerCedula,
  currentUserUid = '',
  canOperate,
  isCommandAdmin,
  onOpenDailyReport,
  onOpenSitrep,
  onCreateShiftHandover,
  onReceiveShiftHandover,
  onExportFullBackup,
  onRunDataAudit,
  onLocateCoords,
  ovsReports = [],
  onOpenOvsSection,
  onOpenPreventionModule,
}) => {
  const [presentationMode, setPresentationMode] = useState(false);
  const [clockNow, setClockNow] = useState(() => new Date());

  // Shift Handover form state
  const [handoverFormOpen, setHandoverFormOpen] = useState(false);
  const [hoDestacamento, setHoDestacamento] = useState<DestacamentoId>(
    selectedDestacamento === 'ALL' ? 'SSC-FALCON' : selectedDestacamento
  );
  const [hoTurno, setHoTurno] = useState<ShiftTurnType>('24h');
  const [hoEntrante, setHoEntrante] = useState('');
  const [hoEntranteCedula, setHoEntranteCedula] = useState('V-');
  const [hoObservaciones, setHoObservaciones] = useState('');
  const [hoSaving, setHoSaving] = useState(false);
  const [hoError, setHoError] = useState<string | null>(null);
  const [signingHandoverId, setSigningHandoverId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!presentationMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresentationMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presentationMode]);

  const scopedCommissions = useMemo(
    () =>
      selectedDestacamento === 'ALL'
        ? commissions
        : commissions.filter((c) => (c.destacamento || 'REG-CENTRAL') === selectedDestacamento),
    [commissions, selectedDestacamento]
  );

  const scopedIncidents = useMemo(
    () =>
      selectedDestacamento === 'ALL'
        ? incidents
        : incidents.filter((i) => (i.destacamento || 'REG-CENTRAL') === selectedDestacamento),
    [incidents, selectedDestacamento]
  );

  const metrics = useMemo(() => {
    const active = scopedCommissions.filter((c) => c.estado !== 'finalizada');
    const finalized = scopedCommissions.filter((c) => c.estado === 'finalizada');
    const withVistoBueno = finalized.filter((c) => Boolean(c.vistoBuenoPor));
    const pendingVistoBueno = finalized.length - withVistoBueno.length;
    const activeSos = active.filter(
      (c) => c.alertaApoyo || c.estado === 'apoyo_requerido'
    ).length;
    const staleCount = active.filter((c) => inactivityMap.has(c.id)).length;
    const weaponIssues = finalized.filter(
      (c) => c.armamentoRetornadoConforme === false
    ).length;
    const activePersonnel = active.reduce((acc, c) => acc + c.efectivos.length, 0);
    const activeWeapons = active.reduce((acc, c) => acc + c.armamento.length, 0);
    const incidentDetenidos = scopedIncidents.reduce(
      (acc, i) => acc + (i.detenidosCount ?? 0),
      0
    );
    const linkedCommIdsWithDet = new Set(
      scopedIncidents
        .filter((i) => i.commissionId && (i.detenidosCount ?? 0) > 0)
        .map((i) => i.commissionId as string)
    );
    const commDetenidos = finalized
      .filter((c) => !linkedCommIdsWithDet.has(c.id))
      .reduce((acc, c) => acc + (c.detenidosCount ?? 0), 0);
    const totalDetenidos = incidentDetenidos + commDetenidos;
    const openIncidents = scopedIncidents.filter((i) => i.estado !== 'cerrada').length;
    const criticalIncidents = scopedIncidents.filter(
      (i) => i.severidad === 'critica' && i.estado !== 'cerrada'
    ).length;
    const activeGangs = gangZones.filter((g) => g.activa).length;
    const wantedHits = verificationLogs.filter(
      (v) => v.resultado === 'solicitado' || v.resultado === 'retenido'
    ).length;

    const vistoBuenoRate =
      finalized.length > 0
        ? Math.round((withVistoBueno.length / finalized.length) * 100)
        : null;

    const preventionCount = preventionActivities.length;
    const preventionCitizens = preventionActivities.reduce(
      (acc, p) => acc + (p.personasAbordadas ?? 0),
      0
    );

    return {
      activeCount: active.length,
      finalizedCount: finalized.length,
      withVistoBuenoCount: withVistoBueno.length,
      pendingVistoBueno,
      vistoBuenoRate,
      activeSos,
      staleCount,
      weaponIssues,
      activePersonnel,
      activeWeapons,
      totalDetenidos,
      openIncidents,
      criticalIncidents,
      activeGangs,
      wantedHits,
      preventionCount,
      preventionCitizens,
      unitsOperative: zoneUnits.filter((u) => u.estadoOperativo !== 'inactivo').length,
      friendlyCount: friendlyForces.filter((f) => f.disponible).length,
    };
  }, [
    scopedCommissions,
    scopedIncidents,
    inactivityMap,
    gangZones,
    verificationLogs,
    preventionActivities,
    zoneUnits,
    friendlyForces,
  ]);

  // Chart 1: Operational Performance by Region / Direction (Real Commissions + Incidents + Prevention)
  const destacamentoChartData = useMemo(() => {
    const subregionToDest: Record<string, DestacamentoId> = {
      CENTRO: 'REG-CENTRAL',
      PARAGUANA: 'REG-PARAGUANA',
      COSTA_ORIENTAL: 'REG-COSTA',
      SIERRA: 'REG-SIERRA',
      OCCIDENTE: 'REG-OCCIDENTE',
    };
    const destIds: DestacamentoId[] = [
      'REG-CENTRAL',
      'REG-PARAGUANA',
      'REG-COSTA',
      'REG-SIERRA',
      'REG-OCCIDENTE',
      'VIAL-FALCON',
      'SSC-FALCON',
    ];
    return destIds.map((d) => {
      const list = commissions.filter((c) => (c.destacamento || 'REG-CENTRAL') === d);
      const activas = list.filter((c) => c.estado !== 'finalizada').length;
      const novedades = incidents.filter((i) => (i.destacamento || 'REG-CENTRAL') === d).length;
      const prevencion = preventionActivities.filter((p) => {
        if (d === 'VIAL-FALCON') return p.tipoActividad === 'dispositivo_vial';
        if (d === 'SSC-FALCON') return false;
        const sub = resolveSubregionFromMunicipioAndDest(p.municipio, null);
        return subregionToDest[sub] === d;
      }).length;
      const patrullas = patrolPoints.filter((pt) => (pt.destacamento || 'REG-CENTRAL') === d).length;
      return {
        name: getDestacamentoMeta(d).shortLabel,
        Novedades: novedades,
        Prevencion: prevencion + patrullas,
        Comisiones: activas,
      };
    });
  }, [commissions, incidents, preventionActivities, patrolPoints]);

  // Chart 2: Last 14 days incident trend
  const incidentTrendData = useMemo(() => {
    const days: Array<{ key: string; label: string; Novedades: number; Criticas: number }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      days.push({ key, label, Novedades: 0, Criticas: 0 });
    }

    const byKey = new Map(days.map((d) => [d.key, d]));
    for (const inc of scopedIncidents) {
      const dt = inc.createdAt?.toDate ? inc.createdAt.toDate() : null;
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const bucket = byKey.get(key);
      if (bucket) {
        bucket.Novedades += 1;
        if (inc.severidad === 'critica' || inc.severidad === 'alta') {
          bucket.Criticas += 1;
        }
      }
    }
    return days;
  }, [scopedIncidents]);

  // Snapshot preview for new Shift Handover
  const handoverSnapshot = useMemo(() => {
    const matchDest = (d?: DestacamentoId) =>
      hoDestacamento === 'SSC-FALCON' || (d || 'REG-CENTRAL') === hoDestacamento;
    const activeComms = commissions.filter(
      (c) => matchDest(c.destacamento) && c.estado !== 'finalizada'
    );
    const openIncs = incidents.filter(
      (i) => matchDest(i.destacamento) && i.estado !== 'cerrada'
    );
    const weaponIssues = commissions.filter(
      (c) =>
        matchDest(c.destacamento) &&
        c.estado === 'finalizada' &&
        c.armamentoRetornadoConforme === false
    );
    const resumen =
      activeComms.length === 0
        ? 'Sin comisiones activas al momento del relevo.'
        : activeComms
            .map(
              (c) =>
                `• ${c.codigo} (${c.destacamento || 'SSC-FALCON'}) — ${c.jefeGrado} ${c.jefeNombre} · ${c.sector} · ${c.efectivos.length} eff / ${c.armamento.length} armas`
            )
            .join('\n')
            .slice(0, 1180);

    return {
      comisionesActivasCount: activeComms.length,
      comisionesActivasResumen: resumen,
      efectivosEnCampo: activeComms.reduce((acc, c) => acc + c.efectivos.length, 0),
      armasEnCampo: activeComms.reduce((acc, c) => acc + c.armamento.length, 0),
      novedadesAbiertasCount: openIncs.length,
      armamentoNovedadCount: weaponIssues.length,
    };
  }, [commissions, incidents, hoDestacamento]);

  const handleSubmitHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    setHoError(null);
    if (hoEntrante.trim().length < 2) {
      setHoError('Indica el grado y nombre completo del Oficial de Guardia Entrante.');
      return;
    }
    setHoSaving(true);
    try {
      await onCreateShiftHandover({
        destacamento: hoDestacamento,
        turno: hoTurno,
        oficialSaliente: officerLabel.slice(0, 120),
        oficialSalienteCedula: (officerCedula || '').slice(0, 24),
        oficialEntrante: hoEntrante.trim().slice(0, 120),
        oficialEntranteCedula: hoEntranteCedula.trim().slice(0, 24),
        ...handoverSnapshot,
        observacionesRelevo:
          hoObservaciones.trim().slice(0, 1000) ||
          'Sin novedad especial al momento de la entrega de guardia.',
      });
      setHoEntrante('');
      setHoEntranteCedula('V-');
      setHoObservaciones('');
      setHandoverFormOpen(false);
    } catch (err) {
      setHoError(
        err instanceof Error ? err.message : 'No se pudo registrar el acta de relevo.'
      );
    } finally {
      setHoSaving(false);
    }
  };

  const latestOvsReport = useMemo(() => {
    if (ovsReports.length === 0) return null;
    return [...ovsReports].sort((a, b) => (b.year - a.year) || (b.weekNumber - a.weekNumber))[0];
  }, [ovsReports]);

  const wrapperClass = presentationMode
    ? 'fixed inset-0 z-50 bg-[#070B10] overflow-y-auto p-5 md:p-8 space-y-6'
    : 'p-4 md:p-6 max-w-7xl mx-auto space-y-6';

  return (
    <div className={wrapperClass}>
      {/* Executive Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <img
            src="/assets/escudo-ssc-falcon.png"
            alt="Escudo Secretaría de Seguridad Ciudadana Estado Falcón"
            className="w-13 h-13 object-contain shrink-0 drop-shadow-md"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl md:text-3xl font-bold text-white leading-none">
                Sala Situacional — SSC Estado Falcón
              </h1>
              {presentationMode && (
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-emerald-950 border border-emerald-500/60 text-emerald-300">
                  Modo Presentación
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Tablero Ejecutivo de Mando, Cumplimiento Operativo y Relevo de Guardia ·{' '}
              <span className="font-mono-tabular text-slate-300">
                {formatDateVE(clockNow)} VET
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-[#111822] border border-slate-800 rounded-md p-1">
            <button
              type="button"
              onClick={() => onSelectDestacamento('ALL')}
              className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                selectedDestacamento === 'ALL'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              SSC Todos
            </button>
            {OPERATIONAL_DESTACAMENTOS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDestacamento(d)}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  selectedDestacamento === d
                    ? 'bg-[#1F2D40] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {getDestacamentoMeta(d).shortLabel}
              </button>
            ))}
          </div>

          {onOpenSitrep && (
            <button
              type="button"
              onClick={onOpenSitrep}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/60 text-white rounded-md shadow-md cursor-pointer transition-colors"
              title="Generar Parte Situacional Automatizado (SITREP) con desglose por organismo OSC, KPIs y exportación a PDF/WhatsApp/Telegram"
            >
              <FileBarChart2 className="w-4 h-4" />
              Generar Parte Situacional (24h)
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDailyReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#233248] border border-slate-700 text-slate-200 rounded-md cursor-pointer"
            title="Ver parte consolidado de comisiones y exportar PDF oficial"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-400" />
            Parte Diario / PDF
          </button>

          {isCommandAdmin && onExportFullBackup && !presentationMode && (
            <button
              type="button"
              onClick={onExportFullBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#233248] border border-slate-700 text-slate-200 rounded-md cursor-pointer"
              title="Exportar respaldo integral JSON de comisiones, novedades, unidades y relevos"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              Respaldo JSON
            </button>
          )}

          {isCommandAdmin && onRunDataAudit && !presentationMode && (
            <button
              type="button"
              onClick={onRunDataAudit}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-950/80 hover:bg-amber-900/90 border border-amber-500/60 text-amber-200 rounded-md cursor-pointer"
              title="Ejecutar auditoría de datos para detectar comisiones huérfanas y ubicaciones en vivo sin comisión activa"
            >
              <Database className="w-3.5 h-3.5 text-amber-300" />
              Auditoría de Datos
            </button>
          )}

          <button
            type="button"
            onClick={() => setPresentationMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
              presentationMode
                ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                : 'bg-[#192332] hover:bg-[#233248] border-slate-700 text-emerald-200'
            }`}
            title={presentationMode ? 'Salir de Modo Presentación (ESC)' : 'Proyectar en Pantalla Completa para Comando Superior'}
          >
            {presentationMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Salir Presentación
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Modo Presentación
              </>
            )}
          </button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-[#111822] border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Fuerza en Campo</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-white">
            {metrics.activePersonnel}
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.activeWeapons} armas · {metrics.activeCount} comisiones
          </div>
        </div>

        <div className="bg-[#111822] border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Cierres / Vo.Bo.</span>
            <ShieldCheck className="w-4 h-4 text-sky-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-sky-300">
            {metrics.vistoBuenoRate !== null ? `${metrics.vistoBuenoRate}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.finalizedCount > 0
              ? `${metrics.withVistoBuenoCount}/${metrics.finalizedCount} firmadas (${metrics.pendingVistoBueno} pend.)`
              : 'Sin comisiones cerradas aún'}
          </div>
        </div>

        <div className="bg-[#111822] border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Novedades Activas</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-amber-300">
            {metrics.openIncidents}
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.criticalIncidents} críticas · {scopedIncidents.length} total
          </div>
        </div>

        <div className="bg-[#111822] border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Resultados / Det.</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-emerald-300">
            {metrics.totalDetenidos}
          </div>
          <div className="text-[11px] text-slate-400">
            {verificationLogs.length} chequeos · {metrics.wantedHits} solicitados
          </div>
        </div>

        <div className="bg-[#111822] border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Prevención / Unidades</span>
            <Truck className="w-4 h-4 text-teal-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-teal-300">
            {metrics.preventionCount}
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.preventionCitizens.toLocaleString('es-VE')} abord. · {metrics.unitsOperative} sedes OSC
          </div>
        </div>

        <div
          className={`rounded-lg p-3.5 space-y-1 border ${
            metrics.activeSos > 0 || metrics.weaponIssues > 0 || metrics.staleCount > 0
              ? 'bg-red-950/35 border-red-500/50'
              : 'bg-[#111822] border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Alertas Mando</span>
            <ShieldAlert
              className={`w-4 h-4 ${
                metrics.activeSos > 0 || metrics.weaponIssues > 0
                  ? 'text-red-400'
                  : 'text-emerald-400'
              }`}
            />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-white">
            {metrics.activeSos + metrics.weaponIssues + metrics.staleCount}
          </div>
          <div className="text-[11px] text-slate-300">
            {metrics.activeSos} SOS · {metrics.staleCount} sin rep. · {metrics.weaponIssues} parque
          </div>
        </div>
      </div>

      {/* 30-Day Executive Sector Analytics: Response Time & Incident Volume */}
      <SectorResponseAnalytics
        incidents={scopedIncidents}
        selectedDestacamento={selectedDestacamento}
        presentationMode={presentationMode}
        onSelectAllDestacamentos={() => onSelectDestacamento('ALL')}
        onLocateCoords={onLocateCoords}
      />

      {/* Compact Cross-Module Access Bar (Avoids duplicating full OVS Panel that lives in Delitos & Histórico) */}
      {(onOpenOvsSection || onOpenPreventionModule) && !presentationMode && (
        <div className="bg-[#111822] border border-slate-800 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileBarChart2 className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">
                Observatorio Venezolano de Seguridad (OVS) y Gestión Preventiva
              </div>
              <div className="text-[11px] text-slate-400">
                {latestOvsReport
                  ? `Último boletín OVS cargado: Semana ${latestOvsReport.weekNumber} (${latestOvsReport.year}) · ${ovsReports.length} reporte(s) registrados`
                  : 'Consulta los boletines semanales OVS en Delitos & Histórico o el balance preventivo territorial'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenPreventionModule && (
              <button
                type="button"
                onClick={onOpenPreventionModule}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-950/70 hover:bg-teal-900/80 border border-teal-500/45 text-teal-200 cursor-pointer whitespace-nowrap transition-colors"
              >
                Ver Prevención ({metrics.preventionCount}) →
              </button>
            )}
            {onOpenOvsSection && (
              <button
                type="button"
                onClick={onOpenOvsSection}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#192332] hover:bg-[#233248] border border-slate-700 text-sky-200 cursor-pointer whitespace-nowrap transition-colors"
              >
                Abrir Boletines OVS →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111822] border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-400" />
                Actividad Operativa y Preventiva por Eje Territorial
              </h2>
              <p className="text-[11px] text-slate-400">
                Incidencias registradas, despliegues/patrullajes preventivos y comisiones activas por eje
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={destacamentoChartData}
                margin={{ top: 8, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1117',
                    borderColor: '#334155',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Prevencion" name="Prevención / Patrullaje" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Novedades" name="Novedades" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Comisiones" name="Comisiones Activas" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#111822] border border-slate-800 rounded-lg p-4 space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Evolución de Novedades (Últimos 14 Días)
            </h2>
            <p className="text-[11px] text-slate-400">
              Incidencia total diaria vs. eventos de severidad Alta/Crítica
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={incidentTrendData}
                margin={{ top: 8, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1117',
                    borderColor: '#334155',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Novedades" fill="#38BDF8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Criticas" name="Alta / Crítica" fill="#EF4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Digital Shift Handover (Libro de Entrega y Recepción de Guardia) */}
      <section className="bg-[#111822] border border-slate-800 rounded-lg p-4 md:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-400" />
              Libro Digital de Entrega y Recepción de Guardia
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Formaliza el relevo de guardia congelando comisiones activas, fuerza/armamento en calle y novedades pendientes con firma digital y acta PDF imprimible.
            </p>
          </div>
          {canOperate && !presentationMode && (
            <button
              type="button"
              onClick={() => setHandoverFormOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer shrink-0"
            >
              <Shield className="w-3.5 h-3.5" />
              {handoverFormOpen ? 'Cancelar Relevo' : 'Registrar Entrega de Guardia'}
            </button>
          )}
        </div>

        {/* New Shift Handover Form */}
        {handoverFormOpen && canOperate && (
          <form
            onSubmit={handleSubmitHandover}
            className="bg-[#0B1117] border border-emerald-500/40 rounded-lg p-4 space-y-4"
          >
            {hoError && (
              <div className="p-2.5 rounded bg-red-950/70 border border-red-500/40 text-xs text-red-200">
                {hoError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Ámbito / Unidad</label>
                <select
                  value={hoDestacamento}
                  onChange={(e) => setHoDestacamento(e.target.value as DestacamentoId)}
                  className="w-full bg-[#111822] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="SSC-FALCON">SSC Falcón (Todo el Estado)</option>
                  <option value="REG-CENTRAL">Eje Central (Coro / Miranda)</option>
                  <option value="REG-PARAGUANA">Eje Península (Punto Fijo)</option>
                  <option value="REG-COSTA">Eje Oriental (Tucacas)</option>
                  <option value="REG-OCCIDENTE">Eje Occidental (Dabajuro)</option>
                  <option value="REG-SIERRA">Eje La Sierra (Churuguara)</option>
                  <option value="VIAL-FALCON">Patrullaje Vial Falcón</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Turno de Guardia</label>
                <select
                  value={hoTurno}
                  onChange={(e) => setHoTurno(e.target.value as ShiftTurnType)}
                  className="w-full bg-[#111822] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="24h">Guardia 24 Horas</option>
                  <option value="diurno">Turno Diurno</option>
                  <option value="nocturno">Turno Nocturno</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs text-slate-400 mb-1">
                  Funcionario Entrante (Jerarquía y Nombre)
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={hoEntrante}
                  onChange={(e) => setHoEntrante(e.target.value)}
                  placeholder="Ej. Com. Jefe Carlos Mendoza"
                  className="w-full bg-[#111822] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Cédula Entrante</label>
                <input
                  type="text"
                  maxLength={24}
                  value={hoEntranteCedula}
                  onChange={(e) => setHoEntranteCedula(e.target.value)}
                  placeholder="V-..."
                  className="w-full bg-[#111822] border border-slate-700 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Auto-captured situational snapshot */}
            <div className="rounded-md bg-[#111822] border border-slate-800 p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Corte Operativo Congelado al Relevo (Automático)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-[#0B1117] border border-slate-800 rounded px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[10px]">Comisiones Activas</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {handoverSnapshot.comisionesActivasCount}
                  </span>
                </div>
                <div className="bg-[#0B1117] border border-slate-800 rounded px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[10px]">Efectivos en Calle</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">
                    {handoverSnapshot.efectivosEnCampo}
                  </span>
                </div>
                <div className="bg-[#0B1117] border border-slate-800 rounded px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[10px]">Armamento en Calle</span>
                  <span className="font-mono-tabular font-bold text-amber-300">
                    {handoverSnapshot.armasEnCampo}
                  </span>
                </div>
                <div className="bg-[#0B1117] border border-slate-800 rounded px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[10px]">Novedades Abiertas</span>
                  <span className="font-mono-tabular font-bold text-sky-300">
                    {handoverSnapshot.novedadesAbiertasCount}
                  </span>
                </div>
              </div>
              <pre className="text-[11px] font-mono-tabular text-slate-300 whitespace-pre-wrap bg-[#0B1117] border border-slate-800 rounded p-2 max-h-28 overflow-y-auto">
                {handoverSnapshot.comisionesActivasResumen}
              </pre>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Consignas Especiales y Novedades del Relevo
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={hoObservaciones}
                onChange={(e) => setHoObservaciones(e.target.value)}
                placeholder="Detalle patrullas en mantenimiento, armamento pendiente por retorno, directrices de la Secretaría de Seguridad Ciudadana..."
                className="w-full bg-[#111822] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <span className="text-[11px] text-slate-400">
                Entrega: <strong className="text-slate-200">{officerLabel}</strong>
              </span>
              <button
                type="submit"
                disabled={hoSaving}
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
              >
                {hoSaving ? 'Registrando Acta...' : 'Firmar y Entregar Guardia'}
              </button>
            </div>
          </form>
        )}

        {/* Shift Handover History List */}
        {shiftHandovers.length === 0 ? (
          <div className="p-6 text-center rounded-md bg-[#0B1117] border border-dashed border-slate-800 text-xs text-slate-400">
            No se han registrado actas de Entrega de Guardia todavía. Pulsa &ldquo;Registrar Entrega de Guardia&rdquo; al culminar el turno para dejar constancia auditable.
          </div>
        ) : (
          <div className="space-y-2.5">
            {shiftHandovers.slice(0, 12).map((ho) => {
              const isReceived = Boolean(ho.recibidoPor);
              return (
                <div
                  key={ho.id}
                  className="bg-[#0B1117] border border-slate-800 rounded-lg p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            getDestacamentoMeta(ho.destacamento).badgeClass
                          }`}
                        >
                          {getDestacamentoMeta(ho.destacamento).shortLabel}
                        </span>
                        <span className="text-xs font-bold text-white">
                          {SHIFT_TURN_LABELS[ho.turno]}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-slate-400">
                          {formatDateVE(ho.createdAt?.toDate ? ho.createdAt.toDate() : null)}
                        </span>
                        {isReceived ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/90 border border-emerald-500/50 text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Recibida Conforme
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/90 border border-amber-500/50 text-amber-200">
                            <Clock className="w-3 h-3" />
                            Pendiente Firma Entrante
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-300">
                        <span className="text-slate-400">Saliente:</span>{' '}
                        <strong>{ho.oficialSaliente}</strong> →{' '}
                        <span className="text-slate-400">Entrante:</span>{' '}
                        <strong>{ho.oficialEntrante}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isReceived && canOperate && (isCommandAdmin || !currentUserUid || ho.ownerId !== currentUserUid) && (
                        <button
                          type="button"
                          disabled={signingHandoverId === ho.id}
                          onClick={async () => {
                            setSigningHandoverId(ho.id);
                            try {
                              await onReceiveShiftHandover(ho);
                            } finally {
                              setSigningHandoverId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {signingHandoverId === ho.id
                            ? 'Firmando...'
                            : 'Firmar Recepción'}
                        </button>
                      )}
                      {!isReceived && !isCommandAdmin && Boolean(currentUserUid) && ho.ownerId === currentUserUid && (
                        <span className="px-2 py-1 text-[10px] font-medium bg-slate-900 border border-slate-700 text-slate-400 rounded">
                          Esperando recepción de otro oficial
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => printShiftHandoverActaOfficial(ho)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#192332] hover:bg-[#243248] border border-slate-700 text-slate-200 rounded cursor-pointer"
                        title="Imprimir o guardar en PDF Oficial el Acta de Entrega de Guardia"
                      >
                        <Printer className="w-3.5 h-3.5 text-rose-300" />
                        Acta PDF
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-tabular text-slate-400">
                    <span>Comisiones activas: <strong className="text-slate-200">{ho.comisionesActivasCount}</strong></span>
                    <span>Efectivos: <strong className="text-emerald-300">{ho.efectivosEnCampo}</strong></span>
                    <span>Armas: <strong className="text-amber-300">{ho.armasEnCampo}</strong></span>
                    <span>Novedades abiertas: <strong className="text-sky-300">{ho.novedadesAbiertasCount}</strong></span>
                  </div>

                  {ho.observacionesRelevo && (
                    <p className="text-xs text-slate-300 bg-[#111822] border border-slate-800/80 rounded px-2.5 py-1.5">
                      {ho.observacionesRelevo}
                    </p>
                  )}

                  {ho.recibidoPor && (
                    <div className="text-[11px] text-emerald-300/90">
                      Recibida digitalmente por <strong>{ho.recibidoPor}</strong> ·{' '}
                      {formatDateVE(ho.recibidoAt?.toDate ? ho.recibidoAt.toDate() : null)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
