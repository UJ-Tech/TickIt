/**
 * Parse the Supabase OAuth callback URL.
 *
 * Supabase returns the session either in the URL fragment (implicit flow:
 * `#access_token=...`) or in the query string, and errors as
 * `error_description` (or just `error`). Router search params are checked too
 * because native deep links sometimes surface them separately from the raw URL.
 */
export function parseOAuthTokens(url, searchParams) {
  const tokens = {
    accessToken: searchParams?.access_token ? String(searchParams.access_token) : null,
    refreshToken: searchParams?.refresh_token ? String(searchParams.refresh_token) : null,
    expiresIn: searchParams?.expires_in ? String(searchParams.expires_in) : null,
    errorDesc: searchParams?.error_description
      ? String(searchParams.error_description)
      : searchParams?.error
        ? String(searchParams.error)
        : null,
  };

  const hashIndex = typeof url === 'string' ? url.indexOf('#') : -1;
  const queryIndex = typeof url === 'string' ? url.indexOf('?') : -1;
  const fragment =
    hashIndex >= 0
      ? url.slice(hashIndex + 1)
      : queryIndex >= 0
        ? url.slice(queryIndex + 1)
        : '';

  if (fragment) {
    const parsed = new URLSearchParams(fragment);
    tokens.accessToken = tokens.accessToken || parsed.get('access_token');
    tokens.refreshToken = tokens.refreshToken || parsed.get('refresh_token');
    tokens.expiresIn = tokens.expiresIn || parsed.get('expires_in');
    tokens.errorDesc =
      tokens.errorDesc || parsed.get('error_description') || parsed.get('error');
  }

  return tokens;
}

/** True when a URL is a Supabase callback rather than the app's launch URL. */
export function isOAuthCallbackUrl(url) {
  if (typeof url !== 'string' || !url) return false;

  return (
    url.includes('auth/callback') ||
    url.includes('access_token=') ||
    url.includes('error_description=') ||
    url.includes('error=')
  );
}
