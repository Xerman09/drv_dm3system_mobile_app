import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEME_PRESETS = [
  {
    id: 'onyx',
    name: 'Onyx',
    swatch: '#09090b',
    primary: '#09090b',
    primaryLight: '#27272a',
    tint: '#f4f4f5',
    tintBorder: '#e4e4e7',
    textOnPrimary: '#ffffff',
    routePolyline: '#18181b',
  },
  {
    id: 'royal',
    name: 'Sapphire',
    swatch: '#2563eb',
    primary: '#2563eb',
    primaryLight: '#3b82f6',
    tint: '#eff6ff',
    tintBorder: '#bfdbfe',
    textOnPrimary: '#ffffff',
    routePolyline: '#2563eb',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    swatch: '#059669',
    primary: '#059669',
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
    primaryLight: '#f43f5e',
    tint: '#fff1f2',
    tintBorder: '#fecdd3',
    textOnPrimary: '#ffffff',
    routePolyline: '#e11d48',
  },
];

const STORAGE_KEY_THEME = '@drv_theme_accent';
const STORAGE_KEY_MODE = '@drv_theme_mode';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [accentId, setAccentId] = useState('onyx');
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

  const colors = {
    ...currentAccent,
    primary: isOnyxDark ? '#f4f4f5' : currentAccent.primary,
    primaryLight: isOnyxDark ? '#d4d4d8' : currentAccent.primaryLight,
    textOnPrimary: isOnyxDark ? '#09090b' : currentAccent.textOnPrimary,
    routePolyline: isOnyxDark ? '#38bdf8' : currentAccent.routePolyline,
    isDark,
    mode,
    background: isDark ? '#09090b' : '#fbfbfb',
    surface: isDark ? '#141417' : '#ffffff',
    card: isDark ? '#18181b' : '#ffffff',
    cardBorder: isDark ? '#27272a' : '#e4e4e7',
    text: isDark ? '#f4f4f5' : '#09090b',
    subtext: isDark ? '#a1a1aa' : '#71717a',
    muted: isDark ? '#52525b' : '#a1a1aa',
    border: isDark ? '#27272a' : '#f4f4f5',
    inputBackground: isDark ? '#1f1f23' : '#f4f4f5',
    tabBar: isDark ? '#0c0d10' : '#ffffff',
    tabBarBorder: isDark ? '#27272a' : '#f4f4f5',
    chipBackground: isDark ? '#27272a' : '#f4f4f5',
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
