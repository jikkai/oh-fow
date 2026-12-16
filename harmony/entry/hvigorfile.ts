import type { OhosHapContext } from '@ohos/hvigor-ohos-plugin';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hvigor } from '@ohos/hvigor';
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
      const notices: string[] = [];
      const packages = Object.values(context.getAllDependencyInfo());
      for (const pkg of packages.sort((a, b) => a.name.localeCompare(b.name))) {
        if (pkg.name === 'libmist.so') continue; // The app's own native module.
        const files = readdirSync(pkg.packagePath, { withFileTypes: true })
          .filter(file => file.isFile() && /^(licen[cs]e|copying|notice)([.-].+)?$/i.test(file.name))
          .map(file => file.name).sort();
        if (!files.some(file => !/^notice/i.test(file))) {
          throw new Error(`No license file found for ${pkg.name} ${pkg.version}`);
        }
        notices.push(`${pkg.name} ${pkg.version}`, ...files.map(file => readFileSync(join(pkg.packagePath, file), 'utf8').trim()));
      }
      const output = join(raw, 'third-party-licenses.txt');
      const text = notices.join('\n\n') + '\n';
      if (existsSync(output) && readFileSync(output, 'utf8') === text) return;
      mkdirSync(raw, { recursive: true });
      writeFileSync(output, text);
    }
  });
});

export default { system: hapTasks };
