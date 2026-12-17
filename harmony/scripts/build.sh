#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
studio="${DEVECO_STUDIO_HOME:-/Applications/DevEco-Studio.app/Contents}"
export DEVECO_SDK_HOME="${DEVECO_SDK_HOME:-$studio/sdk}"
export JAVA_HOME="$studio/jbr/Contents/Home"
export PATH="$studio/tools/node/bin:$PATH"
if [[ package-lock.json -nt node_modules/.package-lock.json ]]; then
  npm ci --ignore-scripts --prefer-offline --no-audit
fi
node scripts/prepare-ohpm.mjs
"$studio/tools/ohpm/bin/ohpm" install --all
exec "$studio/tools/hvigor/bin/hvigorw" --mode module -p product=default -p module=entry@default assembleHap --no-daemon "$@"
