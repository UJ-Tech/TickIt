/**
 * Bottom-dock navigation rules.
 *
 * Tab screens are siblings, not children of one another. Switching between
 * them must swap the current screen (`replace`) instead of pushing a new one,
 * otherwise every tap grows the stack, the back button walks through old
 * tabs, and each tab remounts from scratch.
 */
export const TAB_ROUTES = ['/today', '/timeline', '/tray', '/boards', '/me'];

/** Strip query strings and trailing slashes so '/today/' matches '/today'. */
export function normalizeRoute(href) {
  if (typeof href !== 'string' || href.length === 0) return '/';
  const [path] = href.split('?');
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path || '/';
}

export function isTabRoute(href) {
  return TAB_ROUTES.includes(normalizeRoute(href));
}

/**
 * Decide what a dock tap should do.
 *
 * - none:     the target tab is already showing, do nothing
 * - navigate: switch to the sibling tab without stacking or remounting it
 * - push:     the target is not a tab (e.g. quick add), so open it on top
 */
export function resolveTabAction(currentPathname, targetHref) {
  const target = normalizeRoute(targetHref);

  if (!TAB_ROUTES.includes(target)) {
    return { type: 'push', href: targetHref };
  }

  if (normalizeRoute(currentPathname) === target) {
    return { type: 'none', href: targetHref };
  }

  return { type: 'navigate', href: targetHref };
}

/** Apply the decision above to an expo-router instance. Returns the action. */
export function navigateTab(router, currentPathname, targetHref) {
  const action = resolveTabAction(currentPathname, targetHref);

  if (action.type === 'navigate') {
    router.navigate(action.href);
  } else if (action.type === 'push') {
    router.push(action.href);
  }

  return action.type;
}
