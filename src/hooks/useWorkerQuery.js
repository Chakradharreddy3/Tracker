import { useCallback, useEffect, useState } from 'react';
import { callDbWorker } from '../db/workerClient.js';
import { useApp } from '../context/contexts.js';

/**
 * Shared hook for executing a read-only SQLite worker RPC query whenever
 * dependencies or global dataVersion change.
 *
 * @template T
 * @param {string} action
 * @param {object} payload
 * @param {T} initialData
 * @param {{ skip?: boolean, validationError?: string }} [options]
 */
export function useWorkerQuery(action, payload, initialData, options = {}) {
  const { dataVersion } = useApp();
  const { skip = false, validationError = '' } = options;
  const payloadKey = JSON.stringify(payload ?? {});

  const [state, setState] = useState({
    data: initialData,
    loading: !skip,
    error: validationError,
  });

  const execute = useCallback(
    async (isCancelled = () => false) => {
      if (skip) {
        if (!isCancelled()) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: validationError,
          }));
        }
        return;
      }

      if (!isCancelled()) {
        setState((prev) => ({ ...prev, loading: true, error: '' }));
      }
      try {
        const parsed = JSON.parse(payloadKey);
        const res = await callDbWorker(action, parsed);
        if (!isCancelled()) {
          setState({ data: res, loading: false, error: '' });
        }
      } catch (err) {
        if (!isCancelled()) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: err?.message || 'Failed to load data.',
          }));
        }
      }
    },
    [action, payloadKey, skip, validationError]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        execute(() => cancelled);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [execute, dataVersion]);

  const reload = useCallback(() => execute(() => false), [execute]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    reload,
  };
}
