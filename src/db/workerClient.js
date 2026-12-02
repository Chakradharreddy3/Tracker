/**
 * Serialized RPC client bridging the React main thread to the SQLite/OPFS Web Worker.
 * Includes single-tab exclusive lock coordination for opfs-sahpool safety.
 */

let workerInstance = null;
let requestCounter = 0;
let queueTail = Promise.resolve();
const pendingRequests = new Map();

let tabLockRelease = null;
let tabLockPromise = null;

function makeClientError(code, message, details) {
  const err = new Error(message);
  err.code = code;
  if (details) err.details = details;
  return err;
}

/**
 * Acquire an exclusive browser tab lock when navigator.locks is available so a
 * second tab sees an explicit TAB_LOCK_CONFLICT instead of SQLITE_BUSY.
 *
 * @returns {Promise<boolean>} true if lock acquired, false if held by another tab
 */
async function acquireSingleTabLock() {
  if (tabLockRelease) return true;
  if (tabLockPromise) return tabLockPromise;

  if (typeof navigator === 'undefined' || !navigator.locks?.request) {
    return true;
  }

  tabLockPromise = new Promise((resolve) => {
    navigator.locks
      .request('expense-tracker-opfs-lock', { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(false);
          return;
        }
        return new Promise((holdResolve) => {
          tabLockRelease = () => {
            tabLockRelease = null;
            holdResolve();
          };
          resolve(true);
        });
      })
      .catch(() => resolve(true));
  });

  const acquired = await tabLockPromise;
  if (!acquired) {
    tabLockPromise = null;
  }
  return acquired;
}

function getWorker() {
  if (workerInstance) return workerInstance;

  if (typeof Worker === 'undefined') {
    throw makeClientError(
      'OPFS_UNSUPPORTED',
      'Web Workers are not supported in this browser.'
    );
  }

  workerInstance = new Worker(new URL('./sqlite.worker.js', import.meta.url), {
    type: 'module',
  });

  workerInstance.onmessage = (event) => {
    const { requestId, ok, data, error } = event.data ?? {};
    const entry = pendingRequests.get(requestId);
    if (!entry) return;
    pendingRequests.delete(requestId);

    if (ok) {
      entry.resolve(data);
    } else {
      entry.reject(
        makeClientError(
          error?.code || 'INTERNAL_DB_ERROR',
          error?.message || 'Database request failed.',
          error?.details
        )
      );
    }
  };

  workerInstance.onerror = (event) => {
    const err = makeClientError(
      'WASM_LOAD_FAILED',
      event?.message || 'SQLite worker encountered a fatal error.'
    );
    for (const [, entry] of pendingRequests) {
      entry.reject(err);
    }
    pendingRequests.clear();
  };

  return workerInstance;
}

function dispatchRaw(action, payload) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = getWorker();
    } catch (err) {
      reject(err);
      return;
    }

    requestCounter += 1;
    const requestId = `req_${requestCounter}`;
    pendingRequests.set(requestId, { resolve, reject });

    if (
      (action === 'backup:validateFile' || action === 'backup:restoreFile') &&
      payload?.buffer instanceof ArrayBuffer
    ) {
      // Clone buffer so caller retains ownership if user proceeds to restore after validate.
      const cloned = payload.buffer.slice(0);
      worker.postMessage({ requestId, action, payload: { buffer: cloned } }, [cloned]);
      return;
    }

    worker.postMessage({ requestId, action, payload });
  });
}

/**
 * Send a serialized RPC request to the SQLite worker.
 *
 * @param {string} action
 * @param {object} [payload]
 * @returns {Promise<any>}
 */
export function callDbWorker(action, payload = {}) {
  const run = async () => {
    if (action === 'db:init') {
      const hasTabLock = await acquireSingleTabLock();
      if (!hasTabLock) {
        throw makeClientError(
          'TAB_LOCK_CONFLICT',
          'Expense Tracker is already open in another browser tab. Switch to that tab to avoid storage conflicts.'
        );
      }
    }
    return dispatchRaw(action, payload);
  };

  const next = queueTail.then(run, run);
  queueTail = next.catch(() => {});
  return next;
}

/**
 * Terminate worker and release tab lock (used in cleanup/tests).
 */
export function resetWorkerClient() {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  pendingRequests.clear();
  if (tabLockRelease) {
    tabLockRelease();
    tabLockPromise = null;
  }
}
