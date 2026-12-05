/**
 * Identity helpers for the signed-in account.
 *
 * The API returns `user_metadata` on the auth user (set at sign-up or by the
 * OAuth provider). These helpers keep every screen consistent and never
 * substitute the seeded demo persona for a real account.
 */
export function displayNameFor(user, profile = null) {
  const metadata = user?.user_metadata || {};
  const candidates = [
    profile?.name,
    metadata.full_name,
    metadata.name,
    metadata.display_name,
    user?.email ? user.email.split('@')[0] : null,
  ];

  return candidates.find((value) => typeof value === 'string' && value.trim()) || 'You';
}

export function initialFor(user, profile = null) {
  return displayNameFor(user, profile).trim().charAt(0).toUpperCase() || '?';
}

/** Job title is optional: an account without one should not show a fake one. */
export function roleFor(user, profile = null) {
  const title = profile?.job_title ?? profile?.jobTitle ?? user?.user_metadata?.title;
  return typeof title === 'string' && title.trim() ? title.trim() : null;
}
