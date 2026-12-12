#!/usr/bin/env node
/**
 * Build the release notes for the GitHub Release body.
 *
 * The workflow runs this from the repository root after the tag has been
 * fetched. Everything is derived from git history so the notes match exactly
 * what shipped. CHANGELOG.md is still updated in the runner for local use, but
 * it is no longer committed: the published GitHub Release is the changelog.
 *
 * Environment:
 *   TAG           required, e.g. v1.2.0
 *   VERSION       optional, defaults to the tag without the leading "v"
 *   RELEASE_NAME  optional, defaults to "Tickit <version>"
 *   RELEASE_DATE  optional, defaults to today (UTC), YYYY-MM-DD
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const run = (args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

const tag = process.env.TAG;

if (!tag) {
  console.error('release-notes: TAG is required (for example TAG=v1.0.0).');
  process.exit(1);
}

const version = process.env.VERSION || tag.replace(/^v/, '');
const name = process.env.RELEASE_NAME || `Tickit ${version}`;
const date = process.env.RELEASE_DATE || new Date().toISOString().slice(0, 10);

function tagExists(ref) {
  try {
    run(['rev-parse', '--verify', `refs/tags/${ref}`]);
    return true;
  } catch {
    return false;
  }
}

const hasTag = tagExists(tag);
const end = hasTag ? tag : 'HEAD';
const isPrerelease = version.includes('-');

let previous = '';
try {
  const tags = run([
    'tag',
    '--sort=-creatordate',
    ...(hasTag ? ['--merged', tag] : []),
  ])
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && line !== tag);

  // Full releases compare against the previous full release; prereleases
  // compare against the previous prerelease so their notes stay focused.
  previous =
    tags.find((candidate) =>
      isPrerelease ? candidate.includes('-') : !candidate.includes('-'),
    ) || '';
} catch {
  previous = '';
}

let commits = '';
try {
  commits = run([
    'log',
    '--no-merges',
    '--pretty=format:- %s (%h)',
    previous ? `${previous}..${end}` : end,
  ]);
} catch {
  commits = '';
}

if (!commits) {
  commits = '- No user-facing changes recorded.';
}

const RELEASE_NOTES = 'RELEASE_NOTES.md';
const CHANGELOG = 'CHANGELOG.md';
const FALLBACK_HEADER = [
  '# Changelog',
  '',
  'All notable changes to Tickit are documented in this file.',
  '',
  '## [Unreleased]',
  '',
].join('\n');

let changelog = fs.existsSync(CHANGELOG)
  ? fs.readFileSync(CHANGELOG, 'utf8')
  : FALLBACK_HEADER;

const alreadyDocumented = changelog.includes(`## [${version}]`);

function writeReleaseNotes() {
  fs.writeFileSync(
    RELEASE_NOTES,
    [
      `# ${name}`,
      '',
      `Released ${date}`,
      '',
      "## What's changed",
      '',
      commits,
      '',
      '**Full changelog:** see the [GitHub releases](https://github.com/UJ-Tech/TickIt/releases).',
      '',
    ].join('\n'),
    'utf8',
  );
  console.log(`release-notes: wrote RELEASE_NOTES.md for ${tag}.`);
}

if (alreadyDocumented) {
  console.log(`release-notes: CHANGELOG.md already has ${version}, leaving it as is.`);

  // A hand-written or previously generated notes file for this version is
  // better than regenerating it from scratch, so keep it when present.
  if (fs.existsSync(RELEASE_NOTES)) {
    console.log('release-notes: keeping the existing RELEASE_NOTES.md.');
  } else {
    writeReleaseNotes();
  }
} else {
  const section = `## [${version}] - ${date}\n\n${commits}\n\n`;
  const unreleased = '## [Unreleased]';

  if (!changelog.includes(unreleased)) {
    changelog = `${changelog.replace(/\s*$/, '')}\n\n${unreleased}\n\n${section}`;
  } else {
    const afterMarker = changelog.indexOf(unreleased) + unreleased.length;
    const rest = changelog.slice(afterMarker);
    const nextHeading = rest.search(/\n## \[/);

    if (nextHeading === -1) {
      changelog = `${changelog.slice(0, afterMarker)}\n\n${section}${rest.replace(/^\n+/, '')}`;
    } else {
      const insertAt = afterMarker + nextHeading + 1;
      changelog = `${changelog.slice(0, insertAt)}${section}\n${changelog.slice(insertAt)}`;
    }
  }

  fs.writeFileSync(CHANGELOG, changelog, 'utf8');
  console.log(`release-notes: added ${version} to CHANGELOG.md.`);
  writeReleaseNotes();
}
