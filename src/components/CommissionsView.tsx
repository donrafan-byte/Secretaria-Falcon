import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileBarChart2,
  History,
  MapPin,
  Phone,
  Plus,
  Search,
  Share2,
  Shield,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import {
  COMMISSION_OUTCOME_LABELS,
  COMMISSION_OUTCOME_STYLES,
  COMMISSION_STATUS_LABELS,
  OPERATION_MODE_LABELS,
  getDestacamentoMeta,
  type Commission,
  type CommissionOutcomeCategory,
  type DestacamentoId,
} from '../types/operations';
import { formatCoords, sanitizePhoneForTel } from '../lib/geo';
import { DroneIcon } from './DroneIcon';
import type { CommissionInactivityInfo } from '../hooks/useCommissionInactivity';

interface CommissionsViewProps {
  commissions: Commission[];
  currentUserUid?: string;
  selectedDestacamento?: DestacamentoId | 'ALL';
  onSelectDestacamento?: (dest: DestacamentoId | 'ALL') => void;
  canOperate?: boolean;
  canEditAll?: boolean;
  isCommandAdmin?: boolean;
  canDelete?: boolean;
  canGiveVistoBueno?: boolean;
  inactivityMap?: Map<string, CommissionInactivityInfo>;
  canFinalizeCommission?: (commission: Commission) => boolean;
  onNewCommission: () => void;
  onEditCommission: (commission: Commission) => void;
  onFinalizeCommission: (commission: Commission) => void;
  onGiveVistoBueno?: (commission: Commission) => void;
  onOpenDailyReport?: () => void;
  onLocateCommission: (commission: Commission) => void;
  onOpenSupportModal: (commission: Commission) => void;
  onShareCommission: (commission: Commission) => void;
  onDeleteCommission: (commission: Commission) => void;
}

type ViewTab = 'activas' | 'historico';
type HistoryStatusFilter = 'all' | 'finalizada' | 'activas';
type HistoryDateFilter = 'all' | 'today' | '7d' | '30d';

function formatTimestampShort(ts?: { toDate?: () => Date }): string {
  if (!ts?.toDate) return '—';
  try {
    return ts.toDate().toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '—';
  }
}

function getCommissionSortTime(comm: Commission): number {
  const closedMs = comm.finalizadaAt?.toDate ? comm.finalizadaAt.toDate().getTime() : 0;
  const createdMs = comm.createdAt?.toDate ? comm.createdAt.toDate().getTime() : 0;
  const updatedMs = comm.updatedAt?.toDate ? comm.updatedAt.toDate().getTime() : 0;
  return Math.max(closedMs, createdMs, updatedMs);
}

function getAuthorizationDate(comm: Commission): Date | null {
  if (comm.createdAt?.toDate) return comm.createdAt.toDate();
  if (comm.updatedAt?.toDate) return comm.updatedAt.toDate();
  return null;
}

function sanitizeCsvCell(value: string | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const CommissionsView: React.FC<CommissionsViewProps> = ({
  commissions,
  currentUserUid = '',
  selectedDestacamento = 'ALL',
  onSelectDestacamento,
  canOperate = true,
  canEditAll = false,
  isCommandAdmin = false,
  canDelete = true,
  canGiveVistoBueno = false,
  inactivityMap,
  canFinalizeCommission,
  onNewCommission,
  onEditCommission,
  onFinalizeCommission,
  onGiveVistoBueno,
  onOpenDailyReport,
  onLocateCommission,
  onOpenSupportModal,
  onShareCommission,
  onDeleteCommission,
}) => {
  const [viewTab, setViewTab] = useState<ViewTab>('activas');
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<
    'all' | 'terrestre' | 'lacustre' | 'aereo_dron' | 'apoyo'
  >('all');

  // Historical ledger filters
  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>('all');
  const [historyOutcome, setHistoryOutcome] = useState<CommissionOutcomeCategory | 'all'>('all');
  const [historyRange, setHistoryRange] = useState<HistoryDateFilter>('all');
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const canFinalize = (comm: Commission) => {
    if (comm.estado === 'finalizada') return false;
    if (canFinalizeCommission) return canFinalizeCommission(comm);
    return canOperate;
  };

  const activeCommissionsAll = useMemo(
    () => commissions.filter((c) => c.estado !== 'finalizada'),
    [commissions]
  );

  const finalizedCommissionsAll = useMemo(
    () => commissions.filter((c) => c.estado === 'finalizada'),
    [commissions]
  );

  const filteredActive = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeCommissionsAll.filter((c) => {
      if (
        selectedDestacamento !== 'ALL' &&
        (c.destacamento || 'REG-CENTRAL') !== selectedDestacamento
      ) {
        return false;
      }
      if (modeFilter === 'terrestre' && c.modalidad !== 'terrestre') return false;
      if (modeFilter === 'lacustre' && c.modalidad !== 'lacustre') return false;
      if (modeFilter === 'aereo_dron' && c.modalidad !== 'aereo_dron') return false;
      if (modeFilter === 'apoyo' && !c.alertaApoyo && c.estado !== 'apoyo_requerido') return false;

      if (!q) return true;
      const inWeapons = c.armamento.some(
        (w) => w.serial.toLowerCase().includes(q) || w.tipo.toLowerCase().includes(q)
      );
      const inPersonnel = c.efectivos.some(
        (e) => e.nombre.toLowerCase().includes(q) || e.cedula.toLowerCase().includes(q)
      );
      return (
        c.codigo.toLowerCase().includes(q) ||
        c.nombre.toLowerCase().includes(q) ||
        (c.destacamento || '').toLowerCase().includes(q) ||
        (c.compania || '').toLowerCase().includes(q) ||
        (c.puesto || '').toLowerCase().includes(q) ||
        (c.autorizadaPor || '').toLowerCase().includes(q) ||
        c.jefeNombre.toLowerCase().includes(q) ||
        c.jefeCedula.toLowerCase().includes(q) ||
        c.vehiculoTipo.toLowerCase().includes(q) ||
        c.vehiculoPlaca.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q) ||
        inWeapons ||
        inPersonnel
      );
    });
  }, [activeCommissionsAll, query, modeFilter, selectedDestacamento]);

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return [...commissions]
      .filter((c) => {
        if (
          selectedDestacamento !== 'ALL' &&
          (c.destacamento || 'REG-CENTRAL') !== selectedDestacamento
        ) {
          return false;
        }
        if (historyStatus === 'finalizada' && c.estado !== 'finalizada') return false;
        if (historyStatus === 'activas' && c.estado === 'finalizada') return false;
        if (historyOutcome !== 'all' && c.resultadoCategoria !== historyOutcome) {
          return false;
        }
        if (historyRange !== 'all') {
          const authDate = getAuthorizationDate(c);
          if (!authDate) return false;
          const time = authDate.getTime();
          if (historyRange === 'today' && time < startOfToday.getTime()) return false;
          if (historyRange === '7d' && nowMs - time > 7 * 24 * 60 * 60 * 1000) return false;
          if (historyRange === '30d' && nowMs - time > 30 * 24 * 60 * 60 * 1000) return false;
        }

        if (!q) return true;
        const inWeapons = c.armamento.some(
          (w) => w.serial.toLowerCase().includes(q) || w.tipo.toLowerCase().includes(q)
        );
        const inPersonnel = c.efectivos.some(
          (e) => e.nombre.toLowerCase().includes(q) || e.cedula.toLowerCase().includes(q)
        );
        return (
          c.codigo.toLowerCase().includes(q) ||
          c.nombre.toLowerCase().includes(q) ||
          (c.destacamento || '').toLowerCase().includes(q) ||
          (c.compania || '').toLowerCase().includes(q) ||
          (c.puesto || '').toLowerCase().includes(q) ||
          (c.autorizadaPor || '').toLowerCase().includes(q) ||
          (c.finalizadaPor || '').toLowerCase().includes(q) ||
          (c.resultadoResumen || '').toLowerCase().includes(q) ||
          (c.incautacionesResumen || '').toLowerCase().includes(q) ||
          c.jefeNombre.toLowerCase().includes(q) ||
          c.jefeCedula.toLowerCase().includes(q) ||
          c.vehiculoPlaca.toLowerCase().includes(q) ||
          c.sector.toLowerCase().includes(q) ||
          inWeapons ||
          inPersonnel
        );
      })
      .sort((a, b) => getCommissionSortTime(b) - getCommissionSortTime(a));
  }, [
    commissions,
    query,
    selectedDestacamento,
    historyStatus,
    historyOutcome,
    historyRange,
  ]);

  const totalPersonnel = activeCommissionsAll.reduce(
    (acc, c) => acc + c.efectivos.length,
    0
  );
  const totalWeapons = activeCommissionsAll.reduce(
    (acc, c) => acc + c.armamento.length,
    0
  );
  const activeLacustre = activeCommissionsAll.filter(
    (c) => c.modalidad === 'lacustre'
  ).length;
  const activeTerrestre = activeCommissionsAll.filter(
    (c) => c.modalidad === 'terrestre'
  ).length;
  const activeDrone = activeCommissionsAll.filter(
    (c) => c.modalidad === 'aereo_dron'
  ).length;

  // Historical KPIs
  const totalSinNovedad = finalizedCommissionsAll.filter(
    (c) => c.resultadoCategoria === 'sin_novedad'
  ).length;
  const totalDetenidosHistorico = finalizedCommissionsAll.reduce(
    (acc, c) => acc + (c.detenidosCount ?? 0),
    0
  );
  const totalConNovedadOProc = finalizedCommissionsAll.filter(
    (c) => c.resultadoCategoria && c.resultadoCategoria !== 'sin_novedad'
  ).length;

  const handleExportHistoryCsv = () => {
    const headers = [
      'Código',
      'Nombre',
      'Región / CCP',
      'Estación Policial',
      'Puesto',
      'Modalidad',
      'Estado',
      'Fecha Autorización',
      'Autorizada Por',
      'Jefe de Comisión',
      'Cédula Jefe',
      'Teléfono Jefe',
      'Sector',
      'Cuadrante',
      'Vehículo',
      'Placa',
      'Efectivos',
      'Armamento (Piezas)',
      'Fecha Finalización',
      'Finalizada Por',
      'Categoría Resultado',
      'Detenidos',
      'Incautaciones / Retenciones',
      'Retorno Armamento',
      'Novedad Retorno',
      'Visto Bueno Comando',
      'Fecha Visto Bueno',
      'Resumen Resultado',
    ];

    const rows = filteredHistory.map((c) => [
      c.codigo,
      c.nombre,
      c.destacamento || 'REG-CENTRAL',
      c.compania || '',
      c.puesto || '',
      OPERATION_MODE_LABELS[c.modalidad],
      COMMISSION_STATUS_LABELS[c.estado],
      formatTimestampShort(c.createdAt),
      c.autorizadaPor || 'SSC Falcón / Polifalcón',
      `${c.jefeGrado} ${c.jefeNombre}`,
      c.jefeCedula,
      c.jefeTelefono,
      c.sector,
      c.cuadrantePaz || '',
      c.vehiculoTipo,
      c.vehiculoPlaca,
      c.efectivos.length,
      c.armamento.length,
      formatTimestampShort(c.finalizadaAt),
      c.finalizadaPor || '',
      c.resultadoCategoria ? COMMISSION_OUTCOME_LABELS[c.resultadoCategoria] : '',
      c.detenidosCount ?? 0,
      c.incautacionesResumen || '',
      c.armamentoRetornadoConforme === undefined
        ? ''
        : c.armamentoRetornadoConforme
          ? 'Conforme'
          : 'Con Novedad',
      c.novedadArmamentoRetorno || '',
      c.vistoBuenoPor || '',
      formatTimestampShort(c.vistoBuenoAt),
      c.resultadoResumen || '',
    ]);

    const csvLines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ];
    const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const filename = `historial_comisiones_ssc_falcon_${now.getFullYear()}-${pad(
      now.getMonth() + 1
    )}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.csv`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setCsvNotice(`Historial exportado (${filteredHistory.length} registros): ${filename}`);
    window.setTimeout(() => setCsvNotice(null), 5000);
  };

  return (
    <div className="max-w-[1440px] mx-auto p-6 space-y-6">
      {/* Header & View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Comisiones, Cierre Operativo y Registro Histórico
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Control en campo de comisiones de la Policía del Estado Falcón (Polifalcón), finalización con resultado por el Jefe de Comisión e historial autorizado bajo rectoría de la SSC Falcón.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 bg-[#111822] border border-slate-800 rounded-md p-1">
            <button
              type="button"
              onClick={() => setViewTab('activas')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'activas'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              Activas ({activeCommissionsAll.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab('historico')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'historico'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Registro Histórico ({commissions.length})
            </button>
          </div>

          {onOpenDailyReport && (
            <button
              type="button"
              onClick={onOpenDailyReport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] border border-sky-500/40 text-sky-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4 text-sky-300" />
              Parte Diario 24h
            </button>
          )}

          {canOperate && (
            <button
              type="button"
              onClick={onNewCommission}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Autorizar / Desplegar Comisión
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip (context-aware for Activas vs Histórico) */}
      {viewTab === 'activas' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Comisiones Activas</div>
            <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
              {activeCommissionsAll.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {activeTerrestre} Terrestres · {activeLacustre} Marítimas
              {activeDrone > 0 ? ` · ${activeDrone} Dron` : ''}
            </div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Efectivos en Campo</div>
            <div className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-1">
              {totalPersonnel}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Funcionarios policiales asignados</div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Armamento Controlado</div>
            <div className="font-mono-tabular text-2xl font-bold text-amber-300 mt-1">
              {totalWeapons}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Piezas con serial verificado</div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Alertas de Apoyo (SOS)</div>
            <div className="font-mono-tabular text-2xl font-bold text-red-400 mt-1">
              {activeCommissionsAll.filter((c) => c.alertaApoyo).length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Finalizadas acumuladas: {finalizedCommissionsAll.length}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Total Comisiones Autorizadas</div>
            <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
              {commissions.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {activeCommissionsAll.length} activas · {finalizedCommissionsAll.length} finalizadas
            </div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Finalizadas con Resultado</div>
            <div className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-1">
              {finalizedCommissionsAll.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalSinNovedad} sin novedad · {totalConNovedadOProc} con novedad/proc.
            </div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Detenidos en Procedimientos</div>
            <div className="font-mono-tabular text-2xl font-bold text-amber-300 mt-1">
              {totalDetenidosHistorico}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Acumulado en cierres de comisión</div>
          </div>
          <div className="bg-[#111822] border border-slate-800 rounded-md p-4">
            <div className="text-xs text-slate-400">Tasa de Cierre Documentado</div>
            <div className="font-mono-tabular text-2xl font-bold text-sky-400 mt-1">
              {commissions.length > 0
                ? `${Math.round((finalizedCommissionsAll.length / commissions.length) * 100)}%`
                : '0%'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Comisiones con parte de cierre</div>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                viewTab === 'activas'
                  ? 'Buscar por código, jefe, placa, efectivo o serial de arma...'
                  : 'Buscar por código, jefe, autorizada por, resultado, serial...'
              }
              className="w-full bg-[#111822] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {onSelectDestacamento && (
            <div className="flex items-center gap-1 bg-[#111822] border border-slate-800 rounded-md p-1 overflow-x-auto">
              {(
                [
                  'ALL',
                  'REG-CENTRAL',
                  'REG-PARAGUANA',
                  'REG-COSTA',
                  'REG-SIERRA',
                  'REG-OCCIDENTE',
                  'VIAL-FALCON',
                ] as const
              ).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDestacamento(d)}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    selectedDestacamento === d
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d === 'ALL' ? 'SSC Todos' : getDestacamentoMeta(d).shortLabel}
                </button>
              ))}
            </div>
          )}

          {viewTab === 'activas' ? (
            <div className="flex items-center gap-1 bg-[#111822] border border-slate-800 rounded-md p-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'terrestre', label: 'Terrestres' },
                  { id: 'lacustre', label: 'Marítimas' },
                  { id: 'aereo_dron', label: 'Drones (VANT)' },
                  { id: 'apoyo', label: 'En Apoyo (SOS)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setModeFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    modeFilter === f.id
                      ? 'bg-[#1F2D40] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              disabled={filteredHistory.length === 0}
              onClick={handleExportHistoryCsv}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] disabled:opacity-40 border border-sky-500/40 text-sky-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Historial CSV ({filteredHistory.length})
            </button>
          )}
        </div>

        {/* Extra filter bar for Historical Registry */}
        {viewTab === 'historico' && (
          <div className="flex flex-wrap items-center gap-2 bg-[#111822] border border-slate-800 rounded-md p-2.5">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Todas Autorizadas' },
                  { id: 'finalizada', label: 'Finalizadas' },
                  { id: 'activas', label: 'En Curso / Activas' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setHistoryStatus(st.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    historyStatus === st.id
                      ? 'bg-[#1F2D40] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-slate-800 hidden sm:block" />

            <select
              value={historyOutcome}
              onChange={(e) =>
                setHistoryOutcome(e.target.value as CommissionOutcomeCategory | 'all')
              }
              aria-label="Filtrar por resultado"
              className="bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Todos los resultados</option>
              {(Object.keys(COMMISSION_OUTCOME_LABELS) as CommissionOutcomeCategory[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {COMMISSION_OUTCOME_LABELS[key]}
                  </option>
                )
              )}
            </select>

            <div className="inline-flex items-center gap-1 ml-auto">
              <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
              {(
                [
                  { id: 'all', label: 'Todo' },
                  { id: 'today', label: 'Hoy' },
                  { id: '7d', label: '7 días' },
                  { id: '30d', label: '30 días' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setHistoryRange(r.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    historyRange === r.id
                      ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {csvNotice && (
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{csvNotice}</span>
          </div>
        )}
      </div>

      {/* ACTIVE COMMISSIONS VIEW */}
      {viewTab === 'activas' && (
        <>
          {filteredActive.length === 0 ? (
            <div className="bg-[#111822] border border-slate-800 rounded-md p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">
                No se encontraron comisiones activas con los criterios actuales.
              </p>
              <div className="flex items-center justify-center gap-2">
                {finalizedCommissionsAll.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewTab('historico')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] text-sky-100 rounded-md cursor-pointer"
                  >
                    <History className="w-4 h-4" />
                    Ver Registro Histórico ({commissions.length})
                  </button>
                )}
                {canOperate && (
                  <button
                    type="button"
                    onClick={onNewCommission}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Crear Comisión
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredActive.map((comm) => {
                const isSos = comm.alertaApoyo || comm.estado === 'apoyo_requerido';
                const isLacustre = comm.modalidad === 'lacustre';
                const allowFinalize = canFinalize(comm);
                return (
                  <div
                    key={comm.id}
                    className={`bg-[#111822] border rounded-md p-4 space-y-4 ${
                      isSos ? 'border-red-500/70' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              getDestacamentoMeta(comm.destacamento, 'REG-CENTRAL').badgeClass
                            }`}
                          >
                            {getDestacamentoMeta(comm.destacamento, 'REG-CENTRAL').shortLabel}
                          </span>
                          <span className="font-mono-tabular font-bold text-white">
                            {comm.codigo}
                          </span>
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
                              <DroneIcon className="w-3.5 h-3.5" />
                            ) : isLacustre ? (
                              <Anchor className="w-3.5 h-3.5" />
                            ) : (
                              <Truck className="w-3.5 h-3.5" />
                            )}
                            {OPERATION_MODE_LABELS[comm.modalidad]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={isSos ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                            {COMMISSION_STATUS_LABELS[comm.estado]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {formatCoords(comm.lat, comm.lng)}
                          </span>
                          {inactivityMap?.get(comm.id) && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                inactivityMap.get(comm.id)?.severity === 'critical'
                                  ? 'bg-red-950/80 border border-red-500/50 text-red-200'
                                  : 'bg-amber-950/80 border border-amber-500/50 text-amber-200'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              {inactivityMap.get(comm.id)?.label}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-xl font-bold text-white">
                          {comm.nombre}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                          {(comm.compania || comm.puesto) && (
                            <span>
                              {comm.compania}
                              {comm.puesto ? ` · ${comm.puesto}` : ''}
                            </span>
                          )}
                          {comm.autorizadaPor && (
                            <span>
                              Autorizada por:{' '}
                              <span className="text-slate-200 font-medium">
                                {comm.autorizadaPor}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300">
                          <span className="text-slate-400">Jefe:</span>{' '}
                          <span className="font-semibold text-white">
                            {comm.jefeGrado} {comm.jefeNombre}
                          </span>{' '}
                          <span className="text-slate-400 font-mono-tabular">
                            ({comm.jefeCedula} · {comm.jefeTelefono})
                          </span>
                          {' · '}
                          <span className="text-slate-400">Unidad:</span> {comm.vehiculoTipo} (
                          <span className="font-mono-tabular">{comm.vehiculoPlaca}</span>)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={`tel:${sanitizePhoneForTel(comm.jefeTelefono)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Llamar Jefe
                        </a>
                        <button
                          type="button"
                          onClick={() => onLocateCommission(comm)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#192332] hover:bg-[#233247] text-slate-100 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Ver en Mapa
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareCommission(comm)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14364F]/80 hover:bg-[#1B496B] border border-sky-500/35 text-sky-200 rounded-md cursor-pointer whitespace-nowrap transition-colors"
                          title="Generar reporte resumido para WhatsApp, Telegram o descargar (PNG / TXT)"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Reporte / Compartir
                        </button>
                        {allowFinalize && (
                          <button
                            type="button"
                            onClick={() => onFinalizeCommission(comm)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 border border-emerald-400/40 text-white rounded-md cursor-pointer whitespace-nowrap transition-colors"
                            title="Finalizar comisión y registrar resultado operativo"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Finalizar
                          </button>
                        )}
                        {canOperate &&
                          comm.estado !== 'finalizada' &&
                          (isCommandAdmin || canEditAll || comm.ownerId === currentUserUid) && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenSupportModal(comm)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                                isSos
                                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                  : 'bg-red-600/90 hover:bg-red-500 text-white'
                              }`}
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {isSos ? 'Resolver SOS' : 'Pedir Apoyo'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCommission(comm)}
                              className="p-1.5 text-slate-400 hover:text-white bg-[#192332] rounded-md cursor-pointer"
                              title="Editar"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {(isCommandAdmin || (canDelete && comm.ownerId === currentUserUid)) && (
                          <button
                            type="button"
                            onClick={() => onDeleteCommission(comm)}
                            className="p-1.5 text-slate-500 hover:text-red-400 bg-[#192332] rounded-md cursor-pointer"
                            title="Eliminar registro"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Personnel & Weapon Serials Split */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-400 mb-2">
                          Efectivos Integrantes ({comm.efectivos.length})
                        </div>
                        <div className="space-y-1 text-xs">
                          {comm.efectivos.map((e, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                            >
                              <span className="text-slate-100">
                                {e.grado} {e.nombre}
                              </span>
                              <span className="text-slate-400 font-mono-tabular text-[11px]">
                                {e.cedula} · {e.rol}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] font-semibold text-slate-400 mb-2">
                          Armamento y Seriales ({comm.armamento.length})
                        </div>
                        <div className="space-y-1 text-xs">
                          {comm.armamento.map((w, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                            >
                              <span className="text-slate-200 truncate">{w.tipo}</span>
                              <span className="font-mono-tabular text-amber-300 font-semibold text-[11px] shrink-0">
                                {w.serial}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* HISTORICAL REGISTRY OF ALL AUTHORIZED COMMISSIONS */}
      {viewTab === 'historico' && (
        <>
          {filteredHistory.length === 0 ? (
            <div className="bg-[#111822] border border-slate-800 rounded-md p-10 text-center space-y-2">
              <History className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                No hay comisiones autorizadas que coincidan con los filtros del historial.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((comm) => {
                const isDone = comm.estado === 'finalizada';
                const isSos = comm.alertaApoyo || comm.estado === 'apoyo_requerido';
                const destMeta = getDestacamentoMeta(comm.destacamento, 'REG-CENTRAL');
                const allowFinalize = canFinalize(comm);

                return (
                  <div
                    key={comm.id}
                    className={`bg-[#111822] border rounded-md p-4 space-y-3 ${
                      isDone
                        ? 'border-emerald-500/30'
                        : isSos
                          ? 'border-red-500/60'
                          : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${destMeta.badgeClass}`}>
                            {destMeta.shortLabel}
                          </span>
                          <span className="font-mono-tabular font-bold text-white">
                            {comm.codigo}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                              isDone
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                                : isSos
                                  ? 'bg-red-950/80 text-red-200 border border-red-500/50'
                                  : 'bg-sky-950/70 text-sky-300 border border-sky-500/40'
                            }`}
                          >
                            {isDone && <CheckCircle2 className="w-3 h-3" />}
                            {COMMISSION_STATUS_LABELS[comm.estado]}
                          </span>
                          {comm.resultadoCategoria && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                COMMISSION_OUTCOME_STYLES[comm.resultadoCategoria]
                              }`}
                            >
                              {COMMISSION_OUTCOME_LABELS[comm.resultadoCategoria]}
                            </span>
                          )}
                          <span className="text-[11px] font-mono-tabular text-slate-400">
                            Autorizada: {formatTimestampShort(comm.createdAt)}
                          </span>
                        </div>

                        <h3 className="font-display text-lg font-bold text-white">
                          {comm.nombre}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                          <span>
                            <span className="text-slate-500">Jefe:</span>{' '}
                            <span className="font-semibold text-white">
                              {comm.jefeGrado} {comm.jefeNombre}
                            </span>{' '}
                            <span className="text-slate-400 font-mono-tabular text-[11px]">
                              ({comm.jefeCedula})
                            </span>
                          </span>
                          <span>
                            <span className="text-slate-500">Autorizada por:</span>{' '}
                            <span className="text-slate-200">
                              {comm.autorizadaPor || 'SSC Falcón / Polifalcón'}
                            </span>
                          </span>
                          <span>
                            <span className="text-slate-500">Sector:</span> {comm.sector}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                          {(comm.compania || comm.puesto) && (
                            <span>
                              {comm.compania}
                              {comm.puesto ? ` · ${comm.puesto}` : ''}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-sky-400" />
                            {comm.efectivos.length} efectivos
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Shield className="w-3 h-3 text-amber-400" />
                            {comm.armamento.length} piezas ({comm.vehiculoTipo} · {comm.vehiculoPlaca})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLocateCommission(comm)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#192332] hover:bg-[#233247] text-slate-100 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Ver en Mapa
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareCommission(comm)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14364F]/80 hover:bg-[#1B496B] border border-sky-500/35 text-sky-200 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Reporte / Descargar
                        </button>
                        {allowFinalize && (
                          <button
                            type="button"
                            onClick={() => onFinalizeCommission(comm)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-md cursor-pointer whitespace-nowrap"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Finalizar
                          </button>
                        )}
                        {(isCommandAdmin || (canDelete && comm.ownerId === currentUserUid)) && (
                          <button
                            type="button"
                            onClick={() => onDeleteCommission(comm)}
                            className="p-1.5 text-slate-500 hover:text-red-400 bg-[#192332] rounded-md cursor-pointer"
                            title="Eliminar registro"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Outcome Details Box for Finalized Commissions */}
                    {isDone ? (
                      <div className="bg-[#0B1117] border border-emerald-500/25 rounded-md p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-emerald-300 uppercase tracking-wider">
                            Resultado de Cierre Operativo
                          </span>
                          <span className="font-mono-tabular text-slate-400">
                            Cerrada por:{' '}
                            <span className="text-slate-200">
                              {comm.finalizadaPor || `${comm.jefeGrado} ${comm.jefeNombre}`}
                            </span>
                            {comm.finalizadaAt ? ` · ${formatTimestampShort(comm.finalizadaAt)}` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {comm.resultadoResumen || 'Comisión finalizada sin observaciones adicionales.'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {(comm.detenidosCount ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-red-950/70 border border-red-500/40 text-[11px] font-semibold text-red-200">
                              Detenidos: {comm.detenidosCount}
                            </span>
                          )}
                          {comm.incautacionesResumen && (
                            <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-200">
                              Incautaciones / Retenciones: {comm.incautacionesResumen}
                            </span>
                          )}
                          {comm.armamentoRetornadoConforme !== undefined && (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] border ${
                                comm.armamentoRetornadoConforme
                                  ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                                  : 'bg-red-950/70 border-red-500/50 text-red-200 font-semibold'
                              }`}
                            >
                              {comm.armamentoRetornadoConforme
                                ? 'Armamento / Unidad: Conforme'
                                : `Novedad Retorno: ${comm.novedadArmamentoRetorno || 'Ver detalle'}`}
                            </span>
                          )}
                          {comm.vistoBuenoPor ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300 ml-auto">
                              <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                              Visto Bueno: {comm.vistoBuenoPor}
                              {comm.vistoBuenoAt ? ` (${formatTimestampShort(comm.vistoBuenoAt)})` : ''}
                            </span>
                          ) : (
                            canGiveVistoBueno &&
                            onGiveVistoBueno && (
                              <button
                                type="button"
                                onClick={() => onGiveVistoBueno(comm)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer ml-auto transition-colors"
                              >
                                <BadgeCheck className="w-3.5 h-3.5" />
                                Dar Visto Bueno (Recibido Conforme)
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#0B1117] border border-slate-800/80 rounded-md px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span>Comisión autorizada actualmente en despliegue operativo.</span>
                        <span className="font-mono-tabular text-slate-500">
                          {formatCoords(comm.lat, comm.lng)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
