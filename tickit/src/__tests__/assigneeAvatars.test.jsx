import { render } from '@testing-library/react-native';

import TodayScreen from '../app/(tabs)/today';
import TimelineScreen from '../app/(tabs)/timeline';
import { withAssigneeInitials } from '../utils/assignees';
import { initialsFor } from '../utils/initials';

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
  usePathname: () => '/today',
}));

jest.mock('../store/workspace', () => ({
  useWorkspace: () => ({ id: 'ws-1', name: 'Studio', mode: 'team' }),
  getWorkspaceSnapshot: () => ({ id: 'ws-1', name: 'Studio' }),
}));

jest.mock('../store/tasks', () => ({
  hydrateTasks: jest.fn(),
  approveTask: jest.fn(),
  retrySync: jest.fn(),
  toggleDone: jest.fn(),
  useTasks: () => ({
    tasks: [
      {
        id: 'task-1',
        title: 'Draft the launch note',
        description: 'One page for the team.',
        status: 'ready',
        kind: 'focus',
        priority: 'normal',
        ordinal: 23,
        start: 600,
        deepMinutes: 30,
        source: 'remote',
        assigneeId: 'member-1',
      },
    ],
    syncState: 'synced',
    pending: {},
  }),
}));

jest.mock('../store/members', () => ({
  hydrateMembers: jest.fn(),
  useMembers: () => ({
    members: [{ id: 'member-1', name: 'Ada Lovelace', role: 'owner' }],
    ready: true,
  }),
}));

test('initials come from the first two words', () => {
  expect(initialsFor('Ada Lovelace')).toBe('AL');
  expect(initialsFor('grace')).toBe('G');
  expect(initialsFor('  ')).toBe('?');
});

test('assigned tasks carry their assignee initials and name', () => {
  const tasks = withAssigneeInitials(
    [{ id: 'a', assigneeId: 'member-1' }, { id: 'b' }],
    [{ id: 'member-1', name: 'Ada Lovelace' }],
  );

  expect(tasks[0]).toMatchObject({
    people: ['AL'],
    peopleLabel: 'Ada Lovelace',
  });
  expect(tasks[1].people).toBeUndefined();
});

test('an unknown assignee is left alone instead of showing a wrong avatar', () => {
  const tasks = withAssigneeInitials(
    [{ id: 'a', assigneeId: 'member-9' }],
    [{ id: 'member-1', name: 'Ada Lovelace' }],
  );

  expect(tasks[0].people).toBeUndefined();
});

test('Today shows the assignee avatar on the task card', async () => {
  const screen = await render(<TodayScreen />);

  expect(await screen.findByLabelText('Assigned to Ada Lovelace')).toBeTruthy();
});

test('Timeline shows the assignee avatar on the focus block', async () => {
  const screen = await render(<TimelineScreen />);

  expect(await screen.findByLabelText('Assigned to Ada Lovelace')).toBeTruthy();
});
