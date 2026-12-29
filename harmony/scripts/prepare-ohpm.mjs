import { cpSync, readFileSync, writeFileSync } from 'node:fs';

// Hvigor resolves imports outside the HarmonyOS project but omits their
// bytecode. Give OHPM local copies of the packages installed by npm ci.
const root = new URL('../../', import.meta.url);
const { dependencies } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const entry = new URL('harmony/entry/oh-package.json5', root);
const manifest = JSON.parse(readFileSync(entry, 'utf8'));
for (const [name, version] of Object.entries(dependencies)) {
  if (!Object.hasOwn(manifest.dependencies, name)) continue;
  const source = new URL(`node_modules/${name}/`, root);
  const pkg = JSON.parse(readFileSync(new URL('package.json', source), 'utf8'));
  if (pkg.name !== name || pkg.version !== version) throw new Error(`Run npm ci to install ${name}@${version}`);
  const folder = new URL(`harmony/node_modules/${name}/`, root);
  cpSync(source, folder, { recursive: true });
  const ohPackage = { name, version, main: pkg.module ?? pkg.main, types: pkg.types, license: pkg.license };
  writeFileSync(new URL('oh-package.json5', folder), JSON.stringify(ohPackage, null, 2) + '\n');
}
