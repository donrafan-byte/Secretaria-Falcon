import React, { useEffect, useState } from 'react';
import {
  Camera,
  Clock,
  Download,
  Film,
  Loader2,
  MapPin,
  Play,
  Radar,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import {
  deletePatrolMediaItem,
  formatBytesCompact,
  formatDurationCompact,
  listPatrolMedia,
  loadPatrolMediaObjectUrl,
} from '../lib/patrolMedia';
import { formatCoords } from '../lib/geo';
import {
  OPERATION_MODE_LABELS,
  PATROL_CONDITION_LABELS,
  type PatrolMediaItem,
  type PatrolPoint,
} from '../types/operations';
import { DroneIcon } from './DroneIcon';

interface PatrolMediaGalleryModalProps {
  patrol: PatrolPoint;
  canDeleteMedia?: boolean;
  onMediaDeleted?: (pointId: string, remainingCount: number, hasVideo: boolean) => void;
  onClose: () => void;
}

export const PatrolMediaGalleryModal: React.FC<PatrolMediaGalleryModalProps> = ({
  patrol,
  canDeleteMedia = false,
  onMediaDeleted,
  onClose,
}) => {
  const [items, setItems] = useState<PatrolMediaItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [loadingMediaId, setLoadingMediaId] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDrone = patrol.modalidad === 'aereo_dron';

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    setError(null);
    void listPatrolMedia(patrol.id)
      .then((list) => {
        if (!active) return;
        setItems(list);
        if (list.length > 0) {
          // Prioritize showing a video first if one exists, otherwise the first photo
          const firstVideo = list.find((m) => m.kind === 'video');
          setSelectedId((firstVideo ?? list[0]).id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar la galería multimedia.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [patrol.id]);

  const activeItem = items.find((m) => m.id === selectedId) ?? items[0] ?? null;

  useEffect(() => {
    if (!activeItem) return;
    if (resolvedUrls[activeItem.id]) return;

    let cancelled = false;
    setLoadingMediaId(activeItem.id);
    setLoadProgress(10);
    setError(null);

    void loadPatrolMediaObjectUrl(patrol.id, activeItem, (pct) => {
      if (!cancelled) setLoadProgress(pct);
    })
      .then((url) => {
        if (cancelled) return;
        setResolvedUrls((prev) => ({ ...prev, [activeItem.id]: url }));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el archivo multimedia seleccionado.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingMediaId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeItem, patrol.id, resolvedUrls]);

  const handleDelete = async (item: PatrolMediaItem) => {
    if (!canDeleteMedia || deletingId) return;
    setDeletingId(item.id);
    setError(null);
    try {
      await deletePatrolMediaItem(patrol.id, item.id);
      const remaining = items.filter((m) => m.id !== item.id);
      setItems(remaining);
      if (selectedId === item.id) {
        setSelectedId(remaining[0]?.id ?? '');
      }
      onMediaDeleted?.(
        patrol.id,
        remaining.length,
        remaining.some((m) => m.kind === 'video')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el archivo.');
    } finally {
      setDeletingId(null);
    }
  };

  const activeSrc = activeItem ? resolvedUrls[activeItem.id] : undefined;
  const fallbackLegacyPhoto = items.length === 0 && patrol.fotoDataUrl ? patrol.fotoDataUrl : null;

  return (
    <div
      className="fixed inset-0 z-[1300] bg-black/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#0D141F] border border-slate-700 rounded-xl max-w-4xl w-full shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0 bg-[#111822]">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                  isDrone
                    ? 'bg-violet-600/25 text-violet-200 border border-violet-500/50'
                    : 'bg-teal-600/25 text-teal-200 border border-teal-500/50'
                }`}
              >
                {isDrone ? <DroneIcon className="w-3 h-3" /> : <Camera className="w-3 h-3" />}
                {OPERATION_MODE_LABELS[patrol.modalidad]}
              </span>
              <span className="text-[11px] font-semibold text-slate-300">
                {PATROL_CONDITION_LABELS[patrol.condicionSector]}
              </span>
              {patrol.cuadrantePaz && (
                <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-indigo-950/70 border border-indigo-500/40 text-indigo-200">
                  {patrol.cuadrantePaz}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {patrol.titulo}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
              <span>
                {patrol.municipio} · {patrol.sector}
              </span>
              <span className="font-mono-tabular text-emerald-300">
                {formatCoords(patrol.lat, patrol.lng)}
              </span>
              <span>Operador: {patrol.patrulladoPor}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Cerrar visor multimedia"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drone Telemetry Strip */}
        {isDrone && (patrol.dronModelo || patrol.dronAltitudM || patrol.dronDuracionMin || patrol.dronRadioCoberturaM) && (
          <div className="px-4 sm:px-5 py-2 bg-violet-950/35 border-b border-violet-500/25 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-violet-100 shrink-0">
            {patrol.dronModelo && (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <DroneIcon className="w-3.5 h-3.5 text-violet-300" />
                {patrol.dronModelo}
                {patrol.dronSerial ? ` (${patrol.dronSerial})` : ''}
              </span>
            )}
            {typeof patrol.dronAltitudM === 'number' && patrol.dronAltitudM > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-violet-200">
                <Ruler className="w-3 h-3 text-violet-400" />
                Altitud: {patrol.dronAltitudM} m
              </span>
            )}
            {typeof patrol.dronDuracionMin === 'number' && patrol.dronDuracionMin > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-violet-200">
                <Clock className="w-3 h-3 text-violet-400" />
                Vuelo: {patrol.dronDuracionMin} min
              </span>
            )}
            {typeof patrol.dronRadioCoberturaM === 'number' && patrol.dronRadioCoberturaM > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-violet-200">
                <Radar className="w-3 h-3 text-violet-400" />
                Barrido: {patrol.dronRadioCoberturaM} m
              </span>
            )}
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-950/60 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          {loadingList ? (
            <div className="min-h-[260px] flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
              <span className="text-xs">Cargando evidencia multimedia del vuelo...</span>
            </div>
          ) : activeItem ? (
            <div className="space-y-3">
              <div className="relative bg-black border border-slate-800 rounded-lg overflow-hidden min-h-[260px] flex items-center justify-center">
                {loadingMediaId === activeItem.id && !activeSrc ? (
                  <div className="flex flex-col items-center justify-center gap-2.5 p-8 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
                    <div className="text-xs font-semibold text-slate-200">
                      Descargando {activeItem.kind === 'video' ? 'video del dron' : 'fotografía'}... ({loadProgress}%)
                    </div>
                    <div className="w-48 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-violet-500 transition-all duration-200"
                        style={{ width: `${Math.max(10, loadProgress)}%` }}
                      />
                    </div>
                  </div>
                ) : activeItem.kind === 'video' && activeSrc ? (
                  <video
                    key={activeItem.id}
                    src={activeSrc}
                    poster={activeItem.thumbnailDataUrl || undefined}
                    controls
                    playsInline
                    className="w-full max-h-[58vh] bg-black"
                  />
                ) : activeSrc ? (
                  <img
                    src={activeSrc}
                    alt={activeItem.caption || activeItem.fileName}
                    className="w-full max-h-[58vh] object-contain bg-black"
                  />
                ) : (
                  <div className="p-8 text-xs text-slate-400">
                    Vista previa no disponible.
                  </div>
                )}
              </div>

              {/* Active Media Meta & Download Bar */}
              <div className="bg-[#111822] border border-slate-800 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-white truncate">
                    {activeItem.caption || activeItem.fileName}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400 font-mono-tabular">
                    <span>{activeItem.kind === 'video' ? 'VIDEO' : 'FOTO'}</span>
                    <span>·</span>
                    <span>{formatBytesCompact(activeItem.sizeBytes)}</span>
                    {activeItem.durationSec ? (
                      <>
                        <span>·</span>
                        <span>{formatDurationCompact(activeItem.durationSec)}</span>
                      </>
                    ) : null}
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <MapPin className="w-3 h-3" />
                      {activeItem.coordenadas}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeSrc && (
                    <a
                      href={activeSrc}
                      download={activeItem.fileName}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-md transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descargar
                    </a>
                  )}
                  {canDeleteMedia && (
                    <button
                      type="button"
                      disabled={deletingId === activeItem.id}
                      onClick={() => void handleDelete(activeItem)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-500/40 rounded-md cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === activeItem.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Eliminar
                    </button>
                  )}
                </div>
              </div>

              {/* Thumbnail Strip when multiple items exist */}
              {items.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {items.map((item) => {
                    const selected = item.id === activeItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`relative w-24 h-16 rounded-md overflow-hidden border-2 shrink-0 bg-black cursor-pointer transition-all ${
                          selected
                            ? 'border-violet-400 ring-2 ring-violet-500/40'
                            : 'border-slate-700 opacity-75 hover:opacity-100'
                        }`}
                        title={item.caption || item.fileName}
                      >
                        {item.thumbnailDataUrl ? (
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.fileName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Film className="w-5 h-5 text-violet-400" />
                          </div>
                        )}
                        {item.kind === 'video' && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <Play className="w-4 h-4 text-white fill-white" />
                          </span>
                        )}
                        <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 text-[8px] font-bold rounded bg-black/80 text-white">
                          {item.kind === 'video'
                            ? formatDurationCompact(item.durationSec) || 'VID'
                            : 'IMG'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : fallbackLegacyPhoto ? (
            <div className="space-y-2">
              <div className="bg-black border border-slate-800 rounded-lg overflow-hidden">
                <img
                  src={fallbackLegacyPhoto}
                  alt={patrol.titulo}
                  className="w-full max-h-[60vh] object-contain"
                />
              </div>
              <div className="text-xs font-mono-tabular text-emerald-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {patrol.fotoCoordenadas || formatCoords(patrol.lat, patrol.lng)}
              </div>
            </div>
          ) : (
            <div className="min-h-[200px] flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
              <Film className="w-8 h-8 text-slate-600" />
              <span>Este registro no posee fotos ni videos adjuntos todavía.</span>
            </div>
          )}

          {/* Observations */}
          {patrol.caracteristicasVistas && (
            <div className="bg-[#111822] border border-slate-800 rounded-lg p-3 text-xs text-slate-200 leading-relaxed">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Observaciones del Patrullaje
              </div>
              {patrol.caracteristicasVistas}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
