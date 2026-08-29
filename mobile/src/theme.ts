import { createContext, useContext } from 'react';
import { DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';

export interface AppPalette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  subtext: string;
  primary: string;
  secondary: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  shadow: string;
}

const lightPalette: AppPalette = {
  mode: 'light',
  background: '#F8F3EC',
  surface: '#FFF9F1',
  surfaceAlt: '#F1E3D1',
  border: '#E5CDA8',
  text: '#201812',
  subtext: '#6C5645',
  primary: '#D9472A',
  secondary: '#F39C34',
  accent: '#1F7A6B',
  success: '#2F8F63',
  warning: '#B77A1E',
  danger: '#A82E2E',
  shadow: 'rgba(37, 18, 7, 0.12)',
};

const darkPalette: AppPalette = {
  mode: 'dark',
  background: '#141110',
  surface: '#221C1A',
  surfaceAlt: '#332924',
  border: '#514035',
  text: '#FFF3E3',
  subtext: '#D1BFA7',
  primary: '#FF6B4A',
  secondary: '#FFB24A',
  accent: '#4CC5A8',
  success: '#68D391',
  warning: '#F6C454',
  danger: '#F87171',
  shadow: 'rgba(0, 0, 0, 0.3)',
};

export const ThemePaletteContext = createContext<AppPalette>(lightPalette);

export function getPalette(mode: 'light' | 'dark') {
  return mode === 'dark' ? darkPalette : lightPalette;
}

export function useAppPalette() {
  return useContext(ThemePaletteContext);
}

export function createNavigationTheme(palette: AppPalette): Theme {
  const base = palette.mode === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      background: palette.background,
      card: palette.surface,
      border: palette.border,
      text: palette.text,
      primary: palette.primary,
      notification: palette.secondary,
    },
  };
}
