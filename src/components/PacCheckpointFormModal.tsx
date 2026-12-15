import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Plus,
  Route,
  Shield,
  TrafficCone,
  X,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITIES,
  PAC_TYPE_LABELS,
  ROAD_CORRIDOR_LABELS,
  ROAD_TRAFFIC_STATUS_LABELS,
  type PacCheckpoint,
  type PacType,
  type RoadCorridorId,
  type RoadTrafficStatus,
} from '../types/operations';
import {
  FALCON_ROAD_CORRIDORS,
  PAC_AGENCY_OPTIONS,
  ROAD_CORRIDOR_MAP,
  ROAD_STATUS_BADGE_STYLES,
} from '../data/roadControlData';
import { clampTrujilloCoords } from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';
import { useAuth } from '../contexts/AuthContext';
import { getOscAgencyMeta } from '../data/oscCatalog';

export interface PacCheckpointFormPayload {
  codigo: string;
  nombre: string;
  tipo: PacType;
  corredor: RoadCorridorId;
  municipio: string;
  sectorKm: string;
  organismos: string[];
  pieDeFuerza: number;
  unidadesAsignadas: number;
  estatusVia: RoadTrafficStatus;
  observacionVia: string;
  comandantePunto: string;
  telefonoContacto: string;
  frecuenciaRadio: string;
  lat: number;
  lng: number;
  activo: boolean;
}

interface PacCheckpointFormModalProps {
  open: boolean;
  existingPac?: PacCheckpoint | null;
  defaultCorredor?: RoadCorridorId;
  suggestedCode?: string;
  onClose: () => void;
  onSubmit: (payload: PacCheckpointFormPayload, editing?: PacCheckpoint | null) => Promise<void>;
}

export const PacCheckpointFormModal: React.FC<PacCheckpointFormModalProps> = ({
  open,
  existingPac,
  defaultCorredor = 'troncal_003',
  suggestedCode = 'PAC-VIAL-11',
  onClose,
  onSubmit,
}) => {
  const { permissions } = useAuth();
  const lockedAgencyShort = permissions.lockedOrganismo
    ? getOscAgencyMeta(permissions.lockedOrganismo).shortLabel
    : null;
  const isPacOrgRestricted = Boolean(lockedAgencyShort || permissions.allowedOrganismos);

  const [codigo, setCodigo] = useState(suggestedCode);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<PacType>('fijo');
  const [corredor, setCorredor] = useState<RoadCorridorId>(defaultCorredor);
  const [municipio, setMunicipio] = useState('Miranda');
  const [sectorKm, setSectorKm] = useState('');
  const [organismos, setOrganismos] = useState<string[]>(['GNB', 'Polifalcón']);
  const [customOrganismo, setCustomOrganismo] = useState('');
  const [pieDeFuerza, setPieDeFuerza] = useState(12);
  const [unidadesAsignadas, setUnidadesAsignadas] = useState(2);
  const [estatusVia, setEstatusVia] = useState<RoadTrafficStatus>('fluido');
  const [observacionVia, setObservacionVia] = useState('');
  const [comandantePunto, setComandantePunto] = useState('');
  const [telefonoContacto, setTelefonoContacto] = useState('');
  const [frecuenciaRadio, setFrecuenciaRadio] = useState('148.620 MHz');
  const [lat, setLat] = useState(11.406);
  const [lng, setLng] = useState(-69.675);
  const [activo, setActivo] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingPac) {
      setCodigo(existingPac.codigo);
      setNombre(existingPac.nombre);
      setTipo(existingPac.tipo);
      setCorredor(existingPac.corredor);
      setMunicipio(existingPac.municipio);
      setSectorKm(existingPac.sectorKm);
      const baseList = existingPac.organismos.length > 0 ? existingPac.organismos : ['Polifalcón'];
      setOrganismos(
        lockedAgencyShort && !baseList.includes(lockedAgencyShort)
          ? [lockedAgencyShort, ...baseList]
          : baseList
      );
      setPieDeFuerza(existingPac.pieDeFuerza);
      setUnidadesAsignadas(existingPac.unidadesAsignadas);
      setEstatusVia(existingPac.estatusVia);
      setObservacionVia(existingPac.observacionVia);
      setComandantePunto(existingPac.comandantePunto);
      setTelefonoContacto(existingPac.telefonoContacto);
      setFrecuenciaRadio(existingPac.frecuenciaRadio);
      setLat(existingPac.lat);
      setLng(existingPac.lng);
      setActivo(existingPac.activo);
    } else {
      const corridor = ROAD_CORRIDOR_MAP[defaultCorredor];
      const anchor = corridor?.coordinates[Math.floor((corridor.coordinates.length || 1) / 2)];
      setCodigo(suggestedCode);
      setNombre('');
      setTipo('fijo');
      setCorredor(defaultCorredor);
      setMunicipio(corridor?.municipios[0] ?? 'Miranda');
      setSectorKm('');
      setOrganismos(
        lockedAgencyShort
          ? [lockedAgencyShort]
          : permissions.isMilitaryArticulation
            ? ['ZODI', 'GNB']
            : ['GNB', 'Polifalcón']
      );
      setPieDeFuerza(12);
      setUnidadesAsignadas(2);
      setEstatusVia('fluido');
      setObservacionVia('');
      setComandantePunto('');
      setTelefonoContacto('');
      setFrecuenciaRadio('148.620 MHz');
      setLat(anchor?.lat ?? 11.406);
      setLng(anchor?.lng ?? -69.675);
      setActivo(true);
    }
    setCustomOrganismo('');
  }, [open, existingPac, defaultCorredor, suggestedCode, lockedAgencyShort, permissions.isMilitaryArticulation]);

  const corridorAnchors = useMemo(
    () => ROAD_CORRIDOR_MAP[corredor]?.coordinates ?? [],
    [corredor]
  );

  if (!open) return null;

  const toggleAgency = (agency: string) => {
    if (lockedAgencyShort) return;
    setOrganismos((prev) => {
      if (prev.includes(agency)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== agency);
      }
      if (prev.length >= 8) return prev;
      return [...prev, agency];
    });
  };

  const handleAddCustomAgency = () => {
    if (lockedAgencyShort) return;
    const clean = customOrganismo.trim();
    if (clean.length < 2 || organismos.length >= 8) return;
    if (!organismos.includes(clean)) {
      setOrganismos((prev) => [...prev, clean.slice(0, 50)]);
    }
    setCustomOrganismo('');
  };

  const handleCorridorChange = (nextCorredor: RoadCorridorId) => {
    setCorredor(nextCorredor);
    if (!existingPac) {
      const spec = ROAD_CORRIDOR_MAP[nextCorredor];
      if (spec) {
        setMunicipio(spec.municipios[0] ?? 'Miranda');
        const mid = spec.coordinates[Math.floor(spec.coordinates.length / 2)];
        if (mid) {
          setLat(mid.lat);
          setLng(mid.lng);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (codigo.trim().length < 2 || nombre.trim().length < 2) {
      setError('Debe indicar el código y nombre del PAC.');
      return;
    }
    if (sectorKm.trim().length < 2) {
      setError('Indique el tramo vial, sector o kilómetro de ubicación del PAC.');
      return;
    }
    if (organismos.length === 0) {
      setError('Seleccione al menos un organismo asignado al punto.');
      return;
    }

    const safeCoords = clampTrujilloCoords(lat, lng);
    setSubmitting(true);
    try {
      await onSubmit(
        {
          codigo: codigo.trim().toUpperCase(),
          nombre: nombre.trim(),
          tipo,
          corredor,
          municipio,
          sectorKm: sectorKm.trim(),
          organismos: organismos.slice(0, 8),
          pieDeFuerza: Math.max(0, Math.min(500, Math.round(Number(pieDeFuerza) || 0))),
          unidadesAsignadas: Math.max(0, Math.min(100, Math.round(Number(unidadesAsignadas) || 0))),
          estatusVia,
          observacionVia: observacionVia.trim(),
          comandantePunto: comandantePunto.trim(),
          telefonoContacto: telefonoContacto.trim(),
          frecuenciaRadio: frecuenciaRadio.trim(),
          lat: safeCoords.lat,
          lng: safeCoords.lng,
          activo,
        },
        existingPac
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el PAC en la base de datos.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#101824] border border-slate-700/80 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center">
              <TrafficCone className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                {existingPac
                  ? `Editar PAC — ${existingPac.codigo}`
                  : 'Registrar Punto de Atención al Ciudadano (PAC)'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Control Vial · Secretaría de Seguridad Ciudadana del Estado Falcón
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Código del PAC
              </label>
              <input
                type="text"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                maxLength={32}
                required
                placeholder="Ej. PAC-T03-11"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Modalidad del Punto
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['fijo', 'movil'] as PacType[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTipo(item)}
                    className={`px-2 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      tipo === item
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#0B1117] border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {PAC_TYPE_LABELS[item].replace(' / Itinerante', '')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Municipio
              </label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {FALCON_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Nombre del PAC / Puesto Vial
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={140}
                required
                placeholder="Ej. PAC Sector Sabaneta / Puente Mitare"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Route className="w-3.5 h-3.5 text-sky-400" />
                <span>Corredor / Eje Vial</span>
              </label>
              <select
                value={corredor}
                onChange={(e) => handleCorridorChange(e.target.value as RoadCorridorId)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {FALCON_ROAD_CORRIDORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {ROAD_CORRIDOR_LABELS[c.id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Tramo Vial / Kilómetro / Referencia Exacta
            </label>
            <input
              type="text"
              value={sectorKm}
              onChange={(e) => setSectorKm(e.target.value)}
              maxLength={160}
              required
              placeholder="Ej. Troncal 003 Km 64 — Frente a Estación de Servicio"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Organismos a cargo */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Organismo(s) a Cargo ({organismos.length}/8)</span>
              </label>
              {!isPacOrgRestricted && (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={customOrganismo}
                    onChange={(e) => setCustomOrganismo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomAgency();
                      }
                    }}
                    placeholder="Agregar otro OSC..."
                    className="px-2 py-1 rounded bg-[#0B1117] border border-slate-700 text-[11px] text-slate-100 w-32 focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomAgency}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...PAC_AGENCY_OPTIONS, ...organismos])).map((agency) => {
                const selected = organismos.includes(agency);
                return (
                  <button
                    key={agency}
                    type="button"
                    disabled={Boolean(lockedAgencyShort)}
                    onClick={() => toggleAgency(agency)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                      lockedAgencyShort ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                    } ${
                      selected
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {agency}
                  </button>
                );
              })}
            </div>
            {lockedAgencyShort && (
              <p className="text-[10px] text-amber-300/90 mt-1">
                Organismo preseleccionado y bloqueado a {lockedAgencyShort} por perfil de rol.
              </p>
            )}
          </div>

          {/* Semáforo Vial */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 space-y-2.5">
            <label className="block text-[11px] font-bold text-slate-200 uppercase tracking-wider">
              Estatus de la Vía en este Tramo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['fluido', 'restringido', 'cerrado'] as RoadTrafficStatus[]).map((st) => {
                const styles = ROAD_STATUS_BADGE_STYLES[st];
                const active = estatusVia === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEstatusVia(st)}
                    className={`px-3 py-2 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      active
                        ? `${styles.badge} ring-1 ring-current`
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />
                    <span className="text-[11px] font-semibold leading-tight">
                      {ROAD_TRAFFIC_STATUS_LABELS[st]}
                    </span>
                  </button>
                );
              })}
            </div>
            <div>
              <input
                type="text"
                value={observacionVia}
                onChange={(e) => setObservacionVia(e.target.value)}
                maxLength={400}
                placeholder="Observación vial (ej. lluvias en sierra, trabajos de asfaltado, cierre por accidente)..."
                className="w-full px-3 py-2 rounded-lg bg-[#101824] border border-slate-700/80 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Fuerza, Unidades y Contacto */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Pie de Fuerza
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={pieDeFuerza}
                onChange={(e) => setPieDeFuerza(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Unidades Asignadas
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={unidadesAsignadas}
                onChange={(e) => setUnidadesAsignadas(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Frecuencia Radio
              </label>
              <input
                type="text"
                value={frecuenciaRadio}
                onChange={(e) => setFrecuenciaRadio(e.target.value)}
                maxLength={40}
                placeholder="148.620 MHz"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Teléfono Punto
              </label>
              <input
                type="text"
                value={telefonoContacto}
                onChange={(e) => setTelefonoContacto(e.target.value)}
                maxLength={24}
                placeholder="0268-2510911"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Comandante / Jefe de Punto
            </label>
            <input
              type="text"
              value={comandantePunto}
              onChange={(e) => setComandantePunto(e.target.value)}
              maxLength={100}
              placeholder="Ej. Cap. (GNB) / Com. (Polifalcón) Nombre Apellido"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Coordenadas + Puntos rápidos del corredor */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-sky-400" />
                <span>Georreferenciación del PAC (Estado Falcón)</span>
              </span>
              {corridorAnchors.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    const point = corridorAnchors[idx];
                    if (point) {
                      setLat(point.lat);
                      setLng(point.lng);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#101824] border border-slate-700 text-[11px] text-sky-300 cursor-pointer"
                >
                  <option value="">Centrar en tramo del corredor...</option>
                  {corridorAnchors.map((pt, idx) => (
                    <option key={`${pt.lat}-${idx}`} value={idx}>
                      {pt.label ?? `Punto ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GeoCoordInput axis="lat" label="Latitud (N)" value={lat} onChange={setLat} compact />
              <GeoCoordInput axis="lng" label="Longitud (O)" value={lng} onChange={setLng} compact />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-sky-500"
              />
              <span>PAC Activo / Operativo en Eje Vial</span>
            </label>

            <div className="flex items-center gap-2">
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Guardando...' : existingPac ? 'Actualizar PAC' : 'Registrar PAC'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
