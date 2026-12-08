import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  COMMISSION_OUTCOME_LABELS,
  getDestacamentoMeta,
  type Commission,
  type CommissionOutcomeCategory,
} from '../types/operations';

export interface FinalizeCommissionPayload {
  resultadoCategoria: CommissionOutcomeCategory;
  resultadoResumen: string;
  detenidosCount: number;
  incautacionesResumen: string;
  armamentoRetornadoConforme: boolean;
  novedadArmamentoRetorno: string;
  finalizadaPor: string;
}

interface FinalizeCommissionModalProps {
  commission: Commission;
  defaultCloserName: string;
  onClose: () => void;
  onConfirm: (payload: FinalizeCommissionPayload) => Promise<void>;
}

const OUTCOME_TEMPLATES: Record<CommissionOutcomeCategory, string> = {
  sin_novedad:
    'Patrullaje y verificación cumplidos sin novedad en el sector asignado. Personal policial, armamento y unidad vehicular completos de retorno en base.',
  con_detenidos:
    'Procedimiento ejecutado con aprehensión en flagrancia; ciudadanos puestos a la orden del Ministerio Público con actas policiales correspondientes.',
  incautacion_retencion:
    'Retención preventiva / incautación de material o vehículo durante punto de control, remitido bajo cadena de custodia a la fiscalía competente.',
  apoyo_prestado:
    'Apoyo y auxilio oportuno prestado en coordinación con organismos de seguridad ciudadana; situación controlada y vía despejada.',
  novedad_reportada:
    'Se atendió novedad operativa en el sector asignado, quedando registrada en el sistema con remisión al comando superior para seguimiento.',
  suspendida_reprogramada:
    'Comisión replegada y reprogramada por instrucciones del Comando Superior. Personal y armamento retornan sin novedad.',
};

const OUTCOME_OPTIONS: {
  id: CommissionOutcomeCategory;
  shortLabel: string;
  hint: string;
}[] = [
  {
    id: 'sin_novedad',
    shortLabel: 'Sin Novedad',
    hint: 'Misión cumplida sin incidentes',
  },
  {
    id: 'con_detenidos',
    shortLabel: 'Con Detenidos',
    hint: 'Aprehensión / flagrancia',
  },
  {
    id: 'incautacion_retencion',
    shortLabel: 'Incautación / Retención',
    hint: 'Material, armas o vehículos',
  },
  {
    id: 'apoyo_prestado',
    shortLabel: 'Apoyo Prestado',
    hint: 'Auxilio vial o ciudadano',
  },
  {
    id: 'novedad_reportada',
    shortLabel: 'Con Novedad',
    hint: 'Evento atendido o remitido',
  },
  {
    id: 'suspendida_reprogramada',
    shortLabel: 'Suspendida',
    hint: 'Repliegue / orden superior',
  },
];

export const FinalizeCommissionModal: React.FC<FinalizeCommissionModalProps> = ({
  commission,
  defaultCloserName,
  onClose,
  onConfirm,
}) => {
  const defaultChiefLabel = `${commission.jefeGrado} ${commission.jefeNombre}`.trim();

  const [categoria, setCategoria] = useState<CommissionOutcomeCategory>('sin_novedad');
  const [resumen, setResumen] = useState('');
  const [detenidosCount, setDetenidosCount] = useState('0');
  const [incautaciones, setIncautaciones] = useState('');
  const [armamentoConforme, setArmamentoConforme] = useState(true);
  const [novedadArmamento, setNovedadArmamento] = useState('');
  const [finalizadaPor, setFinalizadaPor] = useState(
    (defaultCloserName || defaultChiefLabel).slice(0, 120)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSos = commission.alertaApoyo || commission.estado === 'apoyo_requerido';
  const destMeta = getDestacamentoMeta(commission.destacamento, 'REG-CENTRAL');

  const handleApplyTemplate = (cat: CommissionOutcomeCategory) => {
    setCategoria(cat);
    if (!resumen.trim()) {
      setResumen(OUTCOME_TEMPLATES[cat]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanResumen = resumen.trim().slice(0, 800);
    if (cleanResumen.length < 3) {
      setError('Describe brevemente el resultado de la comisión (mínimo 3 caracteres).');
      return;
    }

    const cleanCloser = finalizadaPor.trim().slice(0, 120);
    if (cleanCloser.length < 2) {
      setError('Indica el grado y nombre del Jefe de Comisión o responsable que finaliza.');
      return;
    }

    const parsedDetenidos = Math.max(
      0,
      Math.min(500, Math.floor(Number(detenidosCount) || 0))
    );

    if (categoria === 'con_detenidos' && parsedDetenidos === 0) {
      setError('Si seleccionaste "Procedimiento con Detenidos", indica la cantidad de detenidos (mínimo 1).');
      return;
    }

    const cleanNovedadArmamento = armamentoConforme
      ? ''
      : novedadArmamento.trim().slice(0, 300);
    if (!armamentoConforme && cleanNovedadArmamento.length < 3) {
      setError('Especifica la novedad detectada en el retorno de armamento, munición o vehículo.');
      return;
    }

    setSaving(true);
    try {
      await onConfirm({
        resultadoCategoria: categoria,
        resultadoResumen: cleanResumen,
        detenidosCount: parsedDetenidos,
        incautacionesResumen: incautaciones.trim().slice(0, 300),
        armamentoRetornadoConforme: armamentoConforme,
        novedadArmamentoRetorno: cleanNovedadArmamento,
        finalizadaPor: cleanCloser,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo finalizar la comisión. Verifica tus permisos o conexión.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] bg-[#111822] border border-slate-700 rounded-lg overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white truncate">
                Finalizar Comisión y Registrar Resultado
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {commission.codigo} · {commission.nombre}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Commission Snapshot */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${destMeta.badgeClass}`}>
                {destMeta.shortLabel}
              </span>
              <span className="font-mono-tabular font-bold text-white">
                {commission.codigo}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300 font-medium">
                Jefe: {commission.jefeGrado} {commission.jefeNombre}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400" />
                {commission.sector}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-sky-400" />
                {commission.efectivos.length} efectivos
              </span>
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-amber-400" />
                {commission.armamento.length} piezas armamento
              </span>
            </div>
          </div>

          {isSos && (
            <div className="bg-amber-950/50 border border-amber-500/45 rounded-md p-3 flex items-start gap-2 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Esta comisión tiene una <strong>Alerta de Apoyo (SOS)</strong> activa. Al finalizarla, la alerta SOS se cerrará automáticamente y el registro pasará al histórico.
              </span>
            </div>
          )}

          {/* Outcome Category Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">
              Resultado Operativo <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {OUTCOME_OPTIONS.map((opt) => {
                const active = categoria === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleApplyTemplate(opt.id)}
                    className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-950/60 border-emerald-500 text-white'
                        : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">
                      {opt.shortLabel}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Outcome Summary Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="finalize-resumen"
                className="text-xs font-semibold text-slate-200"
              >
                Parte / Resumen del Resultado <span className="text-red-400">*</span>
              </label>
              <button
                type="button"
                onClick={() => setResumen(OUTCOME_TEMPLATES[categoria])}
                className="text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Usar plantilla ({COMMISSION_OUTCOME_LABELS[categoria].split(' ')[0]})
              </button>
            </div>
            <textarea
              id="finalize-resumen"
              rows={4}
              maxLength={800}
              required
              value={resumen}
              onChange={(e) => setResumen(e.target.value)}
              placeholder="Detalla el resultado de la comisión, novedades atendidas, novedades de personal/armamento y retorno a unidad..."
              className="w-full px-3 py-2 text-xs bg-[#0B1117] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-y"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>Quedará archivado de forma permanente en el Registro Histórico.</span>
              <span className="font-mono-tabular">{resumen.length}/800</span>
            </div>
          </div>

          {/* Structured Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="finalize-detenidos"
                className="block text-xs font-medium text-slate-300"
              >
                Personas Detenidas
              </label>
              <input
                id="finalize-detenidos"
                type="number"
                min={0}
                max={500}
                value={detenidosCount}
                onChange={(e) => setDetenidosCount(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#0B1117] border border-slate-700 rounded-md text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="finalize-incautaciones"
                className="block text-xs font-medium text-slate-300"
              >
                Incautaciones / Retenciones (Opcional)
              </label>
              <input
                id="finalize-incautaciones"
                type="text"
                maxLength={300}
                value={incautaciones}
                onChange={(e) => setIncautaciones(e.target.value)}
                placeholder="Ej. 1 moto retenida, 2 teléfonos, 40 kg combustible..."
                className="w-full px-3 py-2 text-xs bg-[#0B1117] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Weapon, Ammo & Vehicle Return Checklist */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Verificación de Retorno (Armamento, Munición y Vehículo)
              </span>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {commission.armamento.length} piezas
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setArmamentoConforme(true)}
                className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  armamentoConforme
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                    : 'bg-[#111822] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Retorno Completo / Conforme
              </button>
              <button
                type="button"
                onClick={() => setArmamentoConforme(false)}
                className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  !armamentoConforme
                    ? 'bg-red-950/70 border-red-500 text-red-200'
                    : 'bg-[#111822] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Con Novedad en Retorno
              </button>
            </div>
            {!armamentoConforme && (
              <input
                type="text"
                maxLength={300}
                required
                value={novedadArmamento}
                onChange={(e) => setNovedadArmamento(e.target.value)}
                placeholder="Detalla la novedad: cartuchos percutidos, daño vehicular, falla mecánica..."
                className="w-full px-3 py-2 text-xs bg-[#111822] border border-red-500/50 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-400"
              />
            )}
          </div>

          {/* Responsible Closer */}
          <div className="space-y-1">
            <label
              htmlFor="finalize-por"
              className="block text-xs font-medium text-slate-300"
            >
              Jefe de Comisión / Oficial que Finaliza <span className="text-red-400">*</span>
            </label>
            <input
              id="finalize-por"
              type="text"
              required
              maxLength={120}
              value={finalizadaPor}
              onChange={(e) => setFinalizadaPor(e.target.value)}
              placeholder="Ej. Sup. Jefe Carlos Méndez"
              className="w-full px-3 py-2 text-xs bg-[#0B1117] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="bg-red-950/60 border border-red-500/50 rounded-md px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-[#192332] hover:bg-[#233247] rounded-md transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-md transition-colors cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Finalizando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar Finalización y Resultado
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
