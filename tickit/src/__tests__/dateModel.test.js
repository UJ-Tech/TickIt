import {
  daysBetweenKeys,
  MAX_ORDINAL,
  ordinalForDate,
  ordinalToDateInfo,
  TODAY_ORDINAL,
  todayKey,
} from '../data/calendar';
import { tasksForOrdinal } from '../data/tasks';
import {
  addTask,
  getSnapshot,
  handleDayRollover,
  mapRemoteTask,
  rebaseTask,
  resetTasks,
} from '../store/tasks';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

beforeEach(() => {
  resetTasks();
});

test('day keys count whole days in both directions', () => {
  expect(daysBetweenKeys('2026-11-28', '2026-12-02')).toBe(4);
  expect(daysBetweenKeys('2026-12-02', '2026-11-28')).toBe(-4);
  expect(daysBetweenKeys('2024-02-28', '2024-03-01')).toBe(2);
  expect(daysBetweenKeys(null, '2026-12-02')).toBe(0);
});

test('the ordinal window still lines up with the real day', () => {
  const today = ordinalToDateInfo(TODAY_ORDINAL);

  expect(today.key).toBe(todayKey());
  expect(today.weekdayIndex).toBe(new Date().getDay());
  expect(ordinalToDateInfo(MAX_ORDINAL).ordinal).toBe(MAX_ORDINAL);
});

test('a task dated years ahead stays reachable instead of vanishing', () => {
  const far = new Date();
  far.setFullYear(far.getFullYear() + 5);

  expect(ordinalForDate(far)).toBe(MAX_ORDINAL);
  expect(MAX_ORDINAL).toBeGreaterThan(TODAY_ORDINAL + 700);
});

test('rebase slides an ordinal and clamps at the window edges', () => {
  expect(rebaseTask({ id: 'a', ordinal: TODAY_ORDINAL }, 1).ordinal).toBe(
    TODAY_ORDINAL - 1,
  );
  expect(rebaseTask({ id: 'b', ordinal: 2 }, 5).ordinal).toBe(0);

  const undated = { id: 'c', ordinal: null };
  expect(rebaseTask(undated, 3)).toBe(undated);
});

test('a task with no due date is not invented onto today at 9:00 AM', () => {
  const mapped = mapRemoteTask(
    { id: 'inbox-1', title: 'Inbox note', status: 'todo' },
    'Work',
  );

  expect(mapped.ordinal).toBeNull();
  expect(mapped.start).toBeNull();
  expect(mapped.startLabel).toBe('Anytime');
  expect(tasksForOrdinal([mapped], TODAY_ORDINAL)).toHaveLength(0);
});

test('a scheduled remote task keeps its real day and time', () => {
  const due = new Date();
  due.setDate(due.getDate() + 3);
  due.setHours(14, 30, 0, 0);

  const mapped = mapRemoteTask(
    {
      id: 'review-1',
      title: 'Review',
      due_at: due.toISOString(),
      status: 'todo',
    },
    'Work',
  );

  expect(mapped.ordinal).toBe(ordinalForDate(due));
  expect(mapped.startLabel).toBe('02:30 PM');
});

test('a midnight rollover moves stored tasks with the calendar', async () => {
  const task = await addTask({
    title: 'Tomorrow standup',
    ordinal: TODAY_ORDINAL + 1,
    start: 9 * 60,
    deepMinutes: 30,
  });
  const count = getSnapshot().tasks.length;

  handleDayRollover(1);

  const moved = getSnapshot().tasks.find((item) => item.id === task.id);

  expect(moved.ordinal).toBe(TODAY_ORDINAL);
  expect(getSnapshot().tasks).toHaveLength(count);
});
