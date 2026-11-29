import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Philippine Super-App Logistics Theme Presets
 * Default preset: 'navy' (Dark Blue / Midnight Express)
 */
export const THEME_PRESETS = [
  {
    id: 'navy',
    name: 'Dark Blue',
    swatch: '#1e3a8a',
    primary: '#1e40af',
    primaryDark: '#0f172a',
    primaryBanner: '#0f2350',
    primaryLight: '#3b82f6',
    tint: '#eff6ff',
    tintBorder: '#bfdbfe',
    textOnPrimary: '#ffffff',
    routePolyline: '#2563eb',
  },
  {
    id: 'royal',
    name: 'Sapphire',
    swatch: '#2563eb',
    primary: '#2563eb',
    primaryDark: '#172554',
    primaryBanner: '#1e3a8a',
    primaryLight: '#60a5fa',
    tint: '#eff6ff',
    tintBorder: '#bfdbfe',
    textOnPrimary: '#ffffff',
    routePolyline: '#2563eb',
  },
  {
    id: 'onyx',
    name: 'Onyx',
    swatch: '#09090b',
    primary: '#09090b',
    primaryDark: '#09090b',
    primaryBanner: '#18181b',
    primaryLight: '#27272a',
    tint: '#f4f4f5',
    tintBorder: '#e4e4e7',
    textOnPrimary: '#ffffff',
    routePolyline: '#18181b',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    swatch: '#059669',
    primary: '#059669',
    primaryDark: '#064e3b',
    primaryBanner: '#065f46',
    primaryLight: '#10b981',
    tint: '#ecfdf5',
    tintBorder: '#a7f3d0',
    textOnPrimary: '#ffffff',
    routePolyline: '#059669',
  },
  {
    id: 'amethyst',
    name: 'Amethyst',
    swatch: '#7c3aed',
    primary: '#7c3aed',
    primaryDark: '#3b0764',
    primaryBanner: '#4c1d95',
    primaryLight: '#8b5cf6',
    tint: '#f5f3ff',
    tintBorder: '#ddd6fe',
    textOnPrimary: '#ffffff',
    routePolyline: '#7c3aed',
  },
  {
    id: 'amber',
    name: 'Amber',
    swatch: '#d97706',
    primary: '#d97706',
    primaryDark: '#451a03',
    primaryBanner: '#78350f',
    primaryLight: '#f59e0b',
    tint: '#fffbeb',
    tintBorder: '#fde68a',
    textOnPrimary: '#ffffff',
    routePolyline: '#d97706',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    swatch: '#e11d48',
    primary: '#e11d48',
    primaryDark: '#4c0519',
    primaryBanner: '#881337',
    primaryLight: '#f43f5e',
    tint: '#fff1f2',
    tintBorder: '#fecdd3',
    textOnPrimary: '#ffffff',
    routePolyline: '#e11d48',
  },
];

const STORAGE_KEY_THEME = '@drv_theme_accent_v2';
const STORAGE_KEY_MODE = '@drv_theme_mode';

const ThemeContext = createContext(null);

/**
 * Provides theme state, Dark Blue super-app color tokens, and Light/Dark mode toggles.
 */
export function ThemeProvider({ children }) {
  const [accentId, setAccentId] = useState('navy');
  const [mode, setMode] = useState('light'); // 'light' | 'dark'

  useEffect(() => {
    async function loadTheme() {
      try {
        const savedAccent = await AsyncStorage.getItem(STORAGE_KEY_THEME);
        if (savedAccent && THEME_PRESETS.some(p => p.id === savedAccent)) {
          setAccentId(savedAccent);
        }
        const savedMode = await AsyncStorage.getItem(STORAGE_KEY_MODE);
        if (savedMode === 'dark' || savedMode === 'light') {
          setMode(savedMode);
        }
      } catch (err) {
        console.warn('Failed to load theme:', err);
      }
    }
    loadTheme();
  }, []);

  async function setAccent(newId) {
    if (THEME_PRESETS.some(p => p.id === newId)) {
      setAccentId(newId);
      try {
        await AsyncStorage.setItem(STORAGE_KEY_THEME, newId);
      } catch (e) {
        console.warn('Failed to persist theme accent:', e);
      }
    }
  }

  async function toggleMode() {
    const nextMode = mode === 'light' ? 'dark' : 'light';
    setMode(nextMode);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_MODE, nextMode);
    } catch (e) {
      console.warn('Failed to persist theme mode:', e);
    }
  }

  const currentAccent = THEME_PRESETS.find(p => p.id === accentId) || THEME_PRESETS[0];
  const isDark = mode === 'dark';
  const isOnyxDark = isDark && currentAccent.id === 'onyx';
  const isNavyOrRoyalDark = isDark && (currentAccent.id === 'navy' || currentAccent.id === 'royal');

  const colors = {
    ...currentAccent,
    primary: isOnyxDark
      ? '#f4f4f5'
      : isNavyOrRoyalDark
        ? '#3b82f6'
        : currentAccent.primary,
    primaryBanner: isDark
      ? currentAccent.id === 'navy' || currentAccent.id === 'royal'
        ? '#0b1938'
        : '#111827'
      : currentAccent.primaryBanner || '#0f2350',
    primaryLight: isOnyxDark ? '#d4d4d8' : currentAccent.primaryLight,
    textOnPrimary: isOnyxDark ? '#09090b' : currentAccent.textOnPrimary,
    routePolyline: isOnyxDark ? '#38bdf8' : isNavyOrRoyalDark ? '#60a5fa' : currentAccent.routePolyline,
    tint: isDark
      ? currentAccent.id === 'navy' || currentAccent.id === 'royal'
        ? 'rgba(59, 130, 246, 0.16)'
        : 'rgba(255, 255, 255, 0.08)'
      : currentAccent.tint,
    tintBorder: isDark
      ? currentAccent.id === 'navy' || currentAccent.id === 'royal'
        ? 'rgba(59, 130, 246, 0.35)'
        : 'rgba(255, 255, 255, 0.16)'
      : currentAccent.tintBorder,
    isDark,
    mode,
    background: isDark ? '#070d19' : '#f1f5f9',
    surface: isDark ? '#0f172a' : '#ffffff',
    card: isDark ? '#111c33' : '#ffffff',
    cardBorder: isDark ? '#1e293b' : '#e2e8f0',
    text: isDark ? '#f8fafc' : '#0f172a',
    subtext: isDark ? '#94a3b8' : '#475569',
    muted: isDark ? '#64748b' : '#94a3b8',
    border: isDark ? '#1e293b' : '#e2e8f0',
    inputBackground: isDark ? '#16223b' : '#f8fafc',
    tabBar: isDark ? '#0b1324' : '#ffffff',
    tabBarBorder: isDark ? '#1e293b' : '#e2e8f0',
    chipBackground: isDark ? '#1e293b' : '#f1f5f9',
  };

  return (
    <ThemeContext.Provider
      value={{
        colors,
        accentId,
        setAccent,
        mode,
        toggleMode,
        isDark,
        presets: THEME_PRESETS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
