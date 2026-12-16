#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
headers="${NODE_INCLUDE_DIR:-$(dirname "$(node -p 'process.execPath')")/../include/node}"
if [[ ! -f "$headers/node_api.h" ]]; then
  headers="${DEVECO_STUDIO_HOME:-/Applications/DevEco-Studio.app/Contents}/tools/node/include/node"
fi
flags=(-shared -fPIC)
if [[ "$(uname -s)" == Darwin ]]; then flags=(-bundle -undefined dynamic_lookup); fi
mkdir -p build
"${CXX:-c++}" -std=c++17 -Wall -Wextra -O2 -DFOW_HOST_TEST -I"$headers" "${flags[@]}" entry/src/main/cpp/{mist,snapshot}.cpp -lz -o build/mist.node
