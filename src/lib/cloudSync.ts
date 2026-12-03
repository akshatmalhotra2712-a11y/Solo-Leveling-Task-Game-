import {
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { migrateOrLoadState, type SystemState } from './levelingEngine';
import {
  CLOUD_LIMITS,
  getStateSyncSignature,
  hasMeaningfulProgress,
  mergeHunterStatesOnSignIn,
  sanitizeHunterStateForCloud,
  type SanitizedCloudPayload,
} from './cloudSanitizer';

export {
  CLOUD_LIMITS,
  getStateSyncSignature,
  hasMeaningfulProgress,
  mergeHunterStatesOnSignIn,
  sanitizeHunterStateForCloud,
  type SanitizedCloudPayload,
};

/**
 * Loads the latest HunterState directly from the Firestore server (falling back to local cache only if offline)
 * so cross-device changes made on phone or laptop are fetched immediately without stale IndexedDB cache lag.
 */
export async function loadHunterStateFromCloud(
  uid: string
): Promise<SystemState | null> {
  const path = `hunterStates/${uid}`;
  const docRef = doc(db, 'hunterStates', uid);
  try {
    let snap;
    try {
      snap = await getDocFromServer(docRef);
    } catch {
      snap = await getDoc(docRef);
    }
    if (!snap.exists()) return null;
    return migrateOrLoadState(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createHunterStateInCloud(
  uid: string,
  state: SystemState
): Promise<void> {
  const path = `hunterStates/${uid}`;
  const sanitized = sanitizeHunterStateForCloud(state, uid);
  try {
    await setDoc(doc(db, 'hunterStates', uid), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHunterStateInCloud(
  uid: string,
  state: SystemState
): Promise<void> {
  const path = `hunterStates/${uid}`;
  const sanitized = sanitizeHunterStateForCloud(state, uid);
  // Omit immutable ownerId and createdAt on update so affectedKeys().hasOnly() passes strictly
  const { ownerId: _ignoredOwnerId, ...mutableFields } = sanitized;
  void _ignoredOwnerId;
  try {
    await updateDoc(doc(db, 'hunterStates', uid), {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeHunterStateInCloud(
  uid: string,
  onRemoteState: (state: SystemState, isFromLocalCache: boolean) => void,
  onFatalError: (err: Error) => void
): Unsubscribe {
  const path = `hunterStates/${uid}`;
  return onSnapshot(
    doc(db, 'hunterStates', uid),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const remoteState = migrateOrLoadState(snapshot.data());
      onRemoteState(remoteState, snapshot.metadata.hasPendingWrites);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (structuredErr) {
        onFatalError(
          structuredErr instanceof Error
            ? structuredErr
            : new Error(String(structuredErr))
        );
      }
    }
  );
}
