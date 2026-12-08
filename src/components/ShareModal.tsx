import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  ImageDown,
  Info,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  Send,
  Share2,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type { Commission } from '../types/operations';
import {
  downloadCommissionImageReport,
  downloadCommissionTextReport,
  formatCommissionReportText,
} from '../lib/commissionReport';
import { printCommissionActaOfficial } from '../lib/officialPrint';

const CUSTOM_SHARE_URL_STORAGE_KEY = 'sscfalcon_public_share_url';
const LEGACY_CUSTOM_SHARE_URL_STORAGE_KEY = 'dcr231_public_share_url';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function getSavedCustomShareUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved =
      window.localStorage.getItem(CUSTOM_SHARE_URL_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_CUSTOM_SHARE_URL_STORAGE_KEY) ||
      '';
    return normalizeUrl(saved);
  } catch {
    return '';
  }
}

export function saveCustomShareUrl(url: string): string {
  const normalized = normalizeUrl(url);
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(CUSTOM_SHARE_URL_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(CUSTOM_SHARE_URL_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_CUSTOM_SHARE_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues
    }
  }
  return normalized;
}

export function isPreviewHostUrl(url: string): boolean {
  return /:\/\/ais-(dev|pre)-/i.test(url) || /localhost|127\.0\.0\.1/i.test(url);
}

/**
 * Resolves the best public/shareable URL of the app:
 * 1. Custom public URL saved by the operator/command admin (if configured).
 * 2. Current browser origin when already deployed on a standalone public domain.
 * 3. Build-time APP_URL if it points to a public non-preview domain.
 * 4. Fallback converting developer preview host (`ais-dev-`) to shared preview (`ais-pre-`).
 */
export function getShareableAppUrl(): string {
  const custom = getSavedCustomShareUrl();
  if (custom) return custom;

  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    if (origin && !isPreviewHostUrl(origin)) {
      return origin.endsWith('/') ? origin : `${origin}/`;
    }
  }

  const envAppUrl = normalizeUrl(
    (import.meta.env.VITE_APP_URL as string | undefined) || ''
  );
  if (envAppUrl && !isPreviewHostUrl(envAppUrl)) {
    return envAppUrl;
  }

  if (typeof window === 'undefined') return envAppUrl || '';

  let fallbackOrigin = window.location.origin;
  if (fallbackOrigin.includes('://ais-dev-')) {
    fallbackOrigin = fallbackOrigin.replace('://ais-dev-', '://ais-pre-');
  }
  return fallbackOrigin.endsWith('/') ? fallbackOrigin : `${fallbackOrigin}/`;
}

export function formatAppShareBody(): string {
  return 'Secretaría de Seguridad Ciudadana del Estado Falcón (SSC Falcón · Polifalcón · OSC). Abre este enlace en Chrome (Android) o Safari (iPhone) para seguimiento en tiempo real, Cuadrantes de Paz, comisiones policiales y alertas SOS:';
}

export function formatAppShareText(overrideUrl?: string): string {
  return `${formatAppShareBody()}\n${overrideUrl || getShareableAppUrl()}`;
}

export function formatCommissionShareText(
  commission: Commission,
  overrideUrl?: string
): string {
  return formatCommissionReportText(
    commission,
    overrideUrl || getShareableAppUrl(),
    {
      style: 'messaging',
      includeConsoleUrl: true,
    }
  );
}

async function copyTextReliably(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea copy fallback
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface ShareModalProps {
  title: string;
  subtitle?: string;
  shareText: string;
  shareUrl?: string;
  commission?: Commission;
  canEditShareLink?: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  title,
  subtitle,
  shareText,
  shareUrl,
  commission,
  canEditShareLink = false,
  onClose,
}) => {
  const initialUrl = shareUrl || getShareableAppUrl();
  const [activeUrl, setActiveUrl] = useState<string>(initialUrl);
  const [editingUrl, setEditingUrl] = useState(false);
  const [draftUrl, setDraftUrl] = useState<string>(initialUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [hasCustomUrl, setHasCustomUrl] = useState<boolean>(() => Boolean(getSavedCustomShareUrl()));

  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [nativeStatus, setNativeStatus] = useState<string | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const effectiveShareText = useMemo(() => {
    if (commission) {
      return formatCommissionReportText(commission, activeUrl, {
        style: 'messaging',
        includeConsoleUrl: true,
      });
    }
    if (activeUrl === initialUrl) return shareText;
    if (initialUrl && shareText.includes(initialUrl)) {
      return shareText.split(initialUrl).join(activeUrl);
    }
    return `${shareText}\n${activeUrl}`;
  }, [activeUrl, commission, initialUrl, shareText]);

  const telegramShareText = useMemo(() => {
    if (commission) {
      return formatCommissionReportText(commission, activeUrl, {
        style: 'messaging',
        includeConsoleUrl: false,
      });
    }
    return activeUrl
      ? effectiveShareText.replace(activeUrl, '').trim()
      : effectiveShareText;
  }, [activeUrl, commission, effectiveShareText]);

  const previewWarning = isPreviewHostUrl(activeUrl);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(effectiveShareText)}`;
  const telegramHref = activeUrl
    ? `https://t.me/share/url?url=${encodeURIComponent(activeUrl)}&text=${encodeURIComponent(telegramShareText)}`
    : `https://t.me/share/url?text=${encodeURIComponent(effectiveShareText)}`;

  const handleSaveCustomUrl = () => {
    const normalized = normalizeUrl(draftUrl);
    if (!normalized) {
      setUrlError('Ingresa un enlace válido que comience con https://');
      return;
    }
    saveCustomShareUrl(normalized);
    setActiveUrl(normalized);
    setDraftUrl(normalized);
    setHasCustomUrl(true);
    setEditingUrl(false);
    setUrlError(null);
    setNativeStatus('Enlace público guardado para compartir.');
  };

  const handleResetCustomUrl = () => {
    saveCustomShareUrl('');
    const nextUrl = getShareableAppUrl();
    setActiveUrl(nextUrl);
    setDraftUrl(nextUrl);
    setHasCustomUrl(false);
    setEditingUrl(false);
    setUrlError(null);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      const textAlreadyHasUrl = effectiveShareText.includes(activeUrl);
      await navigator.share(
        textAlreadyHasUrl
          ? { title, text: effectiveShareText }
          : { title, text: effectiveShareText, url: activeUrl }
      );
      setNativeStatus('Compartido correctamente.');
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setNativeStatus('Usa WhatsApp, Telegram o Copiar texto si el navegador bloqueó el panel nativo.');
      }
    }
  };

  const handleCopyText = async () => {
    await copyTextReliably(effectiveShareText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleCopyLink = async () => {
    await copyTextReliably(activeUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!commission) return;
    setDownloadError(null);
    try {
      const filename = downloadCommissionTextReport(commission, activeUrl);
      setDownloadStatus(`Reporte de texto descargado: ${filename}`);
    } catch {
      setDownloadError('No se pudo generar el archivo de texto. Intenta copiar el reporte.');
    }
  };

  const handleDownloadPng = async () => {
    if (!commission || downloadingPng) return;
    setDownloadingPng(true);
    setDownloadError(null);
    try {
      const filename = await downloadCommissionImageReport(commission, activeUrl);
      setDownloadStatus(`Tarjeta visual descargada: ${filename}`);
    } catch {
      setDownloadError('No se pudo generar la imagen PNG. Puedes descargar el formato .TXT.');
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          commission ? 'max-w-lg' : 'max-w-md'
        } max-h-[92vh] bg-[#111822] border border-slate-700 rounded-lg overflow-hidden shadow-2xl flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Share2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-white truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-slate-400 truncate">{subtitle}</p>
              )}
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

        <div className="p-5 space-y-3.5 overflow-y-auto">
          {commission && (
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#0B1117] border border-slate-800 rounded-md px-2.5 py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  <MapPin className="w-3 h-3 shrink-0" />
                  Ubicación
                </div>
                <p className="text-[11px] text-slate-200 font-medium truncate mt-0.5" title={commission.sector}>
                  {commission.sector || 'Sin sector'}
                </p>
              </div>
              <div className="bg-[#0B1117] border border-slate-800 rounded-md px-2.5 py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                  <Users className="w-3 h-3 shrink-0" />
                  Personal
                </div>
                <p className="text-[11px] text-slate-200 font-mono-tabular font-semibold mt-0.5">
                  {commission.efectivos.length} efectivos
                </p>
              </div>
              <div className="bg-[#0B1117] border border-slate-800 rounded-md px-2.5 py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  <Shield className="w-3 h-3 shrink-0" />
                  Armamento
                </div>
                <p className="text-[11px] text-slate-200 font-mono-tabular font-semibold mt-0.5">
                  {commission.armamento.length} piezas
                </p>
              </div>
            </div>
          )}

          {/* Active shareable link bar with admin-only edit option */}
          <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Link2 className="w-3.5 h-3.5 text-sky-400" />
                Enlace a compartir (Modo Usuario)
              </span>
              {canEditShareLink && (
                <div className="flex items-center gap-1.5">
                  {hasCustomUrl && !editingUrl && (
                    <button
                      type="button"
                      onClick={handleResetCustomUrl}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded cursor-pointer"
                      title="Restablecer enlace automático"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Automático
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUrl((v) => !v);
                      setDraftUrl(activeUrl);
                      setUrlError(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-sky-300 hover:text-sky-200 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-500/30 rounded cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    {editingUrl ? 'Cancelar' : 'Cambiar enlace'}
                  </button>
                </div>
              )}
            </div>

            {canEditShareLink && editingUrl ? (
              <div className="space-y-2">
                <input
                  type="url"
                  value={draftUrl}
                  onChange={(e) => {
                    setDraftUrl(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="https://tu-enlace-publicado.run.app/"
                  className="w-full px-2.5 py-2 text-xs font-mono-tabular bg-[#111822] border border-slate-700 rounded text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                {urlError && <p className="text-[11px] text-red-400">{urlError}</p>}
                <button
                  type="button"
                  onClick={handleSaveCustomUrl}
                  className="w-full py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded cursor-pointer"
                >
                  Guardar enlace público
                </button>
              </div>
            ) : (
              <p className="text-[11px] font-mono-tabular text-emerald-300 break-all select-all">
                {activeUrl}
              </p>
            )}
          </div>

          {canEditShareLink && !commission && (
            <div className="bg-emerald-950/40 border border-emerald-500/35 rounded-md p-2.5 flex items-start gap-2 text-[11px] text-emerald-100 leading-relaxed">
              <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Acceso compartido en Modo Usuario:</strong> quienes ingresen con este enlace entrarán sin privilegios para modificar la estructura de la app ni ver el panel de usuarios. Puedes cambiar el privilegio de cada usuario en <strong>Usuarios y Privilegios</strong>.
              </span>
            </div>
          )}

          {canEditShareLink && previewWarning && (
            <div className="bg-amber-950/50 border border-amber-500/40 rounded-md p-2.5 flex items-start gap-2 text-[11px] text-amber-100 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Aviso de acceso externo:</strong> este es un enlace de vista previa. Para que otros usuarios puedan abrir la app directamente en su teléfono sin ser redirigidos, publica o despliega la app primero y pega la dirección definitiva en <strong>Cambiar enlace</strong>.
              </span>
            </div>
          )}

          {/* Report Preview */}
          <div className="space-y-1">
            {commission && (
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold uppercase tracking-wider">
                  Vista previa del reporte resumido
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-500">
                  WhatsApp · Telegram
                </span>
              </div>
            )}
            <div
              className={`bg-[#0B1117] border border-slate-800 rounded-md p-3 ${
                commission ? 'max-h-52' : 'max-h-36'
              } overflow-y-auto`}
            >
              <pre className="text-[11px] text-slate-300 font-mono-tabular whitespace-pre-wrap break-words leading-relaxed">
                {effectiveShareText}
              </pre>
            </div>
          </div>

          {/* Direct Download Block for Commission Reports */}
          {commission && (
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Descargar Reporte para Adjuntar
                </span>
                <span className="text-[10px] text-slate-500">
                  PNG, TXT o PDF Oficial
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={downloadingPng}
                  onClick={() => void handleDownloadPng()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white rounded-md transition-colors cursor-pointer"
                >
                  {downloadingPng ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generando PNG...
                    </>
                  ) : (
                    <>
                      <ImageDown className="w-4 h-4" />
                      Imagen (PNG)
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-100 rounded-md transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-sky-400" />
                  Texto (.TXT)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadError(null);
                    const ok = printCommissionActaOfficial(commission);
                    if (ok) {
                      setDownloadStatus(
                        `Acta Oficial SSC Falcón preparada para imprimir / guardar PDF (${commission.codigo}).`
                      );
                    } else {
                      setDownloadError('No se pudo abrir la vista de impresión oficial.');
                    }
                  }}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-700/90 hover:bg-amber-600 text-white rounded-md transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Acta PDF Oficial
                </button>
              </div>
              {downloadStatus && (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span className="break-all">{downloadStatus}</span>
                </p>
              )}
              {downloadError && (
                <p className="text-[11px] text-red-400">{downloadError}</p>
              )}
            </div>
          )}

          {!commission && (
            <div className="bg-sky-950/40 border border-sky-500/30 rounded-md p-2.5 flex items-start gap-2 text-[11px] text-sky-200 leading-relaxed">
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>Recomendación móvil:</strong> indica a la otra persona que abra el enlace en <strong>Chrome (Android)</strong> o <strong>Safari (iPhone)</strong>, fuera del navegador interno de WhatsApp o Telegram, para iniciar sesión con Google sin bloqueos.
              </span>
            </div>
          )}

          {nativeStatus && (
            <p className="text-xs text-emerald-300">{nativeStatus}</p>
          )}

          {/* Messaging & Copy Actions */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#1B4332] hover:bg-[#235640] border border-emerald-500/40 text-emerald-100 rounded-md transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0" />
                Enviar por WhatsApp
              </a>

              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#14364F] hover:bg-[#1B496B] border border-sky-500/40 text-sky-100 rounded-md transition-colors"
              >
                <Send className="w-4 h-4 text-sky-300 shrink-0" />
                Enviar por Telegram
              </a>
            </div>

            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Compartir desde el dispositivo
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] text-slate-100 rounded-md transition-colors cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Texto copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar reporte
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243247] text-slate-100 rounded-md transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Enlace copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar enlace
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

interface ShareAppButtonProps {
  compact?: boolean;
  canEditShareLink?: boolean;
}

export const ShareAppButton: React.FC<ShareAppButtonProps> = ({
  compact = false,
  canEditShareLink = false,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? 'inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] text-xs font-semibold text-slate-200 bg-[#192332] hover:bg-[#233247] border border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full inline-flex items-center justify-center gap-2 px-3.5 min-h-[44px] text-xs font-semibold text-slate-100 bg-[#192332] hover:bg-[#233247] border border-slate-700/80 rounded-md transition-colors whitespace-nowrap cursor-pointer'
        }
        title="Compartir enlace de la aplicación"
      >
        <Share2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <span>Compartir</span>
      </button>

      {open && (
        <ShareModal
          title="Compartir Aplicación SSC Estado Falcón"
          subtitle="Acceso en Modo Usuario · Compatible con Android y iPhone"
          shareText={formatAppShareText()}
          shareUrl={getShareableAppUrl()}
          canEditShareLink={canEditShareLink}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};
