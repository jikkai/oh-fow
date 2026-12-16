import type { OhosAppContext, OhosHapContext } from '@ohos/hvigor-ohos-plugin';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hvigor } from '@ohos/hvigor';
import { appTasks, OhosPluginId } from '@ohos/hvigor-ohos-plugin';

const root = hvigor.getRootNode();
const appFile = resolve(root.getNodePath(), 'app.local.json');
if (existsSync(appFile)) {
  const app = JSON.parse(readFileSync(appFile, 'utf8'));
  if (typeof app?.bundleName !== 'string' || !app.bundleName.trim() ||
    typeof app.clientId !== 'string' || !/^\d+$/.test(app.clientId)) {
    throw new Error('app.local.json requires a bundleName and a numeric clientId encoded as a string.');
  }
  root.afterNodeEvaluate((node) => {
    const context = node.getContext(OhosPluginId.OHOS_APP_PLUGIN) as OhosAppContext;
    const manifest = context.getAppJsonOpt();
    manifest.app.bundleName = app.bundleName;
    context.setAppJsonOpt(manifest);
  });
  hvigor.afterNodeEvaluate((node) => {
    if (node.getNodeName() !== 'entry') return;
    const context = node.getContext(OhosPluginId.OHOS_HAP_PLUGIN) as OhosHapContext;
    const manifest = context.getModuleJsonOpt();
    manifest.module.metadata = [...(manifest.module.metadata ?? []), { name: 'client_id', value: app.clientId }];
    context.setModuleJsonOpt(manifest);
  });
}

root.afterNodeEvaluate((node) => {
  const signingFile = resolve(node.getNodePath(), 'signing-config.local.json');
  if (!existsSync(signingFile)) return;

  const context = node.getContext(OhosPluginId.OHOS_APP_PLUGIN) as OhosAppContext;
  const profile = context.getBuildProfileOpt();
  const product = profile.app.products?.find((product) => product.name === 'default');
  if (!product) throw new Error('Missing default build product.');

  const signingConfig = JSON.parse(readFileSync(signingFile, 'utf8'));
  profile.app.signingConfigs = [signingConfig];
  product.signingConfig = signingConfig.name;
  context.setBuildProfileOpt(profile);
});

export default { system: appTasks };
