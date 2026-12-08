import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  Megaphone,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import {
  TRUJILLO_MUNICIPALITIES,
  TRUJILLO_PARROQUIAS_BY_MUNICIPIO,
  type Incident,
} from '../types/operations';
import {
  OFFICIAL_PUBLIC_ORDER_COMMANDER,
  OFFICIAL_PUBLIC_ORDER_RECIPIENT,
  buildPublicOrderTelegramUrl,
  buildPublicOrderWhatsAppUrl,
  extractPublicOrderReportFields,
  formatPublicOrderOfficialReport,
  getVenezuelaTimeGreeting,
  type PublicOrderGreeting,
  type PublicOrderReportPhase,
} from '../lib/publicOrderReport';

interface PublicOrderReportModalProps {
  incident: Incident;
  initialPhase?: PublicOrderReportPhase;
  onClose: () => void;
}

const GREETING_OPTIONS: PublicOrderGreeting[] = ['Bns días', 'Bns tardes', 'Bns noches'];

export const PublicOrderReportModal: React.FC<PublicOrderReportModalProps> = ({
  incident,
  initialPhase,
  onClose,
}) => {
  const defaultPhase: PublicOrderReportPhase =
    initialPhase ?? (incident.estado === 'cerrada' ? 'finalizo' : 'en_proceso');

  const initialFields = useMemo(() => extractPublicOrderReportFields(incident), [incident]);

  const [phase, setPhase] = useState<PublicOrderReportPhase>(defaultPhase);
  const [greeting, setGreeting] = useState<PublicOrderGreeting>(() => getVenezuelaTimeGreeting());
  const [personas, setPersonas] = useState<string>(String(initialFields.personasConcentradas || ''));
  const [sector, setSector] = useState<string>(initialFields.sector);
  const [sentidoVia, setSentidoVia] = useState<string>(initialFields.sentidoVia);
  const [municipio, setMunicipio] = useState<string>(initialFields.municipio || 'Miranda');
  const [parroquia, setParroquia] = useState<string>(initialFields.parroquia);
  const [copied, setCopied] = useState(false);

  const parroquiasForMunicipio = useMemo(
    () => TRUJILLO_PARROQUIAS_BY_MUNICIPIO[municipio] ?? [],
    [municipio]
  );

  const reportText = useMemo(
    () =>
      formatPublicOrderOfficialReport(
        {
          personasConcentradas: Math.max(0, Math.min(50000, Math.floor(Number(personas) || 0))),
          sector,
          sentidoVia,
          municipio,
          parroquia,
        },
        phase,
        { greeting }
      ),
    [personas, sector, sentidoVia, municipio, parroquia, phase, greeting]
  );

  const telegramHref = useMemo(() => buildPublicOrderTelegramUrl(reportText), [reportText]);
  const whatsappHref = useMemo(() => buildPublicOrderWhatsAppUrl(reportText), [reportText]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = reportText;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] bg-[#111822] border border-fuchsia-500/50 rounded-lg overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-fuchsia-950/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded bg-fuchsia-600/25 border border-fuchsia-400/40 shrink-0">
              <Megaphone className="w-5 h-5 text-fuchsia-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                Reporte Oficial de Orden Público — Telegram
              </h2>
              <p className="text-[11px] text-fuchsia-200/80 truncate">
                Formato preestablecido de la SSC Falcón · Envío en 1 toque
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Phase Switcher: EN PROCESO vs FINALIZO */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPhase('en_proceso')}
              className={`min-h-[42px] px-3 py-2 rounded-md border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                phase === 'en_proceso'
                  ? 'bg-fuchsia-700 border-fuchsia-400 text-white'
                  : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              INICIO (*EN PROCESO*)
            </button>
            <button
              type="button"
              onClick={() => setPhase('finalizo')}
              className={`min-h-[42px] px-3 py-2 rounded-md border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                phase === 'finalizo'
                  ? 'bg-emerald-700 border-emerald-400 text-white'
                  : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              CIERRE (*FINALIZO*)
            </button>
          </div>

          {/* Fixed Official Header / Signature Strip (Read-Only) */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-[11px] space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                Encabezado y Firma Oficiales (Fijos)
              </div>
              <div className="text-slate-200">
                <span className="text-slate-400">Para:</span>{' '}
                <strong className="text-white">{OFFICIAL_PUBLIC_ORDER_RECIPIENT}</strong>
                <span className="text-slate-500 mx-1.5">·</span>
                <span className="text-slate-400">Reporta:</span>{' '}
                <strong className="text-amber-200">{OFFICIAL_PUBLIC_ORDER_COMMANDER}</strong>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 bg-[#111822] border border-slate-800 rounded p-0.5 shrink-0">
              <Clock className="w-3 h-3 text-slate-400 ml-1.5 mr-0.5" />
              {GREETING_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setGreeting(opt)}
                  className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                    greeting === opt
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Field Verification (Event Data Only — Commander & Recipient Strictly Locked) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#0E151E] border border-slate-800/90 rounded-md p-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Personas Aproximadas
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={personas}
                onChange={(e) => setPersonas(e.target.value)}
                placeholder="Ej. 120"
                className="w-full bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Sector</label>
              <input
                type="text"
                maxLength={100}
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Ej. Sector Los Médanos / Av. Independencia"
                className="w-full bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                Sentido / Vía Afectada
              </label>
              <input
                type="text"
                maxLength={120}
                value={sentidoVia}
                onChange={(e) => setSentidoVia(e.target.value)}
                placeholder="Ej. sentido Coro - Punto Fijo (Troncal 004)"
                className="w-full bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Municipio</label>
              <select
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                {TRUJILLO_MUNICIPALITIES.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Parroquia</label>
              <input
                list="public-order-report-parroquias"
                type="text"
                maxLength={80}
                value={parroquia}
                onChange={(e) => setParroquia(e.target.value)}
                placeholder="Ej. San Antonio"
                className="w-full bg-[#0B1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
              />
              <datalist id="public-order-report-parroquias">
                {parroquiasForMunicipio.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Live Formatted Report Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-slate-400">
                Vista Previa del Mensaje Oficial
              </span>
              <span
                className={`font-mono-tabular text-[10px] font-bold px-2 py-0.5 rounded ${
                  phase === 'en_proceso'
                    ? 'bg-fuchsia-950 text-fuchsia-200 border border-fuchsia-500/50'
                    : 'bg-emerald-950 text-emerald-200 border border-emerald-500/50'
                }`}
              >
                {phase === 'en_proceso' ? '*EN PROCESO*' : '*FINALIZO*'}
              </span>
            </div>
            <div className="bg-[#0B1117] border border-slate-700/80 rounded-md p-3.5">
              <pre className="text-xs font-sans text-slate-100 whitespace-pre-wrap break-words leading-relaxed select-all">
                {reportText}
              </pre>
            </div>
          </div>

          {/* 1-Touch Action Buttons */}
          <div className="space-y-2 pt-1">
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold bg-[#1D74B8] hover:bg-[#2388D6] border border-sky-400/60 text-white rounded-md transition-colors shadow-lg"
            >
              <Send className="w-4 h-4 shrink-0" />
              Enviar por Telegram (1 Toque)
            </a>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1B4332] hover:bg-[#235640] border border-emerald-500/40 text-emerald-100 rounded-md transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0" />
                Enviar por WhatsApp
              </a>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-100 rounded-md transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    Texto Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" />
                    Copiar Reporte
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
