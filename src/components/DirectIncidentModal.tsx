import React, { useState } from 'react';
import { AlertTriangle, MapPin, X } from 'lucide-react';
import type { IncidentSeverity, IncidentType } from '../types/operations';
import { TRUJILLO_CUADRANTES_PAZ } from '../data/trujilloCuadrantes';
import { TRUJILLO_MUNICIPALITY_BOUNDARIES } from '../data/trujilloBoundaries';
import { OSC_AGENCY_LIST } from '../data/oscCatalog';

interface DirectIncidentModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => void;
}

export const DirectIncidentModal: React.FC<DirectIncidentModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<IncidentType>('sospechoso');
  const [severidad, setSeveridad] = useState<IncidentSeverity>('media');
  const [sector, setSector] = useState('');
  const [municipio, setMunicipio] = useState('Falcón');
  const [cuadrantePaz, setCuadrantePaz] = useState('');
  const [organismo, setOrganismo] = useState('POLIFALCON');
  const [descripcion, setDescripcion] = useState('');
  const [lat, setLat] = useState(11.4042);
  const [lng, setLng] = useState(-69.6732);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !sector.trim() || !descripcion.trim()) {
      setError('Por favor completa los campos obligatorios (Título, Sector y Descripción).');
      return;
    }
    onSubmit({
      titulo: titulo.trim(),
      tipo,
      severidad,
      sector: sector.trim(),
      municipio,
      cuadrantePaz: cuadrantePaz || undefined,
      organismo,
      descripcion: descripcion.trim(),
      lat,
      lng,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-xl bg-[#111822] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#16202E]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-red-950/80 border border-red-500/50 text-red-300">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Registro de Incidencia Directa en Sala
              </h2>
              <p className="text-xs text-slate-400">
                Sala Situacional SSC Falcón — Recepción por radio, llamada o reporte externo (Sin GPS de dispositivo)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {error && (
            <div className="p-3 bg-red-950/80 border border-red-500/60 rounded-lg text-red-200">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-200">Título del Suceso / Novedad *</label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Reporte telefónico de obstrucción vial en Av. Chema Saher"
              className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Categoría / Tipo de Incidente</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as IncidentType)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="sospechoso">Actividad / Vehículo Sospechoso</option>
                <option value="robo">Robo / Hurto</option>
                <option value="enfrentamiento">Enfrentamiento / Perturbación</option>
                <option value="accidente_colision">Accidente Vial / Colisión</option>
                <option value="obstruccion_vial">Obstrucción de Vía / Tránsito</option>
                <option value="incendio_forestal">Incendio / Riesgo Ambiental</option>
                <option value="falla_servicio_critico">Falla de Servicio Público (Agua/Luz)</option>
                <option value="manifestacion_pacifica">Manifestación / Protesta</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Nivel de Severidad</label>
              <select
                value={severidad}
                onChange={(e) => setSeveridad(e.target.value as IncidentSeverity)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="baja">Baja (Informativa)</option>
                <option value="media">Media (Atención Ordinaria)</option>
                <option value="alta">Alta (Prioritaria)</option>
                <option value="critica">Crítica (Emergencia Inmediata)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Municipio</label>
              <select
                value={municipio}
                onChange={(e) => {
                  setMunicipio(e.target.value);
                  const foundB = TRUJILLO_MUNICIPALITY_BOUNDARIES.find((m) => m.nombre === e.target.value);
                  if (foundB) {
                    setLat(foundB.center.lat);
                    setLng(foundB.center.lng);
                  }
                }}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              >
                {TRUJILLO_MUNICIPALITY_BOUNDARIES.map((m) => (
                  <option key={m.id} value={m.nombre}>{m.nombre}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Cuadrante de Paz</label>
              <select
                value={cuadrantePaz}
                onChange={(e) => {
                  setCuadrantePaz(e.target.value);
                  const foundQ = TRUJILLO_CUADRANTES_PAZ.find((q) => q.codigo === e.target.value);
                  if (foundQ) {
                    setLat(foundQ.lat);
                    setLng(foundQ.lng);
                    setMunicipio(foundQ.municipio);
                    setSector(foundQ.sectores);
                  }
                }}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">Seleccionar Cuadrante (Opcional)</option>
                {TRUJILLO_CUADRANTES_PAZ.map((q) => (
                  <option key={q.codigo} value={q.codigo}>{q.codigo} — {q.sectores} ({q.municipio})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Organismo Responsable</label>
              <select
                value={organismo}
                onChange={(e) => setOrganismo(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              >
                {OSC_AGENCY_LIST.map((agency) => (
                  <option key={agency.id} value={agency.id}>{agency.fullName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-200">Sector / Referencia Exacta *</label>
            <input
              type="text"
              required
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              placeholder="Ej. Calle Falcón cruce con Av. Bolívar, Coro"
              className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Latitud</label>
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono-tabular"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-200">Longitud</label>
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono-tabular"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-200">Descripción / Detalles de la Novedad *</label>
            <textarea
              required
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Describa el reporte recibido en la Sala Situacional y las instrucciones dadas..."
              className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <MapPin className="w-4 h-4" />
              <span>Registrar en Sala Situacional</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
