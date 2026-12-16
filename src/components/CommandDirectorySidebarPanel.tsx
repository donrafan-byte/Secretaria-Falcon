import React, { useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  FileSpreadsheet,
  MapPin,
  Phone,
  Plus,
  Radio,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import {
  TRUJILLO_MUNICIPALITIES,
  ZONE_UNIT_STATUS_LABELS,
  type ZoneUnit,
} from '../types/operations';
import {
  BUILT_IN_OSC_AGENCIES,
  formatUnitCommander,
  resolveZoneUnitOsc,
  supportsDetaineeCustody,
} from '../data/oscCatalog';
import { sanitizePhoneForTel } from '../lib/geo';

interface CommandDirectorySidebarPanelProps {
  zoneUnits: ZoneUnit[];
  canManageUnits: boolean;
  onLocateUnit: (unit: ZoneUnit) => void;
  onEditUnit: (unit: ZoneUnit) => void;
  onCreateUnit: () => void;
  onOpenExcelImport: () => void;
}

export const CommandDirectorySidebarPanel: React.FC<CommandDirectorySidebarPanelProps> = ({
  zoneUnits,
  canManageUnits,
  onLocateUnit,
  onEditUnit,
  onCreateUnit,
  onOpenExcelImport,
}) => {
  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState<string>('ALL');
  const [municipioFilter, setMunicipioFilter] = useState<string>('ALL');

  const availableOrganismos = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of BUILT_IN_OSC_AGENCIES) {
      map.set(a.id, a.shortLabel);
    }
    for (const u of zoneUnits) {
      const osc = resolveZoneUnitOsc(u);
      if (!map.has(osc.id)) map.set(osc.id, osc.shortLabel);
    }
    return Array.from(map.entries());
  }, [zoneUnits]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return zoneUnits
      .filter((u) => {
        const osc = resolveZoneUnitOsc(u);
        if (orgFilter !== 'ALL' && osc.id !== orgFilter) return false;
        if (municipioFilter !== 'ALL' && u.municipio !== municipioFilter) return false;
        if (!q) return true;
        const cmd = formatUnitCommander(u).toLowerCase();
        return (
          u.codigo.toLowerCase().includes(q) ||
          u.nombre.toLowerCase().includes(q) ||
          cmd.includes(q) ||
          u.municipio.toLowerCase().includes(q) ||
          (u.parroquia ?? '').toLowerCase().includes(q) ||
          u.sector.toLowerCase().includes(q) ||
          osc.shortLabel.toLowerCase().includes(q) ||
          (u.telefono ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.codigo.localeCompare(b.codigo));
  }, [zoneUnits, orgFilter, municipioFilter, search]);

  const totals = useMemo(() => {
    let pieFuerza = 0;
    let detenidos = 0;
    for (const u of filteredUnits) {
      pieFuerza += u.efectivosGuardia ?? 0;
      detenidos += u.detenidosResguardo ?? 0;
    }
    return { pieFuerza, detenidos };
  }, [filteredUnits]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Compact Command Directory Controls */}
      <div className="px-3 py-2.5 border-b border-slate-800/90 space-y-2 shrink-0 bg-[#0E151E]/60">
        <div className="flex items-center justify-between gap-1.5">
          <div className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5 min-w-0">
            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Directorio ({filteredUnits.length}) · {totals.pieFuerza} ef.
              {totals.detenidos > 0 ? ` · ${totals.detenidos} det.` : ''}
            </span>
          </div>
          {canManageUnits && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenExcelImport}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/45 text-[10px] font-bold text-emerald-200 cursor-pointer"
                title="Importar o descargar plantilla Excel de unidades OSC"
              >
                <FileSpreadsheet className="w-3 h-3" />
                Excel
              </button>
              <button
                type="button"
                onClick={onCreateUnit}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-[10px] font-bold text-white cursor-pointer"
                title="Registrar nueva sede, CCP, destacamento o PAC"
              >
                <Plus className="w-3 h-3" />
                Sede
              </button>
            </div>
          )}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar código (CCP-01, D-131), comandante..."
            className="w-full bg-[#0B1117] border border-slate-700/90 focus:border-amber-500 rounded-md pl-8 pr-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        {/* Organism & Municipality filters */}
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            aria-label="Filtrar por organismo"
            className="bg-[#0B1117] border border-slate-700/90 rounded-md px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">Todos los OSC</option>
            {availableOrganismos.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={municipioFilter}
            onChange={(e) => setMunicipioFilter(e.target.value)}
            aria-label="Filtrar por municipio"
            className="bg-[#0B1117] border border-slate-700/90 rounded-md px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">Todos Municipios</option>
            {TRUJILLO_MUNICIPALITIES.map((mun) => (
              <option key={mun} value={mun}>
                {mun}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Unit Command Cards List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/75">
        {filteredUnits.length === 0 ? (
          <div className="p-5 text-center space-y-2">
            <Building2 className="w-7 h-7 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">
              No hay sedes o unidades que coincidan con el filtro.
            </p>
            {canManageUnits && (
              <button
                type="button"
                onClick={onOpenExcelImport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Importar desde Excel
              </button>
            )}
          </div>
        ) : (
          filteredUnits.map((unit) => {
            const osc = resolveZoneUnitOsc(unit);
            const commander = formatUnitCommander(unit);
            const hasCustody = supportsDetaineeCustody(unit.organismo, unit.organismoCategoria);
            const detActual = unit.detenidosResguardo ?? 0;
            const detCap = unit.detenidosCapacidad ?? 0;

            return (
              <div
                key={unit.id}
                className="p-3 hover:bg-[#151F2D] transition-colors space-y-2"
              >
                {/* Top row: OSC + Code + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${osc.badgeClass}`}
                      >
                        {osc.shortLabel}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-white">
                        {unit.codigo}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {ZONE_UNIT_STATUS_LABELS[unit.estadoOperativo]}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-100 leading-snug mt-0.5 truncate">
                      {unit.nombre}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {unit.municipio}
                      {unit.parroquia ? ` · Pq. ${unit.parroquia}` : ''}
                    </div>
                  </div>
                </div>

                {/* Commander foreground box */}
                <div className="rounded-md bg-[#0B1117] border border-amber-500/30 px-2.5 py-1.5 space-y-1">
                  <div className="text-[9px] uppercase tracking-wider font-bold text-amber-400">
                    Comandante / Jefe
                  </div>
                  <div className="text-[11px] font-semibold text-white truncate">
                    {commander}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px]">
                    {unit.telefono ? (
                      <a
                        href={`tel:${sanitizePhoneForTel(unit.telefono)}`}
                        className="inline-flex items-center gap-1 font-mono text-emerald-300 hover:text-emerald-200"
                      >
                        <Phone className="w-2.5 h-2.5" />
                        {unit.telefono}
                      </a>
                    ) : (
                      <span className="text-slate-500">Sin teléfono</span>
                    )}
                    {unit.frecuenciaRadio && (
                      <span className="inline-flex items-center gap-1 font-mono text-sky-300">
                        <Radio className="w-2.5 h-2.5" />
                        {unit.frecuenciaRadio}
                      </span>
                    )}
                  </div>
                </div>

                {/* Force & Custody Strip */}
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300 font-mono-tabular">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-emerald-400" />
                    {unit.efectivosGuardia ?? 0} ef. · {unit.patrullasActivas ?? 0}P / {unit.motosActivas ?? 0}M
                    {(unit.ambulanciasActivas ?? 0) > 0 ? ` / ${unit.ambulanciasActivas}A` : ''}
                  </span>
                  {hasCustody && (detActual > 0 || detCap > 0) && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-950/80 border border-orange-500/40 text-orange-200 font-bold">
                      Det: {detActual}
                      {detCap > 0 ? `/${detCap}` : ''}
                    </span>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onLocateUnit(unit)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 rounded bg-[#192332] hover:bg-[#233247] border border-slate-700 text-[10px] font-semibold text-sky-200 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    Ubicar en Mapa
                  </button>
                  {canManageUnits && (
                    <button
                      type="button"
                      onClick={() => onEditUnit(unit)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 rounded bg-amber-950/80 hover:bg-amber-900 border border-amber-500/45 text-[10px] font-bold text-amber-200 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Relevo / Editar
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
