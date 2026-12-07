export interface ThemeTokens {
  mode: 'light' | 'dark';
  background: string;
  shade: string;
  surface: string;
  panel: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  accentSoft: string;
  secondary: string;
  border: string;
  edgeHighlight: string;
  inputBg: string;
  goalLock: string;
  expense: string;
  dockBg: string;
  dockActive: string;
  dockInk: string;
  blurTint: 'light' | 'dark';
}

export const LIGHT_THEME: ThemeTokens = {
  mode: 'light',
  background: '#e6dfd3',
  shade: 'rgba(230, 223, 211, 0.24)',
  surface: '#ffffff',
  panel: '#ffffff',
  ink: '#1e2622',
  muted: '#4c5850',
  accent: '#295944',
  accentInk: '#ffffff',
  accentSoft: 'rgba(41, 89, 68, 0.14)',
  secondary: 'rgba(231, 226, 216, 0.72)',
  border: 'rgba(40, 59, 48, 0.18)',
  edgeHighlight: 'rgba(255, 255, 255, 0.72)',
  inputBg: 'rgba(255, 255, 255, 0.65)',
  goalLock: '#b45309',
  expense: '#dc2626',
  dockBg: 'rgba(248, 245, 239, 0.82)',
  dockActive: '#295944',
  dockInk: '#ffffff',
  blurTint: 'light',
};

export const DARK_THEME: ThemeTokens = {
  mode: 'dark',
  background: '#141916',
  shade: 'rgba(12, 16, 13, 0.55)',
  surface: '#1d231f',
  panel: '#212923',
  ink: '#f2f4ef',
  muted: '#b4bfb6',
  accent: '#7fd0a5',
  accentInk: '#0f2619',
  accentSoft: 'rgba(127, 208, 165, 0.16)',
  secondary: 'rgba(38, 49, 42, 0.75)',
  border: 'rgba(225, 237, 223, 0.18)',
  edgeHighlight: 'rgba(255, 255, 255, 0.18)',
  inputBg: 'rgba(28, 38, 32, 0.75)',
  goalLock: '#fbbf24',
  expense: '#f87171',
  dockBg: 'rgba(21, 32, 25, 0.86)',
  dockActive: '#7fd0a5',
  dockInk: '#0f2619',
  blurTint: 'dark',
};

export const BACKDROP_IMAGE_URL =
  'https://images.unsplash.com/photo-1706486540611-3b4221f1c3ad?auto=format&fit=crop&w=1600&q=85';

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}
