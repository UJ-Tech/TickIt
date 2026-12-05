import { ordinalToDateInfo } from './calendar';

/**
 * Task recurrence.
 *
 * A repeating task stays a normal task: it carries `recurrence` (mirrored in
 * `metadata.recurrence` so the server round-trips it) and, when it is marked
 * done, the next occurrence is created automatically.
 */
export const RECURRENCE_OPTIONS = [
  { key: 'none', label: 'Once' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekdays', label: 'Weekdays' },
  { key: 'weekly', label: 'Weekly' },
];

export function normalizeRecurrence(value) {
  return RECURRENCE_OPTIONS.some((option) => option.key === value) ? value : 'none';
}

/** Short label for task cards ("Daily", "Weekly", …); null when it does not repeat. */
export function recurrenceLabel(value) {
  const option = RECURRENCE_OPTIONS.find((item) => item.key === value);
  if (!option || option.key === 'none') return null;
  return option.label;
}

/** Ordinal of the following occurrence, or null for a one-off task. */
export function nextRecurrenceOrdinal(ordinal, recurrence) {
  switch (normalizeRecurrence(recurrence)) {
    case 'daily':
      return ordinal + 1;
    case 'weekly':
      return ordinal + 7;
    case 'weekdays': {
      let next = ordinal + 1;
      // Saturday = 6, Sunday = 0.
      while ([0, 6].includes(ordinalToDateInfo(next).weekdayIndex)) {
        next += 1;
      }
      return next;
    }
    default:
      return null;
  }
}
