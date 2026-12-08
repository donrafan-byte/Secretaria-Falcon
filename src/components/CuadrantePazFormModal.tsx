import React, { useEffect, useState } from 'react';
import { Crosshair, Shield, Trash2, X } from 'lucide-react';
import {
  PHONE_REGEX,
  TRUJILLO_BOUNDS,
  TRUJILLO_MUNICIPALITIES,
  TRUJILLO_SECTORS,
  type OperationMode,
} from '../types/operations';
import {
  CUADRANTE_TYPE_LABELS,
  type CuadrantePaz,
  type CuadrantePazFormPayload,
  type CuadranteType,
} from '../data/trujilloCuadrantes';
import { clampTrujilloCoords, findTrujilloMunicipalityAtCoords } from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';

interface CuadrantePazFormModalProps {
  existingCuadrante?: CuadrantePaz | null;
  defaultCoords?: { lat: number; lng: number } | null;
  existingCodes: string[];
  canDelete?: boolean;
  onClose: () => void;
  onSave: (
    payload: CuadrantePazFormPayload,
    existingCuadrante?: CuadrantePaz | null
  ) => Promise<void>;
  onDelete?: (cuadrante: CuadrantePaz) => Promise<void>;
}

function normalizeMunicipioOption(
  raw: string | undefined,
  fallback: string
): string {
  const candidate = (raw ?? '').trim();
  if (!candidate) return fallback;
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  const target = clean(candidate);
  const match = TRUJILLO_MUNICIPALITIES.find((m) => clean(m) === target);
  return match ?? candidate;
}

function formatCuadranteError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message?.trim() ?? '';
  if (!raw) return fallback;
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed?.error) {
        if (/permission-denied|insufficient permissions/i.test(parsed.error)) {
          return 'No tienes permisos suficientes en el servidor para modificar este Cuadrante de Paz.';
        }
        return parsed.error;
      }
    } catch {
      // fall through
    }
  }
  return raw;
}

export const CuadrantePazFormModal: React.FC<CuadrantePazFormModalProps> = ({
  existingCuadrante = null,
  defaultCoords = null,
  existingCodes,
  canDelete = false,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(existingCuadrante);
  const rawLat = existingCuadrante?.lat ?? defaultCoords?.lat ?? TRUJILLO_SECTORS[0].lat;
  const rawLng = existingCuadrante?.lng ?? defaultCoords?.lng ?? TRUJILLO_SECTORS[0].lng;
  const initialLat = Number.isFinite(rawLat) ? rawLat : TRUJILLO_SECTORS[0].lat;
  const initialLng = Number.isFinite(rawLng) ? rawLng : TRUJILLO_SECTORS[0].lng;
  const detectedMun = findTrujilloMunicipalityAtCoords(initialLat, initialLng);
  const initialMunicipio = normalizeMunicipioOption(
    existingCuadrante?.municipio,
    detectedMun?.nombre ?? 'Miranda'
  );
  const initialRadius = Number.isFinite(existingCuadrante?.radioKm)
    ? Number(existingCuadrante?.radioKm)
    : 6;

  const [codigo, setCodigo] = useState(existingCuadrante?.codigo ?? 'CUPAZ-');
  const [nombre, setNombre] = useState(existingCuadrante?.nombre ?? '');
  const [tipo, setTipo] = useState<CuadranteType>(existingCuadrante?.tipo ?? 'urbano');
  const [modalidad, setModalidad] = useState<OperationMode>(
    existingCuadrante?.modalidad ?? 'terrestre'
  );
  const [municipio, setMunicipio] = useState(initialMunicipio);
  const [sectores, setSectores] = useState(existingCuadrante?.sectores ?? '');
  const [organismo, setOrganismo] = useState(
    existingCuadrante?.organismo ?? 'Polifalcón / PNB'
  );
  const [telefonoVen911, setTelefonoVen911] = useState(
    existingCuadrante?.telefonoVen911 ?? '+58 416-6680911'
  );
  const [radioKm, setRadioKm] = useState(String(initialRadius));
  const [lat, setLat] = useState(initialLat.toFixed(6));
  const [lng, setLng] = useState(initialLng.toFixed(6));
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !deleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving, deleting]);

  const handleTipoChange = (nextTipo: CuadranteType) => {
    setTipo(nextTipo);
    if (nextTipo === 'lacustre') {
      setModalidad('lacustre');
    } else if (!isEditing && modalidad === 'lacustre') {
      setModalidad('terrestre');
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
        const clamped = clampTrujilloCoords(pos.coords.latitude, pos.coords.longitude);
        setLat(clamped.lat.toFixed(6));
        setLng(clamped.lng.toFixed(6));
        const munObj = findTrujilloMunicipalityAtCoords(clamped.lat, clamped.lng);
        if (munObj) {
          setMunicipio(munObj.nombre);
        }
        setLocatingGps(false);
      },
      () => {
        setError('No se pudo obtener la ubicación GPS actual.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = codigo.trim().toUpperCase().slice(0, 32);
    const cleanName = nombre.trim().slice(0, 120);
    const cleanSectores = sectores.trim().slice(0, 300);
    const cleanOrganismo = organismo.trim().slice(0, 120);
    const cleanPhone = telefonoVen911.trim().slice(0, 24);

    if (cleanCode.length < 2) {
      setError('El código del cuadrante debe tener al menos 2 caracteres (ej. CUPAZ-MIR-05).');
      return;
    }
    const prevCode = existingCuadrante?.codigo.trim().toUpperCase();
    const isDuplicate = existingCodes.some(
      (c) => c.trim().toUpperCase() === cleanCode && c.trim().toUpperCase() !== prevCode
    );
    if (isDuplicate) {
      setError(`Ya existe otro Cuadrante de Paz con el código ${cleanCode}.`);
      return;
    }
    if (cleanName.length < 2) {
      setError('Indica el nombre descriptivo del cuadrante.');
      return;
    }
    if (cleanSectores.length < 2) {
      setError('Indica los sectores o parroquias que cubre el cuadrante.');
      return;
    }
    if (cleanOrganismo.length < 2) {
      setError('Indica el organismo o unidad responsable.');
      return;
    }
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError('Teléfono VEN-911 inválido (ej. +58 416-6681001).');
      return;
    }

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
    const coords = clampTrujilloCoords(parsedLat, parsedLng);
    const parsedRadius = Number(radioKm);
    const safeRadius = Number.isFinite(parsedRadius)
      ? Math.min(50, Math.max(0.5, Number(parsedRadius.toFixed(1))))
      : 6;

    setSaving(true);
    try {
      await onSave(
        {
          codigo: cleanCode,
          nombre: cleanName,
          tipo,
          municipio: municipio.trim().slice(0, 80) || 'Miranda',
          sectores: cleanSectores,
          organismo: cleanOrganismo,
          telefonoVen911: cleanPhone,
          modalidad,
          lat: coords.lat,
          lng: coords.lng,
          radioKm: safeRadius,
          activa: true,
        },
        existingCuadrante
      );
      onClose();
    } catch (err) {
      setError(
        formatCuadranteError(
          err,
          isEditing
            ? 'Error al actualizar el Cuadrante de Paz.'
            : 'Error al crear el Cuadrante de Paz.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!existingCuadrante || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await onDelete(existingCuadrante);
      onClose();
    } catch (err) {
      setError(
        formatCuadranteError(err, 'No se pudo eliminar el Cuadrante de Paz.')
      );
    } finally {
      setDeleting(false);
    }
  };

  const municipioOptions = TRUJILLO_MUNICIPALITIES.includes(
    municipio as (typeof TRUJILLO_MUNICIPALITIES)[number]
  )
    ? TRUJILLO_MUNICIPALITIES
    : ([municipio, ...TRUJILLO_MUNICIPALITIES] as const);

  return (
    <div
      className="fixed inset-0 z-[1100] bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={() => {
        if (!saving && !deleting) onClose();
      }}
    >
      <div
        className="bg-[#111822] border border-slate-700 rounded-lg max-w-xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-teal-400 min-w-0">
            <Shield className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-xl font-bold text-white truncate">
              {isEditing
                ? `Editar Cuadrante ${existingCuadrante?.codigo}`
                : 'Registrar Nuevo Cuadrante de Paz'}
            </h2>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Código *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                placeholder="CUPAZ-MIR-05"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:border-teal-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Nombre del Cuadrante *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                placeholder="Ej. Cuadrante Urbano 05 — Zona Industrial Coro"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Tipo *</label>
              <select
                value={tipo}
                onChange={(e) => handleTipoChange(e.target.value as CuadranteType)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-teal-400"
              >
                {(Object.keys(CUADRANTE_TYPE_LABELS) as CuadranteType[]).map((key) => (
                  <option key={key} value={key}>
                    {CUADRANTE_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Modalidad *</label>
              <select
                value={modalidad}
                onChange={(e) => setModalidad(e.target.value as OperationMode)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-teal-400"
              >
                <option value="terrestre">Terrestre</option>
                <option value="lacustre">Marítimo / Costero</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Municipio *</label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-teal-400"
              >
                {municipioOptions.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Radio (km) *</label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                max={50}
                required
                value={radioKm}
                onChange={(e) => setRadioKm(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Sectores / Comunidades Cubiertas *
            </label>
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={300}
              placeholder="Ej. Av. Independencia, Sector Pantano Centro, Urbanización Las Velitas..."
              value={sectores}
              onChange={(e) => setSectores(e.target.value)}
              className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Organismo Responsable *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                placeholder="Ej. Polifalcón CCP-01 / PNB"
                value={organismo}
                onChange={(e) => setOrganismo(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Teléfono VEN-911 / Cuadrante *
              </label>
              <input
                type="tel"
                required
                maxLength={24}
                placeholder="+58 416-6681001"
                value={telefonoVen911}
                onChange={(e) => setTelefonoVen911(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          <div className="space-y-2 bg-[#0B1117] border border-slate-800 rounded-md p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">
                Ubicación Central del Cuadrante
              </span>
              <button
                type="button"
                disabled={locatingGps}
                onClick={handleUseMyGps}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-300 hover:text-teal-200 cursor-pointer disabled:opacity-50"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {locatingGps ? 'Capturando...' : 'Mi GPS'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GeoCoordInput
                axis="lat"
                label="Latitud Geográfica"
                value={Number.isFinite(Number(lat)) ? Number(lat) : initialLat}
                onChange={(next) => setLat(next.toFixed(6))}
                compact
                bgClass="bg-[#111822]"
              />
              <GeoCoordInput
                axis="lng"
                label="Longitud Geográfica"
                value={Number.isFinite(Number(lng)) ? Number(lng) : initialLng}
                onChange={(next) => setLng(next.toFixed(6))}
                compact
                bgClass="bg-[#111822]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <div>
              {isEditing && canDelete && existingCuadrante && onDelete && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deleting || saving}
                    onClick={() => void handleDeleteClick()}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md cursor-pointer disabled:opacity-50 ${
                      confirmDelete
                        ? 'bg-red-700 hover:bg-red-600 text-white'
                        : 'bg-red-950/60 hover:bg-red-900/70 text-red-300 border border-red-700/60'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleting
                      ? 'Eliminando...'
                      : confirmDelete
                        ? 'Confirmar Eliminación'
                        : 'Eliminar'}
                  </button>
                  {confirmDelete && !deleting && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-300 bg-[#192332] hover:bg-[#233145] rounded-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || deleting}
                className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-md cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? 'Guardando...'
                  : isEditing
                    ? 'Guardar Cambios'
                    : 'Registrar Cuadrante'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
