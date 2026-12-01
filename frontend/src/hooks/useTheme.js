import { useCallback, useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'lacr_theme';

/**
 * Safely read theme preference from localStorage.
 * Falls back to 'dark' if unavailable or invalid.
 * @returns {'dark' | 'light'}
 */
function readStoredTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access errors (private browsing / restricted contexts)
  }
  return 'dark';
}

/**
 * Custom hook managing dark/light theme state, DOM attributes, and persistence.
 * @returns {{ theme: 'dark' | 'light', isDark: boolean, setTheme: (t: 'dark' | 'light') => void, toggleTheme: () => void }}
 */
export function useTheme() {
  const [theme, setThemeState] = useState(() => readStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const setTheme = useCallback((next) => {
    if (next === 'dark' || next === 'light') {
      setThemeState(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
