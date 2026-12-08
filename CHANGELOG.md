# Changelog

All notable changes to Tickit are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Release automation prepends a new `## [version]` section below `## [Unreleased]`
and writes `RELEASE_NOTES.md` from the commits since the previous tag. Do not
renumber existing sections by hand; edit the wording in place instead.

## [Unreleased]

## [1.0.0] - 2026-12-08

### Added

- Swipeable, icon-led onboarding carousel with typed headlines, paging dots and a slide-to-start control on the final page.
- Password-recovery routing that follows the link from any entry point, including Supabase's callback fallback.
- Workspace overview counts, workspace notes editing, and functional Eisenhower board moves.
- Task recurrence (daily, weekdays, weekly) with automatic next occurrences.

### Changed

- Launch splash is shorter and uses a logo-only, safely padded splash asset.
- Task focus assignment, milestone assignment and collaborator labels were reworked.
- List, kanban and board views were reworked for clarity.
- Team comments and channel messages refresh on a short polling interval.

### Fixed

- Text clipping across onboarding, splash, auth footers and the Google sign-in callback screen.
- Brand mark no longer appears cropped; the shipped JPEG sliced its bottom edge.
- Google and password-recovery links now normalise `scheme:///path` and `scheme://path`.
- `expo-notifications` no longer crashes the web build.
- Date-dependent recurrence test no longer assumes the suite runs on a Sunday.
