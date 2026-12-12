import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createAuthClient() {
  if (typeof window === 'undefined') {
    return getAuth(firebaseApp);
  }
  try {
    return initializeAuth(firebaseApp, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    return getAuth(firebaseApp);
  }
}

export const auth = createAuthClient();

const databaseId = firebaseConfig.firestoreDatabaseId || undefined;

// Silence internal Firestore transport offline-advisory log noise;
// explicit permission/config errors are surfaced via handleFirestoreError and testConnection.
setLogLevel('silent');

function createFirestoreClient() {
  if (typeof window === 'undefined') {
    return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
  }
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 10 },
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      databaseId
    );
  } catch {
    try {
      return initializeFirestore(
        firebaseApp,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 10 },
          localCache: memoryLocalCache(),
        },
        databaseId
      );
    } catch {
      return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
    }
  }
}

export const db = createFirestoreClient();
export const googleProvider = new GoogleAuthProvider();

export async function getFirebaseStorage() {
  const { getStorage } = await import('firebase/storage');
  return getStorage(firebaseApp);
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'saifaiman561@gmail.com';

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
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
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

async function testConnection() {
  if (connectionTested) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => void testConnection(), { once: true });
    }
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionTested = true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('the client is offline')) {
      connectionTested = true;
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      connectionTested = true;
    } catch (retryError) {
      const retryMsg = retryError instanceof Error ? retryError.message : String(retryError);
      if (retryMsg.includes('the client is offline')) {
        if (!firebaseConfig.projectId || !firebaseConfig.apiKey || !firebaseConfig.firestoreDatabaseId) {
          console.error('Please check your Firebase configuration.');
        }
      } else {
        connectionTested = true;
      }
    }
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1500);
}
