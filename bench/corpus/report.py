import json,collections
import os
C=os.environ['CORPUS_WORK']; SRC=os.path.dirname(os.path.abspath(__file__))
R=json.load(open(C+'/results.json')); A=json.load(open(C+'/analysis.json'))
mod=lambda case:{'c_b64enc':'c_b64','c_b64dec':'c_b64'}.get(case,case)
L=[]
L.append("""# WASI tool corpus results

Host: Linux x86-64. Toolchains (user-local, checksums verified): wasi-sdk 35.0 (clang 23, sha256 92848e3c...88d72, from GitHub release digest), Rust 1.101.0 stable via rustup-init (sha256 dd881cd2...c13 matches published .sha256), minimal profile, target wasm32-wasip1, wasm-tools 1.264.0 (sha256 cd8f0476...fd4a1), wasmtime 52.0.1 + preview1 command adapter (sha256 e4ce7415...8a6). Runtimes: wasmtime 52.0.1, wasm3 main (reports 0.9.2), wazero 1.12.0 (extra), bsandbox = build of this repo at 82346b4 plus the docs commit.
Build flags: defaults only (`clang --target=wasm32-wasip1 -O2`; `cargo build --release --target wasm32-wasip1`, crates: serde_json 1, pulldown-cmark 0.13, regex 1, sha2 0.10). No -C target-feature flags.

Reproduce: `export CORPUS_WORK=<absolute scratch dir> WT=<wasmtime> W3=<wasm3> WZ=<wazero> BSB=<bsandbox>`; install wasi-sdk to `$CORPUS_WORK/tc/wasi-sdk` (or set WASI_SDK), a rustup toolchain with target wasm32-wasip1 under `$CORPUS_WORK` (env.sh sets RUSTUP_HOME/CARGO_HOME there), wasm-tools to `$CORPUS_WORK/tc/wasm-tools/`, and the wasmtime preview1 command adapter to `$CORPUS_WORK/adapter/wasi_snapshot_preview1.command.wasm`; then `bench/corpus/build.sh` (build), `python3 bench/corpus/run.py` (run+time, expected output from wasmtime), `python3 bench/corpus/analyze.py` (features), `python3 bench/corpus/report.py` (this file), `bench/corpus/componentize.sh`. Inputs in bench/corpus/input, cases in bench/corpus/cases.txt, expected outputs in expected/.

Invocation: `wasmtime run F.wasm ARGS < in`; `wasm3 F.wasm ARGS < in`; `wazero run F.wasm ARGS < in`; `bsandbox F.wasm < in` (actual CLI is `bsandbox <file.wasm> [fuel]`, there is no `run` subcommand and no argument passing). Wall ms = median of 5 runs of the full process (incl. startup/compile).

## Tools
12 cases from 11 modules (c_b64 is used for encode and decode). 5 C, 6 Rust.
""")
L.append("| case | module | args | stdin | size (bytes) |\n|---|---|---|---|---|")
for line in open(SRC+'/cases.txt'):
    n,w,a,i=line.rstrip('\n').split('|')
    L.append(f"| {n} | {w} | `{a}` | {i} | {A[mod(n)]['size']} |")
L.append("\n## Result / wall ms (ok = exit 0 and stdout byte-identical to wasmtime)\n")
rts=['wasmtime','wasm3','wazero','bsandbox']
L.append("| case | "+" | ".join(rts)+" |\n|---|"+"---|"*len(rts))
for n,d in R.items():
    row=[]
    for r in rts:
        x=d[r]
        row.append(f"{'ok' if x['ok'] else 'FAIL'} (exit {x['rc']}{', '+x['err'] if x.get('err') else ''}) / {x['ms']} ms")
    L.append(f"| {n} | "+" | ".join(row)+" |")
L.append("\nbsandbox's CLI collapses every load failure into `invalid module` (exit 3); the reason is not printed. Causes below are from static analysis plus probes.\n")
L.append("## Per-module features (instruction counts via `wasm-tools print`)\n")
F=['float','bulk_memory','sign_ext','sat_float_to_int','simd','reference_types','multi_value']
L.append("| module | "+" | ".join(F)+" | WASI imports beyond bsandbox set |\n|---|"+"---|"*(len(F)+1))
for n,d in A.items():
    L.append(f"| {n} | "+" | ".join(str(d['feats'].get(f,0)) for f in F)+" | "+(", ".join(d['wasi_unimpl']) or "-")+" |")
L.append("\nbsandbox implements WASI: fd_write, proc_exit, args_sizes_get, args_get, environ_sizes_get, environ_get, random_get, clock_time_get (src/module.blood). Every tool imports fd_read (stdin) which is NOT implemented.\n")
cnt=collections.Counter()
for n,d in A.items():
    for f in d['feats']: cnt[f]+=1
    for w in d['wasi_unimpl']: cnt['wasi:'+w]+=1
L.append("## Missing feature -> modules blocked (of 11; blockers found by feature analysis, all modules also hit the call_indirect issue below)\n")
L.append("Probe results (bench/corpus/probes/probe.sh, generated one-feature WAT probes run on bsandbox): base loads; `memory.fill`, `f32.add`, `i32.trunc_sat_f32_s`, `v128.const`, `ref.null`+funcref table, and imports of `fd_read` / `fd_close` each fail with `invalid module`; `i32.extend8_s` (sign-ext) and a multi-value `block` type LOAD. So sign-ext and multi-value are not blockers.\n")
L.append("| missing feature | modules containing it (known blockers; static analysis, see the call_indirect note below) |\n|---|---|")
for k in ['wasi:fd_read','bulk_memory','float','sat_float_to_int','wasi:fd_close','wasi:fd_fdstat_get','wasi:fd_seek','wasi:poll_oneoff','simd','reference_types','multi_value','sign_ext']:
    note=' (supported by bsandbox, not a blocker)' if k=='sign_ext' else ''
    L.append(f"| {k}{note} | {cnt.get(k,0)} |")
L.append("\nBecause every module needs both fd_read and bulk-memory, no single missing feature is the only blocker: fixing any one still leaves the other. Float is present in 7 of 11 (all except c_b64, rs_md2html, rs_rgrep, rs_sha2sum). Per-tool blockers found by feature analysis (incomplete: see the call_indirect note):\n")
L.append("| module | blocking set |\n|---|---|")
for n,d in A.items():
    s=[f for f in ['float','bulk_memory','sat_float_to_int','simd','reference_types'] if d['feats'].get(f)]+['fd_read']+[w for w in d['wasi_unimpl'] if w!='fd_read']
    L.append(f"| {n} | {', '.join(s)} |")
L.append("\nNote: float counts: c_b64 has none (no printf); the other C tools pull in libc printf/float formatting: 62 float instrs + 2 trunc_sat each). Rust md2html/rgrep/sha2sum have 0 float instrs. Multi-value (multi-result func types) and SIMD, reference types, tail-call: 0 in all 11 modules with default flags. Blockers if only the *instructions* were fixed but WASI left: all 11 still need fd_read.\n")
L.append('\n\n## Additional blocker found in review: padded LEB128 in `call_indirect`\n\nEvery one of the 11 modules encodes the `call_indirect` table index as a 5-byte padded LEB128 (`80 80 80 80 00`, as emitted by LLVM for relocations). `src/module.blood` accepts only a single `0x00` byte there, so a module with this encoding is rejected with `invalid module` even when every other feature is present. A minimal module reproduces it (normal encoding loads, padded encoding is rejected; `wasm-tools validate` accepts both). The blocker lists above come from static feature analysis and do not include this one, so adding every listed feature would still leave 0 of 11 loading. Listed in `docs/known-issues.md`.\n')
L.append("""## Wassette

Not run through Wassette. Done: `bench/corpus/componentize.sh` converts all 11 modules with `wasm-tools component new F.wasm --adapt wasi_snapshot_preview1=adapter/wasi_snapshot_preview1.command.wasm` (all succeed; output in comp/); rs_calc component run under `wasmtime run` gives output identical to the core module. Why not run in Wassette: the components export only `wasi:cli/run` (command world), with no typed function exports; Wassette exposes component function exports as MCP tools, so these stdin/args CLI tools have no meaningful tool interface (inference from the WIT, not tested on the corpus).
""")
open(SRC+'/RESULTS.md','w').write("\n".join(L))
