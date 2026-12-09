import React, { useRef, useState } from 'react';
import {
  Camera,
  Film,
  ImagePlus,
  Loader2,
  MapPin,
  Play,
  Trash2,
  Video,
} from 'lucide-react';
import {
  formatBytesCompact,
  formatDurationCompact,
  MAX_MEDIA_ITEMS_PER_PATROL,
  preparePendingPatrolMedia,
  type PendingPatrolMedia,
} from '../lib/patrolMedia';
import type { PatrolMediaItem } from '../types/operations';

interface PatrolMediaUploaderProps {
  lat: number;
  lng: number;
  sector?: string;
  label: string;
  isDrone?: boolean;
  existingMedia: PatrolMediaItem[];
  loadingExisting?: boolean;
  pendingItems: PendingPatrolMedia[];
  onAddPending: (items: PendingPatrolMedia[]) => void;
  onRemovePending: (localId: string) => void;
  onUpdatePendingCaption: (localId: string, caption: string) => void;
  onDeleteExisting?: (item: PatrolMediaItem) => Promise<void>;
  disabled?: boolean;
}

export const PatrolMediaUploader: React.FC<PatrolMediaUploaderProps> = ({
  lat,
  lng,
  sector,
  label,
  isDrone = false,
  existingMedia,
  loadingExisting = false,
  pendingItems,
  onAddPending,
  onRemovePending,
  onUpdatePendingCaption,
  onDeleteExisting,
  disabled = false,
}) => {
  const photoCameraRef = useRef<HTMLInputElement | null>(null);
  const photoGalleryRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const [processing, setProcessing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalCount = existingMedia.length + pendingItems.length;
  const remainingSlots = Math.max(0, MAX_MEDIA_ITEMS_PER_PATROL - totalCount);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const files = Array.from(fileList);
    if (remainingSlots <= 0) {
      setError(`Máximo ${MAX_MEDIA_ITEMS_PER_PATROL} archivos multimedia por patrullaje.`);
      return;
    }

    const slice = files.slice(0, remainingSlots);
    const skippedCount = files.length - slice.length;
    setProcessing(true);
    const prepared: PendingPatrolMedia[] = [];
    const errors: string[] = [];

    const safeLat = Number.isFinite(lat) ? lat : 11.4045;
    const safeLng = Number.isFinite(lng) ? lng : -69.6734;

    for (const file of slice) {
      try {
        const item = await preparePendingPatrolMedia(file, {
          lat: safeLat,
          lng: safeLng,
          sector,
          label,
        });
        prepared.push(item);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `No se pudo procesar ${file.name}.`);
      }
    }

    if (prepared.length > 0) {
      onAddPending(prepared);
    }

    if (errors.length > 0) {
      setError(errors.join(' '));
    } else if (skippedCount > 0) {
      setError(
        `Se agregaron ${prepared.length} archivos. Se omitieron ${skippedCount} por el límite de ${MAX_MEDIA_ITEMS_PER_PATROL} archivos por patrullaje.`
      );
    }

    setProcessing(false);
    if (photoCameraRef.current) photoCameraRef.current.value = '';
    if (photoGalleryRef.current) photoGalleryRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleDeleteExistingClick = async (item: PatrolMediaItem) => {
    if (!onDeleteExisting || deletingId) return;
    setError(null);
    setDeletingId(item.id);
    try {
      await onDeleteExisting(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el archivo.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs text-slate-200 font-semibold flex items-center gap-1.5">
          {isDrone ? (
            <Film className="w-3.5 h-3.5 text-violet-400" />
          ) : (
            <Camera className="w-3.5 h-3.5 text-teal-400" />
          )}
          {isDrone
            ? 'Evidencia Aérea del Dron — Fotos y Videos'
            : 'Evidencia Multimedia del Sitio — Fotos y Videos'}
        </label>
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {totalCount}/{MAX_MEDIA_ITEMS_PER_PATROL} archivos · Video máx. 12 MB
        </span>
      </div>

      {/* Hidden inputs */}
      <input
        ref={photoCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFilesSelected(e.target.files)}
        className="hidden"
      />
      <input
        ref={photoGalleryRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => void handleFilesSelected(e.target.files)}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        multiple
        onChange={(e) => void handleFilesSelected(e.target.files)}
        className="hidden"
      />

      {error && (
        <p className="text-xs text-red-200 bg-red-950/60 border border-red-500/40 rounded px-2.5 py-2 leading-snug">
          {error}
        </p>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={disabled || processing || remainingSlots <= 0}
          onClick={() => photoCameraRef.current?.click()}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-emerald-100 bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 rounded-md transition-colors cursor-pointer disabled:opacity-45"
        >
          <Camera className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">Tomar Foto</span>
        </button>

        <button
          type="button"
          disabled={disabled || processing || remainingSlots <= 0}
          onClick={() => photoGalleryRef.current?.click()}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-sky-100 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-500/40 rounded-md transition-colors cursor-pointer disabled:opacity-45"
        >
          <ImagePlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate">Cargar Fotos</span>
        </button>

        <button
          type="button"
          disabled={disabled || processing || remainingSlots <= 0}
          onClick={() => videoInputRef.current?.click()}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-violet-100 bg-violet-950/75 hover:bg-violet-900/75 border border-violet-500/50 rounded-md transition-colors cursor-pointer disabled:opacity-45"
        >
          <Video className="w-3.5 h-3.5 text-violet-300 shrink-0" />
          <span className="truncate">Cargar Video</span>
        </button>
      </div>

      {processing && (
        <div className="flex items-center gap-2 text-xs text-violet-200 bg-violet-950/40 border border-violet-500/35 rounded px-3 py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400 shrink-0" />
          <span>Procesando archivos, generando vista previa y estampando coordenadas GPS...</span>
        </div>
      )}

      {loadingExisting && (
        <div className="flex items-center gap-2 text-xs text-slate-400 py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>Cargando archivos adjuntos del patrullaje...</span>
        </div>
      )}

      {/* Existing Persisted Media */}
      {existingMedia.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Archivos Guardados ({existingMedia.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {existingMedia.map((item) => (
              <div
                key={item.id}
                className="bg-[#0B1117] border border-slate-700/80 rounded-md overflow-hidden flex items-center gap-2.5 p-2"
              >
                <div className="relative w-16 h-12 rounded bg-black overflow-hidden shrink-0 border border-slate-800 flex items-center justify-center">
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.fileName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-5 h-5 text-violet-400" />
                  )}
                  {item.kind === 'video' && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        item.kind === 'video'
                          ? 'bg-violet-600/30 text-violet-200 border border-violet-500/40'
                          : 'bg-teal-600/30 text-teal-200 border border-teal-500/40'
                      }`}
                    >
                      {item.kind === 'video' ? 'VIDEO' : 'FOTO'}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      {formatBytesCompact(item.sizeBytes)}
                      {item.durationSec ? ` · ${formatDurationCompact(item.durationSec)}` : ''}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-200 truncate mt-0.5" title={item.fileName}>
                    {item.caption || item.fileName}
                  </div>
                </div>
                {onDeleteExisting && (
                  <button
                    type="button"
                    disabled={disabled || deletingId === item.id}
                    onClick={() => void handleDeleteExistingClick(item)}
                    className="p-1.5 text-slate-400 hover:text-red-400 rounded hover:bg-red-950/40 cursor-pointer disabled:opacity-50 shrink-0"
                    title="Eliminar archivo guardado"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Newly Queued Pending Media */}
      {pendingItems.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
            Listos para Subir ({pendingItems.length})
          </div>
          <div className="space-y-2">
            {pendingItems.map((item) => (
              <div
                key={item.localId}
                className="bg-[#0B1117] border border-violet-500/35 rounded-md p-2 flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <div className="relative w-full sm:w-24 h-28 sm:h-16 rounded bg-black overflow-hidden shrink-0 border border-slate-800 flex items-center justify-center">
                  {item.kind === 'video' ? (
                    item.thumbnailDataUrl ? (
                      <>
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.fileName}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                          <Play className="w-5 h-5 text-white fill-white" />
                        </span>
                      </>
                    ) : (
                      <video
                        src={item.previewUrl}
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <img
                      src={item.previewUrl}
                      alt={item.fileName}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span
                    className={`absolute top-1 left-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                      item.kind === 'video'
                        ? 'bg-violet-700/90 text-white'
                        : 'bg-emerald-700/90 text-white'
                    }`}
                  >
                    {item.kind === 'video'
                      ? `VIDEO${item.durationSec ? ` ${formatDurationCompact(item.durationSec)}` : ''}`
                      : 'FOTO'}
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-200 truncate">
                      {item.fileName}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                      {formatBytesCompact(item.sizeBytes)}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={200}
                    disabled={disabled}
                    value={item.caption}
                    onChange={(e) => onUpdatePendingCaption(item.localId, e.target.value)}
                    placeholder="Descripción opcional (ej. Vista aérea acceso norte / objetivo detectado)..."
                    className="w-full bg-[#111822] border border-slate-700 rounded px-2 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                  />
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1 font-mono-tabular truncate">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">{item.coordenadas}</span>
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onRemovePending(item.localId)}
                      className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 font-semibold cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      Quitar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
