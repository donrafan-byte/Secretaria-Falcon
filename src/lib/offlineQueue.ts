import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export interface OfflineReportPayload {
  localId: string;
  titulo: string;
  tipo: string;
  severidad: string;
  sector: string;
  municipio: string;
  cuadrantePaz?: string;
  organismo: string;
  descripcion: string;
  lat: number;
  lng: number;
  detenidosCount?: number;
  vehiculosRecuperadosCount?: number;
  personasAtendidasCount?: number;
  capturedAtIso: string;
  ownerUid: string;
  userEmail?: string;
  ownerLabel: string;
}

const STORAGE_KEY = 'cola_reportes_offline';

export function getOfflineReportQueue(): OfflineReportPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReportOffline(payload: Omit<OfflineReportPayload, 'localId' | 'capturedAtIso'>): string {
  if (typeof window === 'undefined') return '';
  const localId = `off_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const item: OfflineReportPayload = {
    ...payload,
    localId,
    capturedAtIso: new Date().toISOString(),
  };
  try {
    const current = getOfflineReportQueue();
    const next = [item, ...current];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return localId;
  } catch (err) {
    console.error('Error saving offline report:', err);
    return '';
  }
}

export async function syncOfflineReportQueue(onSyncedCount?: (count: number) => void): Promise<number> {
  if (typeof window === 'undefined' || !navigator.onLine) return 0;
  const queue = getOfflineReportQueue();
  if (queue.length === 0) return 0;

  let syncedCount = 0;
  const remaining: OfflineReportPayload[] = [];

  for (const item of queue) {
    try {
      const incidentId = `inc_off_${item.localId}`;
      await setDoc(doc(db, 'incidents', incidentId), {
        ownerId: item.ownerUid,
        userId: item.ownerUid,
        userEmail: (item.userEmail || '').slice(0, 150),
        titulo: item.titulo,
        tipo: item.tipo,
        severidad: item.severidad,
        modalidad: 'terrestre',
        sector: item.sector,
        municipio: item.municipio,
        cuadrantePaz: item.cuadrantePaz || '',
        organismo: (item.organismo || 'SSC Falcón').slice(0, 80),
        descripcion: `${item.descripcion} (Reporte Offline Sincronizado — Capturado: ${new Date(item.capturedAtIso).toLocaleString('es-VE')})`,
        commissionId: '',
        lat: item.lat,
        lng: item.lng,
        detenidosCount: item.detenidosCount ?? 0,
        vehiculosRecuperadosCount: item.vehiculosRecuperadosCount ?? 0,
        personasAtendidasCount: item.personasAtendidasCount ?? 0,
        estado: 'abierta',
        reportadoPor: item.ownerLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount++;
    } catch (err) {
      console.error('Failed to sync offline report item:', item.localId, err);
      remaining.push(item);
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }

  if (syncedCount > 0 && onSyncedCount) {
    onSyncedCount(syncedCount);
  }
  return syncedCount;
}
