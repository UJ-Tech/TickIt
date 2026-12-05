import { TAB_ROUTES, normalizeRoute } from './tabs';

/**
 * Screen transition presets used by the root stack.
 *
 * Tabs fade sideways into each other; detail screens slide in from the right;
 * sheets rise from the bottom. Every screen declares its transition here so a
 * newly loaded (or hot reloaded) route still animates the same way.
 */
export const TAB_TRANSITION = {
  animation: 'fade',
  animationDuration: 220,
  gestureEnabled: false,
};

export const DETAIL_TRANSITION = {
  animation: 'slide_from_right',
  animationDuration: 260,
  gestureEnabled: true,
};

export const SHEET_TRANSITION = {
  animation: 'slide_from_bottom',
  animationDuration: 260,
  gestureEnabled: true,
};

const SHEET_ROUTES = new Set([
  'quick-add',
  'workspace-switcher',
  'search',
  'notifications',
]);

const FADE_ROUTES = new Set(['index']);

/** The dock screens live in a persistent tab group: no enter animation. */
export const GROUP_TRANSITION = { animation: 'none' };

/** Route names come from expo-router without a leading slash. */
export function transitionFor(routeName) {
  const route = `/${String(routeName || '').replace(/^\/+/, '')}`;

  if (route.slice(1) === '(tabs)') return GROUP_TRANSITION;
  if (FADE_ROUTES.has(route.slice(1))) return TAB_TRANSITION;
  if (TAB_ROUTES.includes(normalizeRoute(route))) return TAB_TRANSITION;
  if (SHEET_ROUTES.has(route.slice(1))) return SHEET_TRANSITION;

  return DETAIL_TRANSITION;
}
