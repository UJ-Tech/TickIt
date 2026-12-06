import { createTask, fetchTasks } from '../api/client';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

const okResponse = (data) => ({
  ok: true,
  status: 200,
  headers: { get: () => null },
  text: async () => JSON.stringify(data),
});

const rateLimited = (retryAfter) => ({
  ok: false,
  status: 429,
  headers: {
    get: (name) =>
      String(name).toLowerCase() === 'retry-after' ? String(retryAfter) : null,
  },
  text: async () =>
    JSON.stringify({
      error: { code: 'rate_limited', message: 'Too many requests.' },
    }),
});

beforeEach(() => {
  global.fetch = jest.fn();
});

test('a read absorbs a short 429 and then succeeds', async () => {
  global.fetch
    .mockResolvedValueOnce(rateLimited(0))
    .mockResolvedValueOnce(okResponse({ tasks: [] }));

  await expect(fetchTasks('workspace-1')).resolves.toEqual({ tasks: [] });
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('a read gives up after the retry budget', async () => {
  global.fetch.mockResolvedValue(rateLimited(0));

  await expect(fetchTasks('workspace-1')).rejects.toMatchObject({
    code: 'rate_limited',
    status: 429,
  });
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test('a write is never retried, so it cannot double-create', async () => {
  global.fetch.mockResolvedValue(rateLimited(30));

  await expect(
    createTask('workspace-1', { title: 'Do not duplicate me' }),
  ).rejects.toMatchObject({ code: 'rate_limited', retryAfter: 30 });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('a long wait is surfaced instead of blocking the request', async () => {
  global.fetch.mockResolvedValue(rateLimited(900));

  await expect(fetchTasks('workspace-1')).rejects.toMatchObject({
    retryAfter: 900,
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
