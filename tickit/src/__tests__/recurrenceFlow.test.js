import { nextRecurrenceOrdinal } from '../data/recurrence';
import { ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';
import {
  addTask,
  getSnapshot,
  resetTasks,
  toggleDone,
  updateTask,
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

test('a daily task keeps its block and schedules the next day when finished', async () => {
  const task = await addTask({
    title: 'Standup',
    ordinal: TODAY_ORDINAL,
    start: 9 * 60,
    deepMinutes: 30,
    recurrence: 'daily',
  });

  expect(task.startLabel).toBe('09:00 AM');
  expect(task.endLabel).toBe('09:30 AM');
  expect(task.recurrence).toBe('daily');
  expect(task.metadata.recurrence).toBe('daily');
  expect(task.meta).toContain('Daily');

  await toggleDone(task.id);

  const tasks = getSnapshot().tasks;
  const finished = tasks.find((item) => item.id === task.id);
  const next = tasks.find((item) => item.metadata?.recurring_from === task.id);

  expect(finished.status).toBe('done');
  expect(next).toBeDefined();
  expect(next.ordinal).toBe(TODAY_ORDINAL + 1);
  expect(next.recurrence).toBe('daily');
  expect(next.startLabel).toBe('09:00 AM');
  expect(next.title).toBe('Standup');
});

test('weekday repeats skip the weekend', async () => {
  // Find the next Friday from whatever day the suite runs on, instead of
  // assuming the anchor day is Sunday and hard-coding the offset.
  const daysUntilFriday =
    (5 - ordinalToDateInfo(TODAY_ORDINAL).weekdayIndex + 7) % 7;
  const friday = TODAY_ORDINAL + daysUntilFriday;
  expect(ordinalToDateInfo(friday).weekdayIndex).toBe(5);
  expect(nextRecurrenceOrdinal(friday, 'weekdays')).toBe(friday + 3);

  const task = await addTask({
    title: 'Inbox zero',
    ordinal: friday,
    start: 8 * 60 + 30,
    deepMinutes: 30,
    recurrence: 'weekdays',
  });

  await toggleDone(task.id);

  const next = getSnapshot().tasks.find(
    (item) => item.metadata?.recurring_from === task.id,
  );

  expect(next.ordinal).toBe(friday + 3);
  expect(ordinalToDateInfo(next.ordinal).weekdayIndex).toBe(1);
  expect(next.startLabel).toBe('08:30 AM');
});

test('editing a task moves the block and updates both labels and the repeat label', async () => {
  const task = await addTask({
    title: 'Move me',
    ordinal: TODAY_ORDINAL,
    start: 9 * 60,
    deepMinutes: 45,
  });

  expect(task.recurrence).toBe('none');

  await updateTask(task.id, {
    ordinal: TODAY_ORDINAL + 10,
    start: 13 * 60,
    recurrence: 'weekly',
  });

  const saved = getSnapshot().tasks.find((item) => item.id === task.id);

  expect(saved.ordinal).toBe(TODAY_ORDINAL + 10);
  expect(saved.startLabel).toBe('01:00 PM');
  expect(saved.endLabel).toBe('01:45 PM');
  expect(saved.metadata.recurrence).toBe('weekly');
  expect(saved.meta).toContain('Weekly');
});

test('turning a repeat off clears the stored rule', async () => {
  const task = await addTask({
    title: 'Gym',
    ordinal: TODAY_ORDINAL,
    start: 18 * 60,
    deepMinutes: 60,
    recurrence: 'weekly',
  });

  await updateTask(task.id, { recurrence: 'none' });

  const saved = getSnapshot().tasks.find((item) => item.id === task.id);

  expect(saved.recurrence).toBe('none');
  expect(saved.metadata.recurrence).toBeUndefined();
  expect(saved.meta).not.toContain('Weekly');
});
