/**
 * Calendar helpers shared by Today, Timeline, and Search.
 *
 * The demo window still uses ordinals so the task data stays simple, but the
 * ordinals are anchored to the real current day: ordinal 23 is always today.
 * That keeps the highlighted day, week rows, and month grids in sync with the
 * device date instead of a fixed prototype month.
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

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (value) => String(value).padStart(2, '0');

const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const daysBetween = (from, to) =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

/** Ordinal 23 is the real current day. */
export const TODAY_ORDINAL = 23;

/**
 * Three weeks of history and a full year of planning ahead. The window used to
 * be five weeks forward, which is why the app could not schedule beyond
 * tomorrow: any ordinal past 60 had no date, no month, and no strip cell.
 */
export const WINDOW_DAYS = TODAY_ORDINAL + 366;
export const MAX_ORDINAL = WINDOW_DAYS - 1;

const TODAY = startOfDay(new Date());

const dateForOrdinal = (ordinal) => addDays(TODAY, ordinal - TODAY_ORDINAL);

/** Convert a day ordinal into display metadata backed by a real date. */
export function ordinalToDateInfo(ordinal) {
  const date = dateForOrdinal(ordinal);
  const day = date.getDate();
  const monthIndex = date.getMonth();
  const year = date.getFullYear();

  return {
    ordinal,
    day,
    month: monthIndex + 1,
    year,
    monthLabel: `${MONTH_LONG[monthIndex]} ${year}`,
    monthShort: MONTH_SHORT[monthIndex],
    key: `${year}-${pad(monthIndex + 1)}-${pad(day)}`,
    weekdayIndex: date.getDay(),
  };
}

/** Ordinal that contains a real date. */
export function ordinalForDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return TODAY_ORDINAL;
  }
  return TODAY_ORDINAL + daysBetween(TODAY, date);
}

/** Carousel range: the whole demo window. */
export const CAROUSEL_DAYS = Array.from({ length: WINDOW_DAYS }, (_, index) =>
  ordinalToDateInfo(index),
);

/** The 7 days of the week that contains `ordinal` (Sunday first). */
export function weekDaysFor(ordinal) {
  const start = ordinal - ordinalToDateInfo(ordinal).weekdayIndex;
  return Array.from({ length: 7 }, (_, index) =>
    ordinalToDateInfo(start + index),
  );
}

const buildMonthSequence = () => {
  const first = dateForOrdinal(0);
  const last = dateForOrdinal(MAX_ORDINAL);
  const cursor = new Date(first.getFullYear(), first.getMonth(), 1);
  const finalMonth = new Date(last.getFullYear(), last.getMonth(), 1);
  const months = [];

  while (cursor <= finalMonth) {
    const year = cursor.getFullYear();
    const monthIndex = cursor.getMonth();

    months.push({
      month: monthIndex + 1,
      year,
      label: `${MONTH_LONG[monthIndex]} ${year}`,
      short: MONTH_SHORT[monthIndex],
      firstOrdinal: TODAY_ORDINAL + daysBetween(TODAY, cursor),
      days: new Date(year, monthIndex + 1, 0).getDate(),
    });

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
};

/** Months touched by the demo window, in calendar order. */
export const MONTH_SEQUENCE = buildMonthSequence();

/**
 * Display metadata for any calendar month, independent of the built-in window.
 * Used by the date picker, which can page through months freely.
 */
export function monthMeta(year, monthIndex) {
  return {
    month: monthIndex + 1,
    year,
    label: `${MONTH_LONG[monthIndex]} ${year}`,
    short: MONTH_SHORT[monthIndex],
    firstOrdinal: ordinalForDate(new Date(year, monthIndex, 1)),
    days: new Date(year, monthIndex + 1, 0).getDate(),
  };
}

export function monthMetaForOrdinal(ordinal) {
  return (
    MONTH_SEQUENCE.find(
      (meta) =>
        ordinal >= meta.firstOrdinal && ordinal < meta.firstOrdinal + meta.days,
    ) ?? MONTH_SEQUENCE[0]
  );
}

/** Build a Sunday-first calendar grid for a month meta entry. */
export function monthCellsFor(meta) {
  const leading = ordinalToDateInfo(meta.firstOrdinal).weekdayIndex;
  const cells = [];

  for (let index = 0; index < leading; index += 1) {
    cells.push({
      blank: true,
      key: `blank-${meta.year}-${meta.month}-start-${index}`,
    });
  }

  for (let index = 0; index < meta.days; index += 1) {
    cells.push({
      ...ordinalToDateInfo(meta.firstOrdinal + index),
      blank: false,
    });
  }

  const trailing = (7 - (cells.length % 7)) % 7;
  for (let index = 0; index < trailing; index += 1) {
    cells.push({
      blank: true,
      key: `blank-${meta.year}-${meta.month}-end-${index}`,
    });
  }

  return cells;
}
