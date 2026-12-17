import { readFileSync, writeFileSync } from 'node:fs';

// OHPM expects a local package to include oh-package.json5. Reuse npm's
// integrity-checked files and the browser entry point for the device runtime.
const root = new URL('../', import.meta.url);
const { dependencies } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
for (const [name, version] of Object.entries(dependencies)) {
  const folder = new URL(`node_modules/${name}/`, root);
  const pkg = JSON.parse(readFileSync(new URL('package.json', folder), 'utf8'));
  if (pkg.name !== name || pkg.version !== version) throw new Error(`Run npm ci to install ${name}@${version}`);
  const manifest = { name, version, main: pkg.module ?? pkg.main, types: pkg.types, license: pkg.license };
  writeFileSync(new URL('oh-package.json5', folder), JSON.stringify(manifest, null, 2) + '\n');
}
