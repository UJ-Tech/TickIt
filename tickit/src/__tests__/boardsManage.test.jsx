import { fireEvent, render } from '@testing-library/react-native';

import BoardsScreen from '../app/(tabs)/boards';
import { getBoardsSnapshot, resetBoards } from '../store/boards';
import { resetNotes } from '../store/notes';
import { getSyncSnapshot, resetSync } from '../store/sync';
import { resetTasks } from '../store/tasks';

jest.mock('../api/client', () => ({
  ...jest.requireActual('../api/client'),
  fetchBoards: jest.fn(async () => ({
    boards: [{ id: 'board-1', title: 'Studio Board', kind: 'kanban', version: 3 }],
  })),
  fetchNotes: jest.fn(async () => ({ notes: [] })),
  fetchBoardColumns: jest.fn(async () => ({
    columns: [{ id: 'col-1', title: 'Backlog', position: 1 }],
  })),
}));

jest.mock('../api/session', () => ({
  getAccessToken: () => 'test-token',
  refreshAccessToken: jest.fn(async () => null),
}));

// Keep the queue, but never reach the network from a unit test.
jest.mock('../store/sync', () => {
  const actual = jest.requireActual('../store/sync');
  return {
    ...actual,
    scheduleSync: jest.fn(async () => ({ ok: true })),
  };
});

jest.mock('../store/workspace', () => ({
  useWorkspace: () => ({ id: 'ws-1', name: 'Studio', mode: 'team' }),
  getWorkspaceSnapshot: () => ({ id: 'ws-1', name: 'Studio' }),
}));

// @expo/vector-icons pulls expo-font -> expo-asset, which the Node test
// resolver cannot load; the flow under test does not need real glyphs.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  usePathname: () => '/boards',
}));

beforeEach(() => {
  resetTasks();
  resetNotes();
  resetBoards();
  resetSync();
});

const boardWrite = (operation) =>
  getSyncSnapshot().outbox.find(
    (item) => item.entityType === 'board' && item.operation === operation,
  );

test('renames the active board in the store and queues the write', async () => {
  const screen = await render(<BoardsScreen />);

  await fireEvent.press(await screen.findByLabelText('Manage this board'));

  await fireEvent.changeText(
    screen.getByLabelText('Board name'),
    'Renamed Board',
  );
  await fireEvent.press(screen.getByLabelText('Save board name'));

  const [board] = getBoardsSnapshot().boards;
  expect(board.title).toBe('Renamed Board');

  // The API only accepts `title`; sending `name` was rejected with a 422.
  expect(boardWrite('upsert').payload).toEqual({ title: 'Renamed Board' });
});

test('deletes the active board after a second tap', async () => {
  const screen = await render(<BoardsScreen />);

  await fireEvent.press(await screen.findByLabelText('Manage this board'));
  await fireEvent.press(screen.getByLabelText('Delete board'));
  await fireEvent.press(screen.getByLabelText('Confirm delete board'));

  expect(getBoardsSnapshot().boards).toHaveLength(0);
  expect(boardWrite('delete')).toBeDefined();
});
