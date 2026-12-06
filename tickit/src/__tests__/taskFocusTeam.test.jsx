import { fireEvent, render } from '@testing-library/react-native';

import TaskFocusScreen from '../app/task-focus';
import { getSnapshot, resetTasks } from '../store/tasks';

const mockFetchTaskComments = jest.fn(async () => ({
  comments: [
    {
      id: 'c1',
      user_id: 'u1',
      content: 'The gutter spec is ready for review.',
      created_at: new Date().toISOString(),
    },
  ],
}));

const mockCreateTaskComment = jest.fn(async (_workspaceId, _taskId, body) => ({
  comment: {
    id: 'c2',
    user_id: 'u1',
    content: body.content,
    created_at: new Date().toISOString(),
  },
}));

jest.mock('../api/client', () => ({
  ...jest.requireActual('../api/client'),
  fetchTaskComments: (...args) => mockFetchTaskComments(...args),
  createTaskComment: (...args) => mockCreateTaskComment(...args),
}));

jest.mock('../store/members', () => ({
  hydrateMembers: jest.fn(async () => ({})),
  useMembers: () => ({
    workspaceId: 'ws-1',
    ready: true,
    members: [
      { id: 'u1', name: 'Ada Lovelace', job_title: 'Engineer', role: 'member' },
      { id: 'u2', name: 'Grace Hopper', job_title: null, role: 'admin' },
    ],
  }),
}));

jest.mock('../store/workspace', () => ({
  useWorkspace: () => ({ id: 'ws-1', name: 'Studio' }),
  getWorkspaceSnapshot: () => ({ id: 'ws-1', name: 'Studio' }),
}));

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
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ id: 'draft-shells' }),
}));

jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View, Circle: View };
});

beforeEach(() => {
  resetTasks();
  mockFetchTaskComments.mockClear();
  mockCreateTaskComment.mockClear();
});

test('shows the workspace roster instead of invented collaborators', async () => {
  const screen = await render(<TaskFocusScreen />);

  // Ada appears twice: once in the roster, once as the comment author.
  expect(screen.getAllByText('Ada Lovelace').length).toBeGreaterThan(0);
  expect(screen.getByText('Grace Hopper')).toBeTruthy();
  expect(screen.queryByText('Marcus Chen')).toBeNull();
  expect(screen.getByText('2 members')).toBeTruthy();
});

test('loads the task comment thread and shows the author', async () => {
  const screen = await render(<TaskFocusScreen />);

  expect(mockFetchTaskComments).toHaveBeenCalledWith('ws-1', 'draft-shells');
  expect(
    screen.getByText('The gutter spec is ready for review.'),
  ).toBeTruthy();
});

test('adds a subtask that persists to task metadata', async () => {
  const screen = await render(<TaskFocusScreen />);

  await fireEvent.changeText(
    screen.getByLabelText('New subtask'),
    'Check the dock buffer',
  );
  await fireEvent.press(screen.getByLabelText('Add subtask'));

  const saved = getSnapshot().tasks.find((task) => task.id === 'draft-shells');

  expect(saved.metadata.checklist).toHaveLength(1);
  expect(saved.metadata.checklist[0].label).toBe('Check the dock buffer');
  expect(saved.metadata.checklist[0].done).toBe(false);
});
