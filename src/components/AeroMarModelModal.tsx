import React, { useEffect, useState } from 'react';
import {
  X,
  Maximize2,
  Radio,
  Plane,
  Ship,
  Compass,
  Gauge,
  Navigation,
  ShieldAlert,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  WifiOff,
  Clock,
} from 'lucide-react';
import {
  AEROMAR_CATEGORY_LABELS,
  AEROMAR_GEOFENCES,
  type AeroMarTrack,
} from '../data/aeromarData';
import {
  getCachedModelPhoto,
  loadModelPhotoCached,
  type PhotoCacheEntry,
} from '../lib/aeromarMedia';
import type { OpenSkySyncReport } from '../lib/openskyClient';
import { AeroMarTacticalSvg } from './AeroMarTacticalSvg';

interface AeroMarModelPhotoCardProps {
  track: AeroMarTrack;
  onOpenLightbox: (photo: PhotoCacheEntry | null) => void;
}

/**
 * Dynamic model photo card with in-memory cache, referrerPolicy="no-referrer",
 * and automatic tactical SVG fallback (zero inline onerror attributes).
 */
export const AeroMarModelPhotoCard: React.FC<AeroMarModelPhotoCardProps> = ({
  track,
  onOpenLightbox,
}) => {
  const [photo, setPhoto] = useState<PhotoCacheEntry | null>(() =>
    getCachedModelPhoto(track.modelKey, track.svgVariant)
  );
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    setRenderError(false);
    const immediate = getCachedModelPhoto(track.modelKey, track.svgVariant);
    if (immediate) {
      setPhoto(immediate);
    }
    const cancel = loadModelPhotoCached(
      track.modelKey,
      (entry) => {
        setPhoto(entry);
      },
      track.svgVariant
    );
    return cancel;
  }, [track.modelKey, track.svgVariant]);

  const accentColor = track.domain === 'maritimo' ? '#22d3ee' : '#f59e0b';
  const showPhoto = !renderError && photo?.status === 'loaded' && Boolean(photo.url);

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#071019] overflow-hidden">
      <div className="relative h-44 w-full bg-[#050b11] group">
        {showPhoto && photo ? (
          <img
            src={photo.url}
            alt={`${track.modelName} — ${track.callsign}`}
            referrerPolicy="no-referrer"
            onError={() => setRenderError(true)}
            className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.03]"
            onClick={() => onOpenLightbox(photo)}
          />
        ) : (
          <AeroMarTacticalSvg
            variant={track.svgVariant}
            accentColor={accentColor}
            label={`${track.modelName} · ${track.callsign}`}
          />
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#04090f]/95 via-[#04090f]/55 to-transparent p-2.5 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-100 truncate">
              {track.modelName}
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {showPhoto
                ? photo?.caption || 'Foto referencial del modelo'
                : 'Respaldo vectorial táctico SVG activo'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenLightbox(photo)}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-emerald-500/20 border border-slate-700/80 hover:border-emerald-500/50 text-[10px] font-semibold text-slate-200 hover:text-emerald-300 transition-colors"
            title="Ampliar foto referencial del modelo"
          >
            <Maximize2 className="w-3 h-3" />
            Ampliar
          </button>
        </div>

        <span
          className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
            showPhoto
              ? 'bg-emerald-950/85 text-emerald-300 border-emerald-500/40'
              : 'bg-sky-950/85 text-sky-300 border-sky-500/40'
          }`}
        >
          {showPhoto ? 'Foto Referencial' : 'SVG Táctico'}
        </span>
      </div>
    </div>
  );
};

interface AeroMarLightboxModalProps {
  track: AeroMarTrack | null;
  photo: PhotoCacheEntry | null;
  onClose: () => void;
}

export const AeroMarLightboxModal: React.FC<AeroMarLightboxModalProps> = ({
  track,
  photo,
  onClose,
}) => {
  const [lightboxImgError, setLightboxImgError] = useState(false);

  useEffect(() => {
    setLightboxImgError(false);
  }, [track?.id, photo?.url]);

  useEffect(() => {
    if (!track) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [track, onClose]);

  if (!track) return null;

  const resolvedPhoto = photo ?? getCachedModelPhoto(track.modelKey, track.svgVariant);
  const accentColor = track.domain === 'maritimo' ? '#22d3ee' : '#f59e0b';
  const showPhoto =
    !lightboxImgError && resolvedPhoto?.status === 'loaded' && Boolean(resolvedPhoto.url);
  const activeGeofences = AEROMAR_GEOFENCES.filter((g) =>
    track.geofenceIds.includes(g.id)
  );

  return (
    <div
      className="fixed inset-0 z-[1400] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha ampliada ${track.callsign}`}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-700/90 bg-[#071019] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0b1622]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                track.domain === 'maritimo'
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              {track.domain === 'maritimo' ? (
                <Ship className="w-5 h-5" />
              ) : (
                <Plane className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white truncate">
                  {track.callsign}
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {track.domain === 'maritimo' ? 'MMSI' : 'ICAO24'}: {track.identifier}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                {track.modelName} · {track.operator}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Cerrar visor ampliado"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative h-72 sm:h-80 w-full bg-[#04090f] border-b border-slate-800">
          {showPhoto && resolvedPhoto ? (
            <img
              src={resolvedPhoto.url}
              alt={`${track.modelName} (${track.callsign})`}
              referrerPolicy="no-referrer"
              onError={() => setLightboxImgError(true)}
              className="w-full h-full object-cover bg-[#04090f]"
            />
          ) : (
            <AeroMarTacticalSvg
              variant={track.svgVariant}
              accentColor={accentColor}
              label={`${track.modelName} · ${track.callsign}`}
            />
          )}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-700/80 text-[11px] text-slate-200 font-medium">
              {resolvedPhoto?.caption || track.modelName}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-700/80 text-[10px] text-slate-400">
              {showPhoto ? resolvedPhoto?.credit : 'Silueta vectorial táctica (respaldo offline)'}
            </span>
          </div>
        </div>

        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Categoría</div>
            <div className="font-semibold text-slate-100 mt-0.5">
              {AEROMAR_CATEGORY_LABELS[track.category]}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
              <Gauge className="w-3 h-3 text-cyan-400" /> Velocidad
            </div>
            <div className="font-mono font-bold text-cyan-300 mt-0.5">
              {track.speedKts} kts ({Math.round(track.speedKts * 1.852)} km/h)
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
              <Compass className="w-3 h-3 text-amber-400" /> Rumbo
            </div>
            <div className="font-mono font-bold text-amber-300 mt-0.5">
              {String(track.headingDeg).padStart(3, '0')}°
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
              <Navigation className="w-3 h-3 text-emerald-400" />
              {track.domain === 'maritimo' ? 'Calado / Eslora' : 'Altitud'}
            </div>
            <div className="font-mono font-bold text-emerald-300 mt-0.5">
              {track.domain === 'maritimo'
                ? `${track.draftM ?? '—'} m / ${track.lengthM ?? '—'} m`
                : `${track.altitudeFt.toLocaleString('es-VE')} ft`}
            </div>
          </div>

          <div className="col-span-2 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Ruta / Operación</div>
            <div className="font-medium text-slate-200 mt-0.5">{track.routeLabel}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Bandera / Matrícula</div>
            <div className="font-medium text-slate-200 mt-0.5">
              {track.flag} · {track.registration}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Capacidad / Fuente</div>
            <div className="font-medium text-slate-200 mt-0.5">
              {track.tonnageOrMtow || (track.source === 'opensky_live' ? 'OpenSky ADS-B' : 'Simulación')}
            </div>
          </div>
        </div>

        <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-slate-300">
              GPS: {track.lat.toFixed(4)}°, {track.lng.toFixed(4)}°
            </span>
            {activeGeofences.length > 0 ? (
              activeGeofences.map((gf) => (
                <span
                  key={gf.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold"
                >
                  <ShieldAlert className="w-3 h-3" />
                  {gf.shortName}
                </span>
              ))
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-400">
                Fuera de geocercas prioritarias
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

interface AeroMarOpenSkyModalProps {
  open: boolean;
  syncing: boolean;
  report: OpenSkySyncReport | null;
  lastSuccessfulSyncIso: string | null;
  onSyncNow: () => void;
  onClose: () => void;
}

export const AeroMarOpenSkyModal: React.FC<AeroMarOpenSkyModalProps> = ({
  open,
  syncing,
  report,
  lastSuccessfulSyncIso,
  onSyncNow,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formatTimestamp = (iso: string | null) => {
    if (!iso) return 'Sin sincronización exitosa todavía';
    try {
      return new Date(iso).toLocaleString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1400] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Diagnóstico y estado de conexión OpenSky Network"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#08121c] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0b1824]">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Estado de Enlace OpenSky Network (ADS-B)
              </h3>
              <p className="text-[11px] text-slate-400">
                Proxy Vercel `/api/opensky` (caché 15s · timeout 8s) + respaldo local
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Cerrar modal OpenSky"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Status badge */}
          <div
            className={`p-3.5 rounded-xl border flex items-start gap-3 ${
              report?.ok
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-950/35 border-amber-500/40 text-amber-200'
            }`}
          >
            {report?.ok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <WifiOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-bold text-sm">
                {report?.ok
                  ? report.channel === 'proxy'
                    ? report.provider === 'adsb.fi'
                      ? 'Enlace ADS-B en Vivo vía Proxy (/api/opensky · adsb.fi)'
                      : 'Enlace Activo vía Proxy Serverless (/api/opensky · OpenSky)'
                    : 'Enlace Activo vía Fallback Directo OpenSky'
                  : 'OpenSky sin respuesta — Simulación Local Activa'}
              </div>
              <p className="text-[11px] opacity-90">
                {report?.ok
                  ? `${report.aircraftCount} aeronaves ADS-B reales recibidas en tiempo real para el corredor Falcón / Venezuela / Caribe.`
                  : 'La simulación táctica local aérea y marítima se mantiene operativa para garantizar continuidad situacional.'}
              </p>
            </div>
          </div>

          {/* Exact reason if failed or warning */}
          {report?.lastErrorReason && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[11px] uppercase tracking-wider text-rose-300">
                  Motivo exacto del fallo
                </div>
                <div className="font-mono text-xs mt-0.5">{report.lastErrorReason}</div>
              </div>
            </div>
          )}

          {report?.warning && !report.lastErrorReason && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-200 text-[11px]">
              {report.warning}
            </div>
          )}

          {/* Diagnostics details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3 text-emerald-400" /> Última sincronización exitosa
              </div>
              <div className="font-mono font-semibold text-slate-100 mt-1">
                {formatTimestamp(lastSuccessfulSyncIso)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Canal de datos actual</div>
              <div className="font-semibold text-slate-100 mt-1">
                {report?.channel === 'proxy'
                  ? `Proxy /api/opensky · ${report.provider === 'adsb.fi' ? 'adsb.fi' : 'OpenSky'} ${
                      report.cached ? '(Caché 15s)' : '(En vivo)'
                    }`
                  : report?.channel === 'direct_fallback'
                    ? 'Fallback Directo OpenSky'
                    : 'Simulación Táctica Local'}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 space-y-1.5 font-mono text-[11px] text-slate-300">
            <div>
              <span className="text-slate-500">1. Proxy Vercel:</span>{' '}
              {report?.proxyAttemptDetail || 'Pendiente de primera consulta'}
            </div>
            <div>
              <span className="text-slate-500">2. Fallback directo:</span>{' '}
              {report?.directFallbackDetail || 'No requerido'}
            </div>
            <div>
              <span className="text-slate-500">3. Cobertura BBOX:</span>{' '}
              lamin=0.6 · lomin=-73.5 · lamax=12.8 · lomax=-59.5
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0b1824] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Sincronizando OpenSky...' : 'Sincronizar OpenSky ahora'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
