const DEFAULT_MANIFEST_URL =
  'https://downloads.ujjwalit.co.in/tickit/latest.json';

/**
 * URL of the release manifest. Override for previews with
 * VITE_RELEASE_MANIFEST_URL=https://... at build time.
 */
export const MANIFEST_URL =
  import.meta.env.VITE_RELEASE_MANIFEST_URL || DEFAULT_MANIFEST_URL;

/**
 * Fetch the latest release manifest. Never throws: the page must keep working
 * (and explain itself) before the first public build exists.
 *
 * @returns {Promise<{status: 'available', release: object} | {status: 'unavailable', error: Error}>}
 */
export async function loadLatestRelease({ timeoutMs = 6000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${MANIFEST_URL}?v=${Date.now()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Release manifest returned ${response.status}`);
    }

    const release = await response.json();

    if (!release || typeof release.apkUrl !== 'string') {
      throw new Error('Release manifest is missing apkUrl');
    }

    if (!/^https:\/\//i.test(release.apkUrl)) {
      throw new Error('Release manifest apkUrl must be https');
    }

    return { status: 'available', release };
  } catch (error) {
    return {
      status: 'unavailable',
      error: error instanceof Error ? error : new Error(String(error)),
    };
  } finally {
    clearTimeout(timer);
  }
}
