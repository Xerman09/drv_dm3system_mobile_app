// DRV Mobile — Premium Design System
// Philosophy: Expensive, minimal, surgical. Less is more.

export const colors = {
  // Backgrounds
  canvas: '#f2f2f7',       // Apple-like off-white system bg
  surface: '#ffffff',       // Card/panel surface
  surfaceAlt: '#f8f8fa',    // Subtle secondary surface

  // Ink
  ink: '#0a0a0f',           // Near-black primary text
  inkMuted: '#6e6e73',      // Secondary descriptive text
  inkFaint: '#aeaeb2',      // Placeholder, tertiary

  // Brand
  brand: '#1c1c1e',         // Primary action color (Apple dark)
  accent: '#3a3af4',        // Accent indigo — used sparingly
  accentSoft: '#ededfd',    // Accent background wash

  // Semantic
  success: '#34c759',       // Green
  successSoft: '#edfaf2',
  warning: '#ff9f0a',
  danger: '#ff3b30',
  dangerSoft: '#fff0ef',

  // Structural
  border: '#e5e5ea',
  separator: '#f2f2f7',
  overlay: 'rgba(10,10,15,0.55)',

  // Dark headers
  darkBg: '#0a0a0f',
  darkSurface: '#17171f',
  darkBorder: 'rgba(255,255,255,0.08)',
};

export const type = {
  // Size scale — tight, surgical
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 32,
  hero: 42,

  // Weight scale
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
  black: '900',
};

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  xs: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 10,
  },
  colored: {
    shadowColor: '#3a3af4',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};
