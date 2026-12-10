import {
  ReleaseCheckError,
  compareVersions,
  fetchLatestRelease,
  getInstalledAppInfo,
  isNewerRelease,
} from '../api/releases';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: '1.0.0',
      android: { versionCode: 3 },
    },
  },
}));

const manifest = (overrides = {}) => ({
  slug: 'tickit',
  name: 'Tickit',
  version: '1.1.0',
  versionCode: 4,
  apkUrl: 'https://downloads.ujjwalit.co.in/tickit/tickit-1.1.0.apk',
  sha256: 'abc',
  sizeBytes: 1234,
  notes: '',
  publishedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

const okResponse = (data) => ({
  ok: true,
  status: 200,
  json: async () => data,
});

beforeEach(() => {
  global.fetch = jest.fn();
});

test('reads the installed version and versionCode from expo-constants', () => {
  expect(getInstalledAppInfo()).toEqual({
    version: '1.0.0',
    versionCode: 3,
  });
});

test('a higher versionCode wins even when the version string is equal', () => {
  expect(isNewerRelease(manifest({ versionCode: 4 }))).toBe(true);
  expect(isNewerRelease(manifest({ versionCode: 3 }))).toBe(false);
  expect(isNewerRelease(manifest({ versionCode: 2 }))).toBe(false);
});

test('falls back to the version string when versionCode is missing', () => {
  expect(
    isNewerRelease(manifest({ versionCode: null, version: '1.0.1' })),
  ).toBe(true);
  expect(
    isNewerRelease(manifest({ versionCode: null, version: '1.0.0' })),
  ).toBe(false);
});

test('compares prereleases correctly', () => {
  expect(compareVersions('1.1.0', '1.0.9')).toBe(1);
  expect(compareVersions('1.0.0', '1.0.0-beta.1')).toBe(1);
  expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.1')).toBe(1);
  expect(compareVersions('1.0.0-beta.1', '1.0.0-beta.10')).toBe(-1);
  expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
});

test('fetches and returns a valid release manifest', async () => {
  global.fetch.mockResolvedValue(okResponse(manifest()));

  await expect(fetchLatestRelease()).resolves.toMatchObject({
    version: '1.1.0',
    versionCode: 4,
  });
});

test('rejects a manifest without a secure apkUrl', async () => {
  global.fetch.mockResolvedValue(
    okResponse(manifest({ apkUrl: 'http://example.com/tickit.apk' })),
  );

  await expect(fetchLatestRelease()).rejects.toBeInstanceOf(ReleaseCheckError);
});

test('rejects unreadable or unavailable manifests', async () => {
  global.fetch.mockResolvedValue({
    ok: false,
    status: 503,
    json: async () => ({}),
  });

  await expect(fetchLatestRelease()).rejects.toMatchObject({
    name: 'ReleaseCheckError',
    message: 'The update server responded with 503.',
  });
});
