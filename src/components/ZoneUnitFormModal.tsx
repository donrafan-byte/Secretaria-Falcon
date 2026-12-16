import React, { useMemo, useState } from 'react';
import {
  Building2,
  Crosshair,
  MapPin,
  Save,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  DESTACAMENTO_META,
  OPERATIONAL_DESTACAMENTOS,
  PHONE_REGEX,
  TRUJILLO_BOUNDS,
  TRUJILLO_MUNICIPALITIES,
  ZONE_UNIT_LEVEL_LABELS,
  ZONE_UNIT_STATUS_LABELS,
  getDestacamentoMeta,
  type DestacamentoId,
  type GangOperationMode,
  type OscCategoryId,
  type ZoneUnit,
  type ZoneUnitLevel,
  type ZoneUnitStatus,
} from '../types/operations';
import {
  getOscAgencyMeta,
  resolveZoneUnitOsc,
  supportsDetaineeCustody,
} from '../data/oscCatalog';
import { findTrujilloMunicipalityAtCoords, formatCoords } from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';
import { OscAgencySelect } from './OscAgencySelect';
import { useAuth } from '../contexts/AuthContext';

export interface ZoneUnitFormValues {
  codigo: string;
  nombre: string;
  organismo: string;
  organismoCategoria: OscCategoryId;
  adiDetalle?: string;
  nivel: ZoneUnitLevel;
  destacamento: DestacamentoId;
  compania: string;
  municipio: string;
  parroquia: string;
  sector: string;
  modalidad: GangOperationMode;
  comandanteGrado: string;
  comandante: string;
  telefono: string;
  frecuenciaRadio: string;
  efectivosGuardia: number;
  patrullasActivas: number;
  motosActivas: number;
  ambulanciasActivas: number;
  detenidosCapacidad: number;
  detenidosResguardo: number;
  estadoOperativo: ZoneUnitStatus;
  lat: number;
  lng: number;
  notas: string;
}

interface ZoneUnitFormModalProps {
  open: boolean;
  existingUnit?: ZoneUnit | null;
  defaultDestacamento?: DestacamentoId;
  defaultNivel?: ZoneUnitLevel;
  defaultCompania?: string;
  defaultOrganismo?: string;
  defaultAdiDetalle?: string;
  defaultCoords?: { lat: number; lng: number } | null;
  canEditCatalogs: boolean;
  isCommandAdmin: boolean;
  canDelete?: boolean;
  hideGpsButton?: boolean;
  allUnits: ZoneUnit[];
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onClose: () => void;
  onStartRelocateOnMap?: (unit: ZoneUnit) => void;
  onRequestDelete?: (unit: ZoneUnit) => void;
  onSubmit: (values: ZoneUnitFormValues, editingId?: string) => Promise<void>;
}

export const ZoneUnitFormModal: React.FC<ZoneUnitFormModalProps> = ({
  open,
  existingUnit,
  defaultDestacamento = 'REG-CENTRAL',
  defaultNivel = 'puesto_pac',
  defaultCompania = '',
  defaultOrganismo,
  defaultAdiDetalle = '',
  defaultCoords,
  canEditCatalogs,
  isCommandAdmin,
  canDelete = false,
  hideGpsButton = false,
  allUnits,
  customOscAgencies = [],
  onRegisterCustomOsc,
  onClose,
  onStartRelocateOnMap,
  onRequestDelete,
  onSubmit,
}) => {
  const { permissions } = useAuth();
  const isEditing = Boolean(existingUnit);
  const initialDest: DestacamentoId =
    existingUnit?.destacamento ?? defaultDestacamento;
  const destMeta = getDestacamentoMeta(initialDest);

  const initialOsc = existingUnit
    ? resolveZoneUnitOsc(existingUnit).id
    : permissions.lockedOrganismo ||
      permissions.allowedOrganismos?.[0] ||
      defaultOrganismo ||
      'POLIFALCON';

  const initialCoords = existingUnit
    ? { lat: existingUnit.lat, lng: existingUnit.lng }
    : defaultCoords ?? { lat: destMeta.lat, lng: destMeta.lng };

  const detectedMun = findTrujilloMunicipalityAtCoords(
    initialCoords.lat,
    initialCoords.lng
  );

  const [organismo, setOrganismo] = useState<string>(initialOsc);
  const [adiDetalle, setAdiDetalle] = useState<string>(
    existingUnit?.adiDetalle ?? defaultAdiDetalle ?? ''
  );
  const [codigo, setCodigo] = useState(existingUnit?.codigo ?? '');
  const [nombre, setNombre] = useState(existingUnit?.nombre ?? '');
  const [nivel, setNivel] = useState<ZoneUnitLevel>(
    existingUnit?.nivel ?? defaultNivel
  );
  const [destacamento, setDestacamento] =
    useState<DestacamentoId>(initialDest);
  const [compania, setCompania] = useState(
    existingUnit?.compania ?? defaultCompania
  );
  const [municipio, setMunicipio] = useState(
    existingUnit?.municipio ?? detectedMun?.nombre ?? destMeta.municipioSede
  );
  const [parroquia, setParroquia] = useState(existingUnit?.parroquia ?? '');
  const [sector, setSector] = useState(existingUnit?.sector ?? '');
  const [modalidad, setModalidad] = useState<GangOperationMode>(
    existingUnit?.modalidad ?? 'terrestre'
  );
  const [comandanteGrado, setComandanteGrado] = useState(
    existingUnit?.comandanteGrado ?? ''
  );
  const [comandante, setComandante] = useState(existingUnit?.comandante ?? '');
  const [telefono, setTelefono] = useState(existingUnit?.telefono ?? '');
  const [frecuenciaRadio, setFrecuenciaRadio] = useState(
    existingUnit?.frecuenciaRadio ?? ''
  );
  const [efectivosGuardia, setEfectivosGuardia] = useState(
    String(existingUnit?.efectivosGuardia ?? 0)
  );
  const [patrullasActivas, setPatrullasActivas] = useState(
    String(existingUnit?.patrullasActivas ?? 0)
  );
  const [motosActivas, setMotosActivas] = useState(
    String(existingUnit?.motosActivas ?? 0)
  );
  const [ambulanciasActivas, setAmbulanciasActivas] = useState(
    String(existingUnit?.ambulanciasActivas ?? 0)
  );
  const [detenidosCapacidad, setDetenidosCapacidad] = useState(
    String(existingUnit?.detenidosCapacidad ?? 0)
  );
  const [detenidosResguardo, setDetenidosResguardo] = useState(
    String(existingUnit?.detenidosResguardo ?? 0)
  );
  const [estadoOperativo, setEstadoOperativo] = useState<ZoneUnitStatus>(
    existingUnit?.estadoOperativo ?? 'operativo'
  );
  const [lat, setLat] = useState<number>(initialCoords.lat);
  const [lng, setLng] = useState<number>(initialCoords.lng);
  const [notas, setNotas] = useState(existingUnit?.notas ?? '');
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showDetaineesSection = supportsDetaineeCustody(organismo);

  const companiaSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const u of allUnits) {
      if (u.destacamento === destacamento && u.compania) {
        set.add(u.compania);
      }
    }
    return Array.from(set);
  }, [allUnits, destacamento]);

  if (!open) return null;

  const isComandoZonaLocked =
    existingUnit?.nivel === 'comando_zona' && !isCommandAdmin;

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setError('Este navegador no soporta geolocalización GPS.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        const m = findTrujilloMunicipalityAtCoords(nextLat, nextLng);
        if (m) setMunicipio(m.nombre);
        setLocating(false);
      },
      () => {
        setError('No se pudo obtener tu ubicación GPS actual.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanOsc = organismo.trim().slice(0, 80);
    if (cleanOsc.length < 2) {
      setError('Debes seleccionar el Órgano de Seguridad Ciudadana (OSC) o unidad articulada.');
      return;
    }

    const cleanAdi = '';
    const oscMeta = getOscAgencyMeta(cleanOsc);
    const cleanCodigo = codigo.trim().toUpperCase().slice(0, 32);
    const cleanNombre = nombre.trim().slice(0, 120);
    const cleanSector = sector.trim().slice(0, 100);
    const cleanPhone = telefono.trim().slice(0, 24);
    const cleanEff = Math.max(0, Math.min(500, Math.floor(Number(efectivosGuardia) || 0)));
    const cleanPatrullas = Math.max(0, Math.min(200, Math.floor(Number(patrullasActivas) || 0)));
    const cleanMotos = Math.max(0, Math.min(300, Math.floor(Number(motosActivas) || 0)));
    const cleanAmbulancias = Math.max(0, Math.min(100, Math.floor(Number(ambulanciasActivas) || 0)));
    const cleanDetCapacidad = showDetaineesSection
      ? Math.max(0, Math.min(2000, Math.floor(Number(detenidosCapacidad) || 0)))
      : 0;
    const cleanDetResguardo = showDetaineesSection
      ? Math.max(0, Math.min(2000, Math.floor(Number(detenidosResguardo) || 0)))
      : 0;

    if (cleanCodigo.length < 2) {
      setError('El código debe tener al menos 2 caracteres (ej. CCP-01, D-131, ADI-121, PC-SILVA).');
      return;
    }
    if (cleanNombre.length < 2) {
      setError('Indica el nombre oficial de la unidad o despliegue OSC.');
      return;
    }
    if (cleanSector.length < 2) {
      setError('Indica el sector, dirección o ubicación de la unidad.');
      return;
    }
    if (cleanPhone && !PHONE_REGEX.test(cleanPhone)) {
      setError('El teléfono debe contener solo números, espacios, guiones o prefijo + (7 a 20 caracteres).');
      return;
    }
    if (
      lat < TRUJILLO_BOUNDS.minLat ||
      lat > TRUJILLO_BOUNDS.maxLat ||
      lng < TRUJILLO_BOUNDS.minLng ||
      lng > TRUJILLO_BOUNDS.maxLng
    ) {
      setError(
        `Las coordenadas (${formatCoords(lat, lng)}) están fuera del Estado Falcón.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          codigo: cleanCodigo,
          nombre: cleanNombre,
          organismo: oscMeta.id,
          organismoCategoria: oscMeta.category,
          ...(cleanAdi ? { adiDetalle: cleanAdi } : {}),
          nivel,
          destacamento,
          compania: compania.trim().slice(0, 100),
          municipio: municipio.trim().slice(0, 80),
          parroquia: parroquia.trim().slice(0, 80),
          sector: cleanSector,
          modalidad,
          comandanteGrado: comandanteGrado.trim().slice(0, 40),
          comandante: comandante.trim().slice(0, 100),
          telefono: cleanPhone,
          frecuenciaRadio: frecuenciaRadio.trim().slice(0, 40),
          efectivosGuardia: cleanEff,
          patrullasActivas: cleanPatrullas,
          motosActivas: cleanMotos,
          ambulanciasActivas: cleanAmbulancias,
          detenidosCapacidad: cleanDetCapacidad,
          detenidosResguardo: cleanDetResguardo,
          estadoOperativo,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          notas: notas.trim().slice(0, 400),
        },
        existingUnit?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la unidad OSC.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#111822] border border-slate-700 rounded-xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0D141F] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0F295C] border border-sky-400/60 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-sky-200" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white truncate">
                {isEditing
                  ? `Editar Unidad OSC — ${existingUnit?.codigo}`
                  : 'Registrar Unidad / Despliegue OSC'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Secretaría de Seguridad Ciudadana (Ente Rector) · Articulación ZODI Falcón, ADI y Órganos de Seguridad Ciudadana
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 cursor-pointer shrink-0"
            aria-label="Cerrar formulario"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-950/70 border border-red-500/45 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* 1. Mandatory Grouped OSC Selector */}
          <div className="rounded-lg bg-[#0D141F] border border-sky-500/35 p-3.5 space-y-3">
            <OscAgencySelect
              label="Organismo / OSC / Unidad Articulada (ZODI / ADI / Policial / Riesgo) *"
              value={organismo}
              adiDetalle={adiDetalle}
              customAgencies={customOscAgencies}
              includeRectorOption={isCommandAdmin || existingUnit?.nivel === 'comando_zona'}
              onChange={(nextOrg, nextAdi) => {
                setOrganismo(nextOrg);
                setAdiDetalle(nextAdi);
              }}
              onRegisterCustomAgency={onRegisterCustomOsc}
            />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-300 font-semibold mb-1">
                  Código Operativo *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  placeholder="Ej. CCP-01, CONAS-13, EP-CORO"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono-tabular uppercase text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="sm:col-span-8">
                <label className="block text-[11px] text-slate-300 font-semibold mb-1">
                  Nombre Oficial de la Unidad / Despliegue *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Ej. Estación Policial Coro / Base PC Tucacas / Destacamento 132"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 2. Jerarquía y Eje Territorial SSC Falcón */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] text-slate-300 font-semibold mb-1">
                Eje Territorial / Dirección Operativa (SSC Falcón) *
              </label>
              <select
                value={destacamento}
                disabled={isComandoZonaLocked}
                onChange={(e) => {
                  const next = e.target.value as DestacamentoId;
                  setDestacamento(next);
                  const meta = getDestacamentoMeta(next);
                  if (!isEditing) {
                    setMunicipio(meta.municipioSede);
                    setLat(meta.lat);
                    setLng(meta.lng);
                  }
                }}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 disabled:opacity-60"
              >
                <option value="SSC-FALCON">
                  {DESTACAMENTO_META['SSC-FALCON'].shortLabel} (Ente Rector)
                </option>
                {OPERATIONAL_DESTACAMENTOS.map((d) => (
                  <option key={d} value={d}>
                    {DESTACAMENTO_META[d].shortLabel} — {DESTACAMENTO_META[d].municipioSede}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] text-slate-300 font-semibold mb-1">
                Nivel Orgánico *
              </label>
              <select
                value={nivel}
                disabled={isComandoZonaLocked || (isEditing && !canEditCatalogs)}
                onChange={(e) => setNivel(e.target.value as ZoneUnitLevel)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 disabled:opacity-60"
              >
                {isCommandAdmin && (
                  <option value="comando_zona">
                    {ZONE_UNIT_LEVEL_LABELS.comando_zona}
                  </option>
                )}
                {(canEditCatalogs || existingUnit?.nivel === 'destacamento') && (
                  <option value="destacamento">
                    {ZONE_UNIT_LEVEL_LABELS.destacamento}
                  </option>
                )}
                <option value="compania">{ZONE_UNIT_LEVEL_LABELS.compania}</option>
                <option value="puesto_pac">{ZONE_UNIT_LEVEL_LABELS.puesto_pac}</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-300 font-semibold mb-1">
                Estado Operativo
              </label>
              <select
                value={estadoOperativo}
                onChange={(e) => setEstadoOperativo(e.target.value as ZoneUnitStatus)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(ZONE_UNIT_STATUS_LABELS) as ZoneUnitStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {ZONE_UNIT_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Cadena de Mando y Enlace Directo */}
          <div className="rounded-lg bg-[#0D141F] border border-amber-500/35 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Shield className="w-3.5 h-3.5" />
              Cadena de Mando y Enlace Directo de la Unidad
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-300 mb-1">
                  Grado / Título Profesional
                </label>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="Ej. C/J, Tcnel., Cnel., Lcdo."
                  value={comandanteGrado}
                  onChange={(e) => setComandanteGrado(e.target.value)}
                  className="w-full bg-[#0B1117] border border-amber-700/50 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="sm:col-span-8">
                <label className="block text-[11px] text-slate-300 mb-1">
                  Comandante / Jefe de Unidad (Nombre y Apellido)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="Nombre y Apellido del Comandante o Jefe responsable"
                  value={comandante}
                  onChange={(e) => setComandante(e.target.value)}
                  className="w-full bg-[#0B1117] border border-amber-700/50 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Teléfono de Enlace Directo / Guardia
                </label>
                <input
                  type="tel"
                  maxLength={24}
                  placeholder="+58 268-2514410 / 0412-..."
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono-tabular text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Frecuencia de Radio / Canal Enlace
                </label>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="Ej. VHF 154.650 MHz / Canal 01"
                  value={frecuenciaRadio}
                  onChange={(e) => setFrecuenciaRadio(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono-tabular text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 4. Métricas de Despliegue Operativo y Resguardo */}
          <div className="rounded-lg bg-[#0D141F] border border-emerald-500/30 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Shield className="w-3.5 h-3.5" />
              Pie de Fuerza, Parque Automotor Operativo{showDetaineesSection ? ' y Detenidos en Resguardo' : ''}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Pie de Fuerza *
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  required
                  value={efectivosGuardia}
                  onChange={(e) => setEfectivosGuardia(e.target.value)}
                  className="w-full bg-[#0B1117] border border-emerald-700/60 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-emerald-200 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Patrullas
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={patrullasActivas}
                  onChange={(e) => setPatrullasActivas(e.target.value)}
                  className="w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-sky-200 focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Motos
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={motosActivas}
                  onChange={(e) => setMotosActivas(e.target.value)}
                  className="w-full bg-[#0B1117] border border-amber-700/60 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-amber-200 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Ambulancias
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={ambulanciasActivas}
                  onChange={(e) => setAmbulanciasActivas(e.target.value)}
                  className="w-full bg-[#0B1117] border border-rose-700/60 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-rose-200 focus:outline-none focus:border-rose-400"
                />
              </div>
            </div>

            {showDetaineesSection && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    Detenidos en Resguardo (Conteo Actual)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={detenidosResguardo}
                    onChange={(e) => setDetenidosResguardo(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-orange-200 focus:outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    Capacidad Máxima de Resguardo (Calabozos)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={detenidosCapacidad}
                    onChange={(e) => setDetenidosCapacidad(e.target.value)}
                    className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs font-mono-tabular text-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Ubicación Territorial y Adscripción */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-slate-300 mb-1">Municipio *</label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {TRUJILLO_MUNICIPALITIES.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-slate-300 mb-1">Parroquia</label>
              <input
                type="text"
                maxLength={80}
                placeholder="Ej. San Antonio / Punta Cardón"
                value={parroquia}
                onChange={(e) => setParroquia(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-slate-300 mb-1">Modalidad</label>
              <select
                value={modalidad}
                onChange={(e) => setModalidad(e.target.value as GangOperationMode)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="terrestre">Terrestre</option>
                <option value="lacustre">Marítimo / Costero</option>
                <option value="mixta">Mixta</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label className="block text-[11px] text-slate-300 mb-1">
                Sector / Dirección Exacta *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="Ej. Av. Independencia / Troncal 003"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] text-slate-300 mb-1">
                Dependencia / Estación / Agrupación
              </label>
              <input
                type="text"
                list="osc-compania-suggestions"
                maxLength={100}
                placeholder="Ej. Plana Mayor / CCP / Base Operativa"
                value={compania}
                onChange={(e) => setCompania(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <datalist id="osc-compania-suggestions">
                {companiaSuggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {/* 6. Coordenadas Geográficas */}
          <div className="rounded-lg bg-[#0D141F] border border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-400" />
                Georreferenciación en el Estado Falcón
              </span>
              <div className="flex items-center gap-2">
                {!hideGpsButton && (
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseMyGps}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/50 text-emerald-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Crosshair className="w-3 h-3" />
                    {locating ? 'Obteniendo GPS...' : 'Usar Mi GPS'}
                  </button>
                )}
                {existingUnit && onStartRelocateOnMap && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartRelocateOnMap(existingUnit);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/50 text-indigo-200 text-[11px] font-semibold cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    Reubicar en Mapa
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GeoCoordInput
                axis="lat"
                label="Latitud Geográfica"
                value={lat}
                onChange={setLat}
                compact
              />
              <GeoCoordInput
                axis="lng"
                label="Longitud Geográfica"
                value={lng}
                onChange={setLng}
                compact
              />
            </div>
          </div>

          {/* 6. Notas */}
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">
              Misión / Observaciones Operativas
            </label>
            <textarea
              rows={2}
              maxLength={400}
              placeholder="Jurisdicción, cobertura de Cuadrantes de Paz, despliegue conjunto ZODI / ADI / OSC..."
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
            <div>
              {canDelete && existingUnit && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(existingUnit);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-red-950/80 hover:bg-red-900 border border-red-500/50 text-red-200 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md bg-[#192332] hover:bg-[#233145] text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {submitting
                  ? 'Guardando...'
                  : isEditing
                    ? 'Guardar Cambios'
                    : 'Registrar Unidad OSC'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
