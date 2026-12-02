import { useCallback, useEffect, useMemo, useState } from 'react';
import { callDbWorker } from '../db/workerClient.js';
import { formatPaiseToInr } from '../domain/currency.js';
import { AppContext } from './contexts.js';

let toastSeq = 0;

export function AppProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [initError, setInitError] = useState(null);
  const [settings, setSettings] = useState({ theme: 'system', lastBackupAt: '' });
  const [dataVersion, setDataVersion] = useState(0);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast) => {
    toastSeq += 1;
    const id = `toast_${toastSeq}`;
    const item = {
      id,
      title: toast.title || '',
      message: toast.message || '',
      variant: toast.variant || 'info',
    };
    setToasts((prev) => [...prev, item]);
    const timeoutMs = toast.durationMs ?? 6000;
    if (timeoutMs > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, timeoutMs);
    }
  }, []);

  const notifyBudgetAlerts = useCallback(
    (alerts) => {
      if (!Array.isArray(alerts) || alerts.length === 0) return;
      for (const alert of alerts) {
        const isExceeded = alert.thresholdPercent >= 100;
        pushToast({
          variant: isExceeded ? 'danger' : 'warning',
          title: `${alert.categoryName}: ${alert.thresholdPercent}% Budget ${
            isExceeded ? 'Reached/Exceeded' : 'Alert'
          }`,
          message: `Spent ${formatPaiseToInr(alert.spentPaise)} of ${formatPaiseToInr(
            alert.limitPaise
          )} for ${alert.periodMonth}.`,
          durationMs: 9000,
        });
      }
    },
    [pushToast]
  );

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const initializeDb = useCallback(async (isCancelled = () => false) => {
    if (!isCancelled()) {
      setStatus('loading');
      setInitError(null);
    }
    try {
      const res = await callDbWorker('db:init');
      if (!isCancelled()) {
        setSettings(res.settings ?? { theme: 'system', lastBackupAt: '' });
        setStatus('ready');
      }
    } catch (err) {
      if (!isCancelled()) {
        setInitError({
          code: err?.code || 'INTERNAL_DB_ERROR',
          message: err?.message || 'Unable to initialize local database.',
          details: err?.details,
        });
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        initializeDb(() => cancelled);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initializeDb]);

  const refreshSettings = useCallback(async () => {
    const res = await callDbWorker('settings:get');
    setSettings(res);
    return res;
  }, []);

  const retryInit = useCallback(() => initializeDb(() => false), [initializeDb]);

  const value = useMemo(
    () => ({
      status,
      initError,
      settings,
      setSettings,
      refreshSettings,
      dataVersion,
      bumpDataVersion,
      toasts,
      pushToast,
      dismissToast,
      notifyBudgetAlerts,
      retryInit,
    }),
    [
      status,
      initError,
      settings,
      refreshSettings,
      dataVersion,
      bumpDataVersion,
      toasts,
      pushToast,
      dismissToast,
      notifyBudgetAlerts,
      retryInit,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
