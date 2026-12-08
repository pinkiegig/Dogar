import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  disableNetwork,
  enableNetwork,
  Firestore,
  FirestoreSettings
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

const databaseId =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? firebaseConfig.firestoreDatabaseId
    : undefined;

let firestoreInstance: Firestore;
try {
  const transportSettings = {
    useFetchStreams: false
  } as FirestoreSettings;

  if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
    firestoreInstance = initializeFirestore(
      app,
      {
        ...transportSettings,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      },
      databaseId
    );
  } else {
    firestoreInstance = initializeFirestore(app, transportSettings, databaseId);
  }
} catch {
  firestoreInstance = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export { app };

export async function pauseFirestoreNetwork(): Promise<void> {
  try {
    await disableNetwork(db);
  } catch {
    // Already disabled or offline
  }
}

export async function resumeFirestoreNetwork(): Promise<void> {
  await enableNetwork(db);
}

import {
  FIRESTORE_QUOTA_UPGRADE_URL,
  FIRESTORE_USAGE_CONSOLE_URL,
  OperationType,
  FirestoreErrorInfo,
  isFirestoreQuotaError,
  isFirestorePermissionError
} from './firebaseMeta';

export {
  FIRESTORE_QUOTA_UPGRADE_URL,
  FIRESTORE_USAGE_CONSOLE_URL,
  OperationType,
  isFirestoreQuotaError,
  isFirestorePermissionError
};
export type { FirestoreErrorInfo };

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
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
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

