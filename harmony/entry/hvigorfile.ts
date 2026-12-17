import type { OhosHapContext } from '@ohos/hvigor-ohos-plugin';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hvigor, Json5Reader } from '@ohos/hvigor';
import { hapTasks, OhosPluginId } from '@ohos/hvigor-ohos-plugin';

const entry = hvigor.getRootNode().getSubNodeByName('entry')!;
const raw = join(entry.getNodePath(), 'build/generated/licenses/rawfile');
// Hvigor validates all resource directories before it evaluates tasks.
mkdirSync(raw, { recursive: true });

hvigor.nodesEvaluated(() => {
  const context = entry.getContext(OhosPluginId.OHOS_HAP_PLUGIN) as OhosHapContext;
  entry.registerTask({
    name: 'collectLicenses',
    postDependencies: ['default@ProcessResource'],
    run() {
      const notices: { name: string; version: string; license: string; text: string }[] = [];
      const packages = Object.values(context.getAllDependencyInfo());
      for (const pkg of packages.sort((a, b) => a.name.localeCompare(b.name))) {
        if (pkg.name === 'libmist.so') continue; // The app's own native module.
        const files = readdirSync(pkg.packagePath, { withFileTypes: true })
          .filter(file => file.isFile() && /^(licen[cs]e|copying|notice)([.-].+)?$/i.test(file.name))
          .map(file => file.name).sort();
        if (!files.some(file => !/^notice/i.test(file))) {
          throw new Error(`No license file found for ${pkg.name} ${pkg.version}`);
        }
        const manifest = Json5Reader.getJson5Obj(join(pkg.packagePath, 'oh-package.json5'));
        const text = files.map(file => readFileSync(join(pkg.packagePath, file), 'utf8').trim()).join('\n\n');
        const license = typeof manifest.license === 'string' ? manifest.license : '';
        // sax also includes the MIT notice for String.fromCodePoint in its ISC license file.
        const includesMit = pkg.name === 'sax' && license === 'ISC' && /terms of MIT\s+License/i.test(text);
        notices.push({ name: pkg.name, version: pkg.version, license: includesMit ? 'ISC · MIT' : license, text });
      }
      const output = join(raw, 'third-party-licenses.json');
      const text = JSON.stringify(notices) + '\n';
      if (existsSync(output) && readFileSync(output, 'utf8') === text) return;
      mkdirSync(raw, { recursive: true });
      writeFileSync(output, text);
    }
  });
});

export default { system: hapTasks };
