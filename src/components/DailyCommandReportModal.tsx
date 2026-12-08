import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileBarChart2,
  FileText,
  ImageDown,
  Loader2,
  MessageCircle,
  Printer,
  Send,
  X,
} from 'lucide-react';
import {
  getDestacamentoMeta,
  type Commission,
  type DestacamentoId,
  type Incident,
  type PatrolPoint,
  type VerificationLog,
} from '../types/operations';
import {
  buildDailyCommandSummary,
  downloadDailyCommandImageReport,
  downloadDailyCommandTextReport,
  formatDailyCommandReportText,
  type DailyReportWindow,
} from '../lib/dailyCommandReport';
import { printDailyCommandReportOfficial } from '../lib/officialPrint';

interface DailyCommandReportModalProps {
  commissions: Commission[];
  incidents: Incident[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  initialDestacamento: DestacamentoId | 'ALL';
  officerLabel?: string;
  onClose: () => void;
}

export const DailyCommandReportModal: React.FC<DailyCommandReportModalProps> = ({
  commissions,
  incidents,
  patrolPoints,
  verificationLogs,
  initialDestacamento,
  officerLabel,
  onClose,
}) => {
  const [windowType, setWindowType] = useState<DailyReportWindow>('24h');
  const [destacamento, setDestacamento] = useState<DestacamentoId | 'ALL'>(
    initialDestacamento
  );
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const summary = useMemo(
    () =>
      buildDailyCommandSummary({
        commissions,
        incidents,
        patrolPoints,
        verificationLogs,
        window: windowType,
        destacamento,
      }),
    [commissions, incidents, patrolPoints, verificationLogs, windowType, destacamento]
  );

  const messagingText = useMemo(
    () => formatDailyCommandReportText(summary, 'messaging'),
    [summary]
  );

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(messagingText)}`;
  const telegramHref = `https://t.me/share/url?text=${encodeURIComponent(messagingText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messagingText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = messagingText;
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

  const handleDownloadTxt = () => {
    const file = downloadDailyCommandTextReport(summary);
    setStatusMessage(`Parte Diario TXT descargado: ${file}`);
  };

  const handleDownloadPng = async () => {
    if (downloadingPng) return;
    setDownloadingPng(true);
    try {
      const file = await downloadDailyCommandImageReport(summary);
      setStatusMessage(`Parte Diario PNG descargado: ${file}`);
    } catch {
      setStatusMessage('Error al generar imagen PNG. Usa el formato TXT o Copiar.');
    } finally {
      setDownloadingPng(false);
    }
  };

  const handlePrintPdf = () => {
    const ok = printDailyCommandReportOfficial(
      summary,
      commissions,
      incidents,
      officerLabel
    );
    setStatusMessage(
      ok
        ? 'Diálogo de impresión / PDF Oficial abierto (selecciona "Guardar como PDF" si deseas archivo digital).'
        : 'No se pudo abrir la vista de impresión en este navegador.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-[#111822] border border-slate-700 rounded-lg overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileBarChart2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white truncate">
                Parte Diario Consolidado — SSC Estado Falcón
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Resumen ejecutivo de comisiones, resultados, detenidos, novedades y verificaciones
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
          {/* Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-1">
              {(
                [
                  { id: '24h', label: 'Últimas 24 h' },
                  { id: 'today', label: 'Hoy (00:00)' },
                  { id: '7d', label: '7 Días' },
                ] as const
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWindowType(w.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    windowType === w.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-1 overflow-x-auto">
              {(
                [
                  'ALL',
                  'REG-CENTRAL',
                  'REG-PARAGUANA',
                  'REG-COSTA',
                  'REG-SIERRA',
                  'REG-OCCIDENTE',
                  'VIAL-FALCON',
                ] as const
              ).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDestacamento(d)}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    destacamento === d
                      ? 'bg-[#1F2D40] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d === 'ALL' ? 'SSC Todos' : getDestacamentoMeta(d).shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Executive KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Activas / Cerradas
              </div>
              <div className="font-mono-tabular text-xl font-bold text-emerald-400 mt-1">
                {summary.totalActiveNow} / {summary.finalizedInWindow}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {summary.authorizedInWindow} autorizadas
              </div>
            </div>
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Fuerza en Campo
              </div>
              <div className="font-mono-tabular text-xl font-bold text-sky-400 mt-1">
                {summary.activePersonnelNow}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {summary.activeWeaponsNow} armas activas
              </div>
            </div>
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Novedades / Delitos
              </div>
              <div className="font-mono-tabular text-xl font-bold text-amber-300 mt-1">
                {summary.incidentsInWindow}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {summary.patrolPointsInWindow} pts. patrullaje
              </div>
            </div>
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Detenidos / SOS
              </div>
              <div className="font-mono-tabular text-xl font-bold text-red-400 mt-1">
                {summary.totalDetenidos} / {summary.activeSosNow}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {summary.verificationsInWindow} verificaciones
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3.5 max-h-60 overflow-y-auto">
            <pre className="text-[11px] font-mono-tabular text-slate-300 whitespace-pre-wrap break-words leading-relaxed">
              {messagingText}
            </pre>
          </div>

          {statusMessage && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <Check className="w-4 h-4 shrink-0" />
              <span className="break-all">{statusMessage}</span>
            </p>
          )}

          {/* Downloads & Share */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#7A142B] hover:bg-[#931834] border border-rose-400/50 text-white rounded-md transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir / PDF Oficial
              </button>
              <button
                type="button"
                disabled={downloadingPng}
                onClick={() => void handleDownloadPng()}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-md transition-colors cursor-pointer"
              >
                {downloadingPng ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <ImageDown className="w-4 h-4" />
                    Parte PNG
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-sky-400" />
                Texto (.TXT)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1B4332] hover:bg-[#235640] border border-emerald-500/40 text-emerald-100 rounded-md transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300" />
                WhatsApp
              </a>
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] border border-sky-500/40 text-sky-100 rounded-md transition-colors"
              >
                <Send className="w-4 h-4 text-sky-300" />
                Telegram
              </a>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] text-slate-100 rounded-md transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar Texto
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
