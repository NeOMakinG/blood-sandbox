# Source this. Set CORPUS_WORK (scratch dir for toolchains/outputs) and the runtime paths before use.
export SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export C="${CORPUS_WORK:?set CORPUS_WORK to a scratch directory}"
mkdir -p "$C"
export HOME=$C/home RUSTUP_HOME=$C/rustup CARGO_HOME=$C/cargo
export PATH=$C/cargo/bin:$C/tc/wasm-tools:$PATH
export WASI_SDK=${WASI_SDK:-$C/tc/wasi-sdk}
# runtimes under test (set to your builds)
export WT=${WT:?path to wasmtime} W3=${W3:?path to wasm3} WZ=${WZ:?path to wazero} BSB=${BSB:?path to bsandbox}
