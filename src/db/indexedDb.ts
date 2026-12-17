import type { WorkoutItem, WorkoutLog } from '../types/workout';

const DB_NAME = 'monorep-workout-db';
const DB_VERSION = 1;
const STORE_WORKOUTS = 'workouts';
const STORE_LOGS = 'logs';
const STORE_META = 'meta';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORKOUTS)) {
        const workoutStore = db.createObjectStore(STORE_WORKOUTS, { keyPath: 'id' });
        workoutStore.createIndex('sortOrder', 'sortOrder', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        const logStore = db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
        logStore.createIndex('by_date', 'date', { unique: false });
        logStore.createIndex('by_workout', 'workoutId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

function runTransaction<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => Promise<T> | IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let settled = false;

        tx.oncomplete = () => {
          db.close();
        };
        tx.onerror = () => {
          db.close();
          if (!settled) {
            settled = true;
            reject(tx.error || new Error('IndexedDB transaction failed.'));
          }
        };
        tx.onabort = () => {
          db.close();
          if (!settled) {
            settled = true;
            reject(tx.error || new Error('IndexedDB transaction aborted.'));
          }
        };

        try {
          const result = executor(tx);
          if (result instanceof Promise) {
            result
              .then((val) => {
                if (!settled) {
                  settled = true;
                  resolve(val);
                }
              })
              .catch((err) => {
                if (!settled) {
                  settled = true;
                  reject(err);
                }
              });
          } else {
            result.onsuccess = () => {
              if (!settled) {
                settled = true;
                resolve(result.result);
              }
            };
            result.onerror = () => {
              if (!settled) {
                settled = true;
                reject(result.error || new Error('IndexedDB request failed.'));
              }
            };
          }
        } catch (err) {
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      })
  );
}

export async function getAllWorkouts(): Promise<WorkoutItem[]> {
  const items = await runTransaction<WorkoutItem[]>([STORE_WORKOUTS], 'readonly', (tx) =>
    tx.objectStore(STORE_WORKOUTS).getAll()
  );
  return items.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
}

export async function saveWorkout(workout: WorkoutItem): Promise<void> {
  await runTransaction([STORE_WORKOUTS], 'readwrite', (tx) =>
    tx.objectStore(STORE_WORKOUTS).put(workout)
  );
}

export async function deleteWorkoutAndLogs(workoutId: string): Promise<void> {
  await runTransaction<void>([STORE_WORKOUTS, STORE_LOGS], 'readwrite', (tx) => {
    return new Promise((resolve, reject) => {
      const workoutStore = tx.objectStore(STORE_WORKOUTS);
      const logStore = tx.objectStore(STORE_LOGS);
      workoutStore.delete(workoutId);

      const index = logStore.index('by_workout');
      const cursorReq = index.openCursor(IDBKeyRange.only(workoutId));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
  });
}

export async function archiveWorkoutFromDate(
  workout: WorkoutItem,
  archivedDate: string,
  logIdToDelete?: string
): Promise<void> {
  await runTransaction<void>([STORE_WORKOUTS, STORE_LOGS], 'readwrite', (tx) => {
    return new Promise((resolve, reject) => {
      const workoutStore = tx.objectStore(STORE_WORKOUTS);
      const logStore = tx.objectStore(STORE_LOGS);

      const putReq = workoutStore.put({ ...workout, archivedDate });
      putReq.onerror = () => reject(putReq.error);
      putReq.onsuccess = () => {
        if (logIdToDelete) {
          const delReq = logStore.delete(logIdToDelete);
          delReq.onsuccess = () => resolve();
          delReq.onerror = () => reject(delReq.error);
        } else {
          resolve();
        }
      };
    });
  });
}

export async function getAllLogs(): Promise<WorkoutLog[]> {
  return runTransaction<WorkoutLog[]>([STORE_LOGS], 'readonly', (tx) =>
    tx.objectStore(STORE_LOGS).getAll()
  );
}

export async function upsertLog(log: WorkoutLog): Promise<void> {
  await runTransaction([STORE_LOGS], 'readwrite', (tx) =>
    tx.objectStore(STORE_LOGS).put(log)
  );
}

export async function deleteLog(logId: string): Promise<void> {
  await runTransaction([STORE_LOGS], 'readwrite', (tx) =>
    tx.objectStore(STORE_LOGS).delete(logId)
  );
}

export async function clearAllLogs(): Promise<void> {
  await runTransaction([STORE_LOGS], 'readwrite', (tx) =>
    tx.objectStore(STORE_LOGS).clear()
  );
}

export async function clearAllData(): Promise<void> {
  await runTransaction<void>([STORE_WORKOUTS, STORE_LOGS], 'readwrite', (tx) => {
    return new Promise((resolve, reject) => {
      const clearWorkoutsReq = tx.objectStore(STORE_WORKOUTS).clear();
      clearWorkoutsReq.onerror = () => reject(clearWorkoutsReq.error);
      clearWorkoutsReq.onsuccess = () => {
        const clearLogsReq = tx.objectStore(STORE_LOGS).clear();
        clearLogsReq.onerror = () => reject(clearLogsReq.error);
        clearLogsReq.onsuccess = () => resolve();
      };
    });
  });
}

export async function replaceAllData(
  workouts: WorkoutItem[],
  logs: WorkoutLog[]
): Promise<void> {
  await runTransaction<void>([STORE_WORKOUTS, STORE_LOGS], 'readwrite', (tx) => {
    return new Promise((resolve, reject) => {
      const workoutStore = tx.objectStore(STORE_WORKOUTS);
      const logStore = tx.objectStore(STORE_LOGS);

      const clearWorkoutsReq = workoutStore.clear();
      clearWorkoutsReq.onerror = () => reject(clearWorkoutsReq.error);
      clearWorkoutsReq.onsuccess = () => {
        const clearLogsReq = logStore.clear();
        clearLogsReq.onerror = () => reject(clearLogsReq.error);
        clearLogsReq.onsuccess = () => {
          for (const w of workouts) {
            workoutStore.put(w);
          }
          for (const l of logs) {
            logStore.put(l);
          }
          resolve();
        };
      };
    });
  });
}
