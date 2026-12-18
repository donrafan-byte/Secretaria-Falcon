import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ShieldCheck,
  Navigation,
  Loader2,
  MapPin,
  Users,
  Car,
  Clock,
  HeartHandshake,
  Check,
  Plus,
  AlertCircle,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITIES,
  PREVENTION_ACTIVITY_TYPE_LABELS,
  PREVENTION_ACTIVITY_TYPE_META,
  PREVENTION_ORGANISM_OPTIONS,
  TRUJILLO_SECTORS,
  type PreventionActivity,
  type PreventionActivityType,
} from '../types/operations';
import {
  findNearestCuadrante,
  getCuadranteShortCode,
  type CuadrantePaz,
} from '../data/trujilloCuadrantes';

export type PreventionActivityFormData = Omit<
  PreventionActivity,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

interface PreventionActivityFormModalProps {
  open: boolean;
  editing?: PreventionActivity | null;
  initialCoords?: { lat: number; lng: number } | null;
  defaultMunicipio?: string | null;
  liveGpsCoords?: { lat: number; lng: number } | null;
  cuadrantes: CuadrantePaz[];
  defaultReporterName: string;
  onClose: () => void;
  onSubmit: (data: PreventionActivityFormData, existingId?: string) => Promise<void>;
}

const ACTIVITY_TYPES: PreventionActivityType[] = [
  'despliegue',
  'patrullaje',
  'jornada_prevencion',
  'charla_comunitaria',
  'dispositivo_vial',
];

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMunicipalityFallbackCoords(municipio: string): { lat: number; lng: number } {
  const match = TRUJILLO_SECTORS.find(
    (s) => s.municipio.toLowerCase() === municipio.toLowerCase()
  );
  if (match) return { lat: match.lat, lng: match.lng };
  return { lat: 11.4045, lng: -69.6734 }; // Santa Ana de Coro (SSC Falcón)
}

export const PreventionActivityFormModal: React.FC<PreventionActivityFormModalProps> = ({
  open,
  editing,
  initialCoords,
  defaultMunicipio,
  liveGpsCoords,
  cuadrantes,
  defaultReporterName,
  onClose,
  onSubmit,
}) => {
  const [tipoActividad, setTipoActividad] = useState<PreventionActivityType>('despliegue');
  const [organismos, setOrganismos] = useState<string[]>(['Polifalcón']);
  const [customOrganism, setCustomOrganism] = useState('');
  const [municipio, setMunicipio] = useState<string>('Miranda');
  const [cuadrantePaz, setCuadrantePaz] = useState<string>('');
  const [efectivos, setEfectivos] = useState<string>('6');
  const [unidades, setUnidades] = useState<string>('1');
  const [motos, setMotos] = useState<string>('2');
  const [personasAbordadas, setPersonasAbordadas] = useState<string>('0');
  const [duracionHoras, setDuracionHoras] = useState<string>('2');
  const [observacion, setObservacion] = useState<string>('');
  const [fechaActividad, setFechaActividad] = useState<string>(getTodayIsoDate());
  const [lat, setLat] = useState<string>('11.40450');
  const [lng, setLng] = useState<string>('-69.67340');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'captured' | 'fallback'>('idle');
  const [gpsHint, setGpsHint] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cuadrantesInMunicipality = useMemo(() => {
    const filtered = cuadrantes.filter(
      (c) => c.municipio.toLowerCase() === municipio.toLowerCase()
    );
    return filtered.length > 0 ? filtered : cuadrantes;
  }, [cuadrantes, municipio]);

  const applyCoordsAndSuggestTerritory = (
    coords: { lat: number; lng: number },
    autoSelectTerritory: boolean
  ) => {
    setLat(coords.lat.toFixed(5));
    setLng(coords.lng.toFixed(5));
    if (autoSelectTerritory && cuadrantes.length > 0) {
      const nearest = findNearestCuadrante(coords.lat, coords.lng, cuadrantes);
      if (nearest?.cuadrante) {
        if (FALCON_MUNICIPALITIES.includes(nearest.cuadrante.municipio)) {
          setMunicipio(nearest.cuadrante.municipio);
        }
        const shortCode = getCuadranteShortCode(nearest.cuadrante);
        setCuadrantePaz(`${shortCode} — ${nearest.cuadrante.nombre}`.slice(0, 60));
      }
    }
  };

  const captureBrowserGps = (autoSelectTerritory: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('fallback');
      setGpsHint('GPS no disponible en este navegador; usando coordenadas de referencia.');
      return;
    }
    setGpsStatus('locating');
    setGpsHint('Obteniendo ubicación GPS automática...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        applyCoordsAndSuggestTerritory(next, autoSelectTerritory);
        setGpsStatus('captured');
        setGpsHint(
          `GPS capturado (±${Math.round(pos.coords.accuracy)} m)`
        );
      },
      () => {
        setGpsStatus('fallback');
        setGpsHint('Sin permiso GPS; usando coordenadas del municipio/mapa (editable).');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCustomOrganism('');

    if (editing) {
      setTipoActividad(editing.tipoActividad);
      setOrganismos(editing.organismos.length > 0 ? editing.organismos : ['Polifalcón']);
      setMunicipio(editing.municipio || 'Miranda');
      setCuadrantePaz(editing.cuadrantePaz || '');
      setEfectivos(String(editing.efectivos ?? 0));
      setUnidades(String(editing.unidades ?? 0));
      setMotos(String(editing.motos ?? 0));
      setPersonasAbordadas(String(editing.personasAbordadas ?? 0));
      setDuracionHoras(String(editing.duracionHoras ?? 1));
      setObservacion(editing.observacion || '');
      setFechaActividad(editing.fechaActividad || getTodayIsoDate());
      setLat(editing.lat.toFixed(5));
      setLng(editing.lng.toFixed(5));
      setGpsStatus('captured');
      setGpsHint('Coordenadas registradas del evento');
      return;
    }

    // New record defaults
    const targetMunicipio =
      defaultMunicipio && FALCON_MUNICIPALITIES.includes(defaultMunicipio)
        ? defaultMunicipio
        : 'Miranda';
    setTipoActividad('despliegue');
    setOrganismos(['Polifalcón']);
    setMunicipio(targetMunicipio);
    setCuadrantePaz('');
    setEfectivos('6');
    setUnidades('1');
    setMotos('2');
    setPersonasAbordadas('0');
    setDuracionHoras('2');
    setObservacion('');
    setFechaActividad(getTodayIsoDate());

    if (initialCoords) {
      applyCoordsAndSuggestTerritory(initialCoords, !defaultMunicipio);
      if (defaultMunicipio) {
        const matchC = cuadrantes.find(
          (c) => c.municipio.toLowerCase() === targetMunicipio.toLowerCase()
        );
        if (matchC) {
          setCuadrantePaz(`${getCuadranteShortCode(matchC)} — ${matchC.nombre}`.slice(0, 60));
        }
      }
      setGpsStatus('captured');
      setGpsHint(
        defaultMunicipio
          ? `Coordenadas precargadas para Municipio ${targetMunicipio}`
          : 'Coordenadas tomadas del Mapa Situacional'
      );
    } else if (defaultMunicipio) {
      const fallback = getMunicipalityFallbackCoords(targetMunicipio);
      setLat(fallback.lat.toFixed(5));
      setLng(fallback.lng.toFixed(5));
      const matchC = cuadrantes.find(
        (c) => c.municipio.toLowerCase() === targetMunicipio.toLowerCase()
      );
      if (matchC) {
        setCuadrantePaz(`${getCuadranteShortCode(matchC)} — ${matchC.nombre}`.slice(0, 60));
      }
      setGpsStatus('captured');
      setGpsHint(`Ubicación base del Municipio ${targetMunicipio} (editable)`);
    } else if (liveGpsCoords) {
      applyCoordsAndSuggestTerritory(liveGpsCoords, true);
      setGpsStatus('captured');
      setGpsHint('Coordenadas tomadas del GPS en vivo');
    } else {
      const fallback = getMunicipalityFallbackCoords('Miranda');
      setLat(fallback.lat.toFixed(5));
      setLng(fallback.lng.toFixed(5));
      captureBrowserGps(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, defaultMunicipio]);

  if (!open) return null;

  const toggleOrganism = (org: string) => {
    setOrganismos((prev) => {
      if (prev.includes(org)) {
        return prev.length > 1 ? prev.filter((item) => item !== org) : prev;
      }
      if (prev.length >= 15) return prev;
      return [...prev, org];
    });
  };

  const handleAddCustomOrganism = () => {
    const clean = customOrganism.trim();
    if (clean.length < 2) return;
    if (!organismos.includes(clean) && organismos.length < 15) {
      setOrganismos((prev) => [...prev, clean.slice(0, 80)]);
    }
    setCustomOrganism('');
  };

  const handleMunicipalityChange = (nextMunicipio: string) => {
    setMunicipio(nextMunicipio);
    const matching = cuadrantes.filter(
      (c) => c.municipio.toLowerCase() === nextMunicipio.toLowerCase()
    );
    if (matching.length > 0) {
      const first = matching[0];
      setCuadrantePaz(`${getCuadranteShortCode(first)} — ${first.nombre}`.slice(0, 60));
    } else {
      setCuadrantePaz('');
    }
    if (!editing && gpsStatus !== 'captured') {
      const fallback = getMunicipalityFallbackCoords(nextMunicipio);
      setLat(fallback.lat.toFixed(5));
      setLng(fallback.lng.toFixed(5));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (organismos.length === 0) {
      setError('Seleccione al menos un organismo participante.');
      return;
    }

    const parsedLat = Number.parseFloat(lat);
    const parsedLng = Number.parseFloat(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng) || parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) {
      setError('Las coordenadas GPS no son válidas.');
      return;
    }

    const parsedEfectivos = Math.max(0, Math.min(5000, Math.round(Number(efectivos) || 0)));
    const parsedUnidades = Math.max(0, Math.min(500, Math.round(Number(unidades) || 0)));
    const parsedMotos = Math.max(0, Math.min(500, Math.round(Number(motos) || 0)));
    const parsedPersonas = Math.max(0, Math.min(100000, Math.round(Number(personasAbordadas) || 0)));
    const parsedHoras = Number(duracionHoras);
    if (!Number.isFinite(parsedHoras) || parsedHoras < 0.1 || parsedHoras > 720) {
      setError('La duración en horas debe estar entre 0.1 y 720.');
      return;
    }

    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(fechaActividad)
      ? fechaActividad
      : getTodayIsoDate();

    const payload: PreventionActivityFormData = {
      tipoActividad,
      organismos: organismos.slice(0, 15),
      municipio: municipio.trim().slice(0, 80) || 'Miranda',
      cuadrantePaz: cuadrantePaz.trim().slice(0, 60),
      efectivos: parsedEfectivos,
      unidades: parsedUnidades,
      motos: parsedMotos,
      personasAbordadas: parsedPersonas,
      duracionHoras: Number(parsedHoras.toFixed(2)),
      observacion: observacion.trim().slice(0, 600),
      lat: Number(parsedLat.toFixed(6)),
      lng: Number(parsedLng.toFixed(6)),
      fechaActividad: cleanDate,
      registradoPor: (editing?.registradoPor || defaultReporterName || 'Oficial SSC Falcón')
        .trim()
        .slice(0, 120),
    };

    try {
      setSubmitting(true);
      await onSubmit(payload, editing?.id);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo guardar la actividad preventiva.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2600] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prevention-modal-title"
    >
      <div className="w-full max-w-2xl bg-[#0F1620] border border-teal-500/35 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/90 bg-gradient-to-r from-[#0C1922] via-[#0F1620] to-[#0C1922] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-400/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-teal-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="prevention-modal-title"
                className="text-base font-bold text-white tracking-tight truncate"
              >
                {editing ? 'Editar Actividad de Prevención' : 'Registrar Actividad de Prevención'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                SSC Estado Falcón · Carga rápida georreferenciada de despliegue y prevención del delito
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="w-9 h-9 rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-400 hover:text-white hover:border-slate-500 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/45 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Tipo de actividad */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Tipo de Actividad *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {ACTIVITY_TYPES.map((typeKey) => {
                const active = tipoActividad === typeKey;
                const meta = PREVENTION_ACTIVITY_TYPE_META[typeKey];
                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => setTipoActividad(typeKey)}
                    className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'bg-teal-950/70 border-teal-400/75 text-white shadow-sm shadow-teal-950/60'
                        : 'bg-[#0A1018] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                    <span className="text-xs font-medium leading-tight">
                      {PREVENTION_ACTIVITY_TYPE_LABELS[typeKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Organismo(s) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Organismo(s) Participantes * ({organismos.length})
              </label>
              <span className="text-[10px] text-slate-400">Selección múltiple</span>
            </div>
            <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-[#0A1018] border border-slate-800">
              {PREVENTION_ORGANISM_OPTIONS.map((org) => {
                const selected = organismos.includes(org);
                return (
                  <button
                    key={org}
                    type="button"
                    onClick={() => toggleOrganism(org)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      selected
                        ? 'bg-teal-500/20 border-teal-400/70 text-teal-200'
                        : 'bg-slate-900/80 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 text-teal-300" />}
                    <span>{org}</span>
                  </button>
                );
              })}
              {organismos
                .filter((o) => !PREVENTION_ORGANISM_OPTIONS.includes(o))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleOrganism(custom)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-cyan-500/20 border-cyan-400/70 text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>{custom}</span>
                  </button>
                ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customOrganism}
                onChange={(e) => setCustomOrganism(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomOrganism();
                  }
                }}
                placeholder="Agregar otro organismo o institución articulada..."
                className="flex-1 h-9 px-3 rounded-lg bg-[#0A1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500/70"
              />
              <button
                type="button"
                onClick={handleAddCustomOrganism}
                className="h-9 px-3 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Añadir
              </button>
            </div>
          </div>

          {/* Municipio, Cuadrante de Paz y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Municipio *
              </label>
              <select
                value={municipio}
                onChange={(e) => handleMunicipalityChange(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-teal-500/70"
              >
                {FALCON_MUNICIPALITIES.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Cuadrante de Paz
              </label>
              <select
                value={
                  cuadrantesInMunicipality.some(
                    (c) =>
                      `${getCuadranteShortCode(c)} — ${c.nombre}`.slice(0, 60) === cuadrantePaz
                  )
                    ? cuadrantePaz
                    : '__custom__'
                }
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCuadrantePaz('');
                  } else {
                    setCuadrantePaz(e.target.value);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-teal-500/70"
              >
                <option value="__custom__">Personalizado / Eje Municipal</option>
                {cuadrantesInMunicipality.map((c) => {
                  const val = `${getCuadranteShortCode(c)} — ${c.nombre}`.slice(0, 60);
                  return (
                    <option key={c.id || c.codigo} value={val}>
                      {getCuadranteShortCode(c)} · {c.nombre}
                    </option>
                  );
                })}
              </select>
              <input
                type="text"
                value={cuadrantePaz}
                onChange={(e) => setCuadrantePaz(e.target.value)}
                maxLength={60}
                placeholder="Ej. P-01, C-04 o sector..."
                className="w-full h-8 px-2.5 rounded-lg bg-[#0A1018] border border-slate-800/90 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-teal-500/70"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Fecha *
              </label>
              <input
                type="date"
                value={fechaActividad}
                onChange={(e) => setFechaActividad(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-teal-500/70"
              />
            </div>
          </div>

          {/* Métricas operativas */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                <Users className="w-3 h-3 text-teal-400" />
                Efectivos
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={efectivos}
                onChange={(e) => setEfectivos(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-teal-500/70"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                <Car className="w-3 h-3 text-emerald-400" />
                Unidades
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={unidades}
                onChange={(e) => setUnidades(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-teal-500/70"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                <Navigation className="w-3 h-3 text-cyan-400" />
                Motos
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={motos}
                onChange={(e) => setMotos(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-teal-500/70"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                <HeartHandshake className="w-3 h-3 text-violet-400" />
                Abordados
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={personasAbordadas}
                onChange={(e) => setPersonasAbordadas(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-teal-500/70"
              />
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                <Clock className="w-3 h-3 text-amber-400" />
                Horas *
              </label>
              <input
                type="number"
                min={0.1}
                max={720}
                step={0.5}
                value={duracionHoras}
                onChange={(e) => setDuracionHoras(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#0A1018] border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-teal-500/70"
              />
            </div>
          </div>

          {/* Observación breve */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Observación Breve
            </label>
            <textarea
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="Ej. Despliegue preventivo mixto en zona comercial, verificación ciudadana, orientación escolar o control de velocidad..."
              className="w-full px-3 py-2 rounded-xl bg-[#0A1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500/70 resize-none"
            />
          </div>

          {/* Coordenadas GPS automáticas */}
          <div className="p-3 rounded-xl bg-[#0A1018] border border-slate-800/90 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal-400" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                  Coordenadas GPS Automáticas
                </span>
              </div>
              <button
                type="button"
                onClick={() => captureBrowserGps(false)}
                disabled={gpsStatus === 'locating'}
                className="px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/40 text-[11px] font-medium text-teal-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {gpsStatus === 'locating' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                Actualizar GPS
              </button>
            </div>
            {gpsHint && (
              <p className="text-[11px] text-slate-400">{gpsHint}</p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Latitud</label>
                <input
                  type="number"
                  step="0.00001"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#0F1620] border border-slate-800 text-xs font-mono text-slate-100 focus:outline-none focus:border-teal-500/70"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Longitud</label>
                <input
                  type="number"
                  step="0.00001"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#0F1620] border border-slate-800 text-xs font-mono text-slate-100 focus:outline-none focus:border-teal-500/70"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 border-t border-slate-800/90 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg shadow-teal-950/50 cursor-pointer transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  {editing ? 'Guardar Cambios' : 'Registrar Prevención'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
