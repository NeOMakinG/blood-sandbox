#!/bin/bash
set -eo pipefail
. "$(dirname "$0")/env.sh"; cd "$C"; mkdir -p comp
for f in wasm/*.wasm; do n=$(basename $f .wasm); wasm-tools component new $f --adapt wasi_snapshot_preview1=adapter/wasi_snapshot_preview1.command.wasm -o comp/$n.component.wasm ; echo "$n componentized $(stat -c%s comp/$n.component.wasm)"; done
