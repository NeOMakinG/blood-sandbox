# WASI tool corpus results

Host: Linux x86-64. Toolchains (user-local, checksums verified): wasi-sdk 35.0 (clang 23, sha256 92848e3c...88d72, from GitHub release digest), Rust 1.101.0 stable via rustup-init (sha256 dd881cd2...c13 matches published .sha256), minimal profile, target wasm32-wasip1, wasm-tools 1.264.0 (sha256 cd8f0476...fd4a1), wasmtime 52.0.1 + preview1 command adapter (sha256 e4ce7415...8a6). Runtimes: wasmtime 52.0.1, wasm3 main (reports 0.9.2), wazero 1.12.0 (extra), bsandbox = build of this repo at 82346b4 plus the docs commit.
Build flags: defaults only (`clang --target=wasm32-wasip1 -O2`; `cargo build --release --target wasm32-wasip1`, crates: serde_json 1, pulldown-cmark 0.13, regex 1, sha2 0.10). No -C target-feature flags.

Reproduce: `export CORPUS_WORK=<absolute scratch dir> WT=<wasmtime> W3=<wasm3> WZ=<wazero> BSB=<bsandbox>`; install wasi-sdk to `$CORPUS_WORK/tc/wasi-sdk` (or set WASI_SDK), a rustup toolchain with target wasm32-wasip1 under `$CORPUS_WORK` (env.sh sets RUSTUP_HOME/CARGO_HOME there), wasm-tools to `$CORPUS_WORK/tc/wasm-tools/`, and the wasmtime preview1 command adapter to `$CORPUS_WORK/adapter/wasi_snapshot_preview1.command.wasm`; then `bench/corpus/build.sh` (build), `python3 bench/corpus/run.py` (run+time, expected output from wasmtime), `python3 bench/corpus/analyze.py` (features), `python3 bench/corpus/report.py` (this file), `bench/corpus/componentize.sh`. Inputs in bench/corpus/input, cases in bench/corpus/cases.txt, expected outputs in expected/.

Invocation: `wasmtime run F.wasm ARGS < in`; `wasm3 F.wasm ARGS < in`; `wazero run F.wasm ARGS < in`; `bsandbox F.wasm < in` (actual CLI is `bsandbox <file.wasm> [fuel]`, there is no `run` subcommand and no argument passing). Wall ms = median of 5 runs of the full process (incl. startup/compile).

## Tools
12 cases from 11 modules (c_b64 is used for encode and decode). 5 C, 6 Rust.

| case | module | args | stdin | size (bytes) |
|---|---|---|---|---|
| c_wc | c_wc.wasm | `` | text.txt | 135270 |
| c_b64enc | c_b64.wasm | `` | bin.dat | 134375 |
| c_b64dec | c_b64.wasm | `-d` | b64.txt | 134375 |
| c_hexdump | c_hexdump.wasm | `` | bin.dat | 142463 |
| c_sortuniq | c_sortuniq.wasm | `` | text.txt | 195706 |
| c_sha256 | c_sha256.wasm | `` | bin.dat | 141929 |
| rs_jsonpp | rs_jsonpp.wasm | `` | doc.json | 159253 |
| rs_md2html | rs_md2html.wasm | `` | doc.md | 363966 |
| rs_rgrep | rs_rgrep.wasm | `ba[rz] id(\d+) value=\d+\.[05]` | grep.txt | 1361264 |
| rs_csvsum | rs_csvsum.wasm | `2` | data.csv | 140254 |
| rs_calc | rs_calc.wasm | `` | expr.txt | 151286 |
| rs_sha2sum | rs_sha2sum.wasm | `` | bin.dat | 98531 |

## Result / wall ms (ok = exit 0 and stdout byte-identical to wasmtime)

| case | wasmtime | wasm3 | wazero | bsandbox |
|---|---|---|---|---|
| c_wc | ok (exit 0) / 4 ms | ok (exit 0) / 1 ms | ok (exit 0) / 15 ms | FAIL (exit 3, invalid module) / 1 ms |
| c_b64enc | ok (exit 0) / 4 ms | ok (exit 0) / 1 ms | ok (exit 0) / 8 ms | FAIL (exit 3, invalid module) / 1 ms |
| c_b64dec | ok (exit 0) / 3 ms | ok (exit 0) / 1 ms | ok (exit 0) / 8 ms | FAIL (exit 3, invalid module) / 1 ms |
| c_hexdump | ok (exit 0) / 4 ms | ok (exit 0) / 2 ms | ok (exit 0) / 15 ms | FAIL (exit 3, invalid module) / 1 ms |
| c_sortuniq | ok (exit 0) / 4 ms | ok (exit 0) / 3 ms | ok (exit 0) / 20 ms | FAIL (exit 3, invalid module) / 1 ms |
| c_sha256 | ok (exit 0) / 3 ms | ok (exit 0) / 1 ms | ok (exit 0) / 15 ms | FAIL (exit 3, invalid module) / 1 ms |
| rs_jsonpp | ok (exit 0) / 4 ms | ok (exit 0) / 2 ms | ok (exit 0) / 31 ms | FAIL (exit 3, invalid module) / 2 ms |
| rs_md2html | ok (exit 0) / 5 ms | ok (exit 0) / 4 ms | ok (exit 0) / 80 ms | FAIL (exit 3, invalid module) / 1 ms |
| rs_rgrep | ok (exit 0) / 8 ms | ok (exit 0) / 7 ms | ok (exit 0) / 199 ms | FAIL (exit 3, invalid module) / 1 ms |
| rs_csvsum | ok (exit 0) / 3 ms | ok (exit 0) / 1 ms | ok (exit 0) / 28 ms | FAIL (exit 3, invalid module) / 0 ms |
| rs_calc | ok (exit 0) / 4 ms | ok (exit 0) / 2 ms | ok (exit 0) / 29 ms | FAIL (exit 3, invalid module) / 1 ms |
| rs_sha2sum | ok (exit 0) / 3 ms | ok (exit 0) / 2 ms | ok (exit 0) / 20 ms | FAIL (exit 3, invalid module) / 0 ms |

bsandbox's CLI collapses every load failure into `invalid module` (exit 3); the reason is not printed. Causes below are from static analysis plus probes.

## Per-module features (instruction counts via `wasm-tools print`)

| module | float | bulk_memory | sign_ext | sat_float_to_int | simd | reference_types | multi_value | WASI imports beyond bsandbox set |
|---|---|---|---|---|---|---|---|---|
| c_b64 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | fd_close, fd_fdstat_get, fd_read, fd_seek, poll_oneoff |
| c_hexdump | 62 | 21 | 1 | 2 | 0 | 0 | 0 | fd_close, fd_fdstat_get, fd_read, fd_seek, poll_oneoff |
| c_sha256 | 62 | 23 | 1 | 2 | 0 | 0 | 0 | fd_close, fd_fdstat_get, fd_read, fd_seek, poll_oneoff |
| c_sortuniq | 62 | 30 | 1 | 2 | 0 | 0 | 0 | fd_close, fd_fdstat_get, fd_read, fd_seek, poll_oneoff |
| c_wc | 62 | 19 | 1 | 2 | 0 | 0 | 0 | fd_close, fd_fdstat_get, fd_read, fd_seek, poll_oneoff |
| rs_calc | 220 | 58 | 22 | 0 | 0 | 0 | 0 | fd_read |
| rs_csvsum | 42 | 56 | 23 | 0 | 0 | 0 | 0 | fd_read |
| rs_jsonpp | 53 | 51 | 5 | 0 | 0 | 0 | 0 | fd_read |
| rs_md2html | 0 | 113 | 24 | 0 | 0 | 0 | 0 | fd_read |
| rs_rgrep | 0 | 590 | 10 | 0 | 0 | 0 | 0 | fd_read |
| rs_sha2sum | 0 | 33 | 2 | 0 | 0 | 0 | 0 | fd_read |

bsandbox implements WASI: fd_write, proc_exit, args_sizes_get, args_get, environ_sizes_get, environ_get, random_get, clock_time_get (src/module.blood). Every tool imports fd_read (stdin) which is NOT implemented.

## Missing feature -> modules blocked (of 11; blockers found by feature analysis, all modules also hit the call_indirect issue below)

Probe results (bench/corpus/probes/probe.sh, generated one-feature WAT probes run on bsandbox): base loads; `memory.fill`, `f32.add`, `i32.trunc_sat_f32_s`, `v128.const`, `ref.null`+funcref table, and imports of `fd_read` / `fd_close` each fail with `invalid module`; `i32.extend8_s` (sign-ext) and a multi-value `block` type LOAD. So sign-ext and multi-value are not blockers.

| missing feature | modules containing it (known blockers; static analysis, see the call_indirect note below) |
|---|---|
| wasi:fd_read | 11 |
| bulk_memory | 11 |
| float | 7 |
| sat_float_to_int | 4 |
| wasi:fd_close | 5 |
| wasi:fd_fdstat_get | 5 |
| wasi:fd_seek | 5 |
| wasi:poll_oneoff | 5 |
| simd | 0 |
| reference_types | 0 |
| multi_value | 0 |
| sign_ext (supported by bsandbox, not a blocker) | 10 |

Because every module needs both fd_read and bulk-memory, no single missing feature is the only blocker: fixing any one still leaves the other. Float is present in 7 of 11 (all except c_b64, rs_md2html, rs_rgrep, rs_sha2sum). Per-tool blockers found by feature analysis (incomplete: see the call_indirect note):

| module | blocking set |
|---|---|
| c_b64 | bulk_memory, fd_read, fd_close, fd_fdstat_get, fd_seek, poll_oneoff |
| c_hexdump | float, bulk_memory, sat_float_to_int, fd_read, fd_close, fd_fdstat_get, fd_seek, poll_oneoff |
| c_sha256 | float, bulk_memory, sat_float_to_int, fd_read, fd_close, fd_fdstat_get, fd_seek, poll_oneoff |
| c_sortuniq | float, bulk_memory, sat_float_to_int, fd_read, fd_close, fd_fdstat_get, fd_seek, poll_oneoff |
| c_wc | float, bulk_memory, sat_float_to_int, fd_read, fd_close, fd_fdstat_get, fd_seek, poll_oneoff |
| rs_calc | float, bulk_memory, fd_read |
| rs_csvsum | float, bulk_memory, fd_read |
| rs_jsonpp | float, bulk_memory, fd_read |
| rs_md2html | bulk_memory, fd_read |
| rs_rgrep | bulk_memory, fd_read |
| rs_sha2sum | bulk_memory, fd_read |

Note: float counts: c_b64 has none (no printf); the other C tools pull in libc printf/float formatting: 62 float instrs + 2 trunc_sat each). Rust md2html/rgrep/sha2sum have 0 float instrs. Multi-value (multi-result func types) and SIMD, reference types, tail-call: 0 in all 11 modules with default flags. Blockers if only the *instructions* were fixed but WASI left: all 11 still need fd_read.



## Additional blocker found in review: padded LEB128 in `call_indirect`

Every one of the 11 modules encodes the `call_indirect` table index as a 5-byte padded LEB128 (`80 80 80 80 00`, as emitted by LLVM for relocations). `src/module.blood` accepts only a single `0x00` byte there, so a module with this encoding is rejected with `invalid module` even when every other feature is present. A minimal module reproduces it (normal encoding loads, padded encoding is rejected; `wasm-tools validate` accepts both). The blocker lists above come from static feature analysis and do not include this one, so adding every listed feature would still leave 0 of 11 loading. Listed in `docs/known-issues.md`.

## Wassette

Not run through Wassette. Done: `bench/corpus/componentize.sh` converts all 11 modules with `wasm-tools component new F.wasm --adapt wasi_snapshot_preview1=adapter/wasi_snapshot_preview1.command.wasm` (all succeed; output in comp/); rs_calc component run under `wasmtime run` gives output identical to the core module. Why not run in Wassette: the components export only `wasi:cli/run` (command world), with no typed function exports; Wassette exposes component function exports as MCP tools, so these stdin/args CLI tools have no meaningful tool interface (inference from the WIT, not tested on the corpus).
