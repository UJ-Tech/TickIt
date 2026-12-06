import { fireEvent, render } from '@testing-library/react-native';

import BoardsScreen from '../app/(tabs)/boards';
import { resetTasks } from '../store/tasks';

const mockUpdateBoard = jest.fn(async (_workspaceId, _boardId, updates) => ({
  board: { id: 'board-1', kind: 'kanban', ...updates },
}));
const mockDeleteBoard = jest.fn(async () => ({ deleted: true }));

jest.mock('../api/client', () => ({
  ...jest.requireActual('../api/client'),
  fetchBoards: jest.fn(async () => ({
    boards: [{ id: 'board-1', name: 'Studio Board', kind: 'kanban' }],
  })),
  fetchNotes: jest.fn(async () => ({ notes: [] })),
  fetchBoardColumns: jest.fn(async () => ({
    columns: [{ id: 'col-1', name: 'Backlog', position: 1 }],
  })),
  updateBoard: (...args) => mockUpdateBoard(...args),
  deleteBoard: (...args) => mockDeleteBoard(...args),
}));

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
  mockUpdateBoard.mockClear();
  mockDeleteBoard.mockClear();
});

test('renames the active board', async () => {
  const screen = await render(<BoardsScreen />);

  await fireEvent.press(await screen.findByLabelText('Manage this board'));

  await fireEvent.changeText(
    screen.getByLabelText('Board name'),
    'Renamed Board',
  );
  await fireEvent.press(screen.getByLabelText('Save board name'));

  expect(mockUpdateBoard).toHaveBeenCalledWith('ws-1', 'board-1', {
    name: 'Renamed Board',
  });
});

test('deletes the active board after a second tap', async () => {
  const screen = await render(<BoardsScreen />);

  await fireEvent.press(await screen.findByLabelText('Manage this board'));
  await fireEvent.press(screen.getByLabelText('Delete board'));
  await fireEvent.press(screen.getByLabelText('Confirm delete board'));

  expect(mockDeleteBoard).toHaveBeenCalledWith('ws-1', 'board-1');
});
