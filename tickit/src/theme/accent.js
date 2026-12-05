import { useWorkspace } from '../store/workspace';

/**
 * Workspace accents.
 *
 * The workspace row already stores `accent`; these are the actual colours it
 * selects. Screens read them through `useAccent()` so switching a workspace (or
 * saving a new accent) repaints the dock, header and calendar immediately
 * instead of storing a choice that never shows up anywhere.
 */
export const ACCENTS = {
  amber: {
    id: 'amber',
    label: 'Amber',
    primary: '#F59E0B',
    container: '#F59E0B',
    soft: '#FEF3C7',
    on: '#2A1700',
    deep: '#855300',
    ring: 'rgba(245,158,11,0.4)',
  },
  coral: {
    id: 'coral',
    label: 'Coral',
    primary: '#F87171',
    container: '#F87171',
    soft: '#FEE2E2',
    on: '#450A0A',
    deep: '#B91C1C',
    ring: 'rgba(248,113,113,0.4)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    primary: '#30C88F',
    container: '#30C88F',
    soft: '#E7F8EF',
    on: '#002113',
    deep: '#006C49',
    ring: 'rgba(48,200,143,0.4)',
  },
  lavender: {
    id: 'lavender',
    label: 'Lavender',
    primary: '#C084FC',
    container: '#C084FC',
    soft: '#F3E8FF',
    on: '#2E1065',
    deep: '#7E22CE',
    ring: 'rgba(192,132,252,0.4)',
  },
  sky: {
    id: 'sky',
    label: 'Sky',
    primary: '#38BDF8',
    container: '#38BDF8',
    soft: '#E0F2FE',
    on: '#082F49',
    deep: '#0369A1',
    ring: 'rgba(56,189,248,0.4)',
  },
};

export function accentFor(id) {
  return ACCENTS[id] || ACCENTS.amber;
}

/** Accent of the active workspace. */
export function useAccent() {
  const workspace = useWorkspace();
  return accentFor(workspace.accent);
}
