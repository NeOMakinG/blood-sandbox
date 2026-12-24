# blood-sandbox

> **Current limitation: this sandbox does not run the 11 WASI test programs yet.** Of 11 small stdin/stdout programs
> written for this test (some using real crates) and built with default Rust and C toolchain flags, wasmtime, wasm3
> (main) and wazero run all 11; this engine runs 0, because it lacks bulk memory, `fd_read`, floating point,
> `trunc_sat`, several `fd_*` calls and padded-LEB `call_indirect` indexes. Details and sources: `bench/corpus/RESULTS.md`.
> wasm3 (`main`; gas in v0.9.1-beta.1) and Wasmtime already offer fuel/gas and memory limits, so the case for this
> project depends on the grant table, output cap, MCP surface and replay still to come. See `docs/adr/0001-scope.md`.

> **WARNING: early development. Do not use this to run untrusted code yet.**
> Validation is incomplete (no floats, SIMD or reference types, no capability grants, final reviews pending). The engine is new and unaudited; Wasmtime is far more tested.
> This notice is removed only when the spec tests, capability grants and final reviews are done.

A small WebAssembly/WASI sandbox written in [Blood](https://github.com/anomalyco/blood), aimed at running
agent-written tools under explicit capability grants. Scope and goals: `docs/adr/0001-scope.md`.

## Status

Integer-subset interpreter with typed stack validation, per-basic-block fuel, memory and output limits,
and a few WASI preview 1 calls. Run `blood test` to run the tests. Known gaps: `docs/known-issues.md`.

## Test results

Official WebAssembly spec suite (testsuite `c4adde8`, wabt 1.0.42): **3419 pass, 0 fail, covering 6.5% of the
suite's assertions** (3419 of 52377). No floats, SIMD or reference types yet, so those assertions are skipped, not
passed; text-format modules and linking tests are skipped too (see `docs/testing.md`). Run: `BSB=./bsandbox node bench/spec/run.js <testsuite> <outdir>`.
Differential fuzzing against V8 (integer subset) runs in CI with fixed seeds.

CI: Linux (ubuntu-latest) is green (see the Actions tab). macOS (macos-15) is configured but has no green run yet, so macOS
is not claimed as tested.
