#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
studio="${DEVECO_STUDIO_HOME:-/Applications/DevEco-Studio.app/Contents}"
export DEVECO_SDK_HOME="${DEVECO_SDK_HOME:-$studio/sdk}"
export JAVA_HOME="$studio/jbr/Contents/Home"
export PATH="$studio/tools/node/bin:$PATH"
"$studio/tools/ohpm/bin/ohpm" install --all
exec "$studio/tools/hvigor/bin/hvigorw" --mode module -p product=default -p module=entry@default assembleHap --no-daemon "$@"
