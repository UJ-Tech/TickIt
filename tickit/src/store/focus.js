import { useSyncExternalStore } from 'react';

/**
 * Global focus (Pomodoro) session store.
 *
 * The countdown lives outside the screens so it keeps running while you move
 * between tabs, and every screen shows the same session in the bottom bar.
 * Time is derived from a deadline rather than counted per tick, so a busy JS
 * thread or a navigation cannot make the clock drift.
 *
 * Intervals advance automatically: when the 25 minutes run out the next
 * interval starts, and after the last one the session stops at 00:00.
 */

export const FOCUS_SECONDS = 25 * 60;
export const FOCUS_INTERVALS = 3;

const TICK_MS = 500;

const INITIAL = {
  taskId: null,
  running: false,
  remaining: FOCUS_SECONDS,
  total: FOCUS_SECONDS,
  intervalIndex: 0,
  intervalCount: FOCUS_INTERVALS,
  deadline: null,
};

let state = { ...INITIAL };

const listeners = new Set();
let ticker = null;

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

function stopTicker() {
  if (ticker === null) return;
  clearInterval(ticker);
  ticker = null;
}

function ensureTicker() {
  if (ticker !== null) return;
  ticker = setInterval(tick, TICK_MS);
}

function remainingFromDeadline() {
  if (!state.deadline) return state.remaining;
  return Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
}

function completeInterval() {
  const nextIndex = state.intervalIndex + 1;

  if (nextIndex >= state.intervalCount) {
    stopTicker();
    setState({
      running: false,
      remaining: 0,
      intervalIndex: 0,
      deadline: null,
    });
    return;
  }

  setState({
    intervalIndex: nextIndex,
    remaining: state.total,
    deadline: Date.now() + state.total * 1000,
  });
}

function tick() {
  if (!state.running) {
    stopTicker();
    return;
  }

  const remaining = remainingFromDeadline();

  if (remaining <= 0) {
    completeInterval();
    return;
  }

  if (remaining !== state.remaining) setState({ remaining });
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFocusSnapshot() {
  return state;
}

export function useFocus() {
  return useSyncExternalStore(subscribe, getFocusSnapshot, getFocusSnapshot);
}

/** Start (or resume) the session, optionally for a specific task. */
export function startFocus(taskId = state.taskId) {
  const switched = taskId != null && taskId !== state.taskId;
  const restart = switched || state.remaining <= 0;
  const remaining = restart ? state.total : state.remaining;

  setState({
    taskId: taskId ?? state.taskId,
    running: true,
    remaining,
    intervalIndex: restart ? 0 : state.intervalIndex,
    deadline: Date.now() + remaining * 1000,
  });

  ensureTicker();
}

export function pauseFocus() {
  stopTicker();
  setState({
    running: false,
    remaining: remainingFromDeadline(),
    deadline: null,
  });
}

export function toggleFocus() {
  if (state.running) pauseFocus();
  else startFocus();
}

/** Stop the clock and put the current interval back to full length. */
export function resetFocus() {
  stopTicker();
  setState({
    running: false,
    remaining: state.total,
    intervalIndex: 0,
    deadline: null,
  });
}

/** Extend the block, keeping the countdown when it is running. */
export function addFocusMinutes(minutes) {
  const seconds = Math.max(1, Math.round(Number(minutes) || 0)) * 60;
  const total = state.total + seconds;
  const remaining = state.remaining + seconds;

  setState({
    total,
    remaining,
    deadline: state.running ? Date.now() + remaining * 1000 : null,
  });
}

export function skipFocusInterval() {
  const nextIndex = state.intervalIndex + 1;

  if (nextIndex >= state.intervalCount) {
    stopTicker();
    setState({
      running: false,
      remaining: 0,
      intervalIndex: 0,
      deadline: null,
    });
    return;
  }

  setState({
    intervalIndex: nextIndex,
    remaining: state.total,
    deadline: state.running ? Date.now() + state.total * 1000 : null,
  });
}

/**
 * Point the shared session at a task. A different task starts a full block;
 * a clock that is already running keeps running.
 */
export function linkFocusTask(taskId) {
  if (taskId == null || state.taskId === taskId) return;

  setState({
    taskId,
    remaining: state.total,
    deadline: state.running ? Date.now() + state.total * 1000 : null,
  });
}

/** `MM:SS` for the shared session. */
export function formatFocusClock(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = String(Math.floor(safe / 60)).padStart(2, '0');
  const rest = String(safe % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}
