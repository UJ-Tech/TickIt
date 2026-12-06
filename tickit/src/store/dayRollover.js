import { AppState } from 'react-native';

import { refreshCalendarAnchor } from '../data/calendar';
import { handleDayRollover } from './tasks';

/**
 * Day rollover.
 *
 * Ordinals are relative to "today", so a session that survives midnight has to
 * move its anchor and slide every stored ordinal back with it. Without this the
 * app kept showing yesterday as today until the process restarted, and a task
 * planned for the next morning silently became a task in the past.
 */
const CHECK_INTERVAL_MS = 60 * 1000;

let watching = false;
let timer = null;
let appStateSubscription = null;

/** Re-anchor now. Returns how many days the anchor moved. */
export function checkDayRollover() {
  const shift = refreshCalendarAnchor();
  if (shift !== 0) handleDayRollover(shift);
  return shift;
}

/** Start the once-a-minute + on-resume day check. Safe to call twice. */
export function watchDayRollover() {
  if (watching) return;
  watching = true;

  checkDayRollover();

  timer = setInterval(checkDayRollover, CHECK_INTERVAL_MS);
  if (typeof timer?.unref === 'function') timer.unref();

  appStateSubscription = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') checkDayRollover();
  });
}

/** Stop watching (used by tests and by a clean sign-out). */
export function stopDayRolloverWatch() {
  if (timer) clearInterval(timer);
  timer = null;
  appStateSubscription?.remove?.();
  appStateSubscription = null;
  watching = false;
}
