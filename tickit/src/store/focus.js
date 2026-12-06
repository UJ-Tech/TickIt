import { useSyncExternalStore } from 'react';

import { createFocusSession, updateFocusSession } from '../api/client';
import { getAccessToken } from '../api/session';
import { getWorkspaceSnapshot } from './workspace';

/**
 * Global focus (Pomodoro) session store.
 *
 * The countdown lives outside the screens so it keeps running while you move
 * between tabs, and every screen shows the same session in the bottom bar.
 * Time is derived from a deadline rather than counted per tick, so a busy JS
 * thread or a navigation cannot make the clock drift.
 *
 * Intervals alternate between Focus and Break: when a focus block finishes,
 * a rest break starts automatically (except after the final interval, where
 * the session completes at 00:00).
 */

export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;
export const FOCUS_INTERVALS = 3;

const TICK_MS = 500;

const INITIAL = {
  taskId: null,
  remoteSessionId: null,
  startedAt: null,
  running: false,
  phase: 'focus', // 'focus' | 'break'
  focusMinutes: 25,
  breakMinutes: 5,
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

function syncRemoteFocus(status, extra = {}) {
  const workspaceId = getWorkspaceSnapshot().id;
  if (!workspaceId || !getAccessToken()) return;

  const elapsed = state.startedAt
    ? Math.max(0, Math.round((Date.now() - state.startedAt) / 1000))
    : Math.max(0, state.total - state.remaining);

  if (!state.remoteSessionId && status === 'active') {
    createFocusSession(workspaceId, {
      ...(state.taskId && !String(state.taskId).startsWith('local-') ? { task_id: state.taskId } : {}),
      planned_minutes: state.focusMinutes,
    })
      .then((data) => {
        if (data?.session?.id) {
          setState({ remoteSessionId: data.session.id });
        }
      })
      .catch(() => {});
    return;
  }

  if (state.remoteSessionId) {
    updateFocusSession(workspaceId, state.remoteSessionId, {
      status,
      actual_seconds: elapsed,
      ...extra,
    }).catch(() => {});
  }
}

function completePhase() {
  if (state.phase === 'focus') {
    const isLast = state.intervalIndex + 1 >= state.intervalCount;
    if (isLast) {
      stopTicker();
      syncRemoteFocus('completed');
      setState({
        running: false,
        phase: 'focus',
        remoteSessionId: null,
        startedAt: null,
        remaining: 0,
        total: state.focusMinutes * 60,
        intervalIndex: 0,
        deadline: null,
      });
      return;
    }

    const breakTotal = state.breakMinutes * 60;
    setState({
      phase: 'break',
      total: breakTotal,
      remaining: breakTotal,
      deadline: Date.now() + breakTotal * 1000,
    });
    return;
  }

  const focusTotal = state.focusMinutes * 60;
  setState({
    phase: 'focus',
    intervalIndex: state.intervalIndex + 1,
    total: focusTotal,
    remaining: focusTotal,
    deadline: Date.now() + focusTotal * 1000,
  });
}

function tick() {
  if (!state.running) {
    stopTicker();
    return;
  }

  const remaining = remainingFromDeadline();

  if (remaining <= 0) {
    completePhase();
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
  const focusTotal = state.focusMinutes * 60;
  const total = restart ? focusTotal : state.total;
  const remaining = restart ? focusTotal : state.remaining;

  setState({
    taskId: taskId ?? state.taskId,
    startedAt: state.startedAt || Date.now(),
    running: true,
    phase: restart ? 'focus' : state.phase,
    total,
    remaining,
    intervalIndex: restart ? 0 : state.intervalIndex,
    deadline: Date.now() + remaining * 1000,
  });

  syncRemoteFocus('active');
  ensureTicker();
}

export function pauseFocus() {
  stopTicker();
  setState({
    running: false,
    remaining: remainingFromDeadline(),
    deadline: null,
  });
  syncRemoteFocus('paused');
}

export function toggleFocus(taskId = state.taskId) {
  if (state.running) pauseFocus();
  else startFocus(taskId);
}

/** Stop the clock and put the current session back to full length. */
export function resetFocus() {
  stopTicker();
  if (state.remoteSessionId) {
    syncRemoteFocus('abandoned');
  }
  const focusTotal = state.focusMinutes * 60;
  setState({
    running: false,
    remoteSessionId: null,
    startedAt: null,
    phase: 'focus',
    total: focusTotal,
    remaining: focusTotal,
    intervalIndex: 0,
    deadline: null,
  });
}

/** Switch Pomodoro cadence (e.g. 25, 45, 50 min). */
export function setFocusCadence(minutes) {
  const focusMinutes = Math.max(5, Math.min(90, Math.round(Number(minutes) || 25)));
  const breakMinutes = focusMinutes >= 45 ? 10 : 5;
  const focusTotal = focusMinutes * 60;

  // A running or partially completed block keeps its clock: the new cadence
  // applies to the next interval instead of wiping the current one.
  const hasProgress =
    state.startedAt !== null ||
    state.intervalIndex > 0 ||
    state.phase === 'break' ||
    state.remaining < state.total;

  if (state.running || hasProgress) {
    setState({ focusMinutes, breakMinutes });
    return;
  }

  setState({
    focusMinutes,
    breakMinutes,
    phase: 'focus',
    total: focusTotal,
    remaining: focusTotal,
    intervalIndex: 0,
    deadline: null,
  });
}

/** Extend the block, keeping the countdown when it is running. */
export function addFocusMinutes(minutes) {
  const seconds = Math.max(1, Math.round(Number(minutes) || 0)) * 60;
  const total = Math.max(state.total, state.remaining) + seconds;
  const remaining = state.remaining + seconds;

  setState({
    total,
    remaining,
    deadline: state.running ? Date.now() + remaining * 1000 : null,
  });
}

export function skipFocusInterval() {
  if (state.phase === 'focus') {
    if (state.intervalIndex + 1 >= state.intervalCount) {
      stopTicker();
      setState({
        running: false,
        phase: 'focus',
        remaining: 0,
        total: state.focusMinutes * 60,
        intervalIndex: 0,
        deadline: null,
      });
      return;
    }

    const breakTotal = state.breakMinutes * 60;
    setState({
      phase: 'break',
      total: breakTotal,
      remaining: breakTotal,
      deadline: state.running ? Date.now() + breakTotal * 1000 : null,
    });
    return;
  }

  const focusTotal = state.focusMinutes * 60;
  setState({
    phase: 'focus',
    intervalIndex: state.intervalIndex + 1,
    total: focusTotal,
    remaining: focusTotal,
    deadline: state.running ? Date.now() + focusTotal * 1000 : null,
  });
}

/**
 * Point the shared session at a task. A different task starts a full block
 * when idle; a clock that is already running keeps running.
 */
export function linkFocusTask(taskId) {
  if (taskId == null || state.taskId === taskId) return;

  if (state.running) {
    setState({ taskId });
    return;
  }

  const focusTotal = state.focusMinutes * 60;
  setState({
    taskId,
    phase: 'focus',
    total: focusTotal,
    remaining: focusTotal,
    intervalIndex: 0,
    deadline: null,
  });
}

/** `MM:SS` for the shared session. */
export function formatFocusClock(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = String(Math.floor(safe / 60)).padStart(2, '0');
  const rest = String(safe % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}
