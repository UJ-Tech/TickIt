import Constants from 'expo-constants';

/**
 * Native build updates.
 *
 * JavaScript-only changes arrive through Expo Updates, but a new native build
 * (permissions, native modules, icons) can only be installed as a fresh APK.
 * The release workflow publishes a small manifest next to the APK; this module
 * reads it and compares it with the build that is actually installed.
 */
const DEFAULT_MANIFEST_URL =
  'https://downloads.ujjwalit.co.in/tickit/latest.json';

export const RELEASE_MANIFEST_URL =
  process.env.EXPO_PUBLIC_RELEASE_MANIFEST_URL || DEFAULT_MANIFEST_URL;

const DEFAULT_TIMEOUT_MS = 8000;

export class ReleaseCheckError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ReleaseCheckError';
  }
}

/**
 * Version and versionCode of the installed native build. `expo-constants` is
 * already a dependency, so this check does not force a new build to ship.
 */
export function getInstalledAppInfo() {
  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? null;

  const rawVersionCode =
    Constants.platform?.android?.versionCode ??
    Constants.expoConfig?.android?.versionCode ??
    null;

  const parsedVersionCode = Number(rawVersionCode);
  const versionCode =
    rawVersionCode === null ||
    rawVersionCode === undefined ||
    rawVersionCode === '' ||
    !Number.isInteger(parsedVersionCode)
      ? null
      : parsedVersionCode;

  return { version, versionCode };
}

function parseVersion(value) {
  const [core, prerelease] = String(value || '')
    .trim()
    .split('-', 2);

  const numbers = core.split('.').slice(0, 3).map((part) => {
    const parsed = Number(part);
    return Number.isInteger(parsed) ? parsed : 0;
  });

  while (numbers.length < 3) numbers.push(0);

  return {
    numbers,
    prerelease: prerelease ? prerelease.split('.') : [],
  };
}

/** Compare two dotted version strings. Returns 1, 0, or -1. */
export function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);

  for (let index = 0; index < 3; index += 1) {
    if (left.numbers[index] !== right.numbers[index]) {
      return left.numbers[index] > right.numbers[index] ? 1 : -1;
    }
  }

  // A release outranks any prerelease of the same core version.
  if (left.prerelease.length === 0 && right.prerelease.length > 0) return 1;
  if (right.prerelease.length === 0 && left.prerelease.length > 0) return -1;

  const length = Math.max(left.prerelease.length, right.prerelease.length);

  for (let index = 0; index < length; index += 1) {
    const leftPart = left.prerelease[index];
    const rightPart = right.prerelease[index];

    if (leftPart === undefined) return -1;
    if (rightPart === undefined) return 1;
    if (leftPart === rightPart) continue;

    const leftNumber = Number(leftPart);
    const rightNumber = Number(rightPart);
    const bothNumeric =
      Number.isInteger(leftNumber) && Number.isInteger(rightNumber);

    if (bothNumeric) return leftNumber > rightNumber ? 1 : -1;
    return leftPart > rightPart ? 1 : -1;
  }

  return 0;
}

/**
 * True when the manifest describes a build newer than the installed app.
 * `versionCode` is authoritative (it always increases); the version string is a
 * fallback for manifests that were published without one.
 */
export function isNewerRelease(release, installed = getInstalledAppInfo()) {
  if (!release) return false;

  const releaseCode = Number(release.versionCode);
  const installedCode = Number(installed?.versionCode);

  if (
    Number.isInteger(releaseCode) &&
    releaseCode > 0 &&
    Number.isInteger(installedCode) &&
    installedCode > 0
  ) {
    return releaseCode > installedCode;
  }

  return compareVersions(release.version, installed?.version) > 0;
}

/**
 * Fetch the latest release manifest. Throws ReleaseCheckError on failure so
 * the caller can decide whether to surface it or treat it as "nothing newer".
 */
export async function fetchLatestRelease({
  timeoutMs = DEFAULT_TIMEOUT_MS,
  url = RELEASE_MANIFEST_URL,
} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${url}?t=${Date.now()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new ReleaseCheckError(
        `The update server responded with ${response.status}.`,
      );
    }

    const release = await response.json();

    if (!release || typeof release.apkUrl !== 'string') {
      throw new ReleaseCheckError(
        'The update server sent an unreadable release manifest.',
      );
    }

    if (!/^https:\/\//i.test(release.apkUrl)) {
      throw new ReleaseCheckError(
        'The update server sent an insecure download link.',
      );
    }

    return release;
  } catch (error) {
    if (error instanceof ReleaseCheckError) throw error;

    if (error?.name === 'AbortError') {
      throw new ReleaseCheckError('The update server took too long to respond.');
    }

    throw new ReleaseCheckError('Could not reach the update server.');
  } finally {
    clearTimeout(timer);
  }
}
