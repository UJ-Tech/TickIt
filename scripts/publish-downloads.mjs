#!/usr/bin/env node
/**
 * Stage the public download bundle for one app:
 *
 *   dist-downloads/
 *   ├── .htaccess              (shared by every app on the downloads host)
 *   └── tickit/
 *       ├── latest.json        (manifest read by the website and the app)
 *       └── tickit-<tag>.apk   (the signed build)
 *
 * The same layout works for future apps: pass a different --slug.
 *
 * Usage (from the repository root):
 *   node scripts/publish-downloads.mjs \
 *     --apk tickit/tickit-release.apk \
 *     --slug tickit \
 *     --tag v1.2.0 \
 *     --app-version 1.2.0 \
 *     --version-code 12 \
 *     --notes-file RELEASE_NOTES.md \
 *     --base-url https://downloads.ujjwalit.co.in/tickit \
 *     --out-dir dist-downloads
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (!flag.startsWith('--')) continue;
    const key = flag.slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Missing value for --${key}`);
    }
    args[key] = value;
    i += 1;
  }
  return args;
}

function readVersionCode(args) {
  const fromBuild = Number(args['version-code']);
  if (Number.isInteger(fromBuild) && fromBuild > 0) return fromBuild;

  // EAS did not report a build number; fall back to app.json so the manifest
  // still has a usable value.
  try {
    const appJson = JSON.parse(
      fs.readFileSync(path.join('tickit', 'app.json'), 'utf8'),
    );
    const fromConfig = Number(appJson?.expo?.android?.versionCode);
    if (Number.isInteger(fromConfig) && fromConfig > 0) return fromConfig;
  } catch {
    // handled below
  }

  return null;
}

function sha256(file) {
  const hash = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    let bytesRead = 0;
    do {
      bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead > 0) hash.update(buffer.subarray(0, bytesRead));
    } while (bytesRead > 0);
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function humanSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));

  const required = ['apk', 'slug', 'tag', 'app-version', 'base-url', 'out-dir'];
  const missing = required.filter((key) => !args[key]);
  if (missing.length > 0) {
    console.error(`publish-downloads: missing ${missing.map((k) => `--${k}`).join(', ')}`);
    process.exit(1);
  }

  const apkPath = args.apk;
  if (!fs.existsSync(apkPath)) {
    console.error(`publish-downloads: APK not found at ${apkPath}`);
    process.exit(1);
  }

  const slug = args.slug;
  const tag = args.tag;
  const tagVersion = tag.replace(/^v/, '');
  const appVersion = args['app-version'];
  const baseUrl = args['base-url'].replace(/\/+$/, '');
  const outDir = path.resolve(args['out-dir']);
  const appDir = path.join(outDir, slug);
  const apkName = `${slug}-${tagVersion}.apk`;
  const apkOut = path.join(appDir, apkName);

  fs.mkdirSync(appDir, { recursive: true });
  fs.copyFileSync(apkPath, apkOut);

  const sha = sha256(apkOut);
  const sizeBytes = fs.statSync(apkOut).size;

  const notes = args['notes-file'] && fs.existsSync(args['notes-file'])
    ? fs.readFileSync(args['notes-file'], 'utf8').trim()
    : '';

  const manifest = {
    slug,
    name: 'Tickit',
    version: appVersion,
    versionCode: readVersionCode(args),
    tag,
    apkUrl: `${baseUrl}/${apkName}`,
    sha256: sha,
    sizeBytes,
    notes,
    publishedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(appDir, 'latest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  // Shared .htaccess: no directory listing, CORS + no-cache for manifests,
  // long cache and the right MIME type for APKs.
  const htaccessSource = path.join('deploy', 'hostinger', 'downloads.htaccess');
  if (fs.existsSync(htaccessSource)) {
    fs.copyFileSync(htaccessSource, path.join(outDir, '.htaccess'));
  }

  console.log(`publish-downloads: ${apkName}`);
  console.log(`publish-downloads: ${humanSize(sizeBytes)} · sha256 ${sha}`);
  console.log(`publish-downloads: manifest -> ${path.join(appDir, 'latest.json')}`);
}

main();
