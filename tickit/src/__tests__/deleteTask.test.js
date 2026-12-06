import { TODAY_ORDINAL } from '../data/calendar';
import { addTask, getSnapshot, removeTask, resetTasks } from '../store/tasks';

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

test('deleting a task removes it from the day, not just from the screen', async () => {
  const task = await addTask({
    title: 'Throw me away',
    ordinal: TODAY_ORDINAL,
    start: 10 * 60,
    deepMinutes: 30,
  });

  expect(getSnapshot().tasks.some((item) => item.id === task.id)).toBe(true);

  await removeTask(task.id);

  expect(getSnapshot().tasks.some((item) => item.id === task.id)).toBe(false);
});

test('deleting an unknown task changes nothing', async () => {
  const before = getSnapshot().tasks.length;

  await removeTask('not-a-real-task');

  expect(getSnapshot().tasks.length).toBe(before);
});
