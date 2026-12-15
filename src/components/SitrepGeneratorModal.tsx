import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  Car,
  Check,
  Clock,
  Copy,
  Crosshair,
  FileBarChart2,
  FileText,
  FlaskConical,
  HeartHandshake,
  Lock,
  MessageCircle,
  Printer,
  Send,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  OPERATIONAL_DESTACAMENTOS,
  getDestacamentoMeta,
  type Commission,
  type DestacamentoId,
  type Incident,
  type PatrolPoint,
  type VerificationLog,
  type ZoneUnit,
} from '../types/operations';
import { getGroupedOscOptions } from '../data/oscCatalog';
import {
  SITREP_RANGE_LABELS,
  buildSitrepReport,
  downloadSitrepTextFile,
  formatSitrepMessagingText,
  resolveSitrepDateRange,
  toDateInputValue,
  toDateTimeLocalValue,
  type SitrepRangeMode,
} from '../lib/sitrepReport';
import { printSitrepOfficialPdf } from '../lib/officialPrint';

interface SitrepGeneratorModalProps {
  incidents: Incident[];
  commissions: Commission[];
  zoneUnits: ZoneUnit[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  initialDestacamento?: DestacamentoId | 'ALL';
  customOscAgencies?: string[];
  officerLabel?: string;
  onClose: () => void;
}

function formatKgOrGrams(grams: number): string {
  if (grams <= 0) return '0 g';
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg.toFixed(kg >= 10 ? 1 : 2)} kg`;
  }
  return `${Math.round(grams * 10) / 10} g`;
}

export const SitrepGeneratorModal: React.FC<SitrepGeneratorModalProps> = ({
  incidents,
  commissions,
  zoneUnits,
  patrolPoints,
  verificationLogs,
  initialDestacamento = 'ALL',
  customOscAgencies = [],
  officerLabel,
  onClose,
}) => {
  const initialNow = useMemo(() => new Date(), []);
  const [rangeMode, setRangeMode] = useState<SitrepRangeMode>('24h');
  const [referenceDateStr, setReferenceDateStr] = useState<string>(() =>
    toDateInputValue(initialNow)
  );
  const [customStartStr, setCustomStartStr] = useState<string>(() =>
    toDateTimeLocalValue(new Date(initialNow.getTime() - 24 * 60 * 60 * 1000))
  );
  const [customEndStr, setCustomEndStr] = useState<string>(() =>
    toDateTimeLocalValue(initialNow)
  );
  const [destacamentoFilter, setDestacamentoFilter] = useState<DestacamentoId | 'ALL'>(
    initialDestacamento
  );
  const [organismoFilter, setOrganismoFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'ejecutivo' | 'mensajeria'>('ejecutivo');
  const [copied, setCopied] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const groupedOsc = useMemo(
    () => getGroupedOscOptions(customOscAgencies),
    [customOscAgencies]
  );

  const resolvedRange = useMemo(
    () =>
      resolveSitrepDateRange({
        mode: rangeMode,
        referenceDateStr,
        customStartStr,
        customEndStr,
      }),
    [rangeMode, referenceDateStr, customStartStr, customEndStr]
  );

  const sitrep = useMemo(
    () =>
      buildSitrepReport({
        incidents,
        commissions,
        zoneUnits,
        patrolPoints,
        verificationLogs,
        range: resolvedRange,
        destacamentoFilter,
        organismoFilter,
        customOscAgencies,
      }),
    [
      incidents,
      commissions,
      zoneUnits,
      patrolPoints,
      verificationLogs,
      resolvedRange,
      destacamentoFilter,
      organismoFilter,
      customOscAgencies,
    ]
  );

  const messagingText = useMemo(
    () => formatSitrepMessagingText(sitrep, 'whatsapp'),
    [sitrep]
  );

  const whatsappHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(messagingText)}`,
    [messagingText]
  );
  const telegramHref = useMemo(
    () => `https://t.me/share/url?text=${encodeURIComponent(messagingText)}`,
    [messagingText]
  );

  const handleCopyMessaging = async () => {
    try {
      await navigator.clipboard.writeText(messagingText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = messagingText;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setStatusNotice(
      'Parte Situacional (SITREP) copiado con formato limpio para WhatsApp y Telegram.'
    );
    window.setTimeout(() => setCopied(false), 2600);
  };

  const handlePrintPdf = () => {
    const ok = printSitrepOfficialPdf(sitrep, officerLabel);
    setStatusNotice(
      ok
        ? 'Vista de impresión Oficio Institucional abierta. Selecciona "Guardar como PDF" o imprime.'
        : 'No se pudo abrir el diálogo de impresión en este navegador.'
    );
  };

  const handleDownloadTxt = () => {
    const filename = downloadSitrepTextFile(sitrep);
    setStatusNotice(`Archivo de texto plano descargado: ${filename}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] bg-[#111822] border border-slate-700/90 rounded-xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#0F2347] via-[#131F31] to-[#12271D] border-b border-slate-700/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/escudo-ssc-falcon.png"
              alt="Escudo SSC Falcón"
              className="w-10 h-10 object-contain shrink-0 drop-shadow"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-500/60 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  <Lock className="w-2.5 h-2.5" />
                  {sitrep.clasificacion}
                </span>
                <span className="font-mono-tabular text-[11px] text-emerald-300 font-semibold">
                  {sitrep.codigoSitrep}
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                Generador de Parte Situacional Automatizado (SITREP)
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer shrink-0"
            aria-label="Cerrar generador SITREP"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Range & Scope Controls */}
        <div className="px-4 sm:px-5 py-3 bg-[#0C121B] border-b border-slate-800 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ['24h', 'diurno', 'nocturno', 'personalizado'] as SitrepRangeMode[]
              ).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRangeMode(mode)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    rangeMode === mode
                      ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                      : 'bg-[#121A26] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {SITREP_RANGE_LABELS[mode]}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center bg-[#121A26] border border-slate-800 rounded-md p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('ejecutivo')}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  viewMode === 'ejecutivo'
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Vista Ejecutiva (C2)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mensajeria')}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  viewMode === 'mensajeria'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Vista WhatsApp / Telegram
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(rangeMode === 'diurno' || rangeMode === 'nocturno') && (
              <label className="inline-flex items-center gap-2 bg-[#121A26] border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Fecha de turno:</span>
                <input
                  type="date"
                  value={referenceDateStr}
                  onChange={(e) => setReferenceDateStr(e.target.value)}
                  className="bg-transparent text-white font-mono-tabular text-xs focus:outline-none"
                />
              </label>
            )}

            {rangeMode === 'personalizado' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 bg-[#121A26] border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-300">
                  <span>Desde:</span>
                  <input
                    type="datetime-local"
                    value={customStartStr}
                    onChange={(e) => setCustomStartStr(e.target.value)}
                    className="bg-transparent text-white font-mono-tabular text-xs focus:outline-none"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 bg-[#121A26] border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-300">
                  <span>Hasta:</span>
                  <input
                    type="datetime-local"
                    value={customEndStr}
                    onChange={(e) => setCustomEndStr(e.target.value)}
                    className="bg-transparent text-white font-mono-tabular text-xs focus:outline-none"
                  />
                </label>
              </div>
            )}

            <select
              aria-label="Filtrar por Eje Territorial"
              value={destacamentoFilter}
              onChange={(e) =>
                setDestacamentoFilter(e.target.value as DestacamentoId | 'ALL')
              }
              className="bg-[#121A26] border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todo el Estado Falcón (Todos los Ejes)</option>
              <option value="SSC-FALCON">SSC Falcón (Ente Rector)</option>
              {OPERATIONAL_DESTACAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {getDestacamentoMeta(d).shortLabel}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por Organismo OSC"
              value={organismoFilter}
              onChange={(e) => setOrganismoFilter(e.target.value)}
              className="bg-[#121A26] border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 max-w-[260px]"
            >
              <option value="ALL">Todos los Organismos (OSC + ZODI/ADI)</option>
              {groupedOsc.map((group) =>
                group.agencies.length > 0 ? (
                  <optgroup key={group.category.id} label={group.category.label}>
                    {group.agencies.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.shortLabel}
                      </option>
                    ))}
                  </optgroup>
                ) : null
              )}
            </select>
          </div>
        </div>

        {/* Report Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#0B1117]">
          {viewMode === 'mensajeria' ? (
            <div className="bg-[#0F1722] border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Vista Previa Formateada para Grupos Operativos (WhatsApp / Telegram)
                </span>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {messagingText.length} caracteres
                </span>
              </div>
              <pre className="text-xs font-mono-tabular text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                {messagingText}
              </pre>
            </div>
          ) : (
            <>
              {/* 1. Institutional Header Block */}
              <div className="rounded-lg bg-[#111822] border border-sky-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    {sitrep.institucion}
                  </div>
                  <div className="text-xs text-slate-300">{sitrep.subtitulo}</div>
                  <div className="text-xs text-slate-400">
                    <strong className="text-slate-200">Período:</strong> {sitrep.range.label}
                  </div>
                  <div className="text-xs text-slate-400">
                    <strong className="text-slate-200">Ámbito:</strong> {sitrep.alcanceLabel}
                  </div>
                </div>

                <div className="bg-[#0B1117] border border-slate-800 rounded-md px-3.5 py-2.5 text-right shrink-0 space-y-1">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/60 text-[10px] font-extrabold uppercase tracking-wider text-rose-200">
                    Clasificación: {sitrep.clasificacion}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-300">
                    Corte: <strong className="text-white">{sitrep.fechaCorteLabel}</strong>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-500">
                    {sitrep.codigoSitrep}
                  </div>
                </div>
              </div>

              {/* 2. Consolidated Statistical Summary (KPIs) */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <FileBarChart2 className="w-4 h-4 text-emerald-400" />
                  1. Resumen Estadístico Consolidado (KPIs)
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Procedimientos</span>
                      <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
                      {sitrep.kpis.totalProcedimientos}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sitrep.kpis.novedadesRegistradas} nov. · {sitrep.kpis.comisionesFinalizadas} cierres
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Detenidos</span>
                      <Users className="w-3.5 h-3.5 text-rose-400" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-rose-300 mt-1">
                      {sitrep.kpis.ciudadanosDetenidos}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sitrep.kpis.verificacionesRealizadas} chequeos SIIPOL
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Vehículos / Motos</span>
                      <Car className="w-3.5 h-3.5 text-sky-400" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-sky-300 mt-1">
                      {sitrep.kpis.totalVehiculosMotosRecuperados}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sitrep.kpis.vehiculosRecuperados} veh. · {sitrep.kpis.motosRecuperadas} motos
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Armas Incaut.</span>
                      <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-amber-300 mt-1">
                      {sitrep.kpis.armasIncautadas}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      En procedimientos OSC
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Municiones</span>
                      <Shield className="w-3.5 h-3.5 text-amber-300" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-amber-200 mt-1">
                      {sitrep.kpis.municionesIncautadas}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Cartuchos retenidos
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Droga Incaut.</span>
                      <FlaskConical className="w-3.5 h-3.5 text-violet-400" />
                    </div>
                    <div className="font-mono-tabular text-xl font-bold text-violet-300 mt-1">
                      {sitrep.kpis.drogaIncautadaLabel}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sitrep.kpis.drogaProcedimientos} proced. antidrogas
                    </div>
                  </div>

                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      <span>Asist. / Emerg.</span>
                      <HeartHandshake className="w-3.5 h-3.5 text-orange-400" />
                    </div>
                    <div className="font-mono-tabular text-2xl font-bold text-orange-300 mt-1">
                      {sitrep.kpis.serviciosAsistencialesEmergencias}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sitrep.kpis.fallecidos} fall. · {sitrep.kpis.lesionados} les.
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Operational Breakdown by Organism */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-sky-400" />
                    2. Desglose Operativo por Organismo (Cuantitativo y Cualitativo)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Fuerza total desplegada en corte:{' '}
                    <strong className="text-emerald-300 font-mono-tabular">
                      {sitrep.kpis.efectivosDesplegados}
                    </strong>{' '}
                    efectivos ·{' '}
                    <strong className="text-sky-300 font-mono-tabular">
                      {sitrep.kpis.comisionesActivas}
                    </strong>{' '}
                    comisiones activas
                  </span>
                </div>

                <div className="bg-[#111822] border border-slate-800 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0E1520] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-3">Organismo Actuante</th>
                          <th className="py-2.5 px-2 text-center">Unid. / Eff.</th>
                          <th className="py-2.5 px-2 text-center">Proced.</th>
                          <th className="py-2.5 px-2 text-center">Det.</th>
                          <th className="py-2.5 px-2 text-center">Veh/Mot</th>
                          <th className="py-2.5 px-2 text-center">Arm/Mun</th>
                          <th className="py-2.5 px-2 text-center">Droga</th>
                          <th className="py-2.5 px-2 text-center">Asist.</th>
                          <th className="py-2.5 px-3">Resumen Cualitativo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/75">
                        {sitrep.organismos.map((org) => (
                          <tr
                            key={org.key}
                            className={`hover:bg-[#15202E] transition-colors ${
                              org.procedimientos > 0 ? 'bg-[#121C29]/60' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${org.meta.badgeClass}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${org.meta.dotClass}`}
                                  />
                                  {org.shortLabel}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {org.categoryLabel}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top whitespace-nowrap">
                              <div>{org.unidadesActivas} un.</div>
                              <div className="text-[10px] text-slate-400">
                                {org.efectivosDesplegados} eff.
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular align-top">
                              <span
                                className={`font-bold ${
                                  org.procedimientos > 0 ? 'text-emerald-300' : 'text-slate-500'
                                }`}
                              >
                                {org.procedimientos}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top">
                              {org.detenidos}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top">
                              {org.vehiculosMotos}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top whitespace-nowrap">
                              {org.armas} / {org.municiones}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top whitespace-nowrap">
                              {formatKgOrGrams(org.drogaGramos)}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-200 align-top">
                              {org.asistenciasEmergencias}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-300 align-top min-w-[240px]">
                              {org.resumenCualitativo}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* 4. Chronological List of Critical / Most Relevant Events */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  3. Novedades de Mayor Relevancia por Municipio (Cronológico ·{' '}
                  {sitrep.novedadesRelevantes.length})
                </h3>

                {sitrep.novedadesRelevantes.length === 0 ? (
                  <div className="bg-[#111822] border border-slate-800 rounded-lg p-5 text-center text-xs text-slate-400">
                    No hay novedades o incidencias registradas dentro de la ventana temporal y filtros seleccionados.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sitrep.novedadesRelevantes.map((ev, idx) => (
                      <div
                        key={ev.id}
                        className="bg-[#111822] border border-slate-800 rounded-lg p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono-tabular text-[11px] font-bold text-slate-400">
                              #{idx + 1} · {ev.horaFechaLabel}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${ev.organismoMeta.badgeClass}`}
                            >
                              {ev.organismoBadge}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                ev.severidad === 'critica'
                                  ? 'bg-red-950 text-red-200 border border-red-500/60'
                                  : ev.severidad === 'alta'
                                    ? 'bg-amber-950 text-amber-200 border border-amber-500/60'
                                    : 'bg-slate-800 text-slate-200 border border-slate-600'
                              }`}
                            >
                              {ev.severidadLabel}
                            </span>
                            <span className="text-[11px] font-semibold text-emerald-300">
                              Mun. {ev.municipio}
                            </span>
                            <span className="text-[11px] text-slate-400 truncate">
                              · {ev.sector}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white">{ev.titulo}</div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {ev.descripcion}
                          </p>
                        </div>

                        <div className="flex sm:flex-col items-start sm:items-end gap-1.5 shrink-0">
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                            {ev.tipoLabel}
                          </span>
                          {ev.impactoItems.length > 0 && (
                            <span className="text-[10px] font-mono-tabular text-amber-200 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded">
                              {ev.impactoItems.join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Export Footer */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#0E151E] border-t border-slate-800 space-y-2.5 shrink-0">
          {statusNotice && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-300">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyMessaging()}
                className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    ¡Copiado para Mensajería!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar para Mensajería Institucional
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-[#7A142B] hover:bg-[#931834] border border-rose-400/50 text-white rounded-lg shadow transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Exportar a PDF / Imprimir
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1B4332] hover:bg-[#235640] border border-emerald-500/40 text-emerald-100 rounded-md transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                WhatsApp
              </a>
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] border border-sky-500/40 text-sky-100 rounded-md transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-sky-300" />
                Telegram
              </a>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-200 rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-sky-400" />
                .TXT
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
