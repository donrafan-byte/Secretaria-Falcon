import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Flame,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  RefreshCw,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import type { IncidentSeverity, IncidentType } from '../types/operations';
import { TRUJILLO_CUADRANTES_PAZ, findNearestCuadrante } from '../data/trujilloCuadrantes';
import { TRUJILLO_MUNICIPALITY_BOUNDARIES } from '../data/trujilloBoundaries';
import { saveReportOffline, syncOfflineReportQueue } from '../lib/offlineQueue';

interface MobileFieldReportModalProps {
  open: boolean;
  userOrganismo: string;
  userDisplayName: string;
  userUid: string;
  onClose: () => void;
  onSubmitted: () => void;
  showNotice: (msg: string) => void;
  onSubmitOnline: (payload: {
    titulo: string;
    tipo: IncidentType;
    severidad: IncidentSeverity;
    sector: string;
    municipio: string;
    cuadrantePaz?: string;
    organismo: string;
    descripcion: string;
    lat: number;
    lng: number;
    detenidosCount: number;
    vehiculosRecuperadosCount: number;
    personasAtendidasCount: number;
  }) => Promise<void>;
}

export const MobileFieldReportModal: React.FC<MobileFieldReportModalProps> = ({
  open,
  userOrganismo,
  userDisplayName,
  userUid,
  onClose,
  onSubmitted,
  showNotice,
  onSubmitOnline,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 state: GPS & Location
  const [lat, setLat] = useState(11.4042);
  const [lng, setLng] = useState(-69.6732);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [municipio, setMunicipio] = useState('Coro (Miranda)');
  const [sector, setSector] = useState('Casco Central');
  const [cuadrantePaz, setCuadrantePaz] = useState('');

  // Step 2 state: Classification
  const isPcOrBomberos = /protecci[oó]n\s+civil|bomberos/i.test(userOrganismo);
  const [tipo, setTipo] = useState<IncidentType>(
    (isPcOrBomberos ? 'emergencia_medica' : 'sospechoso') as IncidentType
  );
  const [severidad, setSeveridad] = useState<IncidentSeverity>('alta');

  // Step 3 state: Details, Counters, Voice, Photo
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [detenidosCount, setDetenidosCount] = useState(0);
  const [vehiculosRecuperadosCount, setVehiculosRecuperadosCount] = useState(0);
  const [personasAtendidasCount, setPersonasAtendidasCount] = useState(0);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const speechRecognitionRef = useRef<any>(null);

  const fetchCurrentGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showNotice('Geolocalización no soportada por el navegador.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const clLat = pos.coords.latitude;
        const clLng = pos.coords.longitude;
        setLat(clLat);
        setLng(clLng);
        setAccuracyMeters(pos.coords.accuracy);
        setGpsLoading(false);

        // Find nearest Cuadrante & Municipality
        const nearestQ = findNearestCuadrante(clLat, clLng, TRUJILLO_CUADRANTES_PAZ);
        if (nearestQ?.cuadrante) {
          setCuadrantePaz(nearestQ.cuadrante.codigo);
          setMunicipio(nearestQ.cuadrante.municipio);
          setSector(nearestQ.cuadrante.sectores);
        } else {
          let closest = TRUJILLO_MUNICIPALITY_BOUNDARIES[0];
          let minDist = Infinity;
          TRUJILLO_MUNICIPALITY_BOUNDARIES.forEach((m) => {
            const dist = Math.hypot(m.center.lat - clLat, m.center.lng - clLng);
            if (dist < minDist) {
              minDist = dist;
              closest = m;
            }
          });
          if (closest) {
            setMunicipio(closest.nombre);
            setSector(`Zona ${closest.nombre}`);
          }
        }
        showNotice('GPS recalibrado con alta precisión.');
      },
      (err) => {
        setGpsLoading(false);
        showNotice(`No se pudo obtener la posición GPS: ${err.message}. Usando ubicación por defecto.`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [showNotice]);

  useEffect(() => {
    if (open) {
      setStep(1);
      fetchCurrentGps();
    }
  }, [open, fetchCurrentGps]);

  const toggleVoiceRecording = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showNotice('El dictado por voz no está soportado en este navegador móvil.');
      return;
    }
    if (isRecordingVoice) {
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsRecordingVoice(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'es-VE';
      recognition.interimResults = true;
      recognition.continuous = true;
      speechRecognitionRef.current = recognition;

      recognition.onstart = () => setIsRecordingVoice(true);
      recognition.onerror = () => setIsRecordingVoice(false);
      recognition.onend = () => setIsRecordingVoice(false);
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setDescripcion((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };

      recognition.start();
    } catch {
      setIsRecordingVoice(false);
      showNotice('No se pudo iniciar el reconocimiento de voz.');
    }
  };

  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFinalSubmit = async () => {
    if (!titulo.trim() || !sector.trim() || !descripcion.trim()) {
      showNotice('Completa el título, sector y descripción de la novedad.');
      return;
    }

    setSubmitting(true);
    const payload = {
      titulo: titulo.trim(),
      tipo,
      severidad,
      sector: sector.trim(),
      municipio,
      cuadrantePaz: cuadrantePaz || undefined,
      organismo: userOrganismo,
      descripcion: descripcion.trim(),
      lat,
      lng,
      detenidosCount,
      vehiculosRecuperadosCount,
      personasAtendidasCount,
    };

    if (!navigator.onLine) {
      saveReportOffline({
        ...payload,
        ownerUid: userUid,
        ownerLabel: userDisplayName,
      });
      setSubmitting(false);
      showNotice('Guardado sin señal — Se enviará automáticamente al reconectar.');
      onSubmitted();
      onClose();
      return;
    }

    try {
      await onSubmitOnline(payload);
      await syncOfflineReportQueue();
      setSubmitting(false);
      showNotice('¡Reporte enviado exitosamente a la Sala Situacional!');
      onSubmitted();
      onClose();
    } catch (err) {
      saveReportOffline({
        ...payload,
        ownerUid: userUid,
        ownerLabel: userDisplayName,
      });
      setSubmitting(false);
      showNotice('Error de red — Guardado en cola offline para envío automático.');
      onSubmitted();
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1117] flex flex-col text-[#F1F5F9] overflow-hidden">
      <div className="bg-[#111822] border-b border-slate-800 px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-950/80 border border-red-500/50 flex items-center justify-center text-red-400 font-bold text-xs">
            {step}/3
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              {step === 1 && 'Paso 1: Ubicación GPS'}
              {step === 2 && 'Paso 2: Tipo de Novedad'}
              {step === 3 && 'Paso 3: Detalles y Envío'}
            </h2>
            <p className="text-[11px] text-slate-400">Asistente Móvil Táctico — {userOrganismo}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {step === 1 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#16202E] border border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-cyan-400 animate-pulse" />
                  Geolocalización Automática
                </span>
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={fetchCurrentGps}
                  className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  Recalibrar GPS
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                <div className="p-2.5 rounded bg-[#0B1117] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Latitud</div>
                  <div className="text-white font-bold">{lat.toFixed(6)}</div>
                </div>
                <div className="p-2.5 rounded bg-[#0B1117] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Longitud</div>
                  <div className="text-white font-bold">{lng.toFixed(6)}</div>
                </div>
              </div>
              {accuracyMeters !== null && (
                <div className="text-[11px] text-emerald-400 font-medium">
                  Precisión GPS: ±{Math.round(accuracyMeters)} metros (Alta calidad)
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-200">Municipio</label>
                <select
                  value={municipio}
                  onChange={(e) => setMunicipio(e.target.value)}
                  className="w-full bg-[#16202E] border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {TRUJILLO_MUNICIPALITY_BOUNDARIES.map((m) => (
                    <option key={m.id} value={m.nombre}>{m.nombre}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-200">Cuadrante de Paz Asignado</label>
                <select
                  value={cuadrantePaz}
                  onChange={(e) => setCuadrantePaz(e.target.value)}
                  className="w-full bg-[#16202E] border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Seleccionar Cuadrante</option>
                  {TRUJILLO_CUADRANTES_PAZ.map((q) => (
                    <option key={q.codigo} value={q.codigo}>{q.codigo} — {q.sectores} ({q.municipio})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-200">Sector / Referencia Táctica *</label>
                <input
                  type="text"
                  required
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  placeholder="Ej. Av. Bolívar cruce con Calle Comercio"
                  className="w-full bg-[#16202E] border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="text-xs text-slate-300">
              Selecciona la clasificación de la novedad o emergencia. Organismo bloqueado y preseleccionado: <strong className="text-emerald-400">{userOrganismo}</strong>.
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {(isPcOrBomberos
                ? [
                    { id: 'emergencia_medica', label: 'Emergencia Médica / Traslado', icon: UserCheck, desc: 'Atención prehospitalaria o ambulancia' },
                    { id: 'incendio_forestal', label: 'Incendio Estructural / Forestal', icon: Flame, desc: 'Control de fuego o conato' },
                    { id: 'inundacion_lluvias', label: 'Inundación / Crecida de Cauce', icon: AlertTriangle, desc: 'Anegaciones o desbordamiento' },
                    { id: 'deslizamiento_arbol', label: 'Deslizamiento / Árbol Caído', icon: MapPin, desc: 'Obstrucción de vía por suelo o ramas' },
                    { id: 'rescate', label: 'Rescate / Salvamento', icon: Shield, desc: 'Operación especial de salvamento' },
                  ]
                : [
                    { id: 'sospechoso', label: 'Procedimiento / Aprehensión', icon: Shield, desc: 'Detención en flagrancia o sujeto sospechoso' },
                    { id: 'accidente_colision', label: 'Accidente Vial / Colisión', icon: AlertTriangle, desc: 'Colisión vehicular o arrollamiento' },
                    { id: 'orden_publico', label: 'Alteración de Orden Público', icon: Flame, desc: 'Manifestación o alteración del orden' },
                    { id: 'novedad_pac', label: 'Novedad en PAC / Control', icon: UserCheck, desc: 'Verificación o retención en punto de control' },
                    { id: 'patrullaje_apoyo', label: 'Patrullaje / Apoyo Táctico', icon: Compass, desc: 'Despliegue preventivo en cuadrante' },
                  ]
              ).map((item) => {
                const active = tipo === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTipo(item.id as IncidentType)}
                    className={`w-full p-3.5 rounded-xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1B2B3F] border-cyan-400 text-white shadow-lg'
                        : 'bg-[#16202E] border-slate-700/80 text-slate-300 hover:bg-[#1C2838]'
                    }`}
                  >
                    <div className={`p-2.5 rounded-lg ${active ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-cyan-400'}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate">{item.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{item.desc}</div>
                    </div>
                    {active && <Check className="w-5 h-5 text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-semibold text-slate-200">Nivel de Urgencia / Severidad</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'baja', label: 'Baja', color: 'bg-slate-800 text-slate-300' },
                  { id: 'media', label: 'Media', color: 'bg-cyan-950 text-cyan-300' },
                  { id: 'alta', label: 'Alta', color: 'bg-amber-950 text-amber-300' },
                  { id: 'critica', label: 'Crítica', color: 'bg-rose-950 text-rose-300' },
                ].map((sev) => (
                  <button
                    key={sev.id}
                    type="button"
                    onClick={() => setSeveridad(sev.id as IncidentSeverity)}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                      severidad === sev.id ? 'border-white ring-2 ring-cyan-400 ' + sev.color : 'border-slate-800 bg-[#111822] text-slate-400'
                    }`}
                  >
                    {sev.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-200">Título del Reporte *</label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Retención de vehículo sospechoso en alcabala"
                className="w-full bg-[#16202E] border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-200">Descripción / Detalles (Dictado por Voz) *</label>
                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    isRecordingVoice
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-indigo-950 border border-indigo-500/60 text-indigo-200 hover:bg-indigo-900'
                  }`}
                >
                  {isRecordingVoice ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isRecordingVoice ? 'Grabando Voz...' : 'Dictar por Voz'}</span>
                </button>
              </div>
              <textarea
                required
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Describa los hechos o pulse el botón de dictado por voz..."
                className="w-full bg-[#16202E] border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-[#16202E] border border-slate-700 space-y-3">
              <div className="text-xs font-bold text-slate-200">Indicadores Operativos Capturados</div>
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded bg-[#0B1117] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">Detenidos</div>
                  <div className="flex items-center justify-between mt-1">
                    <button
                      type="button"
                      onClick={() => setDetenidosCount((c) => Math.max(0, c - 1))}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-sm font-bold text-white font-mono-tabular">{detenidosCount}</span>
                    <button
                      type="button"
                      onClick={() => setDetenidosCount((c) => c + 1)}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="p-2 rounded bg-[#0B1117] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">Recuperados</div>
                  <div className="flex items-center justify-between mt-1">
                    <button
                      type="button"
                      onClick={() => setVehiculosRecuperadosCount((c) => Math.max(0, c - 1))}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-sm font-bold text-white font-mono-tabular">{vehiculosRecuperadosCount}</span>
                    <button
                      type="button"
                      onClick={() => setVehiculosRecuperadosCount((c) => c + 1)}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="p-2 rounded bg-[#0B1117] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">Atendidos</div>
                  <div className="flex items-center justify-between mt-1">
                    <button
                      type="button"
                      onClick={() => setPersonasAtendidasCount((c) => Math.max(0, c - 1))}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-sm font-bold text-white font-mono-tabular">{personasAtendidasCount}</span>
                    <button
                      type="button"
                      onClick={() => setPersonasAtendidasCount((c) => c + 1)}
                      className="w-7 h-7 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">Evidencia Fotográfica (Cámara)</label>
              <div className="flex items-center gap-3">
                <label className="flex-1 py-3 px-4 rounded-xl border border-dashed border-slate-600 bg-[#16202E] hover:bg-[#1C2838] flex items-center justify-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <Camera className="w-4 h-4 text-cyan-400" />
                  <span>{photoDataUrl ? 'Cambiar Fotografía' : 'Tomar Foto con Cámara'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoCapture}
                    className="hidden"
                  />
                </label>
                {photoDataUrl && (
                  <img src={photoDataUrl} alt="Evidencia" className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0" />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-[#111822] border-t border-slate-800 p-4 flex items-center justify-between gap-3 shrink-0 pb-[env(safe-area-inset-bottom)]">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s - 1) as any)}
            className="py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
          >
            Anterior
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs cursor-pointer"
          >
            Cancelar
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) as any)}
            className="flex-1 py-3 px-6 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleFinalSubmit()}
            className="flex-1 py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xl disabled:opacity-50"
          >
            <Shield className="w-4 h-4" />
            <span>{submitting ? 'Enviando...' : 'ENVIAR A SALA SITUACIONAL'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
