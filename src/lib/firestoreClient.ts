export interface FirestoreRuntimeClient {
  db: import('firebase/firestore').Firestore;
  auth: import('firebase/auth').Auth;
  pauseFirestoreNetwork: () => Promise<void>;
  resumeFirestoreNetwork: () => Promise<void>;
  buildFirestoreErrorInfo: typeof import('./firebase').buildFirestoreErrorInfo;
  fs: typeof import('firebase/firestore');
}

let clientPromise: Promise<FirestoreRuntimeClient> | null = null;

export function getFirestoreClient(): Promise<FirestoreRuntimeClient> {
  if (!clientPromise) {
    clientPromise = Promise.all([import('./firebase'), import('firebase/firestore')]).then(([fb, fs]) => ({
      db: fb.db,
      auth: fb.auth,
      pauseFirestoreNetwork: fb.pauseFirestoreNetwork,
      resumeFirestoreNetwork: fb.resumeFirestoreNetwork,
      buildFirestoreErrorInfo: fb.buildFirestoreErrorInfo,
      fs
    }));
  }
  return clientPromise;
}
