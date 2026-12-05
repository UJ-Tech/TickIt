import { Platform } from 'react-native';

import { fonts } from './typography';

/**
 * Warm Pill design tokens.
 *
 * Extracted from the "Warm Pill Productivity" design system and the
 * Today / Timeline reference screens. This module is intentionally additive:
 * the wireframe scaffold and shared components are not changed by it.
 */
export const colors = {
  surface: '#fbf8ff',
  background: '#fbf8ff',
  onSurface: '#1a1b22',
  secondary: '#5f5e61',

  primary: '#855300',
  primaryContainer: '#f59e0b',
  onPrimaryContainer: '#613b00',
  primaryFixed: '#ffddb8',
  onPrimaryFixed: '#2a1700',

  tertiary: '#006c49',
  tertiaryContainer: '#30c88f',
  tertiaryFixed: '#6ffbbe',
  onTertiary: '#ffffff',
  onTertiaryFixed: '#002113',

  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f4f2fd',
  surfaceContainer: '#eeedf7',
  surfaceContainerHigh: '#e8e7f1',
  surfaceContainerHighest: '#e3e1ec',
  secondaryContainer: '#e4e1e6',
  onSecondaryContainer: '#656467',

  inverseSurface: '#23242c',
  inverseOnSurface: '#f1effa',

  outline: '#867461',
  outlineVariant: '#d8c3ad',

  emerald: '#059669',
  emeraldSoft: '#e7f8ef',
  amberSoft: '#fef3c7',

  white: '#ffffff',
  white70: 'rgba(255,255,255,0.7)',
  white80: 'rgba(255,255,255,0.8)',
  white15: 'rgba(255,255,255,0.15)',
  white20: 'rgba(255,255,255,0.2)',
  white30: 'rgba(255,255,255,0.3)',
  inkOnAmberMuted: 'rgba(42,23,0,0.75)',
  inkOnAmberFaint: 'rgba(42,23,0,0.15)',
  inkOnAmberLine: 'rgba(42,23,0,0.2)',
  outlineFaint: 'rgba(216,195,173,0.35)',
  outlineSofter: 'rgba(216,195,173,0.22)',
  hairline: 'rgba(0,0,0,0.05)',
};

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 26,
  pill: 999,
};

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const type = {
  display: {
    fontFamily: fonts.extraBold,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.5,
    color: colors.onSurface,
  },
  hero: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.4,
    color: colors.onSurface,
  },
  headlineMobile: {
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: colors.onSurface,
  },
  headlineMd: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    color: colors.onSurface,
  },
  headlineSm: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: colors.onSurface,
  },
  bodyLg: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurface,
  },
  bodyMd: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.secondary,
  },
  bodySm: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.secondary,
  },
  labelLg: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.onSurface,
  },
  labelMd: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.4,
    color: colors.onSurface,
  },
  labelSm: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    lineHeight: 13,
    letterSpacing: 0.7,
    color: colors.secondary,
  },
};

const selectShadow = (ios, android) =>
  Platform.select({ ios, android, default: {} }) ?? {};

export const shadows = {
  card: selectShadow(
    {
      shadowColor: '#786f6c',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
    },
    { elevation: 2 },
  ),
  chip: selectShadow(
    {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    { elevation: 1 },
  ),
  floating: selectShadow(
    {
      shadowColor: '#18181b',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.28,
      shadowRadius: 28,
    },
    { elevation: 12 },
  ),
  accent: selectShadow(
    {
      shadowColor: '#f59e0b',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.45,
      shadowRadius: 14,
    },
    { elevation: 6 },
  ),
};
