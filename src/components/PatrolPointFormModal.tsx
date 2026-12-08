import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Crosshair,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  LIGHTING_CONDITION_LABELS,
  PATROL_CONDITION_LABELS,
  TRAFFIC_FLOW_LABELS,
  TRUJILLO_BOUNDS,
  TRUJILLO_MUNICIPALITIES,
  type Commission,
  type LightingCondition,
  type OperationMode,
  type PatrolCondition,
  type PatrolPoint,
  type TrafficFlow,
} from '../types/operations';
import {
  CUADRANTE_TYPE_LABELS,
  TRUJILLO_CUADRANTES_PAZ,
  findNearestCuadrante,
  getCuadranteByCode,
  type CuadrantePaz,
} from '../data/trujilloCuadrantes';
import {
  findTrujilloMunicipalityAtCoords,
  formatCoords,
  inferOperationModeFromCoords,
} from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';
import { GeoPhotoPicker } from './GeoPhotoPicker';

export type PatrolPointFormPayload = Omit<
  PatrolPoint,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

interface PatrolPointFormModalProps {
  initialCoords: { lat: number; lng: number };
  commissions: Commission[];
  cuadrantes?: CuadrantePaz[];
  existingPatrol?: PatrolPoint | null;
  defaultCommissionId?: string;
  defaultOfficerName?: string;
  defaultCuadrantePaz?: string;
  defaultMunicipio?: string;
  defaultSector?: string;
  defaultModalidad?: OperationMode;
  onClose: () => void;
  onSave: (payload: PatrolPointFormPayload, existingId?: string) => Promise<void>;
}

export const PatrolPointFormModal: React.FC<PatrolPointFormModalProps> = ({
  initialCoords,
  commissions,
  cuadrantes = TRUJILLO_CUADRANTES_PAZ,
  existingPatrol = null,
  defaultCommissionId = '',
  defaultOfficerName = 'Funcionario de Guardia SSC Falcón',
  defaultCuadrantePaz,
  defaultMunicipio,
  defaultSector,
  defaultModalidad,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(existingPatrol);
  const effectiveCoords = existingPatrol
    ? { lat: existingPatrol.lat, lng: existingPatrol.lng }
    : initialCoords;
  const detectedMun = useMemo(
    () => findTrujilloMunicipalityAtCoords(effectiveCoords.lat, effectiveCoords.lng),
    [effectiveCoords.lat, effectiveCoords.lng]
  );
  const nearest = useMemo(
    () => findNearestCuadrante(effectiveCoords.lat, effectiveCoords.lng, cuadrantes),
    [effectiveCoords.lat, effectiveCoords.lng, cuadrantes]
  );
  const inferredMode = inferOperationModeFromCoords(effectiveCoords.lat, effectiveCoords.lng);
  const initialComm = commissions.find(
    (c) => c.id === (existingPatrol?.commissionId ?? defaultCommissionId)
  );
  const initialCuadrante =
    getCuadranteByCode(existingPatrol?.cuadrantePaz ?? defaultCuadrantePaz, cuadrantes) ??
    getCuadranteByCode(initialComm?.cuadrantePaz, cuadrantes) ??
    nearest.cuadrante;

  const [cuadrantePaz, setCuadrantePaz] = useState(
    existingPatrol ? existingPatrol.cuadrantePaz ?? '' : initialCuadrante?.codigo ?? ''
  );
  const [sector, setSector] = useState(
    existingPatrol?.sector ??
      defaultSector ??
      initialComm?.sector ??
      initialCuadrante?.sectores.split(',')[0]?.trim() ??
      ''
  );
  const [municipio, setMunicipio] = useState(
    existingPatrol?.municipio ??
      defaultMunicipio ??
      detectedMun?.nombre ??
      initialCuadrante?.municipio ??
      'Miranda'
  );
  const [modalidad, setModalidad] = useState<OperationMode>(
    existingPatrol?.modalidad ??
      defaultModalidad ??
      initialComm?.modalidad ??
      initialCuadrante?.modalidad ??
      inferredMode
  );
  const [commissionId, setCommissionId] = useState(
    existingPatrol?.commissionId ?? defaultCommissionId
  );
  const [patrulladoPor, setPatrulladoPor] = useState(
    existingPatrol?.patrulladoPor ??
      (initialComm ? `${initialComm.jefeGrado} ${initialComm.jefeNombre}` : defaultOfficerName)
  );
  const [condicionSector, setCondicionSector] = useState<PatrolCondition>(
    existingPatrol?.condicionSector ??
      (initialCuadrante?.tipo === 'vial' ? 'control_vial' : 'sin_novedad')
  );
  const [flujoVehicular, setFlujoVehicular] = useState<TrafficFlow>(
    existingPatrol?.flujoVehicular ?? 'bajo'
  );
  const [iluminacion, setIluminacion] = useState<LightingCondition>(
    existingPatrol?.iluminacion ?? 'diurno'
  );
  const [caracteristicasVistas, setCaracteristicasVistas] = useState(
    existingPatrol?.caracteristicasVistas ?? ''
  );
  const [lat, setLat] = useState(effectiveCoords.lat.toFixed(6));
  const [lng, setLng] = useState(effectiveCoords.lng.toFixed(6));
  const [fotoDataUrl, setFotoDataUrl] = useState(existingPatrol?.fotoDataUrl ?? '');
  const [fotoCoordenadas, setFotoCoordenadas] = useState(existingPatrol?.fotoCoordenadas ?? '');
  const [showAdvancedMeta, setShowAdvancedMeta] = useState(isEditing);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCuadranteObj = getCuadranteByCode(cuadrantePaz, cuadrantes);

  const handleCuadranteChange = (code: string) => {
    setCuadrantePaz(code);
    const q = getCuadranteByCode(code, cuadrantes);
    if (q) {
      setMunicipio(q.municipio);
      setModalidad(q.modalidad);
      if (q.tipo === 'vial') {
        setCondicionSector('control_vial');
      }
      if (!sector.trim()) {
        setSector(q.sectores.split(',')[0].trim().slice(0, 100));
      }
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setError('Este navegador no soporta GPS.');
      return;
    }
    setLocatingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setLat(nextLat.toFixed(6));
        setLng(nextLng.toFixed(6));
        const munObj = findTrujilloMunicipalityAtCoords(nextLat, nextLng);
        const closest = findNearestCuadrante(nextLat, nextLng, cuadrantes);
        if (munObj) {
          setMunicipio(munObj.nombre);
        } else if (closest?.cuadrante) {
          setMunicipio(closest.cuadrante.municipio);
        }
        if (closest?.cuadrante) {
          setCuadrantePaz(closest.cuadrante.codigo);
        }
        setLocatingGps(false);
      },
      () => {
        setError('No se pudo obtener la señal GPS actual. Verifica los permisos de ubicación.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setError('Coordenadas geográficas inválidas.');
      return;
    }
    if (
      parsedLat < TRUJILLO_BOUNDS.minLat ||
      parsedLat > TRUJILLO_BOUNDS.maxLat ||
      parsedLng < TRUJILLO_BOUNDS.minLng ||
      parsedLng > TRUJILLO_BOUNDS.maxLng
    ) {
      setError(
        `Las coordenadas (${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)}) están fuera del Estado Falcón (Lat ${TRUJILLO_BOUNDS.minLat} a ${TRUJILLO_BOUNDS.maxLat}, Lng ${TRUJILLO_BOUNDS.minLng} a ${TRUJILLO_BOUNDS.maxLng}).`
      );
      return;
    }

    const cleanSector = sector.trim().slice(0, 100);
    if (cleanSector.length < 2) {
      setError('Indica el sector o punto de referencia.');
      return;
    }

    const cleanCaracteristicas = caracteristicasVistas.trim().slice(0, 700);
    if (cleanCaracteristicas.length < 3) {
      setError('Describe las características tácticas o situación observada en el punto (mínimo 3 caracteres).');
      return;
    }

    const cleanPatrulladoPor = (patrulladoPor.trim() || defaultOfficerName).slice(0, 100);
    if (cleanPatrulladoPor.length < 2) {
      setError('Indica el funcionario o unidad que efectuó el patrullaje.');
      return;
    }

    const autoTitulo = (
      cuadrantePaz
        ? `Patrullaje ${cuadrantePaz} — ${cleanSector}`
        : `Patrullaje ${cleanSector} (${municipio})`
    ).slice(0, 120);

    setSaving(true);
    try {
      await onSave(
        {
          titulo: autoTitulo,
          sector: cleanSector,
          municipio: municipio.trim().slice(0, 80) || 'Miranda',
          cuadrantePaz: cuadrantePaz.trim().slice(0, 40),
          modalidad,
          commissionId: commissionId.trim().slice(0, 128),
          patrulladoPor: cleanPatrulladoPor,
          condicionSector,
          flujoVehicular,
          iluminacion,
          caracteristicasVistas: cleanCaracteristicas,
          lat: Number(parsedLat.toFixed(6)),
          lng: Number(parsedLng.toFixed(6)),
          fotoDataUrl,
          fotoCoordenadas: fotoCoordenadas.slice(0, 140),
        },
        existingPatrol?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? 'No se pudo actualizar el punto patrullado.'
            : 'No se pudo registrar el punto patrullado.'
      );
    } finally {
      setSaving(false);
    }
  };

  const numericLat = Number.isFinite(Number(lat)) ? Number(lat) : 11.4045;
  const numericLng = Number.isFinite(Number(lng)) ? Number(lng) : -69.6734;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#111822] border border-slate-700 rounded-lg max-w-xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardCheck className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                {isEditing ? 'Editar Punto Patrullado' : 'Registrar Punto Patrullado'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {municipio}
                {cuadrantePaz ? ` · ${cuadrantePaz}` : ''}
                {` · ${modalidad === 'lacustre' ? 'Marítimo / Costero' : 'Terrestre'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Unified Location & Cuadrante Block */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-teal-200 mb-1 flex items-center gap-1">
                <Shield className="w-3 h-3 text-teal-400" />
                Cuadrante de Paz
              </label>
              <select
                value={cuadrantePaz}
                onChange={(e) => handleCuadranteChange(e.target.value)}
                className="w-full bg-[#0B1117] border border-teal-700/60 rounded-md px-2 py-2 text-xs text-white focus:outline-none focus:border-teal-400"
              >
                <option value="">Fuera de cuadrante</option>
                {cuadrantes.map((q) => (
                  <option key={q.codigo} value={q.codigo}>
                    {q.codigo} · {q.municipio} ({CUADRANTE_TYPE_LABELS[q.tipo]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Municipio</label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                {TRUJILLO_MUNICIPALITIES.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Sector / Punto Patrullado *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="Ej. Km 12 Corredor Coro–Punto Fijo"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>
          {selectedCuadranteObj && (
            <div className="text-[11px] text-teal-200/80 bg-teal-950/25 border border-teal-500/25 rounded px-2.5 py-1.5 leading-snug">
              <span className="font-semibold text-teal-300">Cobertura:</span>{' '}
              {selectedCuadranteObj.sectores}
            </div>
          )}

          {/* Sector Conditions */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Condición</label>
              <select
                value={condicionSector}
                onChange={(e) => setCondicionSector(e.target.value as PatrolCondition)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                {(Object.keys(PATROL_CONDITION_LABELS) as PatrolCondition[]).map((key) => (
                  <option key={key} value={key}>
                    {PATROL_CONDITION_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Flujo</label>
              <select
                value={flujoVehicular}
                onChange={(e) => setFlujoVehicular(e.target.value as TrafficFlow)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                {(Object.keys(TRAFFIC_FLOW_LABELS) as TrafficFlow[]).map((key) => (
                  <option key={key} value={key}>
                    {TRAFFIC_FLOW_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Visibilidad</label>
              <select
                value={iluminacion}
                onChange={(e) => setIluminacion(e.target.value as LightingCondition)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                {(Object.keys(LIGHTING_CONDITION_LABELS) as LightingCondition[]).map((key) => (
                  <option key={key} value={key}>
                    {LIGHTING_CONDITION_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Compact Coords + Patrol Metadata Bar */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300 min-w-0">
                <span className="font-mono-tabular text-slate-200">
                  {formatCoords(numericLat, numericLng)}
                </span>
                <span className="text-slate-600">·</span>
                <span className="truncate text-slate-400">Por: {patrulladoPor}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={locatingGps}
                  onClick={handleUseMyGps}
                  className="inline-flex items-center gap-1 font-semibold text-teal-300 hover:text-teal-200 cursor-pointer disabled:opacity-50"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {locatingGps ? 'GPS...' : 'Mi GPS'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdvancedMeta((v) => !v)}
                  className="inline-flex items-center gap-1 font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{showAdvancedMeta ? 'Ocultar' : 'Ajustar'}</span>
                  {showAdvancedMeta ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>

            {showAdvancedMeta && (
              <div className="pt-2 border-t border-slate-800 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <GeoCoordInput
                    axis="lat"
                    label="Latitud Geográfica"
                    value={numericLat}
                    onChange={(next) => setLat(next.toFixed(6))}
                    compact
                    bgClass="bg-[#111822]"
                  />
                  <GeoCoordInput
                    axis="lng"
                    label="Longitud Geográfica"
                    value={numericLng}
                    onChange={(next) => setLng(next.toFixed(6))}
                    compact
                    bgClass="bg-[#111822]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Ámbito</label>
                    <select
                      value={modalidad}
                      onChange={(e) => setModalidad(e.target.value as OperationMode)}
                      className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="terrestre">Terrestre</option>
                      <option value="lacustre">Marítimo / Costero</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Comisión Patrullera
                    </label>
                    <select
                      value={commissionId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setCommissionId(id);
                        const found = commissions.find((c) => c.id === id);
                        if (found) {
                          setPatrulladoPor(`${found.jefeGrado} ${found.jefeNombre}`);
                          setModalidad(found.modalidad);
                          if (found.cuadrantePaz) setCuadrantePaz(found.cuadrantePaz);
                        }
                      }}
                      className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Patrullaje Independiente / Puesto</option>
                      {commissions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {c.jefeGrado} {c.jefeNombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Patrullado Por
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={patrulladoPor}
                      onChange={(e) => setPatrulladoPor(e.target.value)}
                      className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Observaciones del Patrullaje *
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              maxLength={700}
              placeholder="Estado de la vía o costa, controles preventivos, entrevistas a voceros o alertas detectadas..."
              value={caracteristicasVistas}
              onChange={(e) => setCaracteristicasVistas(e.target.value)}
              className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <GeoPhotoPicker
            lat={numericLat}
            lng={numericLng}
            sector={sector || municipio}
            label={cuadrantePaz ? `Patrullaje ${cuadrantePaz}` : 'Punto Patrullado'}
            fotoDataUrl={fotoDataUrl}
            fotoCoordenadas={fotoCoordenadas}
            onChange={({ fotoDataUrl: url, fotoCoordenadas: coordsLabel }) => {
              setFotoDataUrl(url);
              setFotoCoordenadas(coordsLabel);
            }}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-300 bg-[#192332] hover:bg-[#233145] rounded-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-50 rounded-md cursor-pointer"
            >
              {saving
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar Cambios'
                  : 'Registrar Patrullaje'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
