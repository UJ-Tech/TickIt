import { fireEvent, render } from '@testing-library/react-native';

import QuickAddScreen from '../app/quick-add';
import { ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';
import { getSnapshot, resetTasks } from '../store/tasks';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

// @expo/vector-icons pulls expo-font -> expo-asset, which Metro resolves but
// the Node test resolver does not need for this flow.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: ({ children }) => children,
}));

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
}));

beforeEach(() => {
  resetTasks();
  mockBack.mockClear();
});

test('saves a task on the chosen date with a daily repeat', async () => {
  const view = await render(<QuickAddScreen />);
  const tomorrow = ordinalToDateInfo(TODAY_ORDINAL + 1);

  await fireEvent.changeText(
    view.getByLabelText('Task title'),
    'Plan the sprint',
  );

  await fireEvent.press(view.getByLabelText('Pick another date and time'));
  await fireEvent.press(
    view.getByLabelText(`${tomorrow.day} ${tomorrow.monthShort}`),
  );
  await fireEvent.press(view.getByLabelText('Set date and time'));

  await fireEvent.press(view.getByLabelText('Daily'));
  await fireEvent.press(view.getByLabelText('Add task'));

  const saved = getSnapshot().tasks.find(
    (task) => task.title === 'Plan the sprint',
  );

  expect(saved).toBeDefined();
  expect(saved.ordinal).toBe(TODAY_ORDINAL + 1);
  expect(saved.recurrence).toBe('daily');
  expect(saved.metadata.recurrence).toBe('daily');
  expect(saved.meta).toContain('Daily');
  expect(saved.startLabel).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
  expect(saved.endLabel).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
  expect(mockBack).toHaveBeenCalled();
});

test('a one-off task keeps its time and stores no repeat rule', async () => {
  const view = await render(<QuickAddScreen />);

  await fireEvent.changeText(view.getByLabelText('Task title'), 'Call the bank');

  await fireEvent.press(view.getByLabelText('Pick another date and time'));
  await fireEvent.press(view.getByLabelText('Later start time'));
  await fireEvent.press(view.getByLabelText('Set date and time'));
  await fireEvent.press(view.getByLabelText('Add task'));

  const saved = getSnapshot().tasks.find(
    (task) => task.title === 'Call the bank',
  );

  expect(saved.ordinal).toBe(TODAY_ORDINAL);
  expect(saved.recurrence).toBe('none');
  expect(saved.metadata.recurrence).toBeUndefined();
});
