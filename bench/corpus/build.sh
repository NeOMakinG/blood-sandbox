#!/bin/bash
# reproducible build; toolchains installed under $C/tc, $C/rustup, $C/cargo (see RESULTS.md)
set -e; . "$(dirname "$0")/env.sh"; mkdir -p $C/wasm
for t in wc b64 hexdump sortuniq sha256; do $WASI_SDK/bin/clang --target=wasm32-wasip1 --sysroot=$WASI_SDK/share/wasi-sysroot -O2 "$SRC"/c/$t.c -o $C/wasm/c_$t.wasm; done
(cd "$SRC"/rs && cargo build --release --target wasm32-wasip1)
for t in jsonpp md2html rgrep csvsum calc sha2sum; do cp "$SRC"/rs/target/wasm32-wasip1/release/$t.wasm $C/wasm/rs_$t.wasm; done
