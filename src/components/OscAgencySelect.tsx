import React, { useMemo, useState } from 'react';
import { Plus, Shield } from 'lucide-react';
import {
  ADI_FALCON_PRESETS,
  getGroupedOscOptions,
  getOscAgencyMeta,
  isBuiltInOscAgency,
  normalizeOscAgencyId,
} from '../data/oscCatalog';

interface OscAgencySelectProps {
  label?: string;
  value: string;
  adiDetalle?: string;
  customAgencies?: string[];
  required?: boolean;
  includeRectorOption?: boolean;
  compact?: boolean;
  onChange: (nextOrganismo: string, nextAdiDetalle: string) => void;
  onRegisterCustomAgency?: (name: string) => void;
}

const OTHER_SENTINEL = '__OTRO_OSC_NEW__';

export const OscAgencySelect: React.FC<OscAgencySelectProps> = ({
  label = 'Organismo / OSC / Unidad Articulada *',
  value,
  adiDetalle = '',
  customAgencies = [],
  required = true,
  includeRectorOption = true,
  compact = false,
  onChange,
  onRegisterCustomAgency,
}) => {
  const normalizedVal = value ? normalizeOscAgencyId(value) : 'POLIFALCON';
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState('');

  const allCustomAgencies = useMemo(() => {
    const list = [...customAgencies];
    if (normalizedVal && !isBuiltInOscAgency(normalizedVal) && !list.includes(normalizedVal)) {
      list.push(normalizedVal);
    }
    return list;
  }, [customAgencies, normalizedVal]);

  const grouped = useMemo(
    () =>
      getGroupedOscOptions(allCustomAgencies).map((group) => ({
        ...group,
        agencies: includeRectorOption
          ? group.agencies
          : group.agencies.filter((a) => !a.isRector),
      })),
    [allCustomAgencies, includeRectorOption]
  );

  const selectedMeta = useMemo(
    () => getOscAgencyMeta(normalizedVal),
    [normalizedVal]
  );

  const handleSelectChange = (nextVal: string) => {
    if (nextVal === OTHER_SENTINEL) {
      setCreatingCustom(true);
      setCustomDraft('');
      return;
    }
    setCreatingCustom(false);
    onChange(nextVal, nextVal === 'ADI' ? adiDetalle : '');
  };

  const handleConfirmCustom = () => {
    const clean = customDraft.trim().slice(0, 60);
    if (clean.length < 2) return;
    onRegisterCustomAgency?.(clean);
    onChange(clean, '');
    setCreatingCustom(false);
    setCustomDraft('');
  };

  const selectValue = creatingCustom ? OTHER_SENTINEL : normalizedVal;

  return (
    <div className="space-y-2">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-[11px] font-semibold text-sky-300 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            {label}
          </label>
          {!creatingCustom && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${selectedMeta.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${selectedMeta.dotClass}`} />
              {selectedMeta.shortLabel}
              {selectedMeta.isPrimaryPolice && ' ★'}
            </span>
          )}
        </div>

        <select
          required={required && !creatingCustom}
          value={selectValue}
          onChange={(e) => handleSelectChange(e.target.value)}
          className={`w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2.5 ${
            compact ? 'py-1.5 text-xs' : 'py-2 text-xs'
          } text-white focus:outline-none focus:border-sky-400`}
        >
          {grouped.map(({ category, agencies }) => {
            if (category.id === 'otros_osc') {
              return (
                <optgroup key={category.id} label={category.label}>
                  {agencies.map((agency) => (
                    <option key={agency.id} value={agency.id}>
                      {agency.shortLabel} — Otro OSC
                    </option>
                  ))}
                  <option value={OTHER_SENTINEL}>
                    + Agregar otro organismo (Otros OSC)...
                  </option>
                </optgroup>
              );
            }
            if (agencies.length === 0) return null;
            return (
              <optgroup key={category.id} label={category.label}>
                {agencies.map((agency) => (
                  <option key={agency.id} value={agency.id}>
                    {agency.shortLabel}
                    {agency.isPrimaryPolice ? ' ★ (Brazo Policial Principal)' : ''} —{' '}
                    {agency.fullName.replace(/^[^—-]+[-—]\s*/, '')}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </div>

      {/* Especificar ADI cuando se selecciona ADI */}
      {!creatingCustom && normalizedVal === 'ADI' && (
        <div className="bg-[#182414]/80 border border-lime-500/45 rounded-md p-2.5 space-y-1.5">
          <label className="block text-[11px] font-semibold text-lime-200">
            Especificar Área de Defensa Integral (ADI) *
          </label>
          <input
            type="text"
            list="adi-falcon-presets-list"
            required
            minLength={3}
            maxLength={100}
            value={adiDetalle}
            onChange={(e) => onChange('ADI', e.target.value)}
            placeholder="Ej. ADI 121 Manaure, ADI 122 Paraguaná, ADI 123 Costa Oriental..."
            className="w-full bg-[#0B1117] border border-lime-600/60 rounded-md px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-lime-400"
          />
          <datalist id="adi-falcon-presets-list">
            {ADI_FALCON_PRESETS.map((preset) => (
              <option key={preset} value={preset} />
            ))}
          </datalist>
        </div>
      )}

      {/* Alta dinámica de "Otros OSC" */}
      {creatingCustom && (
        <div className="bg-violet-950/40 border border-violet-500/50 rounded-md p-2.5 space-y-2">
          <label className="block text-[11px] font-semibold text-violet-200">
            Nombre del Nuevo Organismo / Ente Articulado (Otros OSC) *
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              minLength={2}
              maxLength={60}
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmCustom();
                }
              }}
              placeholder="Ej. INTT Falcón, Guardacostas, Milicia Bolivariana, SEBIN..."
              className="flex-1 bg-[#0B1117] border border-violet-600/60 rounded-md px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="button"
              onClick={handleConfirmCustom}
              disabled={customDraft.trim().length < 2}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Usar
            </button>
            <button
              type="button"
              onClick={() => setCreatingCustom(false)}
              className="px-2 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer shrink-0"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
