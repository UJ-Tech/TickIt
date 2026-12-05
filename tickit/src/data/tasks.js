/**
 * Shared demo data for Today + Timeline.
 *
 * The prototype is October 2024, arranged so that the 24th is a Tuesday:
 * October 1 is a Sunday and weekday index = ordinal % 7 (Sun = 0).
 * Ordinals keep date math simple across the October/November boundary.
 */

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export const WEEKDAY_MIN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const SAMPLE_MONTH = {
  year: 2024,
  monthIndex: 9,
  label: 'October 2024',
  short: 'Oct',
};

const pad = (value) => String(value).padStart(2, '0');

/** Convert a day ordinal (Oct 1 = 0) into display metadata. */
export function ordinalToDateInfo(ordinal) {
  if (ordinal < 31) {
    const day = ordinal + 1;
    return {
      ordinal,
      day,
      month: 10,
      monthLabel: SAMPLE_MONTH.label,
      monthShort: SAMPLE_MONTH.short,
      key: `2024-10-${pad(day)}`,
      weekdayIndex: ordinal % 7,
    };
  }

  const day = ordinal - 30;
  return {
    ordinal,
    day,
    month: 11,
    monthLabel: 'November 2024',
    monthShort: 'Nov',
    key: `2024-11-${pad(day)}`,
    weekdayIndex: ordinal % 7,
  };
}

export function dateInfoFor(day, month = 10) {
  return ordinalToDateInfo(month === 10 ? day - 1 : 30 + day);
}

/** Oct 24 is the "today" used by the prototype. */
export const TODAY_ORDINAL = 23;

/** Carousel range: Oct 14 → Nov 6, enough to swipe around today. */
export const CAROUSEL_DAYS = Array.from({ length: 24 }, (_, index) =>
  ordinalToDateInfo(13 + index),
);

/** The 7 days of the week that contains `ordinal` (Sunday first). */
export function weekDaysFor(ordinal) {
  const start = ordinal - (ordinal % 7);
  return Array.from({ length: 7 }, (_, index) =>
    ordinalToDateInfo(start + index),
  );
}

/** October grid, Sunday first. Padded to a clean 5 × 7 grid. */
export const MONTH_CELLS = [
  ...Array.from({ length: 31 }, (_, index) => ({
    ...ordinalToDateInfo(index),
    blank: false,
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    blank: true,
    key: `blank-${index}`,
  })),
];

export const SEED_TASKS = [
  {
    id: 'design-sync',
    ordinal: 23,
    start: 570,
    startLabel: '09:30 AM',
    endLabel: '10:15 AM',
    kind: 'meeting',
    variant: 'tertiary',
    status: 'joined',
    title: 'Product Design Sync',
    description:
      'Reviewing design tokens, core layout alignment, and sprint commitments.',
    meta: 'Google Meet • 45m',
    priority: 'normal',
    deepMinutes: 45,
    people: ['M', 'L', 'C'],
    extraPeople: 3,
    workspace: 'Design Core',
  },
  {
    id: 'draft-shells',
    ordinal: 23,
    start: 660,
    startLabel: '11:00 AM',
    endLabel: '12:30 PM',
    kind: 'focus',
    variant: 'primary',
    status: 'scheduled',
    badge: 'Urgent Focus',
    title: 'Draft high-fidelity mobile shells for Tickit',
    description: 'Deep Work Engine • 1h 30m allocated block',
    meta: 'Deep Work • 90m',
    priority: 'urgent',
    deepMinutes: 90,
    people: ['S', 'D'],
    workspace: 'Design Core',
  },
  {
    id: 'lunch',
    ordinal: 23,
    start: 750,
    startLabel: '12:30 PM',
    endLabel: '01:15 PM',
    kind: 'break',
    variant: 'break',
    status: 'break',
    title: 'Lunch & Recharge',
    description: 'Step away from the screen.',
    meta: '45m rest block',
    priority: 'normal',
    deepMinutes: 0,
    workspace: 'Personal',
  },
  {
    id: 'client-signoff',
    ordinal: 23,
    start: 840,
    startLabel: '02:00 PM',
    endLabel: '02:45 PM',
    kind: 'signoff',
    variant: 'light',
    status: 'ready',
    title: 'Client A Sprint Signoff',
    description:
      'Presenting completed navigation architecture and live interactive prototypes.',
    meta: 'Design Review • 45m',
    footer: 'Deck Prepared',
    priority: 'normal',
    deepMinutes: 60,
    workspace: 'Design Core',
  },
  {
    id: 'recipe-trigger',
    ordinal: 23,
    start: 930,
    startLabel: '03:30 PM',
    endLabel: '04:00 PM',
    kind: 'recipe',
    variant: 'light',
    status: 'draft',
    title: 'Review Cross-Workspace Recipe trigger',
    description:
      'Verify webhook automations between workspace dispatch and developer boards.',
    meta: 'Client A → Ops B • 30m',
    footer: 'Tickit System Guidelines',
    priority: 'urgent',
    deepMinutes: 30,
    workspace: 'Ops B',
  },
  {
    id: 'wrap-up',
    ordinal: 23,
    start: 1020,
    startLabel: '05:00 PM',
    endLabel: '05:30 PM',
    kind: 'wrap',
    variant: 'axis',
    status: 'scheduled',
    title: 'Wrap up',
    description: 'Close the loop and plan tomorrow.',
    meta: '30m',
    priority: 'normal',
    deepMinutes: 0,
    workspace: 'Design Core',
  },
  {
    id: 'weekly-kickoff',
    ordinal: 21,
    start: 540,
    startLabel: '09:00 AM',
    endLabel: '09:30 AM',
    kind: 'meeting',
    variant: 'tertiary',
    status: 'done',
    title: 'Weekly Kickoff',
    description: 'Align on sprint goals and blockers.',
    meta: 'Google Meet • 30m',
    priority: 'normal',
    deepMinutes: 0,
    people: ['M', 'L', 'C'],
    extraPeople: 1,
    workspace: 'Design Core',
  },
  {
    id: 'brand-audit',
    ordinal: 21,
    start: 660,
    startLabel: '11:00 AM',
    endLabel: '12:30 PM',
    kind: 'focus',
    variant: 'primary',
    status: 'scheduled',
    title: 'Brand audit notes',
    description: 'Capture gaps between the brand book and shipped UI.',
    meta: 'Deep Work • 90m',
    priority: 'normal',
    deepMinutes: 90,
    people: ['L'],
    workspace: 'Design Core',
  },
  {
    id: 'tray-triage',
    ordinal: 22,
    start: 600,
    startLabel: '10:00 AM',
    endLabel: '11:00 AM',
    kind: 'focus',
    variant: 'primary',
    status: 'done',
    title: 'Incoming tray triage',
    description: 'Clear approvals and route anything that can wait.',
    meta: 'Triage • 60m',
    priority: 'normal',
    deepMinutes: 60,
    people: ['S'],
    workspace: 'Ops B',
  },
  {
    id: 'client-followup',
    ordinal: 22,
    start: 870,
    startLabel: '02:30 PM',
    endLabel: '03:00 PM',
    kind: 'signoff',
    variant: 'light',
    status: 'ready',
    title: 'Client A follow-up',
    description: 'Send the revised handoff notes.',
    meta: 'Async • 30m',
    priority: 'normal',
    deepMinutes: 0,
    workspace: 'Ops B',
  },
  {
    id: 'design-critique',
    ordinal: 24,
    start: 600,
    startLabel: '10:00 AM',
    endLabel: '11:00 AM',
    kind: 'meeting',
    variant: 'tertiary',
    status: 'scheduled',
    title: 'Design critique',
    description: 'Review the new mobile shells together.',
    meta: 'Studio Room • 60m',
    priority: 'normal',
    deepMinutes: 0,
    people: ['L', 'C'],
    extraPeople: 2,
    workspace: 'Design Core',
  },
  {
    id: 'token-cleanup',
    ordinal: 24,
    start: 780,
    startLabel: '01:00 PM',
    endLabel: '03:00 PM',
    kind: 'focus',
    variant: 'primary',
    status: 'scheduled',
    title: 'Token cleanup pass',
    description: 'Remove duplicate colour and spacing tokens.',
    meta: 'Deep Work • 120m',
    priority: 'normal',
    deepMinutes: 120,
    people: ['S'],
    workspace: 'Design Core',
  },
  {
    id: 'sprint-planning',
    ordinal: 27,
    start: 540,
    startLabel: '09:00 AM',
    endLabel: '10:30 AM',
    kind: 'meeting',
    variant: 'tertiary',
    status: 'scheduled',
    title: 'Sprint planning',
    description: 'Shape the next two weeks of work.',
    meta: 'Google Meet • 90m',
    priority: 'normal',
    deepMinutes: 0,
    people: ['M', 'L', 'C', 'D'],
    extraPeople: 2,
    workspace: 'Design Core',
  },
  {
    id: 'q4-roadmap',
    ordinal: 28,
    start: 660,
    startLabel: '11:00 AM',
    endLabel: '01:00 PM',
    kind: 'focus',
    variant: 'primary',
    status: 'draft',
    title: 'Q4 roadmap draft',
    description: 'Turn the workshop notes into a first draft.',
    meta: 'Deep Work • 120m',
    priority: 'urgent',
    deepMinutes: 120,
    people: ['S'],
    workspace: 'Design Core',
  },
  {
    id: 'monthly-review',
    ordinal: 29,
    start: 900,
    startLabel: '03:00 PM',
    endLabel: '04:00 PM',
    kind: 'signoff',
    variant: 'light',
    status: 'ready',
    title: 'Monthly review',
    description: 'Share progress and pick next month’s bets.',
    meta: 'Studio Room • 60m',
    priority: 'normal',
    deepMinutes: 0,
    workspace: 'Design Core',
  },
];

export function tasksForOrdinal(tasks, ordinal, { includeBreaks = true } = {}) {
  return tasks
    .filter((task) => task.ordinal === ordinal)
    .filter((task) => includeBreaks || !['break', 'wrap'].includes(task.kind))
    .slice()
    .sort((a, b) => a.start - b.start);
}

export function formatDeepMinutes(minutes) {
  if (!minutes) return '0m';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  if (!rest) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function isDoneStatus(status) {
  return status === 'done' || status === 'approved';
}

export function isOnTrackStatus(status) {
  return status === 'done' || status === 'approved' || status === 'joined';
}
