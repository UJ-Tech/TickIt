/**
 * Calendar helpers shared by Today, Timeline, and Search.
 *
 * Day "ordinals" are 0-based offsets inside a rolling window whose 23rd cell is
 * always the current day, so screens can index day strips and month grids with
 * plain numbers. The anchor is not frozen at module load: leaving the app open
 * past midnight (or resuming it the next morning) rebases it through
 * `refreshCalendarAnchor`, and the task store slides its ordinals to match, so
 * "today" never drifts onto yesterday and an offline cache written yesterday
 * still lands on the right day.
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

/** Ordinal 23 is the current day. */
export const TODAY_ORDINAL = 23;

/**
 * Three weeks of history and two years of planning ahead. The window used to be
 * five weeks forward, which is why the app could not schedule beyond tomorrow;
 * any ordinal past 60 had no date, no month, and no strip cell.
 */
export const WINDOW_DAYS = TODAY_ORDINAL + 732;
export const MAX_ORDINAL = WINDOW_DAYS - 1;

/** The day the ordinals are currently anchored to. Moved by rollover. */
let today = startOfDay(new Date());

const dateForOrdinal = (ordinal) => addDays(today, ordinal - TODAY_ORDINAL);

/** Local `YYYY-MM-DD` key for a date (defaults to now). */
export function dayKeyFor(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's local `YYYY-MM-DD` key. */
export function todayKey() {
  return dayKeyFor(new Date());
}

const parseDayKey = (key) => {
  const [year, month, day] = String(key ?? '')
    .split('-')
    .map(Number);

  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

/**
 * Whole days from one `YYYY-MM-DD` key to another. Positive means `to` is
 * later. Unparseable keys report 0 so a legacy cache is treated as current.
 */
export function daysBetweenKeys(fromKey, toKey) {
  const from = parseDayKey(fromKey);
  const to = parseDayKey(toKey);
  if (!from || !to) return 0;
  return daysBetween(from, to);
}

/**
 * Display metadata backed by a real local calendar day.
 *
 * Keep this separate from the ordinal window. A month grid is a calendar
 * first and a planning-window selector second; deriving every cell from a
 * clamped ordinal made dates at the window boundary repeat in the wrong
 * weekday column (most visibly Sunday rendering as Saturday).
 */
function dateToInfo(date, ordinal = ordinalForDate(date)) {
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
    key: dayKeyFor(date),
    weekdayIndex: date.getDay(),
  };
}

/** Convert a day ordinal into display metadata backed by a real date. */
export function ordinalToDateInfo(ordinal) {
  return dateToInfo(dateForOrdinal(ordinal), ordinal);
}

/**
 * Ordinal that contains a real date.
 *
 * Clamped to the window: a task dated three years out lands on the last cell
 * instead of producing an ordinal no screen can reach.
 */
export function ordinalForDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return TODAY_ORDINAL;
  }

  const ordinal = TODAY_ORDINAL + daysBetween(today, date);
  return Math.min(MAX_ORDINAL, Math.max(0, ordinal));
}

const buildCarousel = () =>
  Array.from({ length: WINDOW_DAYS }, (_, index) => ordinalToDateInfo(index));

/** Carousel range: the whole demo window, one entry per ordinal. */
export const CAROUSEL_DAYS = buildCarousel();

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
      firstOrdinal: TODAY_ORDINAL + daysBetween(today, cursor),
      days: new Date(year, monthIndex + 1, 0).getDate(),
    });

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
};

/** Months touched by the window, in calendar order. */
export const MONTH_SEQUENCE = buildMonthSequence();

/**
 * Re-anchor the calendar to the device's current day.
 *
 * Returns how many days the anchor moved (0 when nothing changed). The exported
 * arrays are rebuilt in place so components that captured them keep working.
 */
export function refreshCalendarAnchor() {
  const next = startOfDay(new Date());
  const shift = daysBetween(today, next);

  if (shift === 0) return 0;

  today = next;

  const days = buildCarousel();
  CAROUSEL_DAYS.splice(0, CAROUSEL_DAYS.length, ...days);

  const months = buildMonthSequence();
  MONTH_SEQUENCE.splice(0, MONTH_SEQUENCE.length, ...months);

  return shift;
}

/**
 * Display metadata for any calendar month, independent of the built-in window.
 * Used by the date picker, which can page through months freely.
 */
export function monthMeta(year, monthIndex) {
  const firstDate = new Date(year, monthIndex, 1);
  const firstOrdinal = TODAY_ORDINAL + daysBetween(today, firstDate);
  const days = new Date(year, monthIndex + 1, 0).getDate();

  return {
    month: monthIndex + 1,
    year,
    label: `${MONTH_LONG[monthIndex]} ${year}`,
    short: MONTH_SHORT[monthIndex],
    // This intentionally is not clamped. Consumers use it to decide whether
    // a month overlaps the picker range, while individual cells retain their
    // actual weekday and date.
    firstOrdinal,
    lastOrdinal: firstOrdinal + days - 1,
    days,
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
  const firstDate = new Date(meta.year, meta.month - 1, 1);
  const leading = firstDate.getDay();
  const cells = [];

  for (let index = 0; index < leading; index += 1) {
    cells.push({
      blank: true,
      key: `blank-${meta.year}-${meta.month}-start-${index}`,
    });
  }

  for (let index = 0; index < meta.days; index += 1) {
    const date = new Date(meta.year, meta.month - 1, index + 1);
    const ordinal = TODAY_ORDINAL + daysBetween(today, date);
    cells.push({
      ...dateToInfo(date, ordinal),
      blank: false,
      disabled: ordinal < 0 || ordinal > MAX_ORDINAL,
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
