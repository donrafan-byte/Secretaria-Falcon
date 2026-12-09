import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Crosshair,
  Shield,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import {
  DRONE_MODEL_PRESETS,
  LIGHTING_CONDITION_LABELS,
  OPERATION_MODE_LABELS,
  PATROL_CONDITION_LABELS,
  TRAFFIC_FLOW_LABELS,
  TRUJILLO_BOUNDS,
  TRUJILLO_MUNICIPALITIES,
  type Commission,
  type LightingCondition,
  type OperationMode,
  type PatrolCondition,
  type PatrolMediaItem,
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
import {
  deletePatrolMediaItem,
  listPatrolMedia,
  type PendingPatrolMedia,
} from '../lib/patrolMedia';
import { DroneIcon } from './DroneIcon';
import { GeoCoordInput } from './GeoCoordInput';
import { PatrolMediaUploader } from './PatrolMediaUploader';

export type PatrolPointFormPayload = Omit<
  PatrolPoint,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

export interface PatrolSaveOptions {
  pendingMedia: PendingPatrolMedia[];
  onUploadProgress?: (pct: number, statusText: string) => void;
}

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
  onSave: (
    payload: PatrolPointFormPayload,
    existingId?: string,
    options?: PatrolSaveOptions
  ) => Promise<void>;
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

  // Unmanned Drone (VANT) Telemetry State
  const [dronModelo, setDronModelo] = useState(
    existingPatrol?.dronModelo ?? DRONE_MODEL_PRESETS[0]
  );
  const [dronSerial, setDronSerial] = useState(existingPatrol?.dronSerial ?? '');
  const [dronAltitudM, setDronAltitudM] = useState(
    existingPatrol?.dronAltitudM !== undefined ? String(existingPatrol.dronAltitudM) : '80'
  );
  const [dronDuracionMin, setDronDuracionMin] = useState(
    existingPatrol?.dronDuracionMin !== undefined ? String(existingPatrol.dronDuracionMin) : '20'
  );
  const [dronRadioCoberturaM, setDronRadioCoberturaM] = useState(
    existingPatrol?.dronRadioCoberturaM !== undefined
      ? String(existingPatrol.dronRadioCoberturaM)
      : '800'
  );

  // Media State (existing persisted subcollection items + newly staged photos/videos)
  const [existingMedia, setExistingMedia] = useState<PatrolMediaItem[]>([]);
  const [loadingExistingMedia, setLoadingExistingMedia] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PendingPatrolMedia[]>([]);
  const [legacyFotoDataUrl, setLegacyFotoDataUrl] = useState(existingPatrol?.fotoDataUrl ?? '');
  const [legacyFotoCoordenadas, setLegacyFotoCoordenadas] = useState(
    existingPatrol?.fotoCoordenadas ?? ''
  );

  const [showAdvancedMeta, setShowAdvancedMeta] = useState(isEditing);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ pct: number; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDrone = modalidad === 'aereo_dron';
  const selectedCuadranteObj = getCuadranteByCode(cuadrantePaz, cuadrantes);

  useEffect(() => {
    if (!existingPatrol?.id) return;
    let active = true;
    setLoadingExistingMedia(true);
    void listPatrolMedia(existingPatrol.id)
      .then((list) => {
        if (active) setExistingMedia(list);
      })
      .catch(() => {
        // Ignore if no media subcollection exists yet
      })
      .finally(() => {
        if (active) setLoadingExistingMedia(false);
      });
    return () => {
      active = false;
    };
  }, [existingPatrol?.id]);

  const handleCuadranteChange = (code: string) => {
    setCuadrantePaz(code);
    const q = getCuadranteByCode(code, cuadrantes);
    if (q) {
      setMunicipio(q.municipio);
      // Preserve drone mode if user is registering a drone flight
      if (modalidad !== 'aereo_dron') {
        setModalidad(q.modalidad);
      }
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

  const handleDeleteExistingMedia = async (item: PatrolMediaItem) => {
    if (!existingPatrol?.id) return;
    await deletePatrolMediaItem(existingPatrol.id, item.id);
    setExistingMedia((prev) => {
      const next = prev.filter((m) => m.id !== item.id);
      if (legacyFotoDataUrl && item.thumbnailDataUrl === legacyFotoDataUrl) {
        const replacement = next.find((m) => m.thumbnailDataUrl);
        setLegacyFotoDataUrl(replacement?.thumbnailDataUrl ?? '');
        setLegacyFotoCoordenadas(replacement?.coordenadas ?? '');
      }
      return next;
    });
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
      setError('Indica el sector o zona sobrevolada / patrullada.');
      return;
    }

    const cleanCaracteristicas = caracteristicasVistas.trim().slice(0, 700);
    if (cleanCaracteristicas.length < 3) {
      setError(
        'Describe las observaciones tácticas del patrullaje o sobrevuelo (mínimo 3 caracteres).'
      );
      return;
    }

    const cleanPatrulladoPor = (patrulladoPor.trim() || defaultOfficerName).slice(0, 100);
    if (cleanPatrulladoPor.length < 2) {
      setError('Indica el operador, piloto o unidad responsable.');
      return;
    }

    // Compute primary cover thumbnail from existing photo, existing media, or first staged media (photo or video poster)
    const firstPendingWithThumb = pendingMedia.find((m) => m.thumbnailDataUrl);
    const firstExistingWithThumb = existingMedia.find((m) => m.thumbnailDataUrl);
    const resolvedFotoDataUrl =
      legacyFotoDataUrl ||
      firstExistingWithThumb?.thumbnailDataUrl ||
      firstPendingWithThumb?.thumbnailDataUrl ||
      '';
    const resolvedFotoCoords =
      legacyFotoCoordenadas ||
      firstExistingWithThumb?.coordenadas ||
      firstPendingWithThumb?.coordenadas ||
      '';

    const totalMediaCount = existingMedia.length + pendingMedia.length;
    const anyVideo =
      existingMedia.some((m) => m.kind === 'video') ||
      pendingMedia.some((m) => m.kind === 'video');

    const autoTitulo = (
      isDrone
        ? cuadrantePaz
          ? `Vuelo Dron ${cuadrantePaz} — ${cleanSector}`
          : `Vuelo Dron ${cleanSector} (${municipio})`
        : cuadrantePaz
          ? `Patrullaje ${cuadrantePaz} — ${cleanSector}`
          : `Patrullaje ${cleanSector} (${municipio})`
    ).slice(0, 120);

    const parsedAlt = Number(dronAltitudM);
    const parsedDur = Number(dronDuracionMin);
    const parsedRadio = Number(dronRadioCoberturaM);

    const payload: PatrolPointFormPayload = {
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
      fotoDataUrl: resolvedFotoDataUrl,
      fotoCoordenadas: resolvedFotoCoords.slice(0, 140),
      mediaCount: totalMediaCount,
      hasVideo: anyVideo,
      ...(isDrone
        ? {
            dronModelo: (dronModelo.trim() || DRONE_MODEL_PRESETS[0]).slice(0, 100),
            dronSerial: dronSerial.trim().slice(0, 60),
            dronAltitudM:
              Number.isFinite(parsedAlt) && parsedAlt >= 0
                ? Math.min(5000, Math.round(parsedAlt))
                : 80,
            dronDuracionMin:
              Number.isFinite(parsedDur) && parsedDur >= 0
                ? Math.min(600, Math.round(parsedDur))
                : 20,
            dronRadioCoberturaM:
              Number.isFinite(parsedRadio) && parsedRadio >= 0
                ? Math.min(25000, Math.round(parsedRadio))
                : 800,
          }
        : {}),
    };

    setSaving(true);
    setUploadStatus(
      pendingMedia.length > 0 ? { pct: 5, text: 'Guardando ficha del patrullaje...' } : null
    );
    try {
      await onSave(payload, existingPatrol?.id, {
        pendingMedia,
        onUploadProgress: (pct, text) => setUploadStatus({ pct, text }),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? 'No se pudo actualizar el patrullaje.'
            : 'No se pudo registrar el patrullaje.'
      );
    } finally {
      setSaving(false);
      setUploadStatus(null);
    }
  };

  const numericLat = Number.isFinite(Number(lat)) ? Number(lat) : 11.4045;
  const numericLng = Number.isFinite(Number(lng)) ? Number(lng) : -69.6734;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#111822] border border-slate-700 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isDrone ? (
              <DroneIcon className="w-5 h-5 text-violet-400 shrink-0" />
            ) : (
              <ClipboardCheck className="w-5 h-5 text-teal-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                {isDrone
                  ? isEditing
                    ? 'Editar Patrullaje con Dron (VANT)'
                    : 'Registrar Patrullaje con Dron (VANT)'
                  : isEditing
                    ? 'Editar Punto Patrullado'
                    : 'Registrar Punto Patrullado'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {municipio}
                {cuadrantePaz ? ` · ${cuadrantePaz}` : ''}
                {` · ${OPERATION_MODE_LABELS[modalidad]}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0 disabled:opacity-50"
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

          {/* Modality Selector: Terrestre / Marítimo / Vuelo No Tripulado (Dron) */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setModalidad('terrestre')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                modalidad === 'terrestre'
                  ? 'bg-teal-600/20 border-teal-400 text-teal-100'
                  : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Truck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Terrestre</span>
            </button>
            <button
              type="button"
              onClick={() => setModalidad('lacustre')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                modalidad === 'lacustre'
                  ? 'bg-sky-600/20 border-sky-400 text-sky-100'
                  : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Marítimo</span>
            </button>
            <button
              type="button"
              onClick={() => setModalidad('aereo_dron')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                modalidad === 'aereo_dron'
                  ? 'bg-violet-600/25 border-violet-400 text-violet-100 shadow-sm'
                  : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <DroneIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Dron (VANT)</span>
            </button>
          </div>

          {/* Dedicated Unmanned Drone Telemetry Panel */}
          {isDrone && (
            <div className="bg-violet-950/25 border border-violet-500/40 rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200 flex items-center gap-1.5">
                  <DroneIcon className="w-3.5 h-3.5 text-violet-400" />
                  Datos del Vuelo No Tripulado (VANT / Dron)
                </span>
                <span className="text-[10px] text-violet-300/80 font-mono-tabular">
                  Barrido aéreo georreferenciado
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-violet-200/90 mb-1">
                    Modelo de Dron / VANT *
                  </label>
                  <input
                    type="text"
                    list="ssc-drone-model-presets"
                    maxLength={100}
                    value={dronModelo}
                    onChange={(e) => setDronModelo(e.target.value)}
                    placeholder="Ej. DJI Matrice 30T"
                    className="w-full bg-[#0B1117] border border-violet-500/40 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                  <datalist id="ssc-drone-model-presets">
                    {DRONE_MODEL_PRESETS.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-violet-200/90 mb-1">
                    Matrícula / Serial VANT (Opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={dronSerial}
                    onChange={(e) => setDronSerial(e.target.value)}
                    placeholder="Ej. VANT-SSC-01 / INAC-..."
                    className="w-full bg-[#0B1117] border border-violet-500/40 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-violet-200/80 mb-1">
                    Altitud (m AGL)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={dronAltitudM}
                    onChange={(e) => setDronAltitudM(e.target.value)}
                    className="w-full bg-[#0B1117] border border-violet-500/40 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-violet-200/80 mb-1">
                    Duración (min)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={dronDuracionMin}
                    onChange={(e) => setDronDuracionMin(e.target.value)}
                    className="w-full bg-[#0B1117] border border-violet-500/40 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-violet-200/80 mb-1">
                    Radio Barrido (m)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={25000}
                    step={50}
                    value={dronRadioCoberturaM}
                    onChange={(e) => setDronRadioCoberturaM(e.target.value)}
                    className="w-full bg-[#0B1117] border border-violet-500/40 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
              </div>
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
                {isDrone ? 'Zona / Sector Sobrevuelo *' : 'Sector / Punto Patrullado *'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder={
                  isDrone
                    ? 'Ej. Perímetro Zona Industrial / Médanos'
                    : 'Ej. Km 12 Corredor Coro–Punto Fijo'
                }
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
                <span className="truncate text-slate-400">
                  {isDrone ? 'Piloto VANT:' : 'Por:'} {patrulladoPor}
                </span>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Comisión Asociada
                    </label>
                    <select
                      value={commissionId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setCommissionId(id);
                        const found = commissions.find((c) => c.id === id);
                        if (found) {
                          setPatrulladoPor(`${found.jefeGrado} ${found.jefeNombre}`);
                          if (modalidad !== 'aereo_dron') {
                            setModalidad(found.modalidad);
                          }
                          if (found.cuadrantePaz) setCuadrantePaz(found.cuadrantePaz);
                        }
                      }}
                      className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">
                        {isDrone ? 'Operación VANT Independiente' : 'Patrullaje Independiente / Puesto'}
                      </option>
                      {commissions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {c.jefeGrado} {c.jefeNombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      {isDrone ? 'Piloto / Operador VANT' : 'Patrullado Por'}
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
              {isDrone ? 'Observaciones del Sobrevuelo Aéreo *' : 'Observaciones del Patrullaje *'}
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              maxLength={700}
              placeholder={
                isDrone
                  ? 'Hallazgos en cámara óptica/térmica, desplazamientos detectados, perímetros asegurados o puntos de interés...'
                  : 'Estado de la vía o costa, controles preventivos, entrevistas a voceros o alertas detectadas...'
              }
              value={caracteristicasVistas}
              onChange={(e) => setCaracteristicasVistas(e.target.value)}
              className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          {/* Multi-photo & Video Uploader */}
          <PatrolMediaUploader
            lat={numericLat}
            lng={numericLng}
            sector={sector || municipio}
            label={
              isDrone
                ? cuadrantePaz
                  ? `VANT Dron ${cuadrantePaz}`
                  : 'Patrullaje Dron VANT'
                : cuadrantePaz
                  ? `Patrullaje ${cuadrantePaz}`
                  : 'Punto Patrullado'
            }
            isDrone={isDrone}
            existingMedia={existingMedia}
            loadingExisting={loadingExistingMedia}
            pendingItems={pendingMedia}
            onAddPending={(items) => setPendingMedia((prev) => [...prev, ...items])}
            onRemovePending={(localId) =>
              setPendingMedia((prev) => prev.filter((m) => m.localId !== localId))
            }
            onUpdatePendingCaption={(localId, caption) =>
              setPendingMedia((prev) =>
                prev.map((m) => (m.localId === localId ? { ...m, caption } : m))
              )
            }
            onDeleteExisting={isEditing ? handleDeleteExistingMedia : undefined}
            disabled={saving}
          />

          {/* Live Upload Progress Bar */}
          {uploadStatus && (
            <div className="bg-violet-950/50 border border-violet-500/40 rounded-md p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-violet-100 font-medium">
                <span className="truncate">{uploadStatus.text}</span>
                <span className="font-mono-tabular font-bold shrink-0">{uploadStatus.pct}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-violet-500 transition-all duration-200"
                  style={{ width: `${Math.max(4, uploadStatus.pct)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-300 bg-[#192332] hover:bg-[#233145] rounded-md cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`min-h-[38px] px-5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer disabled:opacity-50 ${
                isDrone
                  ? 'bg-violet-600 hover:bg-violet-500'
                  : 'bg-teal-600 hover:bg-teal-500'
              }`}
            >
              {saving
                ? pendingMedia.length > 0
                  ? 'Subiendo evidencia...'
                  : 'Guardando...'
                : isDrone
                  ? isEditing
                    ? 'Guardar Vuelo Dron'
                    : 'Registrar Vuelo Dron'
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
