import React, { useEffect, useState } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet';
import {
  Crosshair,
  ExternalLink,
  Link2,
  MapPin,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITIES,
  OSINT_EVENT_CATEGORY_LABELS,
  OSINT_SOURCE_CATEGORY_LABELS,
  OSINT_VERIFICATION_LABELS,
  TRUJILLO_BOUNDS,
  type OsintAlert,
  type OsintEventCategory,
  type OsintSourceCategory,
  type OsintVerificationStatus,
} from '../types/operations';
import {
  OSINT_FALCON_SECTOR_PRESETS,
  OSINT_MEDIA_PRESETS,
  extractOsintFromRawText,
  isSafeExternalHttpUrl,
} from '../data/osintSeedData';
import { clampTrujilloCoords, findTrujilloMunicipalityAtCoords } from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';
import { OscAgencySelect } from './OscAgencySelect';
import { useAuth } from '../contexts/AuthContext';

export type OsintAlertFormPayload = Omit<
  OsintAlert,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

interface OsintAlertFormModalProps {
  existingAlert?: OsintAlert | null;
  initialCoords?: { lat: number; lng: number } | null;
  defaultReporterName: string;
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onRequestPickOnMainMap?: (draft: Partial<OsintAlertFormPayload>) => void;
  initialDraft?: Partial<OsintAlertFormPayload> | null;
  onClose: () => void;
  onSave: (
    payload: OsintAlertFormPayload,
    existingAlert?: OsintAlert | null
  ) => Promise<void>;
}

const MiniMapClickBridge: React.FC<{
  lat: number;
  lng: number;
  onSelectCoords: (lat: number, lng: number) => void;
}> = ({ lat, lng, onSelectCoords }) => {
  const map = useMap();

  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 9), { animate: true });
  }, [lat, lng, map]);

  useMapEvents({
    click(e) {
      const clamped = clampTrujilloCoords(e.latlng.lat, e.latlng.lng);
      onSelectCoords(clamped.lat, clamped.lng);
    },
  });

  return null;
};

export const OsintAlertFormModal: React.FC<OsintAlertFormModalProps> = ({
  existingAlert = null,
  initialCoords = null,
  defaultReporterName,
  customOscAgencies = [],
  onRegisterCustomOsc,
  onRequestPickOnMainMap,
  initialDraft = null,
  onClose,
  onSave,
}) => {
  const { permissions, activeSession } = useAuth();
  const isEditing = Boolean(existingAlert);
  const effectiveReporterName =
    activeSession?.displayName?.trim() || defaultReporterName;

  const seedCoords = initialCoords
    ? clampTrujilloCoords(initialCoords.lat, initialCoords.lng)
    : existingAlert
      ? { lat: existingAlert.lat, lng: existingAlert.lng }
      : initialDraft?.lat && initialDraft?.lng
        ? { lat: initialDraft.lat, lng: initialDraft.lng }
        : { lat: 11.4045, lng: -69.6734 };

  const detectedMunFromCoords = findTrujilloMunicipalityAtCoords(seedCoords.lat, seedCoords.lng);

  const [rawPasteText, setRawPasteText] = useState('');
  const [extractionHints, setExtractionHints] = useState<string[]>([]);

  const [codigo, setCodigo] = useState(
    existingAlert?.codigo ??
      initialDraft?.codigo ??
      `OSINT-FAL-${String(Math.floor(100 + Math.random() * 900))}`
  );
  const [titular, setTitular] = useState(existingAlert?.titular ?? initialDraft?.titular ?? '');
  const [resumen, setResumen] = useState(existingAlert?.resumen ?? initialDraft?.resumen ?? '');
  const [urlFuente, setUrlFuente] = useState(
    existingAlert?.urlFuente ?? initialDraft?.urlFuente ?? ''
  );
  const [fuenteCategoria, setFuenteCategoria] = useState<OsintSourceCategory>(
    existingAlert?.fuenteCategoria ?? initialDraft?.fuenteCategoria ?? 'prensa_regional'
  );
  const [medioFuente, setMedioFuente] = useState(
    existingAlert?.medioFuente ?? initialDraft?.medioFuente ?? 'Nuevo Día'
  );
  const [autorCuenta, setAutorCuenta] = useState(
    existingAlert?.autorCuenta ?? initialDraft?.autorCuenta ?? '@NuevoDiaFalcon'
  );
  const [categoria, setCategoria] = useState<OsintEventCategory>(
    existingAlert?.categoria ?? initialDraft?.categoria ?? 'sucesos_seguridad'
  );
  const [municipio, setMunicipio] = useState(
    existingAlert?.municipio ??
      initialDraft?.municipio ??
      detectedMunFromCoords?.nombre ??
      'Miranda'
  );
  const [sector, setSector] = useState(
    existingAlert?.sector ?? initialDraft?.sector ?? ''
  );
  const [lat, setLat] = useState<number>(seedCoords.lat);
  const [lng, setLng] = useState<number>(seedCoords.lng);
  const [verificacion, setVerificacion] = useState<OsintVerificationStatus>(
    existingAlert?.verificacion ?? initialDraft?.verificacion ?? 'sin_verificar'
  );
  const [oscAsignado, setOscAsignado] = useState(
    existingAlert?.oscAsignado ??
      initialDraft?.oscAsignado ??
      permissions.lockedOrganismo ??
      permissions.allowedOrganismos?.[0] ??
      'POLIFALCON'
  );
  const [notaVerificacion, setNotaVerificacion] = useState(
    existingAlert?.notaVerificacion ?? initialDraft?.notaVerificacion ?? ''
  );
  const [mencionesEstimadas, setMencionesEstimadas] = useState<number>(
    existingAlert?.mencionesEstimadas ?? initialDraft?.mencionesEstimadas ?? 15
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExtractFromRaw = () => {
    if (!rawPasteText.trim()) return;
    const extracted = extractOsintFromRawText(rawPasteText);
    if (extracted.titular) setTitular(extracted.titular);
    if (extracted.resumen) setResumen(extracted.resumen);
    if (extracted.urlFuente) setUrlFuente(extracted.urlFuente);
    if (extracted.fuenteCategoria) setFuenteCategoria(extracted.fuenteCategoria);
    if (extracted.medioFuente) setMedioFuente(extracted.medioFuente);
    if (extracted.autorCuenta) setAutorCuenta(extracted.autorCuenta);
    if (extracted.categoria) setCategoria(extracted.categoria);
    if (extracted.municipio) setMunicipio(extracted.municipio);
    if (extracted.sector) setSector(extracted.sector);
    if (typeof extracted.lat === 'number' && typeof extracted.lng === 'number') {
      setLat(extracted.lat);
      setLng(extracted.lng);
    }
    if (extracted.oscAsignado) setOscAsignado(extracted.oscAsignado);
    setExtractionHints(
      extracted.detectedHints.length > 0
        ? extracted.detectedHints
        : ['Titular y resumen extraídos del texto pegado']
    );
  };

  const handleSelectSectorPreset = (presetId: string) => {
    const preset = OSINT_FALCON_SECTOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMunicipio(preset.municipio);
    setSector(preset.sector);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const handleMapPick = (nextLat: number, nextLng: number) => {
    const clamped = clampTrujilloCoords(nextLat, nextLng);
    setLat(clamped.lat);
    setLng(clamped.lng);
    const mun = findTrujilloMunicipalityAtCoords(clamped.lat, clamped.lng);
    if (mun?.nombre) {
      setMunicipio(mun.nombre);
    }
  };

  const buildCurrentDraft = (): Partial<OsintAlertFormPayload> => ({
    codigo: codigo.trim(),
    titular: titular.trim(),
    resumen: resumen.trim(),
    urlFuente: urlFuente.trim(),
    fuenteCategoria,
    medioFuente: medioFuente.trim(),
    autorCuenta: autorCuenta.trim(),
    categoria,
    municipio,
    sector: sector.trim(),
    lat,
    lng,
    verificacion,
    oscAsignado,
    notaVerificacion: notaVerificacion.trim(),
    mencionesEstimadas,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitular = titular.trim();
    const cleanResumen = resumen.trim() || cleanTitular;
    const cleanUrl = urlFuente.trim();
    const cleanSector = sector.trim();
    const cleanMedio = medioFuente.trim();

    if (cleanTitular.length < 5) {
      setError('El titular de la alerta OSINT debe tener al menos 5 caracteres.');
      return;
    }
    if (cleanMedio.length < 2) {
      setError('Indica el medio regional o red social de origen.');
      return;
    }
    if (cleanSector.length < 2) {
      setError('Indica el sector o punto de referencia en Falcón.');
      return;
    }
    if (cleanUrl && !isSafeExternalHttpUrl(cleanUrl)) {
      setError('El enlace debe comenzar con http:// o https:// (o dejarse vacío).');
      return;
    }

    const clamped = clampTrujilloCoords(lat, lng);
    const payload: OsintAlertFormPayload = {
      codigo: (codigo.trim() || `OSINT-FAL-${Date.now().toString().slice(-4)}`).slice(0, 40),
      titular: cleanTitular.slice(0, 200),
      resumen: cleanResumen.slice(0, 600),
      urlFuente: cleanUrl.slice(0, 400),
      fuenteCategoria,
      medioFuente: cleanMedio.slice(0, 100),
      autorCuenta: autorCuenta.trim().slice(0, 100),
      categoria,
      municipio: municipio.slice(0, 80),
      sector: cleanSector.slice(0, 120),
      lat: Number(clamped.lat.toFixed(6)),
      lng: Number(clamped.lng.toFixed(6)),
      verificacion,
      oscAsignado: oscAsignado.trim().slice(0, 80),
      notaVerificacion: notaVerificacion.trim().slice(0, 400),
      escalatedIncidentId: existingAlert?.escalatedIncidentId ?? '',
      mencionesEstimadas: Math.max(1, Math.min(100000, Math.round(Number(mencionesEstimadas) || 1))),
      reportadoPor: (existingAlert?.reportadoPor || effectiveReporterName || 'Analista OSINT').slice(
        0,
        120
      ),
      ...(verificacion !== 'sin_verificar'
        ? { verificadoPor: (effectiveReporterName || 'Sala Situacional SSC').slice(0, 120) }
        : existingAlert?.verificadoPor
          ? { verificadoPor: existingAlert.verificadoPor }
          : {}),
    };

    try {
      setSaving(true);
      await onSave(payload, existingAlert);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la alerta OSINT en Firestore.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#0F1722] border border-cyan-500/40 rounded-xl shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#102033] via-[#121D2D] to-[#1A1631] border-b border-cyan-500/30 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {isEditing ? `Editar Alerta OSINT (${existingAlert?.codigo})` : 'Registrar Alerta OSINT'}
              </h2>
              <p className="text-[11px] text-cyan-200/80 truncate">
                Captura temprana de prensa regional, redes sociales y reportes ciudadanos — Sala Situacional Falcón
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Quick Text Extraction Assistant */}
          {!isEditing && (
            <div className="p-3.5 rounded-xl bg-cyan-950/25 border border-cyan-500/30 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  Asistente de Extracción Rápida de Texto / Enlace
                </span>
                <button
                  type="button"
                  onClick={handleExtractFromRaw}
                  disabled={!rawPasteText.trim()}
                  className="px-3 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-[11px] font-bold text-white transition-colors cursor-pointer"
                >
                  Extraer Datos Automáticamente
                </button>
              </div>
              <textarea
                value={rawPasteText}
                onChange={(e) => setRawPasteText(e.target.value)}
                rows={2}
                placeholder="Pega aquí una noticia completa, tweet de X, reenvío de Telegram/WhatsApp o publicación con URL (ej. 'Reportan choque en Av. Ollarvides Punto Fijo https://notifalcon.com/... @NotiFalcon')..."
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700/90 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              {extractionHints.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {extractionHints.map((hint) => (
                    <span
                      key={hint}
                      className="px-2 py-0.5 rounded bg-cyan-900/50 border border-cyan-500/40 text-[10px] font-semibold text-cyan-100"
                    >
                      ✓ {hint}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Headline + URL */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Código OSINT
              </label>
              <input
                type="text"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                maxLength={40}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs font-mono text-cyan-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="md:col-span-9">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Titular de la Noticia o Publicación *
              </label>
              <input
                type="text"
                value={titular}
                onChange={(e) => setTitular(e.target.value)}
                maxLength={200}
                required
                placeholder="Ej. Reportan falla eléctrica y cierre preventivo en Av. Independencia de Coro"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Extracto / Contexto del Reporte Mediático *
            </label>
            <textarea
              value={resumen}
              onChange={(e) => setResumen(e.target.value)}
              rows={2}
              maxLength={600}
              required
              placeholder="Resumen de los hechos publicados, afectación ciudadana, volumen de réplicas o datos clave para verificación en sitio..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* URL & Source Medium */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                Enlace de la Publicación Original (URL)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={urlFuente}
                  onChange={(e) => setUrlFuente(e.target.value)}
                  maxLength={400}
                  placeholder="https://nuevodia.com.ve/... o https://x.com/..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                {isSafeExternalHttpUrl(urlFuente) && (
                  <a
                    href={urlFuente.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-300 inline-flex items-center justify-center shrink-0"
                    title="Probar enlace externo"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Tipo de Fuente
              </label>
              <select
                value={fuenteCategoria}
                onChange={(e) => setFuenteCategoria(e.target.value as OsintSourceCategory)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {(Object.keys(OSINT_SOURCE_CATEGORY_LABELS) as OsintSourceCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {OSINT_SOURCE_CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Menciones / Alcance (24h)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                value={mencionesEstimadas}
                onChange={(e) => setMencionesEstimadas(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Regional Media Quick Presets */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {OSINT_MEDIA_PRESETS.map((preset) => {
                const active = medioFuente.toLowerCase() === preset.label.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFuenteCategoria(preset.category);
                      setMedioFuente(preset.label);
                      setAutorCuenta(preset.handleHint);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-600/85 border-cyan-300 text-white'
                        : 'bg-[#0B1117] border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Medio Regional / Plataforma *
                </label>
                <input
                  type="text"
                  value={medioFuente}
                  onChange={(e) => setMedioFuente(e.target.value)}
                  maxLength={100}
                  required
                  placeholder="Ej. Nuevo Día, NotiFalcón, X (Twitter), Telegram..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Periodista / Cuenta / Grupo Origen
                </label>
                <input
                  type="text"
                  value={autorCuenta}
                  onChange={(e) => setAutorCuenta(e.target.value)}
                  maxLength={100}
                  placeholder="Ej. @NuevoDiaFalcon, Periodista de Sucesos, Red Vecinal..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Classification & Verification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Categoría del Suceso
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as OsintEventCategory)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {(Object.keys(OSINT_EVENT_CATEGORY_LABELS) as OsintEventCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {OSINT_EVENT_CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Nivel de Verificación (Inteligencia)
              </label>
              <select
                value={verificacion}
                onChange={(e) => setVerificacion(e.target.value as OsintVerificationStatus)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {(Object.keys(OSINT_VERIFICATION_LABELS) as OsintVerificationStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {OSINT_VERIFICATION_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <OscAgencySelect
                label="OSC Asignado para Verificación"
                value={oscAsignado}
                onChange={(next) => setOscAsignado(next)}
                customAgencies={customOscAgencies}
                onRegisterCustomAgency={onRegisterCustomOsc}
                compact
              />
            </div>
          </div>

          {/* Geolocation Section */}
          <div className="p-3.5 rounded-xl bg-[#0B1117] border border-slate-700/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <MapPin className="w-4 h-4 text-cyan-400" />
                Georreferenciación del Suceso en Falcón
              </span>
              {onRequestPickOnMainMap && (
                <button
                  type="button"
                  onClick={() => onRequestPickOnMainMap(buildCurrentDraft())}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-950/70 hover:bg-purple-900/80 border border-purple-500/50 text-[11px] font-semibold text-purple-100 transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-purple-300" />
                  Seleccionar en Mapa Principal
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Sector Predefinido (Rápido)
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleSelectSectorPreset(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F1722] border border-slate-700 text-xs text-cyan-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">Elegir sector de Falcón...</option>
                  {OSINT_FALCON_SECTOR_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Municipio
                </label>
                <select
                  value={municipio}
                  onChange={(e) => setMunicipio(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F1722] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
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
                  Sector / Dirección Exacta *
                </label>
                <input
                  type="text"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  maxLength={120}
                  required
                  placeholder="Ej. Av. Independencia altura Plaza Bolívar"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F1722] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* Interactive Leaflet Click Picker */}
            <div className="space-y-1.5">
              <p className="text-[11px] text-slate-400">
                Haz clic directamente sobre el mapa de Falcón para fijar las coordenadas exactas del evento OSINT:
              </p>
              <div className="h-44 sm:h-52 w-full rounded-lg overflow-hidden border border-cyan-500/35 relative">
                <MapContainer
                  center={[lat, lng]}
                  zoom={9}
                  maxBounds={L.latLngBounds(
                    [TRUJILLO_BOUNDS.minLat - 0.25, TRUJILLO_BOUNDS.minLng - 0.25],
                    [TRUJILLO_BOUNDS.maxLat + 0.25, TRUJILLO_BOUNDS.maxLng + 0.25]
                  )}
                  className="h-full w-full"
                  scrollWheelZoom
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MiniMapClickBridge lat={lat} lng={lng} onSelectCoords={handleMapPick} />
                  <CircleMarker
                    center={[lat, lng]}
                    radius={10}
                    pathOptions={{
                      color: '#a855f7',
                      fillColor: '#06b6d4',
                      fillOpacity: 0.75,
                      weight: 3,
                    }}
                  />
                </MapContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <GeoCoordInput
                axis="lat"
                label="Latitud (DMS)"
                value={lat}
                onChange={(nextLat) => handleMapPick(nextLat, lng)}
              />
              <GeoCoordInput
                axis="lng"
                label="Longitud (DMS)"
                value={lng}
                onChange={(nextLng) => handleMapPick(lat, nextLng)}
              />
            </div>
          </div>

          {/* Verification Note */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Nota de Verificación / Contraste con OSC (Opcional)
            </label>
            <input
              type="text"
              value={notaVerificacion}
              onChange={(e) => setNotaVerificacion(e.target.value)}
              maxLength={400}
              placeholder="Ej. Comisión de Polifalcón despachada para validar reporte en sitio o desmentir rumor..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-bold text-white shadow-lg cursor-pointer inline-flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5" />
              {saving
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar Cambios OSINT'
                  : 'Registrar Alerta OSINT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
