import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { strFromU8, unzipSync } from 'fflate';

const { version, dependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
const { app } = JSON.parse(readFileSync('harmony/AppScope/app.json5', 'utf8'));
const entry = JSON.parse(readFileSync('harmony/entry/oh-package.json5', 'utf8'));
const tag = `v${version}`;
if (!/^\d+\.\d+\.\d+$/.test(version) || app.versionName !== version || entry.version !== version) {
  throw new Error('The root package, HarmonyOS app and entry module must share a stable release version.');
}
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== tag) {
  throw new Error(`Expected tag ${tag}, got ${process.env.GITHUB_REF_NAME}.`);
}

const hap = readFileSync('harmony/entry/build/default/outputs/default/entry-default-unsigned.hap');
const files = unzipSync(hap);
const manifest = JSON.parse(strFromU8(files['module.json']));
if (manifest.app.versionName !== version || manifest.app.versionCode !== app.versionCode ||
    manifest.app.bundleName !== app.bundleName || manifest.app.debug !== false ||
    manifest.app.buildMode !== 'release' || manifest.module.type !== 'entry') {
  throw new Error('The HAP does not match the release app manifest.');
}
for (const path of ['ets/modules.abc', 'libs/arm64-v8a/libmist.so', 'resources/rawfile/third-party-licenses.json']) {
  if (!files[path]?.length) throw new Error(`Missing or empty HAP entry: ${path}`);
}

// An unresolved runtime import still appears in pkgContextInfo.json. Check
// the package record emitted by the Ark compiler for each bundled npm module.
const bytecode = Buffer.from(files['ets/modules.abc']);
for (const name of Object.keys(entry.dependencies)) {
  if (Object.hasOwn(dependencies, name) && !bytecode.includes(`pkgName@${name}\0`)) {
    throw new Error(`Missing compiled npm package in the HAP: ${name}`);
  }
}

const name = `OH-FOW-${tag}-unsigned.hap`;
const assets = [[name, hap], [`${name}.gz`, gzipSync(hap, { level: 9 })]];
mkdirSync('artifacts', { recursive: true });
const checksums = assets.map(([file, bytes]) => {
  writeFileSync(`artifacts/${file}`, bytes);
  return `${createHash('sha256').update(bytes).digest('hex')}  ${file}\n`;
}).join('');
writeFileSync('artifacts/SHA256SUMS.txt', checksums);

// Verso uses a plain heading for the first release and a compare link thereafter.
const changelog = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8') : '';
const section = changelog.split(/^## /m).slice(1).find(text =>
  text.startsWith(`${version} `) || text.startsWith(`[${version}]`));
const changes = section?.split('\n').slice(1).join('\n').trim();
const repository = `https://github.com/${process.env.GITHUB_REPOSITORY ?? 'jikkai/oh-fow'}`;
const ref = process.env.GITHUB_SHA ?? tag;
const notes = [
  '## Installation',
  '',
  `Download \`${name}\` for HarmonyOS API 26 or later. If you download the \`.gz\` file, decompress it first.`,
  `The HAP is **unsigned**. Sign it for your device before installation. The bundle name is \`${app.bundleName}\`.`,
  '',
  `Local recording works without Map Kit. For online basemaps and route planning, [build with your own Map Kit configuration](${repository}/blob/${ref}/harmony/README.md#map-kit-and-device-signing).`,
  '',
  '## Changes',
  '',
  changes || `[View the commit history for this build](${repository}/commits/${ref}/)`,
  '',
  '## SHA-256',
  '',
  '```text',
  checksums.trimEnd(),
  '```',
  '',
];
writeFileSync('artifacts/RELEASE_NOTES.md', notes.join('\n'));
