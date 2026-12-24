# blood-sandbox

> **WARNING: early development. Do not use this to run untrusted code yet.**
> Validation is incomplete (no floats, no spec-suite results, no capability grants, final reviews pending).
> This notice is removed only when the spec tests, capability grants and final reviews are done.

A small WebAssembly/WASI sandbox written in [Blood](https://github.com/anomalyco/blood), aimed at running
agent-written tools under explicit capability grants. Scope and goals: `docs/adr/0001-scope.md`.

## Status

Integer-subset interpreter with typed stack validation, per-basic-block fuel, memory and output limits,
and a few WASI preview 1 calls. Run `blood test` to run the tests. Known gaps: `docs/known-issues.md`.
