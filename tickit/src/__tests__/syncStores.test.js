import {
  decideApprovalLocal,
  getApprovalsSnapshot,
  requestApproval,
  resetApprovals,
} from '../store/approvals';
import { getNotesSnapshot, removeNote, resetNotes, saveNote } from '../store/notes';
import { getSyncSnapshot, resetSync } from '../store/sync';

jest.mock('../api/client', () => ({
  ...jest.requireActual('../api/client'),
  fetchNotes: jest.fn(async () => ({ notes: [] })),
  fetchApprovals: jest.fn(async () => ({ approvals: [] })),
}));

jest.mock('../api/session', () => ({
  getAccessToken: () => 'test-token',
  refreshAccessToken: jest.fn(async () => null),
}));

jest.mock('../store/sync', () => {
  const actual = jest.requireActual('../store/sync');
  return {
    ...actual,
    scheduleSync: jest.fn(async () => ({ ok: true })),
  };
});

jest.mock('../store/workspace', () => ({
  useWorkspace: () => ({ id: 'ws-1', name: 'Studio' }),
  getWorkspaceSnapshot: () => ({ id: 'ws-1', name: 'Studio' }),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const outboxFor = (entityType) =>
  getSyncSnapshot().outbox.filter((item) => item.entityType === entityType);

beforeEach(() => {
  resetNotes();
  resetApprovals();
  resetSync();
});

test('creating a note writes it locally and queues one upsert', async () => {
  const result = await saveNote({ title: 'Launch notes', content: 'body' });

  expect(result.ok).toBe(true);
  expect(getNotesSnapshot().notes).toHaveLength(1);
  expect(getNotesSnapshot().notes[0].title).toBe('Launch notes');

  const [operation] = outboxFor('note');
  expect(operation.operation).toBe('upsert');
  expect(operation.payload).toEqual({ title: 'Launch notes', content: 'body' });
});

test('editing the same note collapses into a single queued write', async () => {
  const first = await saveNote({ title: 'One', content: 'a' });
  await saveNote({ id: first.note.id, title: 'Two', content: 'b' });

  expect(outboxFor('note')).toHaveLength(1);
  expect(outboxFor('note')[0].payload.title).toBe('Two');
});

test('deleting a note removes it and queues the delete', async () => {
  const { note } = await saveNote({ title: 'Throwaway', content: '' });
  await removeNote(note.id);

  expect(getNotesSnapshot().notes).toHaveLength(0);
  expect(outboxFor('note').some((item) => item.operation === 'delete')).toBe(
    true,
  );
});

test('an approval is decided once and then refuses a second decision', async () => {
  const { approval } = await requestApproval({
    targetType: 'note',
    targetId: 'note-1',
  });

  expect(approval.status).toBe('pending');
  expect(outboxFor('approval')[0].payload.status).toBe('pending');

  const decided = await decideApprovalLocal(approval.id, 'approved');
  expect(decided.ok).toBe(true);
  expect(getApprovalsSnapshot().approvals[0].status).toBe('approved');
  expect(outboxFor('approval').some((item) => item.payload.status === 'approved')).toBe(
    true,
  );

  const again = await decideApprovalLocal(approval.id, 'rejected');
  expect(again.ok).toBe(false);
  expect(getApprovalsSnapshot().approvals[0].status).toBe('approved');
});
