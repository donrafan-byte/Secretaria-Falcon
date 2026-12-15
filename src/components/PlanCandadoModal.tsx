import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  Copy,
  Lock,
  Navigation,
  Radio,
  ShieldAlert,
  Unlock,
  X,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITIES,
  PLAN_CANDADO_EVENT_LABELS,
  ROAD_CORRIDOR_LABELS,
  type Commission,
  type PacCheckpoint,
  type PlanCandadoAlert,
  type PlanCandadoEventType,
  type RoadCorridorId,
  type ZoneUnit,
} from '../types/operations';
import {
  FALCON_ROAD_CORRIDORS,
  ROAD_CORRIDOR_MAP,
  evaluatePlanCandadoScope,
} from '../data/roadControlData';
import { clampTrujilloCoords } from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';

export interface ActivatePlanCandadoPayload {
  tipoEvento: PlanCandadoEventType;
  vehiculoDescripcion: string;
  placaSospechosa: string;
  ultimaUbicacion: string;
  municipio: string;
  corredor: RoadCorridorId;
  sentidoDesplazamiento: string;
  radioKm: number;
  lat: number;
  lng: number;
  detallesTacticos: string;
}

interface PlanCandadoModalProps {
  open: boolean;
  liftingAlert?: PlanCandadoAlert | null;
  pacCheckpoints: PacCheckpoint[];
  zoneUnits: ZoneUnit[];
  commissions: Commission[];
  onClose: () => void;
  onActivate: (payload: ActivatePlanCandadoPayload) => Promise<void>;
  onLift: (alert: PlanCandadoAlert, motivo: string) => Promise<void>;
}

const DIRECTION_PRESETS = [
  'Sentido Oeste hacia Estado Zulia (T-003)',
  'Sentido Norte hacia Península de Paraguaná / Punto Fijo',
  'Sentido Este hacia Tucacas / Boca de Aroa / Morón',
  'Sentido Sur hacia Sierra de San Luis / Churuguara / Lara',
  'Sentido Centro hacia Santa Ana de Coro',
];

const LIFT_REASON_PRESETS = [
  'Vehículo sospechoso retenido / recuperado en PAC',
  'Sujetos aprehendidos por comisión policial/militar en cierre',
  'Novedad verificada y controlada sin riesgo activo en la vía',
  'Levantamiento autorizado por Comando / Secretaría de Seguridad Ciudadana',
];

export const PlanCandadoModal: React.FC<PlanCandadoModalProps> = ({
  open,
  liftingAlert = null,
  pacCheckpoints,
  zoneUnits,
  commissions,
  onClose,
  onActivate,
  onLift,
}) => {
  const [tipoEvento, setTipoEvento] = useState<PlanCandadoEventType>('robo_vehiculo');
  const [vehiculoDescripcion, setVehiculoDescripcion] = useState('');
  const [placaSospechosa, setPlacaSospechosa] = useState('');
  const [ultimaUbicacion, setUltimaUbicacion] = useState('');
  const [municipio, setMunicipio] = useState('Miranda');
  const [corredor, setCorredor] = useState<RoadCorridorId>('troncal_003');
  const [sentidoDesplazamiento, setSentidoDesplazamiento] = useState(
    'Sentido Oeste hacia Estado Zulia (T-003)'
  );
  const [radioKm, setRadioKm] = useState(30);
  const [lat, setLat] = useState(11.406);
  const [lng, setLng] = useState(-69.675);
  const [detallesTacticos, setDetallesTacticos] = useState('');

  const [motivoLevantamiento, setMotivoLevantamiento] = useState(
    'Vehículo sospechoso retenido / recuperado en PAC'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCopiedPreview(false);
    if (liftingAlert) {
      setMotivoLevantamiento('Vehículo sospechoso retenido / recuperado en PAC');
    } else {
      setTipoEvento('robo_vehiculo');
      setVehiculoDescripcion('');
      setPlacaSospechosa('');
      setUltimaUbicacion('');
      setMunicipio('Miranda');
      setCorredor('troncal_003');
      setSentidoDesplazamiento('Sentido Oeste hacia Estado Zulia (T-003)');
      setRadioKm(30);
      setLat(11.406);
      setLng(-69.675);
      setDetallesTacticos('');
    }
  }, [open, liftingAlert]);

  const previewScope = useMemo(
    () =>
      evaluatePlanCandadoScope(
        { lat, lng, radioKm, corredor },
        pacCheckpoints,
        zoneUnits,
        commissions
      ),
    [lat, lng, radioKm, corredor, pacCheckpoints, zoneUnits, commissions]
  );

  const corridorAnchors = useMemo(
    () => ROAD_CORRIDOR_MAP[corredor]?.coordinates ?? [],
    [corredor]
  );

  if (!open) return null;

  const handleSelectReferencePac = (pacId: string) => {
    const pac = pacCheckpoints.find((p) => p.id === pacId);
    if (!pac) return;
    setLat(pac.lat);
    setLng(pac.lng);
    setMunicipio(pac.municipio);
    setCorredor(pac.corredor);
    if (!ultimaUbicacion.trim()) {
      setUltimaUbicacion(`Inmediaciones de ${pac.nombre}`);
    }
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (vehiculoDescripcion.trim().length < 3) {
      setError('Describa el vehículo o sujeto sospechoso (marca, modelo, color).');
      return;
    }
    if (ultimaUbicacion.trim().length < 3) {
      setError('Indique la última ubicación conocida del evento.');
      return;
    }
    if (sentidoDesplazamiento.trim().length < 2) {
      setError('Indique el sentido de desplazamiento.');
      return;
    }

    const safeCoords = clampTrujilloCoords(lat, lng);
    setSubmitting(true);
    try {
      await onActivate({
        tipoEvento,
        vehiculoDescripcion: vehiculoDescripcion.trim(),
        placaSospechosa: placaSospechosa.trim().toUpperCase(),
        ultimaUbicacion: ultimaUbicacion.trim(),
        municipio,
        corredor,
        sentidoDesplazamiento: sentidoDesplazamiento.trim(),
        radioKm: Math.max(5, Math.min(100, Number(radioKm) || 30)),
        lat: safeCoords.lat,
        lng: safeCoords.lng,
        detallesTacticos: detallesTacticos.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo activar el Plan Candado Digital.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liftingAlert) return;
    setError(null);
    if (motivoLevantamiento.trim().length < 4) {
      setError('Indique el motivo de cierre o levantamiento del Plan Candado.');
      return;
    }
    setSubmitting(true);
    try {
      await onLift(liftingAlert, motivoLevantamiento.trim());
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo desactivar el Plan Candado Digital.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyDraftBroadcast = async () => {
    const lines = [
      `*🚨 ALERTA PRIORITARIA — PLAN CANDADO DIGITAL 🚨*`,
      `*Evento:* ${PLAN_CANDADO_EVENT_LABELS[tipoEvento]}`,
      `*Vehículo:* ${vehiculoDescripcion || 'Por precisar'}`,
      `*Placa:* ${placaSospechosa || 'Sin placa / Por confirmar'}`,
      `*Última Ubicación:* ${ultimaUbicacion || 'Por precisar'} (Mcpo. ${municipio})`,
      `*Eje Vial:* ${ROAD_CORRIDOR_LABELS[corredor]}`,
      `*Sentido:* ${sentidoDesplazamiento}`,
      `*Cobertura de Cierre (${radioKm} km / Eje):* ${previewScope.impactedPacs.length} PAC y ${previewScope.impactedUnits.length} unidades OSC`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedPreview(true);
      window.setTimeout(() => setCopiedPreview(false), 2000);
    } catch {
      setCopiedPreview(false);
    }
  };

  if (liftingAlert) {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
        <div className="bg-[#101824] border border-emerald-500/40 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-[#0B1117] border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
                <Unlock className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Desactivar / Levantar Plan Candado
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {liftingAlert.codigoEvento} · {liftingAlert.vehiculoDescripcion}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleLiftSubmit} className="p-4 sm:p-5 space-y-4">
            {error && (
              <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 text-xs space-y-1">
              <p className="text-slate-300">
                <strong className="text-white">Evento:</strong>{' '}
                {PLAN_CANDADO_EVENT_LABELS[liftingAlert.tipoEvento]}
              </p>
              <p className="text-slate-300">
                <strong className="text-white">Última ubicación:</strong>{' '}
                {liftingAlert.ultimaUbicacion} ({liftingAlert.municipio})
              </p>
              <p className="text-slate-300">
                <strong className="text-white">Activado por:</strong> {liftingAlert.activadoPor}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-300">
                Motivo / Resultado del Levantamiento
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LIFT_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMotivoLevantamiento(preset)}
                    className={`px-2 py-1 rounded border text-[10px] font-medium cursor-pointer text-left ${
                      motivoLevantamiento === preset
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={motivoLevantamiento}
                onChange={(e) => setMotivoLevantamiento(e.target.value)}
                maxLength={300}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>{submitting ? 'Levantando...' : 'Confirmar Levantamiento'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#101824] border border-rose-500/60 rounded-xl w-full max-w-3xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#380612] via-[#4a0b1a] to-[#0B1117] border-b border-rose-500/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-rose-600/25 border border-rose-400/60 flex items-center justify-center">
              <Lock className="w-4 h-4 text-rose-300" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white tracking-wide uppercase">
                Activar Plan Candado Digital — Cierre Perimetral
              </h3>
              <p className="text-[11px] text-rose-200/90">
                Alerta inmediata en mapa (radio {radioKm} km y eje vial) para PAC y unidades OSC de Falcón
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-rose-200 hover:text-white hover:bg-rose-900/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleActivateSubmit} className="p-4 sm:p-5 space-y-4 max-h-[84vh] overflow-y-auto">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/50 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Tipo de Evento Crítico en Fuga
              </label>
              <select
                value={tipoEvento}
                onChange={(e) => setTipoEvento(e.target.value as PlanCandadoEventType)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                {(Object.keys(PLAN_CANDADO_EVENT_LABELS) as PlanCandadoEventType[]).map((key) => (
                  <option key={key} value={key}>
                    {PLAN_CANDADO_EVENT_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Corredor Vial Principal de Fuga
              </label>
              <select
                value={corredor}
                onChange={(e) => {
                  const next = e.target.value as RoadCorridorId;
                  setCorredor(next);
                  const spec = ROAD_CORRIDOR_MAP[next];
                  if (spec && spec.coordinates.length > 0) {
                    const mid = spec.coordinates[Math.floor(spec.coordinates.length / 2)];
                    setLat(mid.lat);
                    setLng(mid.lng);
                    setMunicipio(spec.municipios[0] ?? 'Miranda');
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                {FALCON_ROAD_CORRIDORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {ROAD_CORRIDOR_LABELS[c.id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-amber-400" />
                <span>Descripción del Vehículo / Sospechoso(s)</span>
              </label>
              <input
                type="text"
                value={vehiculoDescripcion}
                onChange={(e) => setVehiculoDescripcion(e.target.value)}
                maxLength={200}
                required
                placeholder="Ej. Toyota Hilux Blanca doble cabina / 2 sujetos armados"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Placa / Matrícula
              </label>
              <input
                type="text"
                value={placaSospechosa}
                onChange={(e) => setPlacaSospechosa(e.target.value)}
                maxLength={40}
                placeholder="Ej. A12BC3D"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-amber-200 font-mono uppercase focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Última Ubicación Conocida (Sector / Av. / Tramo)
              </label>
              <input
                type="text"
                value={ultimaUbicacion}
                onChange={(e) => setUltimaUbicacion(e.target.value)}
                maxLength={200}
                required
                placeholder="Ej. Av. Ollarvides altura Las Margaritas / Salida Troncal 003"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Municipio de Origen
              </label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                {FALCON_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-slate-300 flex items-center gap-1">
              <Navigation className="w-3.5 h-3.5 text-rose-400" />
              <span>Sentido de Desplazamiento</span>
            </label>
            <input
              type="text"
              value={sentidoDesplazamiento}
              onChange={(e) => setSentidoDesplazamiento(e.target.value)}
              maxLength={140}
              required
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {DIRECTION_PRESETS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setSentidoDesplazamiento(dir)}
                  className={`px-2 py-1 rounded border text-[10px] font-medium cursor-pointer ${
                    sentidoDesplazamiento === dir
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          {/* Ubicación GPS / Referencia + Radio */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">
                Epicentro de Cierre Perimetral y Radio (km)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value=""
                  onChange={(e) => handleSelectReferencePac(e.target.value)}
                  className="px-2 py-1 rounded bg-[#101824] border border-slate-700 text-[11px] text-amber-300 cursor-pointer"
                >
                  <option value="">Fijar cerca de un PAC...</option>
                  {pacCheckpoints.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} — {p.municipio}
                    </option>
                  ))}
                </select>
                {corridorAnchors.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const pt = corridorAnchors[Number(e.target.value)];
                      if (pt) {
                        setLat(pt.lat);
                        setLng(pt.lng);
                      }
                    }}
                    className="px-2 py-1 rounded bg-[#101824] border border-slate-700 text-[11px] text-sky-300 cursor-pointer"
                  >
                    <option value="">Tramo del corredor...</option>
                    {corridorAnchors.map((pt, idx) => (
                      <option key={`${pt.lat}-${idx}`} value={idx}>
                        {pt.label ?? `Tramo ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <GeoCoordInput axis="lat" label="Latitud (N)" value={lat} onChange={setLat} compact />
              <GeoCoordInput axis="lng" label="Longitud (O)" value={lng} onChange={setLng} compact />
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Radio de Alerta (km)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={radioKm}
                    onChange={(e) => setRadioKm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#101824] border border-slate-700 text-xs text-rose-200 font-bold tabular-nums focus:outline-none focus:border-rose-500"
                  />
                  <span className="text-xs text-slate-400">km</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Instrucción Táctica / Características Adicionales
            </label>
            <textarea
              rows={2}
              value={detallesTacticos}
              onChange={(e) => setDetallesTacticos(e.target.value)}
              maxLength={500}
              placeholder="Ej. Sujetos portan armas largas; extremar medidas de seguridad y verificar vehículos similares..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          {/* Previsualización automática del alcance en 30 km y eje vial */}
          <div className="bg-rose-950/35 border border-rose-500/45 rounded-lg p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold text-rose-100">
                  Cobertura Automática del Cierre ({radioKm} km + {ROAD_CORRIDOR_LABELS[corredor]})
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyDraftBroadcast}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900/90 hover:bg-slate-800 border border-rose-400/35 text-[10px] font-semibold text-rose-100 cursor-pointer"
              >
                {copiedPreview ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-300">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-sky-300" />
                    <span>Copiar borrador</span>
                  </>
                )}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#0B1117]/80 border border-rose-500/30 rounded px-2 py-1.5">
                <p className="text-[10px] text-rose-200/80 uppercase">PAC Alertados</p>
                <p className="text-sm font-extrabold text-white tabular-nums">
                  {previewScope.impactedPacs.length}
                </p>
              </div>
              <div className="bg-[#0B1117]/80 border border-rose-500/30 rounded px-2 py-1.5">
                <p className="text-[10px] text-rose-200/80 uppercase">Unidades / Comis.</p>
                <p className="text-sm font-extrabold text-white tabular-nums">
                  {previewScope.impactedUnits.length + previewScope.impactedCommissions.length}
                </p>
              </div>
              <div className="bg-[#0B1117]/80 border border-rose-500/30 rounded px-2 py-1.5">
                <p className="text-[10px] text-rose-200/80 uppercase">Pie de Fuerza</p>
                <p className="text-sm font-extrabold text-amber-300 tabular-nums">
                  {previewScope.totalEfectivosBloqueo}
                </p>
              </div>
            </div>
            {previewScope.impactedPacs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {previewScope.impactedPacs.slice(0, 6).map((item) => (
                  <span
                    key={item.pac.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-900/70 border border-rose-400/40 text-[10px] font-medium text-rose-100"
                  >
                    <ShieldAlert className="w-3 h-3 text-amber-300" />
                    <span>
                      {item.pac.codigo} ({item.distanceKm.toFixed(0)} km)
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-extrabold text-white uppercase tracking-wide cursor-pointer shadow-lg shadow-rose-950/60"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? 'Activando...' : 'Activar Plan Candado'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
