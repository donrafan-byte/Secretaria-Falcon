import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DownloadCloud,
  Edit3,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  MapPin,
  Megaphone,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import {
  FALCON_MUNICIPALITIES,
  OSINT_EVENT_CATEGORY_LABELS,
  OSINT_EVENT_CATEGORY_SHORT_LABELS,
  OSINT_SOURCE_CATEGORY_LABELS,
  OSINT_VERIFICATION_LABELS,
  OSINT_VERIFICATION_SHORT_LABELS,
  type OsintAlert,
  type OsintEventCategory,
  type OsintSourceCategory,
  type OsintVerificationStatus,
} from '../types/operations';
import {
  OSINT_CATEGORY_BADGE_STYLES,
  OSINT_MEDIA_PRESETS,
  OSINT_SOURCE_BADGE_STYLES,
  OSINT_VERIFICATION_STYLES,
  isSafeExternalHttpUrl,
} from '../data/osintSeedData';
import { formatOscDisplayBadge } from '../data/oscCatalog';
import { formatTraceabilityLine } from '../lib/rbac';

export interface LiveOsintFeedCard {
  id: string;
  origin: 'osint' | 'ssc_incident' | 'ssc_gedo' | 'ssc_commission' | 'ssc_drone';
  sourceChannel?: 'prensa' | 'instagram' | 'x' | 'facebook' | 'youtube' | 'tiktok' | 'telegram';
  sourceAccount?: string;
  viralCount?: number;
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  credibility: number;
  corroboration: 'VERIFICADO' | 'MULTI-FUENTE' | 'UN SOLO MEDIO';
  category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima';
  severity: 'critica' | 'alta' | 'media' | 'baja';
  isAlert: boolean;
  municipio: string;
  eje: string;
  sector: string;
  lat: number;
  lng: number;
  publishedLabel: string;
  timestampMs?: number;
}

interface OsintMonitorViewProps {
  alerts: OsintAlert[];
  liveNewsItems?: LiveOsintFeedCard[];
  liveNewsLoading?: boolean;
  liveNewsError?: string | null;
  liveNewsUpdatedAt?: string | null;
  canOperate: boolean;
  canEditAlert: (alert: OsintAlert) => boolean;
  canDeleteAlert: (alert: OsintAlert) => boolean;
  canVerifyOsint?: (alert: OsintAlert) => boolean;
  canEscalateOsint?: boolean;
  onRefreshLiveNews?: () => Promise<void> | void;
  onRegisterLiveNewsItem?: (item: LiveOsintFeedCard) => Promise<void>;
  onSyncLiveNewsBatch?: (items: LiveOsintFeedCard[]) => Promise<number>;
  onLocateLiveCoords?: (lat: number, lng: number, zoom?: number) => void;
  onOpenCreate: () => void;
  onEditAlert: (alert: OsintAlert) => void;
  onDeleteAlert: (alert: OsintAlert) => void;
  onUpdateVerification: (
    alert: OsintAlert,
    nextStatus: OsintVerificationStatus
  ) => Promise<void>;
  onEscalateToIncident: (alert: OsintAlert) => void;
  onFocusOnMap: (alert: OsintAlert) => void;
  onOpenOsintMapLayer: () => void;
}

function normalizeMatchKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 72);
}

function getAlertMillis(alert: OsintAlert): number {
  const ts = alert.createdAt as unknown as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') {
    const ms = ts.toMillis();
    if (Number.isFinite(ms)) return ms;
  }
  if (ts && typeof ts.seconds === 'number' && Number.isFinite(ts.seconds)) {
    return ts.seconds * 1000;
  }
  return Date.now();
}

function formatRelativeTimeEs(ms: number): string {
  const diffMin = Math.max(1, Math.round((Date.now() - ms) / 60000));
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Hace ${diffHrs} h`;
  const diffDays = Math.floor(diffHrs / 24);
  return `Hace ${diffDays} d`;
}

export const OsintMonitorView: React.FC<OsintMonitorViewProps> = ({
  alerts,
  liveNewsItems = [],
  liveNewsLoading = false,
  liveNewsError = null,
  liveNewsUpdatedAt = null,
  canOperate,
  canEditAlert,
  canDeleteAlert,
  canVerifyOsint,
  canEscalateOsint,
  onRefreshLiveNews,
  onRegisterLiveNewsItem,
  onSyncLiveNewsBatch,
  onLocateLiveCoords,
  onOpenCreate,
  onEditAlert,
  onDeleteAlert,
  onUpdateVerification,
  onEscalateToIncident,
  onFocusOnMap,
  onOpenOsintMapLayer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | OsintSourceCategory>('all');
  const [mediaFilter, setMediaFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | OsintEventCategory>('all');
  const [municipalityFilter, setMunicipalityFilter] = useState<string>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | OsintVerificationStatus>('all');
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);
  const [registeringLiveId, setRegisteringLiveId] = useState<string | null>(null);
  const [batchSyncing, setBatchSyncing] = useState(false);
  const [liveFeedExpanded, setLiveFeedExpanded] = useState(true);

  const registeredKeySet = useMemo(() => {
    const urls = new Set<string>();
    const titles = new Set<string>();
    for (const a of alerts) {
      if (a.urlFuente?.trim()) urls.add(a.urlFuente.trim().toLowerCase());
      if (a.titular?.trim()) titles.add(normalizeMatchKey(a.titular));
    }
    return { urls, titles };
  }, [alerts]);

  const isLiveItemRegistered = (item: LiveOsintFeedCard): boolean => {
    const urlKey = item.sourceUrl?.trim().toLowerCase();
    if (urlKey && registeredKeySet.urls.has(urlKey)) return true;
    const titleKey = normalizeMatchKey(item.headline);
    return Boolean(titleKey && registeredKeySet.titles.has(titleKey));
  };

  const liveOsintOnly = useMemo(
    () => liveNewsItems.filter((item) => item.origin === 'osint'),
    [liveNewsItems]
  );

  const unregisteredLiveItems = useMemo(
    () => liveOsintOnly.filter((item) => !isLiveItemRegistered(item)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveOsintOnly, registeredKeySet]
  );

  const handleSingleLiveImport = async (item: LiveOsintFeedCard) => {
    if (!onRegisterLiveNewsItem || registeringLiveId || batchSyncing) return;
    try {
      setRegisteringLiveId(item.id);
      await onRegisterLiveNewsItem(item);
    } finally {
      setRegisteringLiveId(null);
    }
  };

  const handleBatchSyncLiveNews = async () => {
    if (!onSyncLiveNewsBatch || batchSyncing || unregisteredLiveItems.length === 0) return;
    try {
      setBatchSyncing(true);
      await onSyncLiveNewsBatch(unregisteredLiveItems.slice(0, 10));
    } finally {
      setBatchSyncing(false);
    }
  };

  // Media Temperature KPIs (24h & overall intelligence ratios)
  const kpis = useMemo(() => {
    const now = Date.now();
    const cutoff24h = now - 24 * 60 * 60 * 1000;
    const alerts24h = alerts.filter((a) => getAlertMillis(a) >= cutoff24h);
    const totalMenciones24h = alerts24h.reduce((sum, a) => sum + (a.mencionesEstimadas || 1), 0);
    const totalMencionesAll = alerts.reduce((sum, a) => sum + (a.mencionesEstimadas || 1), 0);

    // Top trending topics by weighted mentions + count
    const catStats = new Map<
      OsintEventCategory,
      { category: OsintEventCategory; count: number; mentions: number }
    >();
    for (const a of alerts) {
      const curr = catStats.get(a.categoria) ?? {
        category: a.categoria,
        count: 0,
        mentions: 0,
      };
      curr.count += 1;
      curr.mentions += a.mencionesEstimadas || 1;
      catStats.set(a.categoria, curr);
    }
    const topCategories = Array.from(catStats.values()).sort(
      (a, b) => b.count - a.count || b.mentions - a.mentions
    );

    // Verification breakdown
    const total = alerts.length;
    const confirmadas = alerts.filter((a) => a.verificacion === 'confirmado_osc').length;
    const falsos = alerts.filter((a) => a.verificacion === 'falso_descartado').length;
    const sinVerificar = alerts.filter((a) => a.verificacion === 'sin_verificar').length;
    const pctConfirmadas = total > 0 ? Math.round((confirmadas / total) * 100) : 0;
    const pctFalsos = total > 0 ? Math.round((falsos / total) * 100) : 0;

    // Top municipality by media volume
    const munStats = new Map<string, { municipio: string; count: number; mentions: number }>();
    for (const a of alerts) {
      const key = (a.municipio || 'Sin municipio').trim();
      const curr = munStats.get(key) ?? { municipio: key, count: 0, mentions: 0 };
      curr.count += 1;
      curr.mentions += a.mencionesEstimadas || 1;
      munStats.set(key, curr);
    }
    const topMunicipalities = Array.from(munStats.values()).sort(
      (a, b) => b.count - a.count || b.mentions - a.mentions
    );

    return {
      alerts24hCount: alerts24h.length,
      totalAlerts: total,
      totalMenciones24h,
      totalMencionesAll,
      topCategory: topCategories[0] ?? null,
      runnerUpCategory: topCategories[1] ?? null,
      confirmadas,
      falsos,
      sinVerificar,
      pctConfirmadas,
      pctFalsos,
      topMunicipality: topMunicipalities[0] ?? null,
      runnerUpMunicipality: topMunicipalities[1] ?? null,
      municipalityCounts: munStats,
    };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...alerts]
      .filter((a) => {
        if (sourceFilter !== 'all' && a.fuenteCategoria !== sourceFilter) return false;
        if (mediaFilter !== 'all' && a.medioFuente.toLowerCase() !== mediaFilter.toLowerCase()) {
          return false;
        }
        if (categoryFilter !== 'all' && a.categoria !== categoryFilter) return false;
        if (
          municipalityFilter !== 'all' &&
          a.municipio.toLowerCase() !== municipalityFilter.toLowerCase()
        ) {
          return false;
        }
        if (verificationFilter !== 'all' && a.verificacion !== verificationFilter) return false;
        if (q) {
          const hay = [
            a.codigo,
            a.titular,
            a.resumen,
            a.medioFuente,
            a.autorCuenta,
            a.municipio,
            a.sector,
            a.oscAsignado,
            a.notaVerificacion,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getAlertMillis(b) - getAlertMillis(a));
  }, [
    alerts,
    searchQuery,
    sourceFilter,
    mediaFilter,
    categoryFilter,
    municipalityFilter,
    verificationFilter,
  ]);

  const handleQuickVerify = async (alert: OsintAlert, status: OsintVerificationStatus) => {
    const allowVerify = canVerifyOsint ? canVerifyOsint(alert) : canOperate;
    if (!allowVerify || busyAlertId) return;
    try {
      setBusyAlertId(alert.id);
      await onUpdateVerification(alert, status);
    } finally {
      setBusyAlertId(null);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSourceFilter('all');
    setMediaFilter('all');
    setCategoryFilter('all');
    setMunicipalityFilter('all');
    setVerificationFilter('all');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    sourceFilter !== 'all' ||
    mediaFilter !== 'all' ||
    categoryFilter !== 'all' ||
    municipalityFilter !== 'all' ||
    verificationFilter !== 'all';

  return (
    <div className="h-full overflow-y-auto bg-[#0A0F16] p-3 sm:p-4 lg:p-5 space-y-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#101C2B] via-[#121926] to-[#1A152C] border border-cyan-500/35 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center shrink-0">
            <Radio className="w-6 h-6 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Monitoreo OSINT / Medios Regionales y Redes Sociales
              </h1>
              <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/45 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                Inteligencia de Fuentes Abiertas
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Detección temprana de prensa regional (Nuevo Día, La Mañana, NotiFalcón, Cactus24), redes sociales y reportes vecinales para contraste con los OSC (Polifalcón, GNB, PNB, CONAS, CICPC, PC, Bomberos, ZODI/ADI).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onRefreshLiveNews && (
            <button
              type="button"
              onClick={() => void onRefreshLiveNews()}
              disabled={liveNewsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1824] hover:bg-[#152436] border border-cyan-500/45 text-xs font-bold text-cyan-200 transition-colors cursor-pointer disabled:opacity-60"
              title="Actualizar noticias OSINT en tiempo real del Estado Falcón"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${liveNewsLoading ? 'animate-spin' : ''}`} />
              <span>{liveNewsLoading ? 'Actualizando...' : 'Actualizar Noticias'}</span>
            </button>
          )}
          {canOperate && onSyncLiveNewsBatch && unregisteredLiveItems.length > 0 && (
            <button
              type="button"
              onClick={() => void handleBatchSyncLiveNews()}
              disabled={batchSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800/70 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 transition-colors cursor-pointer"
              title="Importar automáticamente las últimas noticias reales de Falcón a Alertas OSINT Registradas (sin duplicar)"
            >
              {batchSyncing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadCloud className="w-4 h-4" />
              )}
              <span>
                {batchSyncing
                  ? 'Sincronizando...'
                  : `Sincronizar Noticias (${Math.min(10, unregisteredLiveItems.length)})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenOsintMapLayer}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-purple-950/70 hover:bg-purple-900/80 border border-purple-500/50 text-xs font-bold text-purple-100 transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-purple-300" />
            Ver Capa OSINT en Mapa
          </button>
          {canOperate && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white shadow-lg shadow-cyan-950/50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar Manual
            </button>
          )}
        </div>
      </div>

      {/* Live Captured Falcón OSINT Stream (Synced with /api/falcon-monitor/feed) */}
      <section className="bg-[#0E1622] border border-cyan-500/35 rounded-xl overflow-hidden shadow-lg">
        <div className="px-4 py-2.5 bg-[#101B2A] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setLiveFeedExpanded((v) => !v)}
            className="inline-flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
              Noticias OSINT Captadas en Vivo — Estado Falcón
            </span>
            <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-500/40 text-[10px] font-mono font-bold text-cyan-200">
              {liveOsintOnly.length} noticias
            </span>
            {unregisteredLiveItems.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-[10px] font-mono font-bold text-emerald-300">
                {unregisteredLiveItems.length} nuevas por registrar
              </span>
            )}
            {liveFeedExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
            {liveNewsUpdatedAt && (
              <span>
                Actualizado:{' '}
                {new Date(liveNewsUpdatedAt).toLocaleTimeString('es-VE', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            {onRefreshLiveNews && (
              <button
                type="button"
                onClick={() => void onRefreshLiveNews()}
                disabled={liveNewsLoading}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-cyan-300 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${liveNewsLoading ? 'animate-spin' : ''}`} />
                Refrescar
              </button>
            )}
          </div>
        </div>

        {liveFeedExpanded && (
          <div className="p-3 sm:p-4 space-y-3">
            {liveNewsError && (
              <div className="rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>{liveNewsError}</span>
                {onRefreshLiveNews && (
                  <button
                    type="button"
                    onClick={() => void onRefreshLiveNews()}
                    className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 font-bold cursor-pointer shrink-0"
                  >
                    Reintentar
                  </button>
                )}
              </div>
            )}

            {liveNewsLoading && liveOsintOnly.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
                <p className="text-xs font-mono">
                  Consultando prensa regional y redes sociales del Estado Falcón en tiempo real...
                </p>
              </div>
            ) : liveOsintOnly.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  No se han cargado noticias en vivo aún. Pulsa Actualizar Noticias para consultar NotiFalcón, Cactus24, Nuevo Día, La Mañana y redes de Falcón.
                </p>
                {onRefreshLiveNews && (
                  <button
                    type="button"
                    onClick={() => void onRefreshLiveNews()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Cargar Noticias de Falcón Ahora
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {liveOsintOnly.slice(0, 16).map((item) => {
                  const alreadySaved = isLiveItemRegistered(item);
                  const isBusyItem = registeringLiveId === item.id;
                  const hasSafeLink = isSafeExternalHttpUrl(item.sourceUrl || '');
                  return (
                    <article
                      key={item.id}
                      className={`rounded-lg border p-3 flex flex-col justify-between gap-2 transition-colors ${
                        alreadySaved
                          ? 'bg-emerald-950/20 border-emerald-700/40'
                          : 'bg-[#111926] border-slate-800 hover:border-cyan-500/50'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 font-bold uppercase">
                              {item.sourceName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/35 text-emerald-300 font-bold">
                              CRED {item.credibility}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                              {item.municipio}
                            </span>
                          </div>
                          <span className="text-slate-400">{item.publishedLabel}</span>
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2">
                          {item.headline}
                        </h3>
                        {item.summary && (
                          <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                            {item.summary}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                        <div className="flex items-center gap-1.5">
                          {onLocateLiveCoords && (
                            <button
                              type="button"
                              onClick={() => onLocateLiveCoords(item.lat, item.lng, 13)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                            >
                              <MapPin className="w-3 h-3 text-sky-400" />
                              Ubicar
                            </button>
                          )}
                          {hasSafeLink && item.sourceUrl && (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-cyan-300 hover:text-cyan-200"
                            >
                              <span>Fuente</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        {alreadySaved ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-bold text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Registrada
                          </span>
                        ) : canOperate && onRegisterLiveNewsItem ? (
                          <button
                            type="button"
                            onClick={() => void handleSingleLiveImport(item)}
                            disabled={isBusyItem || batchSyncing}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-[11px] font-bold text-white cursor-pointer"
                          >
                            {isBusyItem ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Plus className="w-3 h-3" />
                            )}
                            Registrar Alerta
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4 Media Temperature KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* KPI 1: Total 24h */}
        <div className="bg-[#111824] border border-cyan-500/30 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Alertas / Menciones (24h)
            </span>
            <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-black text-white tabular-nums">
              {kpis.alerts24hCount}
            </span>
            <span className="text-xs font-semibold text-cyan-200/90 tabular-nums">
              {kpis.totalMenciones24h.toLocaleString('es-VE')} menciones
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Total acumulado en monitoreo: <span className="text-slate-200 font-semibold">{kpis.totalAlerts}</span> alertas ({kpis.totalMencionesAll.toLocaleString('es-VE')} réplicas).
          </p>
        </div>

        {/* KPI 2: Trending Topic */}
        <div className="bg-[#111824] border border-purple-500/30 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
              Tema de Mayor Sensibilidad
            </span>
            <TrendingUp className="w-4 h-4 text-purple-400 shrink-0" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-extrabold text-white leading-snug">
              {kpis.topCategory
                ? OSINT_EVENT_CATEGORY_SHORT_LABELS[kpis.topCategory.category]
                : 'Sin tendencias activas'}
            </p>
            {kpis.topCategory && (
              <p className="text-[11px] text-purple-200/90 mt-0.5 tabular-nums">
                {kpis.topCategory.count} reportes · {kpis.topCategory.mentions.toLocaleString('es-VE')} menciones
              </p>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 truncate">
            {kpis.runnerUpCategory
              ? `2° foco: ${OSINT_EVENT_CATEGORY_SHORT_LABELS[kpis.runnerUpCategory.category]} (${kpis.runnerUpCategory.count})`
              : 'Monitoreo continuo en ejes territoriales'}
          </p>
        </div>

        {/* KPI 3: Verified vs Fake News */}
        <div className="bg-[#111824] border border-emerald-500/30 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Confirmadas vs. Rumores
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-lg font-black text-emerald-300 tabular-nums">
              {kpis.pctConfirmadas}% <span className="text-[11px] font-semibold text-emerald-200/80">OSC</span>
            </span>
            <span className="text-lg font-black text-rose-300 tabular-nums">
              {kpis.pctFalsos}% <span className="text-[11px] font-semibold text-rose-200/80">Falso</span>
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex mt-1.5">
            <div
              className="bg-emerald-500 h-full transition-all"
              style={{ width: `${kpis.pctConfirmadas}%` }}
            />
            <div
              className="bg-amber-400 h-full transition-all"
              style={{
                width: `${Math.max(0, 100 - kpis.pctConfirmadas - kpis.pctFalsos)}%`,
              }}
            />
            <div
              className="bg-rose-500 h-full transition-all"
              style={{ width: `${kpis.pctFalsos}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
            {kpis.confirmadas} confirmadas · {kpis.sinVerificar} por verificar · {kpis.falsos} descartadas
          </p>
        </div>

        {/* KPI 4: Top Municipality */}
        <div className="bg-[#111824] border border-amber-500/30 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Municipio con Mayor Volumen
            </span>
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-base font-extrabold text-white truncate">
                {kpis.topMunicipality ? kpis.topMunicipality.municipio : 'Estado Falcón'}
              </p>
              {kpis.topMunicipality && (
                <p className="text-[11px] text-amber-200/90 tabular-nums">
                  {kpis.topMunicipality.count} alertas · {kpis.topMunicipality.mentions.toLocaleString('es-VE')} menciones
                </p>
              )}
            </div>
            {kpis.topMunicipality && (
              <button
                type="button"
                onClick={() => setMunicipalityFilter(kpis.topMunicipality!.municipio)}
                className="px-2 py-1 rounded bg-amber-950/70 hover:bg-amber-900/70 border border-amber-500/45 text-[10px] font-bold text-amber-200 cursor-pointer shrink-0"
              >
                Filtrar
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 truncate">
            {kpis.runnerUpMunicipality
              ? `2° volumen: ${kpis.runnerUpMunicipality.municipio} (${kpis.runnerUpMunicipality.count} alertas)`
              : 'Cobertura estatal de 25 municipios'}
          </p>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-[#111824] border border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar titular, medio, cuenta, sector..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Source Category */}
          <div className="md:col-span-2">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | OsintSourceCategory)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Todas las Fuentes</option>
              {(Object.keys(OSINT_SOURCE_CATEGORY_LABELS) as OsintSourceCategory[]).map((key) => (
                <option key={key} value={key}>
                  {OSINT_SOURCE_CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {/* Event Category */}
          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | OsintEventCategory)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Todas las Categorías</option>
              {(Object.keys(OSINT_EVENT_CATEGORY_SHORT_LABELS) as OsintEventCategory[]).map((key) => (
                <option key={key} value={key}>
                  {OSINT_EVENT_CATEGORY_SHORT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {/* Municipality */}
          <div className="md:col-span-2">
            <select
              value={municipalityFilter}
              onChange={(e) => setMunicipalityFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Todos los Municipios</option>
              {FALCON_MUNICIPALITIES.map((mun) => {
                const count = kpis.municipalityCounts.get(mun)?.count ?? 0;
                return (
                  <option key={mun} value={mun}>
                    {mun} {count > 0 ? `(${count})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Verification Status */}
          <div className="md:col-span-2">
            <select
              value={verificationFilter}
              onChange={(e) =>
                setVerificationFilter(e.target.value as 'all' | OsintVerificationStatus)
              }
              className="w-full px-2.5 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Toda Verificación</option>
              {(Object.keys(OSINT_VERIFICATION_LABELS) as OsintVerificationStatus[]).map((key) => (
                <option key={key} value={key}>
                  {OSINT_VERIFICATION_SHORT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Regional Media & Status Quick Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-0.5">
              Medios:
            </span>
            <button
              type="button"
              onClick={() => setMediaFilter('all')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                mediaFilter === 'all'
                  ? 'bg-cyan-600/90 border-cyan-300 text-white'
                  : 'bg-[#0B1117] border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos
            </button>
            {OSINT_MEDIA_PRESETS.slice(0, 8).map((preset) => {
              const active = mediaFilter.toLowerCase() === preset.label.toLowerCase();
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setMediaFilter(active ? 'all' : preset.label)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-600/90 border-cyan-300 text-white'
                      : 'bg-[#0B1117] border-slate-700 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="tabular-nums">
              Mostrando <strong className="text-white">{filteredAlerts.length}</strong> de{' '}
              {alerts.length} alertas
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-cyan-300 hover:text-cyan-200 font-semibold underline cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-time OSINT Feed */}
      {filteredAlerts.length === 0 ? (
        <div className="bg-[#111824] border border-slate-800 rounded-xl p-8 text-center space-y-3">
          <Radio className="w-8 h-8 text-cyan-500/60 mx-auto" />
          <p className="text-sm font-bold text-slate-200">
            {alerts.length === 0
              ? 'Aún no hay alertas OSINT guardadas en la base de Sala Situacional.'
              : 'No hay alertas OSINT que coincidan con los filtros seleccionados.'}
          </p>
          <p className="text-xs text-slate-400 max-w-xl mx-auto">
            {alerts.length === 0
              ? 'Pulsa "Sincronizar Noticias" para importar automáticamente las últimas noticias reales del Estado Falcón desde NotiFalcón, Cactus24, Nuevo Día y redes sociales, o registra una alerta individual desde el panel superior.'
              : 'Ajusta los filtros o registra una nueva alerta desde prensa regional o redes sociales.'}
          </p>
          {alerts.length === 0 && canOperate && onSyncLiveNewsBatch && unregisteredLiveItems.length > 0 && (
            <button
              type="button"
              onClick={() => void handleBatchSyncLiveNews()}
              disabled={batchSyncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              {batchSyncing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadCloud className="w-4 h-4" />
              )}
              <span>
                {batchSyncing
                  ? 'Importando noticias reales...'
                  : `Importar ${Math.min(10, unregisteredLiveItems.length)} Noticias en Vivo de Falcón`}
              </span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {filteredAlerts.map((alert) => {
            const verifyStyle = OSINT_VERIFICATION_STYLES[alert.verificacion];
            const catStyle = OSINT_CATEGORY_BADGE_STYLES[alert.categoria];
            const srcStyle = OSINT_SOURCE_BADGE_STYLES[alert.fuenteCategoria];
            const hasSafeUrl = isSafeExternalHttpUrl(alert.urlFuente);
            const isBusy = busyAlertId === alert.id;
            const SourceIcon =
              alert.fuenteCategoria === 'prensa_regional'
                ? Newspaper
                : alert.fuenteCategoria === 'redes_sociales'
                  ? Megaphone
                  : Users;

            return (
              <article
                key={alert.id}
                className={`bg-[#111824] border ${verifyStyle.border} rounded-xl p-4 flex flex-col justify-between gap-3 shadow-md hover:border-cyan-400/55 transition-colors`}
              >
                <div className="space-y-2.5">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono font-bold text-cyan-300">
                        {alert.codigo}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${srcStyle}`}
                      >
                        <SourceIcon className="w-3 h-3" />
                        {alert.medioFuente}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${catStyle}`}
                      >
                        {OSINT_EVENT_CATEGORY_SHORT_LABELS[alert.categoria]}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-bold ${verifyStyle.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${verifyStyle.dot}`} />
                      {OSINT_VERIFICATION_SHORT_LABELS[alert.verificacion]}
                    </span>
                  </div>

                  {/* Headline & Summary */}
                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {alert.titular}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {alert.resumen}
                    </p>
                  </div>

                  {/* Metadata Strip */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 text-slate-200 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      {alert.municipio} · {alert.sector}
                    </span>
                    {alert.autorCuenta && (
                      <span className="text-cyan-300/90 font-mono text-[10px]">
                        {alert.autorCuenta}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTimeEs(getAlertMillis(alert))}
                    </span>
                    <span className="inline-flex items-center gap-1 text-purple-300 font-semibold tabular-nums">
                      <TrendingUp className="w-3 h-3" />
                      {alert.mencionesEstimadas.toLocaleString('es-VE')} menciones
                    </span>
                  </div>

                  {/* Assigned OSC & Verification Note */}
                  <div className="p-2.5 rounded-lg bg-[#0B1117] border border-slate-800 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400">
                        OSC Asignado:{' '}
                        <strong className="text-emerald-300">
                          {alert.oscAsignado
                            ? formatOscDisplayBadge(alert.oscAsignado)
                            : 'Sin asignar'}
                        </strong>
                      </span>
                      {alert.escalatedIncidentId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-[10px] font-bold text-emerald-200">
                          <ShieldCheck className="w-3 h-3" />
                          Escalada a Incidencia Oficial
                        </span>
                      )}
                    </div>
                    {alert.notaVerificacion && (
                      <p className="text-[11px] text-slate-300 leading-snug">
                        <span className="text-slate-500 font-semibold">Contraste OSC:</span>{' '}
                        {alert.notaVerificacion}
                      </p>
                    )}
                    <div className="text-[10px] text-slate-400 pt-0.5">
                      {formatTraceabilityLine({
                        ...alert,
                        organismoOrigen: alert.organismoOrigen || alert.oscAsignado,
                      })}
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="pt-2.5 border-t border-slate-800/90 flex flex-col gap-2">
                  {/* Quick Verification Status Controls */}
                  {(canVerifyOsint ? canVerifyOsint(alert) : canOperate) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
                        Verificación:
                      </span>
                      <button
                        type="button"
                        disabled={isBusy || alert.verificacion === 'sin_verificar'}
                        onClick={() => void handleQuickVerify(alert, 'sin_verificar')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:cursor-default ${
                          alert.verificacion === 'sin_verificar'
                            ? 'bg-amber-600/90 border-amber-300 text-white'
                            : 'bg-[#0B1117] border-slate-700 text-amber-300 hover:border-amber-400/60'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Sin Verificar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || alert.verificacion === 'confirmado_osc'}
                        onClick={() => void handleQuickVerify(alert, 'confirmado_osc')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:cursor-default ${
                          alert.verificacion === 'confirmado_osc'
                            ? 'bg-emerald-600/90 border-emerald-300 text-white'
                            : 'bg-[#0B1117] border-slate-700 text-emerald-300 hover:border-emerald-400/60'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Confirmar OSC
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || alert.verificacion === 'falso_descartado'}
                        onClick={() => void handleQuickVerify(alert, 'falso_descartado')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:cursor-default ${
                          alert.verificacion === 'falso_descartado'
                            ? 'bg-rose-600/90 border-rose-300 text-white'
                            : 'bg-[#0B1117] border-slate-700 text-rose-300 hover:border-rose-400/60'
                        }`}
                      >
                        <XCircle className="w-3 h-3" />
                        Falso / Rumor
                      </button>
                    </div>
                  )}

                  {/* Map / External URL / Escalate / Edit Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFocusOnMap(alert)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-cyan-200 transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                        Ubicar en Mapa
                      </button>

                      {hasSafeUrl && (
                        <a
                          href={alert.urlFuente.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          Fuente Original
                        </a>
                      )}

                      {canEditAlert(alert) && (
                        <button
                          type="button"
                          onClick={() => onEditAlert(alert)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="Editar alerta OSINT"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canDeleteAlert(alert) && (
                        <button
                          type="button"
                          onClick={() => onDeleteAlert(alert)}
                          className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 hover:text-rose-100 transition-colors cursor-pointer"
                          title="Eliminar alerta OSINT"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {(canEscalateOsint ?? canOperate) &&
                      alert.verificacion !== 'falso_descartado' && (
                      <button
                        type="button"
                        onClick={() => onEscalateToIncident(alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-[11px] font-bold text-white shadow transition-all cursor-pointer"
                      >
                        {alert.escalatedIncidentId ? (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            Despachar Otra Unidad OSC
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Escalar a Incidencia Oficial / Despachar OSC
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
