#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ -n "${DEVECO_CLI_CLT_PATH:-}" ]]; then
  export DEVECO_SDK_HOME="${DEVECO_SDK_HOME:-$DEVECO_CLI_CLT_PATH/sdk}"
  export PATH="$DEVECO_CLI_CLT_PATH/bin:$DEVECO_CLI_CLT_PATH/tool/node/bin:$PATH"
else
  studio="${DEVECO_STUDIO_HOME:-/Applications/DevEco-Studio.app/Contents}"
  export DEVECO_SDK_HOME="${DEVECO_SDK_HOME:-$studio/sdk}"
  export JAVA_HOME="$studio/jbr/Contents/Home"
  export PATH="$studio/tools/node/bin:$studio/tools/ohpm/bin:$studio/tools/hvigor/bin:$PATH"
fi
if [[ package-lock.json -nt node_modules/.package-lock.json ]]; then
  npm ci --ignore-scripts --prefer-offline --no-audit
fi
cd harmony
node scripts/prepare-ohpm.mjs
ohpm install --all
exec hvigorw --mode module -p product=default -p module=entry@default assembleHap --no-daemon "$@"
