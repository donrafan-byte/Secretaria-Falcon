import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { formatCoords } from './geo';
import { buildGeoCoordStamp, stampAndCompressGeoPhoto } from './geoPhoto';
import type { PatrolMediaItem, PatrolMediaKind } from '../types/operations';

export const MAX_MEDIA_ITEMS_PER_PATROL = 6;
export const MAX_VIDEO_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB max per clip (~29 chunks)
const CHUNK_CHAR_SIZE = 560000; // safely below 620,000 rule max & 1MB Firestore doc limit
const MAX_POSTER_DIMENSION = 780;
const MAX_POSTER_DATA_URL_LENGTH = 190000;

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

export interface PendingPatrolMedia {
  localId: string;
  kind: PatrolMediaKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  thumbnailDataUrl: string;
  coordenadas: string;
  base64Payload: string;
  previewUrl: string;
  caption: string;
}

const mediaObjectUrlCache = new Map<string, string>();

function makeMediaId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDurationCompact(sec?: number): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function normalizeVideoMime(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_VIDEO_MIMES.has(raw)) return raw;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.webm')) return 'video/webm';
  if (lowerName.endsWith('.mov')) return 'video/quicktime';
  if (lowerName.endsWith('.ogv') || lowerName.endsWith('.ogg')) return 'video/ogg';
  return 'video/mp4';
}

function fileToBase64Payload(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx < 0) {
        reject(new Error('No se pudo codificar el archivo multimedia.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Extracts a geo-stamped aerial poster JPEG frame and duration from a selected video file.
 * Fails gracefully (returns empty thumbnail) if the browser cannot decode a specific codec.
 */
async function extractStampedVideoPoster(
  file: File,
  opts: { lat: number; lng: number; sector?: string; label: string }
): Promise<{ thumbnailDataUrl: string; durationSec?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    let settled = false;

    const finish = (result: { thumbnailDataUrl: string; durationSec?: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => {
      finish({ thumbnailDataUrl: '' });
    }, 6500);

    video.onerror = () => finish({ thumbnailDataUrl: '' });

    video.onloadedmetadata = () => {
      const dur =
        Number.isFinite(video.duration) && video.duration > 0
          ? Number(video.duration.toFixed(1))
          : undefined;
      const seekTime = dur ? Math.min(0.8, Math.max(0.05, dur * 0.12)) : 0.1;
      try {
        video.currentTime = seekTime;
      } catch {
        finish({ thumbnailDataUrl: '', durationSec: dur });
      }
    };

    video.onseeked = () => {
      const dur =
        Number.isFinite(video.duration) && video.duration > 0
          ? Number(video.duration.toFixed(1))
          : undefined;
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        const scale = Math.min(1, MAX_POSTER_DIMENSION / Math.max(vw, vh, 1));
        const targetW = Math.max(320, Math.round(vw * scale));
        const targetH = Math.max(180, Math.round(vh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish({ thumbnailDataUrl: '', durationSec: dur });
          return;
        }
        ctx.drawImage(video, 0, 0, targetW, targetH);

        // Tactical telemetry bar at bottom of video frame
        const barH = Math.max(46, Math.round(targetH * 0.15));
        ctx.fillStyle = 'rgba(7, 13, 20, 0.84)';
        ctx.fillRect(0, targetH - barH, targetW, barH);
        ctx.fillStyle = '#8B5CF6';
        ctx.fillRect(0, targetH - barH, targetW, 2);

        const timestamp = new Date().toLocaleString('es-VE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        const padX = Math.max(10, Math.round(targetW * 0.02));
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.max(10, Math.min(14, Math.round(targetW * 0.019)))}px sans-serif`;
        ctx.fillStyle = '#C4B5FD';
        const durTag = dur ? ` · ${formatDurationCompact(dur)}` : '';
        ctx.fillText(
          `SSC FALCÓN · ${opts.label.toUpperCase()} · VIDEO${durTag} · ${timestamp}`,
          padX,
          targetH - barH + barH * 0.34,
          targetW - padX * 2
        );
        ctx.font = `600 ${Math.max(9, Math.min(12, Math.round(targetW * 0.016)))}px monospace`;
        ctx.fillStyle = '#F8FAFC';
        const sectorSuffix = opts.sector?.trim() ? ` · ${opts.sector.trim().slice(0, 34)}` : '';
        ctx.fillText(
          `GEO: ${formatCoords(opts.lat, opts.lng)}${sectorSuffix}`,
          padX,
          targetH - barH + barH * 0.72,
          targetW - padX * 2
        );

        let poster = '';
        for (const q of [0.74, 0.62, 0.5, 0.4]) {
          poster = canvas.toDataURL('image/jpeg', q);
          if (poster.length <= MAX_POSTER_DATA_URL_LENGTH) break;
        }
        finish({
          thumbnailDataUrl: poster.length <= 245000 ? poster : '',
          durationSec: dur,
        });
      } catch {
        finish({ thumbnailDataUrl: '', durationSec: dur });
      }
    };

    video.src = url;
  });
}

/**
 * Validates and prepares a user-selected image or video file for upload into
 * `/patrolPoints/{pointId}/media`.
 */
export async function preparePendingPatrolMedia(
  file: File,
  opts: { lat: number; lng: number; sector?: string; label: string }
): Promise<PendingPatrolMedia> {
  const safeName = (file.name || 'evidencia').trim().slice(0, 150) || 'evidencia';
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(safeName);
  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(safeName);

  if (!isImage && !isVideo) {
    throw new Error(
      `Formato no compatible (${safeName}). Sube fotografías (JPG, PNG, WEBP) o videos (MP4, WebM, MOV).`
    );
  }

  if (isImage) {
    const stamped = await stampAndCompressGeoPhoto(file, opts);
    const commaIdx = stamped.fotoDataUrl.indexOf(',');
    const base64Payload = commaIdx >= 0 ? stamped.fotoDataUrl.slice(commaIdx + 1) : '';
    const approxBytes = Math.max(1, Math.round((base64Payload.length * 3) / 4));
    return {
      localId: makeMediaId('pimg'),
      kind: 'photo',
      fileName: safeName.replace(/\.[^.]+$/, '') + '.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: approxBytes,
      thumbnailDataUrl: stamped.fotoDataUrl,
      coordenadas: stamped.fotoCoordenadas,
      base64Payload,
      previewUrl: stamped.fotoDataUrl,
      caption: '',
    };
  }

  // Video path
  if (file.size <= 0) {
    throw new Error('El video seleccionado está vacío.');
  }
  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    throw new Error(
      `El video "${safeName}" pesa ${formatBytesCompact(file.size)} y supera el máximo de 12 MB por clip. Recorta o comprime el clip a 720p (≤ 12 MB) para subirlo.`
    );
  }

  const mimeType = normalizeVideoMime(file);
  const [{ thumbnailDataUrl, durationSec }, base64Payload] = await Promise.all([
    extractStampedVideoPoster(file, opts),
    fileToBase64Payload(file),
  ]);

  const chunkCount = Math.ceil(base64Payload.length / CHUNK_CHAR_SIZE);
  if (chunkCount > 36) {
    throw new Error(
      'El video supera el tamaño máximo de transmisión (12 MB). Recorta la duración del clip e intenta nuevamente.'
    );
  }

  return {
    localId: makeMediaId('pvid'),
    kind: 'video',
    fileName: safeName,
    mimeType,
    sizeBytes: file.size,
    durationSec,
    thumbnailDataUrl,
    coordenadas: buildGeoCoordStamp(opts.lat, opts.lng),
    base64Payload,
    previewUrl: URL.createObjectURL(file),
    caption: '',
  };
}

/**
 * Uploads one or more pending photos/videos to `/patrolPoints/{pointId}/media`
 * with chunked binary storage safely under Firestore's 1 MB document limit.
 */
export async function uploadPendingPatrolMedia(
  pointId: string,
  ownerId: string,
  items: PendingPatrolMedia[],
  onProgress?: (pct: number, statusText: string) => void
): Promise<PatrolMediaItem[]> {
  if (items.length === 0) return [];

  const totalSteps = items.reduce(
    (sum, item) => sum + 1 + Math.ceil(item.base64Payload.length / CHUNK_CHAR_SIZE),
    0
  );
  let completedSteps = 0;
  const created: PatrolMediaItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const mediaId = makeMediaId(item.kind === 'video' ? 'vid' : 'img');
    const chunks: string[] = [];
    for (let offset = 0; offset < item.base64Payload.length; offset += CHUNK_CHAR_SIZE) {
      chunks.push(item.base64Payload.slice(offset, offset + CHUNK_CHAR_SIZE));
    }
    const chunkCount = Math.max(1, chunks.length);

    onProgress?.(
      Math.round((completedSteps / totalSteps) * 100),
      `Subiendo ${item.kind === 'video' ? 'video' : 'foto'} ${i + 1} de ${items.length}: ${item.fileName}...`
    );

    const mediaDocPath = `patrolPoints/${pointId}/media/${mediaId}`;
    const mediaPayload: Record<string, unknown> = {
      ownerId,
      pointId,
      kind: item.kind,
      fileName: item.fileName.slice(0, 160),
      mimeType: item.mimeType,
      sizeBytes: Math.max(1, Math.round(item.sizeBytes)),
      coordenadas: item.coordenadas.slice(0, 140),
      chunkCount,
      createdAt: serverTimestamp(),
    };
    if (typeof item.durationSec === 'number' && Number.isFinite(item.durationSec)) {
      mediaPayload.durationSec = Number(Math.max(0, Math.min(3600, item.durationSec)).toFixed(1));
    }
    if (item.thumbnailDataUrl) {
      mediaPayload.thumbnailDataUrl = item.thumbnailDataUrl;
    }
    if (item.caption.trim()) {
      mediaPayload.caption = item.caption.trim().slice(0, 200);
    }

    try {
      await setDoc(doc(db, 'patrolPoints', pointId, 'media', mediaId), mediaPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, mediaDocPath);
    }

    completedSteps += 1;
    onProgress?.(
      Math.round((completedSteps / totalSteps) * 100),
      `Guardando segmentos de ${item.fileName}...`
    );

    // Upload chunks sequentially in small batches of 2 so mobile networks stay stable
    for (let c = 0; c < chunks.length; c++) {
      const chunkId = `chunk_${String(c).padStart(3, '0')}`;
      const chunkPath = `${mediaDocPath}/chunks/${chunkId}`;
      try {
        await setDoc(doc(db, 'patrolPoints', pointId, 'media', mediaId, 'chunks', chunkId), {
          ownerId,
          index: c,
          data: chunks[c],
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, chunkPath);
      }
      completedSteps += 1;
      onProgress?.(
        Math.round((completedSteps / totalSteps) * 100),
        `Subiendo ${item.kind === 'video' ? 'video' : 'foto'} (${c + 1}/${chunks.length})...`
      );
    }

    // Seed session cache immediately so the uploader can play it back with 0 extra reads
    const cacheKey = `${pointId}/${mediaId}`;
    if (item.kind === 'photo' && item.thumbnailDataUrl) {
      mediaObjectUrlCache.set(cacheKey, item.thumbnailDataUrl);
    } else if (item.previewUrl) {
      mediaObjectUrlCache.set(cacheKey, item.previewUrl);
    }

    created.push({
      id: mediaId,
      ownerId,
      pointId,
      kind: item.kind,
      fileName: item.fileName.slice(0, 160),
      mimeType: item.mimeType,
      sizeBytes: Math.max(1, Math.round(item.sizeBytes)),
      durationSec: item.durationSec,
      thumbnailDataUrl: item.thumbnailDataUrl || undefined,
      coordenadas: item.coordenadas.slice(0, 140),
      chunkCount,
      caption: item.caption.trim().slice(0, 200) || undefined,
    });
  }

  onProgress?.(100, 'Archivos multimedia guardados.');
  return created;
}

export async function listPatrolMedia(pointId: string): Promise<PatrolMediaItem[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'patrolPoints', pointId, 'media'),
        orderBy('createdAt', 'asc'),
        limit(20)
      )
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PatrolMediaItem, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `patrolPoints/${pointId}/media`);
  }
}

export async function loadPatrolMediaObjectUrl(
  pointId: string,
  media: PatrolMediaItem,
  onProgress?: (pct: number) => void
): Promise<string> {
  const cacheKey = `${pointId}/${media.id}`;
  const cached = mediaObjectUrlCache.get(cacheKey);
  if (cached) {
    onProgress?.(100);
    return cached;
  }

  // Fast path: single-chunk photos already carry the full stamped JPEG in thumbnailDataUrl
  if (media.kind === 'photo' && media.thumbnailDataUrl && media.chunkCount <= 1) {
    mediaObjectUrlCache.set(cacheKey, media.thumbnailDataUrl);
    onProgress?.(100);
    return media.thumbnailDataUrl;
  }

  onProgress?.(15);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'patrolPoints', pointId, 'media', media.id, 'chunks'),
        orderBy('index', 'asc'),
        limit(40)
      )
    );
    onProgress?.(75);
    const ordered = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);
    const fullBase64 = ordered.map((c) => c.data).join('');
    if (!fullBase64) {
      throw new Error('No se encontraron los datos binarios del archivo multimedia.');
    }
    const blob = base64ToBlob(fullBase64, media.mimeType);
    const objectUrl = URL.createObjectURL(blob);
    mediaObjectUrlCache.set(cacheKey, objectUrl);
    onProgress?.(100);
    return objectUrl;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `patrolPoints/${pointId}/media/${media.id}/chunks`);
  }
}

export async function deletePatrolMediaItem(pointId: string, mediaId: string): Promise<void> {
  try {
    const chunksSnap = await getDocs(
      collection(db, 'patrolPoints', pointId, 'media', mediaId, 'chunks')
    );
    if (!chunksSnap.empty) {
      const batch = writeBatch(db);
      chunksSnap.docs.forEach((cDoc) => batch.delete(cDoc.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'patrolPoints', pointId, 'media', mediaId));
    mediaObjectUrlCache.delete(`${pointId}/${mediaId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `patrolPoints/${pointId}/media/${mediaId}`);
  }
}

export async function deleteAllPatrolMediaForPoint(pointId: string): Promise<void> {
  try {
    const mediaSnap = await getDocs(collection(db, 'patrolPoints', pointId, 'media'));
    for (const mDoc of mediaSnap.docs) {
      await deletePatrolMediaItem(pointId, mDoc.id);
    }
  } catch {
    // Non-blocking cleanup if no media exists or permission prevents listing
  }
}
