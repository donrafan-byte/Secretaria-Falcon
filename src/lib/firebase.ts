import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// CRITICAL: Pass the provisioned firestoreDatabaseId explicitly, with offline IndexedDB persistence for rural field ops
function createResilientFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function formatFirestoreUserMessage(
  rawMessage: string,
  operationType: OperationType,
  fallbackMessage?: string
): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return fallbackMessage || 'Permisos insuficientes en Firestore para completar esta operación. Verifique que su sesión esté activa y autorizada.';
  }
  if (lower.includes('unavailable') || lower.includes('network') || lower.includes('offline')) {
    return 'Error de conexión con la base de datos. Verifique su enlace de red e intente nuevamente.';
  }
  if (lower.includes('quota-exceeded') || lower.includes('resource-exhausted')) {
    return 'Se alcanzó temporalmente el límite de consultas en la nube. Reintente en unos segundos.';
  }
  if (fallbackMessage) return fallbackMessage;
  const opLabel =
    operationType === OperationType.CREATE
      ? 'crear'
      : operationType === OperationType.UPDATE
      ? 'actualizar'
      : operationType === OperationType.DELETE
      ? 'eliminar'
      : operationType === OperationType.WRITE
      ? 'guardar'
      : 'consultar';
  return `No se pudo ${opLabel} el registro en la nube (${rawMessage}).`;
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  fallbackMessage?: string
): string {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return formatFirestoreUserMessage(rawMessage, operationType, fallbackMessage);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  fallbackMessage?: string
): never {
  const userMessage = logFirestoreError(error, operationType, path, fallbackMessage);
  throw new Error(userMessage);
}

// Mandatory startup connection check
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
