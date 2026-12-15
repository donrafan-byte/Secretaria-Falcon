import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  Bike,
  Car,
  CheckCircle2,
  Flame,
  Shield,
  Wrench,
  X,
} from 'lucide-react';
import {
  DESTACAMENTO_META,
  FALCON_MUNICIPALITIES,
  FLEET_INOPERATIVE_CAUSE_PRESETS,
  FLEET_STATUS_LABELS,
  FLEET_VEHICLE_TYPE_LABELS,
  OPERATIONAL_DESTACAMENTOS,
  type DestacamentoId,
  type FleetReadinessStatus,
  type FleetVehicle,
  type FleetVehicleType,
} from '../types/operations';
import { OscAgencySelect } from './OscAgencySelect';
import { useAuth } from '../contexts/AuthContext';

export interface FleetVehicleFormPayload {
  organismo: string;
  adiDetalle?: string;
  siglasPlaca: string;
  marcaModelo: string;
  tipo: FleetVehicleType;
  estatus: FleetReadinessStatus;
  observacionFalla: string;
  destacamento: DestacamentoId;
  municipio: string;
  fechaReporte: string;
}

interface FleetVehicleFormModalProps {
  open: boolean;
  existingVehicle?: FleetVehicle | null;
  presetStatus?: FleetReadinessStatus | null;
  defaultOrganismo?: string;
  defaultDestacamento?: DestacamentoId;
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onClose: () => void;
  onSubmit: (payload: FleetVehicleFormPayload, editing?: FleetVehicle | null) => Promise<void>;
}

const VEHICLE_TYPE_OPTIONS: Array<{
  id: FleetVehicleType;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'radio_patrulla', label: FLEET_VEHICLE_TYPE_LABELS.radio_patrulla, icon: <Car className="w-3.5 h-3.5" /> },
  { id: 'moto', label: FLEET_VEHICLE_TYPE_LABELS.moto, icon: <Bike className="w-3.5 h-3.5" /> },
  { id: 'ambulancia', label: FLEET_VEHICLE_TYPE_LABELS.ambulancia, icon: <Ambulance className="w-3.5 h-3.5" /> },
  { id: 'incendios_rescate', label: FLEET_VEHICLE_TYPE_LABELS.incendios_rescate, icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'unidad_tactica', label: FLEET_VEHICLE_TYPE_LABELS.unidad_tactica, icon: <Shield className="w-3.5 h-3.5" /> },
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const FleetVehicleFormModal: React.FC<FleetVehicleFormModalProps> = ({
  open,
  existingVehicle,
  presetStatus = null,
  defaultOrganismo = 'POLIFALCON',
  defaultDestacamento = 'REG-CENTRAL',
  customOscAgencies = [],
  onRegisterCustomOsc,
  onClose,
  onSubmit,
}) => {
  const { permissions } = useAuth();
  const effectiveDefaultOrg =
    permissions.lockedOrganismo ||
    (permissions.allowedOrganismos?.[0] ?? defaultOrganismo) ||
    'POLIFALCON';

  const [organismo, setOrganismo] = useState(effectiveDefaultOrg);
  const [adiDetalle, setAdiDetalle] = useState('');
  const [siglasPlaca, setSiglasPlaca] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');
  const [tipo, setTipo] = useState<FleetVehicleType>('radio_patrulla');
  const [estatus, setEstatus] = useState<FleetReadinessStatus>('operativa');
  const [observacionFalla, setObservacionFalla] = useState('');
  const [destacamento, setDestacamento] = useState<DestacamentoId>(defaultDestacamento);
  const [municipio, setMunicipio] = useState('Miranda');
  const [fechaReporte, setFechaReporte] = useState(getTodayIso());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (existingVehicle) {
      setOrganismo(existingVehicle.organismo || effectiveDefaultOrg);
      setAdiDetalle(existingVehicle.adiDetalle || '');
      setSiglasPlaca(existingVehicle.siglasPlaca || '');
      setMarcaModelo(existingVehicle.marcaModelo || '');
      setTipo(existingVehicle.tipo || 'radio_patrulla');
      setEstatus(presetStatus ?? existingVehicle.estatus ?? 'operativa');
      setObservacionFalla(existingVehicle.observacionFalla || '');
      setDestacamento(existingVehicle.destacamento || 'REG-CENTRAL');
      setMunicipio(existingVehicle.municipio || 'Miranda');
      setFechaReporte(existingVehicle.fechaReporte || getTodayIso());
    } else {
      const nextOrg = effectiveDefaultOrg;
      setOrganismo(nextOrg);
      setAdiDetalle('');
      setSiglasPlaca('');
      setMarcaModelo('');
      setTipo(
        permissions.isRiskFocused
          ? nextOrg === 'BOMBEROS'
            ? 'incendios_rescate'
            : 'ambulancia'
          : 'radio_patrulla'
      );
      setEstatus(presetStatus ?? 'operativa');
      setObservacionFalla('');
      setDestacamento(defaultDestacamento || 'REG-CENTRAL');
      setMunicipio(DESTACAMENTO_META[defaultDestacamento]?.municipioSede || 'Miranda');
      setFechaReporte(getTodayIso());
    }
  }, [open, existingVehicle, presetStatus, effectiveDefaultOrg, defaultDestacamento, permissions.isRiskFocused]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanPlaca = siglasPlaca.trim().slice(0, 40);
    const cleanModelo = marcaModelo.trim().slice(0, 120);
    const cleanObs = observacionFalla.trim().slice(0, 400);

    if (cleanPlaca.length < 2) {
      setErrorMsg('Ingresa las siglas o placa de la unidad vehicular.');
      return;
    }
    if (cleanModelo.length < 2) {
      setErrorMsg('Ingresa la marca y modelo de la unidad.');
      return;
    }
    if (organismo === 'ADI' && adiDetalle.trim().length < 3) {
      setErrorMsg('Especifica el ADI correspondiente (ej. ADI 121 Manaure, ADI 122 Paraguaná).');
      return;
    }
    if (estatus === 'inoperativa' && cleanObs.length < 3) {
      setErrorMsg(
        'Cuando la unidad está Inoperativa debes indicar la causa (cauchos, batería, motor, etc.).'
      );
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          organismo,
          adiDetalle: organismo === 'ADI' ? adiDetalle.trim().slice(0, 100) : undefined,
          siglasPlaca: cleanPlaca,
          marcaModelo: cleanModelo,
          tipo,
          estatus,
          observacionFalla: estatus === 'operativa' ? '' : cleanObs,
          destacamento,
          municipio,
          fechaReporte,
        },
        existingVehicle
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar la unidad vehicular.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#111822] border border-slate-700/85 rounded-xl shadow-2xl overflow-hidden my-auto">
        <div className="px-4 py-3 bg-[#0E1622] border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              {existingVehicle
                ? `Actualizar Apresto · ${existingVehicle.siglasPlaca}`
                : 'Registrar Unidad al Parque Automotor OSC'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
            aria-label="Cerrar modal de parque automotor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="rounded-lg bg-red-950/75 border border-red-500/60 px-3 py-2 text-xs text-red-100 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Organismo OSC */}
          <OscAgencySelect
            label="Organismo / Cuerpo / Unidad Articulada *"
            value={organismo}
            adiDetalle={adiDetalle}
            customAgencies={customOscAgencies}
            includeRectorOption={false}
            onChange={(nextOrg, nextAdi) => {
              setOrganismo(nextOrg);
              setAdiDetalle(nextAdi);
            }}
            onRegisterCustomAgency={onRegisterCustomOsc}
          />

          {/* Tipo de Unidad */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-300">
              Clasificación / Tipo de Unidad Vehicular *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {VEHICLE_TYPE_OPTIONS.map((opt) => {
                const active = tipo === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTipo(opt.id)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-900/75 border-sky-400 text-white'
                        : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className={active ? 'text-sky-300' : 'text-slate-400'}>{opt.icon}</span>
                    <span className="leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Identificación y Marca/Modelo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Siglas / Nro. de Unidad o Placa *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={siglasPlaca}
                onChange={(e) => setSiglasPlaca(e.target.value)}
                placeholder="Ej. PF-RP-014, GNB-CZ13-101, BOMB-SUP-01"
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Marca / Modelo / Descripción *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={marcaModelo}
                onChange={(e) => setMarcaModelo(e.target.value)}
                placeholder="Ej. Toyota Hilux 4x4, Bera BR-200, Ambulancia Ford"
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Eje Territorial, Municipio y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Eje Territorial *
              </label>
              <select
                value={destacamento}
                onChange={(e) => setDestacamento(e.target.value as DestacamentoId)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                <option value="SSC-FALCON">{DESTACAMENTO_META['SSC-FALCON'].shortLabel}</option>
                {OPERATIONAL_DESTACAMENTOS.map((id) => (
                  <option key={id} value={id}>
                    {DESTACAMENTO_META[id].shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Municipio Asignado *
              </label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                {FALCON_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Fecha de Reporte Diario *
              </label>
              <input
                type="date"
                required
                value={fechaReporte}
                onChange={(e) => setFechaReporte(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400 font-mono-tabular"
              />
            </div>
          </div>

          {/* Semáforo de Estatus */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-300">
              Estatus de Apresto Operacional (Semáforo) *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setEstatus('operativa')}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  estatus === 'operativa'
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100 ring-2 ring-emerald-400/40'
                    : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-emerald-700/60'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                <div className="text-left">
                  <div>{FLEET_STATUS_LABELS.operativa}</div>
                  <div className="text-[10px] font-normal opacity-80">100% disponible</div>
                </div>
                {estatus === 'operativa' && <CheckCircle2 className="w-4 h-4 text-emerald-400 ml-auto" />}
              </button>

              <button
                type="button"
                onClick={() => setEstatus('mantenimiento')}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  estatus === 'mantenimiento'
                    ? 'bg-amber-950/90 border-amber-400 text-amber-100 ring-2 ring-amber-400/40'
                    : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-amber-700/60'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                <div className="text-left">
                  <div>Mant. / Falla Leve</div>
                  <div className="text-[10px] font-normal opacity-80">Revisión preventiva</div>
                </div>
                {estatus === 'mantenimiento' && <Wrench className="w-4 h-4 text-amber-400 ml-auto" />}
              </button>

              <button
                type="button"
                onClick={() => setEstatus('inoperativa')}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  estatus === 'inoperativa'
                    ? 'bg-red-950/90 border-red-400 text-red-100 ring-2 ring-red-400/40'
                    : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-red-700/60'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-red-500 shrink-0 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                <div className="text-left">
                  <div>{FLEET_STATUS_LABELS.inoperativa}</div>
                  <div className="text-[10px] font-normal opacity-80">Fuera de servicio</div>
                </div>
                {estatus === 'inoperativa' && <AlertTriangle className="w-4 h-4 text-red-400 ml-auto" />}
              </button>
            </div>
          </div>

          {/* Observación de Causa (requerida si Inoperativa, sugerida si Mantenimiento) */}
          {estatus !== 'operativa' && (
            <div
              className={`rounded-lg border p-3 space-y-2 ${
                estatus === 'inoperativa'
                  ? 'bg-red-950/35 border-red-500/50'
                  : 'bg-amber-950/30 border-amber-500/45'
              }`}
            >
              <label className="block text-[11px] font-bold text-slate-100">
                {estatus === 'inoperativa'
                  ? 'Causa de Inoperatividad / Novedad Mecánica *'
                  : 'Observación de Mantenimiento o Falla Leve'}
              </label>

              <div className="flex flex-wrap gap-1.5">
                {FLEET_INOPERATIVE_CAUSE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setObservacionFalla(preset)}
                    className="px-2 py-1 rounded bg-[#0B1117] hover:bg-slate-800 border border-slate-700 text-[10px] text-slate-200 cursor-pointer transition-colors"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                required={estatus === 'inoperativa'}
                maxLength={400}
                value={observacionFalla}
                onChange={(e) => setObservacionFalla(e.target.value)}
                placeholder="Indica la causa exacta: cauchos, batería, falla de motor, alternador, tren delantero, repuesto requerido..."
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {saving
                ? 'Guardando...'
                : existingVehicle
                  ? 'Guardar Cambios'
                  : 'Registrar Unidad Vehicular'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
