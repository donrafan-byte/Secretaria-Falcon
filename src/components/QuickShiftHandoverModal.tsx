import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  INCIDENT_TYPE_LABELS,
  type Commission,
  type DestacamentoId,
  type Incident,
  type ShiftHandover,
  type ShiftTurnType,
  type ZoneUnit,
} from '../types/operations';
import type { ShiftHandoverCreatePayload } from './CommandDashboardView';

interface QuickShiftHandoverModalProps {
  open: boolean;
  outgoingOfficerName: string;
  outgoingOfficerCedula?: string;
  commissions: Commission[];
  incidents: Incident[];
  zoneUnits: ZoneUnit[];
  recentHandovers: ShiftHandover[];
  onClose: () => void;
  onSubmit: (payload: ShiftHandoverCreatePayload) => Promise<void>;
}

const TURN_OPTIONS: Array<{ value: ShiftTurnType; label: string; schedule: string }> = [
  { value: '24h', label: 'Guardia 24 Horas', schedule: '08:00 - 08:00' },
  { value: 'diurno', label: 'Turno Diurno', schedule: '07:00 - 19:00' },
  { value: 'nocturno', label: 'Turno Nocturno', schedule: '19:00 - 07:00' },
];

export const QuickShiftHandoverModal: React.FC<QuickShiftHandoverModalProps> = ({
  open,
  outgoingOfficerName,
  outgoingOfficerCedula = '',
  commissions,
  incidents,
  zoneUnits,
  recentHandovers,
  onClose,
  onSubmit,
}) => {
  const [turno, setTurno] = useState<ShiftTurnType>('24h');
  const [destacamento, setDestacamento] = useState<DestacamentoId>('SSC-FALCON');
  const [oficialSaliente, setOficialSaliente] = useState(outgoingOfficerName);
  const [oficialSalienteCedula, setOficialSalienteCedula] = useState(outgoingOfficerCedula);
  const [oficialEntrante, setOficialEntrante] = useState('');
  const [oficialEntranteCedula, setOficialEntranteCedula] = useState('');
  const [observacionesRelevo, setObservacionesRelevo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const activeCommissions = commissions.filter((c) => c.estado !== 'finalizada');
    const openIncidents = incidents.filter((i) => i.estado !== 'cerrada');
    const efectivosCampo = activeCommissions.reduce(
      (acc, c) => acc + (c.efectivos?.length ?? 0),
      0
    );
    const pieFuerzaSedes = zoneUnits.reduce((acc, u) => acc + (u.efectivosGuardia || 0), 0);
    const totalDetenidos = zoneUnits.reduce((acc, u) => acc + (u.detenidosResguardo || 0), 0);
    const armasCampo = activeCommissions.reduce(
      (acc, c) => acc + (c.armamento?.length ?? 0),
      0
    );

    const incidentsByType = new Map<string, number>();
    for (const inc of openIncidents) {
      const lbl = INCIDENT_TYPE_LABELS[inc.tipo] || inc.tipo;
      incidentsByType.set(lbl, (incidentsByType.get(lbl) ?? 0) + 1);
    }
    const topTypes = Array.from(incidentsByType.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([lbl, count]) => `${lbl}: ${count}`)
      .join(' · ');

    const commLines = activeCommissions
      .slice(0, 8)
      .map((c) => `${c.codigo} (${c.destacamento} - ${c.sector})`)
      .join(' | ');

    const consolidatedSummary = [
      `Comisiones activas: ${activeCommissions.length}`,
      `Novedades abiertas: ${openIncidents.length}`,
      `Pie de fuerza sedes: ${pieFuerzaSedes}`,
      `Detenidos en resguardo: ${totalDetenidos}`,
      topTypes ? `Incidencias: ${topTypes}` : '',
      commLines ? `Despliegues: ${commLines}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 1200);

    return {
      activeCommissionsCount: activeCommissions.length,
      openIncidentsCount: openIncidents.length,
      efectivosCampo,
      pieFuerzaSedes,
      totalDetenidos,
      armasCampo,
      topTypes,
      consolidatedSummary,
    };
  }, [commissions, incidents, zoneUnits]);

  if (!open) return null;

  const latestHandover = recentHandovers[0] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanSaliente = oficialSaliente.trim();
    const cleanEntrante = oficialEntrante.trim();
    if (cleanSaliente.length < 2) {
      setError('Indica el nombre del Oficial / Supervisor saliente.');
      return;
    }
    if (cleanEntrante.length < 2) {
      setError('Indica el grado y nombre del Oficial / Supervisor entrante que recibe la guardia.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        destacamento,
        turno,
        oficialSaliente: cleanSaliente.slice(0, 120),
        oficialSalienteCedula: oficialSalienteCedula.trim().slice(0, 24),
        oficialEntrante: cleanEntrante.slice(0, 120),
        oficialEntranteCedula: oficialEntranteCedula.trim().slice(0, 24),
        comisionesActivasCount: summary.activeCommissionsCount,
        comisionesActivasResumen: summary.consolidatedSummary,
        efectivosEnCampo: summary.efectivosCampo,
        armasEnCampo: summary.armasCampo,
        novedadesAbiertasCount: summary.openIncidentsCount,
        armamentoNovedadCount: 0,
        observacionesRelevo:
          observacionesRelevo.trim().slice(0, 1000) ||
          `Cierre de turno sin novedad extraordinaria. Detenidos en resguardo: ${summary.totalDetenidos}.`,
      });
      setOficialEntrante('');
      setOficialEntranteCedula('');
      setObservacionesRelevo('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo registrar el relevo de guardia.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-[#111822] border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#0D141E] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-950/90 border border-amber-500/45 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Relevo de Guardia / Cierre de Turno — Sala Situacional
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Consolidación automática de novedades y entrega formal al oficial entrante
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Cerrar control de guardia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-md bg-red-950/70 border border-red-500/50 p-2.5 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Auto-Consolidated Turn Summary */}
          <div className="rounded-lg bg-[#0B1117] border border-emerald-500/30 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Resumen Consolidado del Turno Saliente
              </span>
              <span className="text-[10px] font-mono text-slate-400">En vivo</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="rounded bg-[#111822] border border-amber-500/30 p-2">
                <div className="text-[9px] uppercase text-amber-300">Novedades Abiertas</div>
                <div className="text-base font-bold font-mono-tabular text-white">
                  {summary.openIncidentsCount}
                </div>
              </div>
              <div className="rounded bg-[#111822] border border-emerald-500/30 p-2">
                <div className="text-[9px] uppercase text-emerald-300">Comisiones Activas</div>
                <div className="text-base font-bold font-mono-tabular text-white">
                  {summary.activeCommissionsCount}
                </div>
              </div>
              <div className="rounded bg-[#111822] border border-sky-500/30 p-2">
                <div className="text-[9px] uppercase text-sky-300">Pie de Fuerza Sedes</div>
                <div className="text-base font-bold font-mono-tabular text-white">
                  {summary.pieFuerzaSedes}
                </div>
              </div>
              <div className="rounded bg-[#111822] border border-orange-500/30 p-2">
                <div className="text-[9px] uppercase text-orange-300">Detenidos Resg.</div>
                <div className="text-base font-bold font-mono-tabular text-white">
                  {summary.totalDetenidos}
                </div>
              </div>
            </div>
            {summary.topTypes && (
              <div className="text-[11px] text-slate-300 bg-[#111822] rounded px-2.5 py-1.5 border border-slate-800">
                <span className="font-semibold text-amber-300">Incidencias activas:</span>{' '}
                {summary.topTypes}
              </div>
            )}
          </div>

          {/* Shift Schedule Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TURN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTurno(opt.value)}
                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  turno === opt.value
                    ? 'bg-amber-950/60 border-amber-400 text-white'
                    : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className="text-[10px] font-mono text-amber-300/90 mt-0.5">{opt.schedule}</div>
              </button>
            ))}
          </div>

          {/* Outgoing & Incoming Officers */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Supervisor / Oficial Saliente (Entrega) *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={oficialSaliente}
                onChange={(e) => setOficialSaliente(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Cédula Saliente
              </label>
              <input
                type="text"
                maxLength={24}
                placeholder="V-..."
                value={oficialSalienteCedula}
                onChange={(e) => setOficialSalienteCedula(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                Oficial / Supervisor Entrante (Recibe Guardia) *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                placeholder="Grado + Nombre y Apellido del Oficial que asume el turno"
                value={oficialEntrante}
                onChange={(e) => setOficialEntrante(e.target.value)}
                className="w-full bg-[#0B1117] border border-amber-600/70 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Cédula Entrante
              </label>
              <input
                type="text"
                maxLength={24}
                placeholder="V-..."
                value={oficialEntranteCedula}
                onChange={(e) => setOficialEntranteCedula(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Sala / Eje de Guardia
              </label>
              <select
                value={destacamento}
                onChange={(e) => setDestacamento(e.target.value as DestacamentoId)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="SSC-FALCON">Sala Situacional SSC Falcón</option>
                <option value="REG-CENTRAL">Región Central (Coro)</option>
                <option value="REG-PARAGUANA">Región Paraguaná</option>
                <option value="REG-COSTA">Costa Oriental</option>
                <option value="REG-SIERRA">Eje Sierra</option>
                <option value="REG-OCCIDENTE">Eje Occidente</option>
                <option value="VIAL-FALCON">Control Vial Falcón</option>
              </select>
            </div>
            <div className="sm:col-span-7">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Consignas / Novedades Relevantes para el Turno Entrante
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                placeholder="Instrucciones pendientes, alertas activas, novedades de detenidos o despliegues especiales..."
                value={observacionesRelevo}
                onChange={(e) => setObservacionesRelevo(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {latestHandover && (
            <div className="rounded-md bg-[#0D141E] border border-slate-800 px-3 py-2 text-[11px] text-slate-400 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 truncate">
                <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                Último relevo: <strong className="text-slate-200">{latestHandover.oficialEntrante}</strong>
              </span>
              <span className="font-mono text-[10px] text-slate-500 shrink-0">
                {latestHandover.turno === '24h'
                  ? '08:00 - 08:00'
                  : latestHandover.turno === 'diurno'
                    ? '07:00 - 19:00'
                    : '19:00 - 07:00'}
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {submitting ? (
                <>
                  <Shield className="w-3.5 h-3.5 animate-pulse" />
                  Registrando Relevo...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Registrar Relevo y Cerrar Turno
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
