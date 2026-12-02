import { useCallback, useEffect, useMemo, useState } from 'react';
import { callDbWorker } from '../db/workerClient.js';
import { THEME_STORAGE_KEY } from '../domain/constants.js';
import { isValidTheme } from '../domain/validation.js';
import { ThemeContext } from './contexts.js';

function getSystemTheme() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function readCachedTheme() {
  try {
    const cached = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(cached)) return cached;
  } catch {
    // Ignore restricted storage.
  }
  return 'system';
}

export function ThemeProvider({ initialTheme = 'system', children }) {
  const [userChoice, setUserChoice] = useState(null);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const themePreference = useMemo(() => {
    if (userChoice && isValidTheme(userChoice)) return userChoice;
    if (isValidTheme(initialTheme)) return initialTheme;
    return readCachedTheme();
  }, [userChoice, initialTheme]);

  const resolvedTheme =
    themePreference === 'light' || themePreference === 'dark'
      ? themePreference
      : systemTheme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // Ignore storage restriction.
    }
  }, [resolvedTheme, themePreference]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const setTheme = useCallback(async (nextTheme) => {
    if (!isValidTheme(nextTheme)) return;
    setUserChoice(nextTheme);
    try {
      await callDbWorker('settings:updateTheme', { theme: nextTheme });
    } catch {
      // UI stays responsive even if persistence fails transiently.
    }
  }, []);

  const value = useMemo(
    () => ({ themePreference, resolvedTheme, setTheme }),
    [themePreference, resolvedTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
