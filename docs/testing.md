# Testing

| Layer | Command | What it proves |
|---|---|---|
| Unit tests | `blood test` | Loader validation, fuel accounting, traps, limits |
| Spec suite | `BSB=./bsandbox node bench/spec/run.js <testsuite> <outdir>` | Official WebAssembly testsuite (pinned `c4adde8`, wabt 1.0.42) for the implemented integer subset |
| V8 differential fuzz | `BSB=./bsandbox node bench/fuzz/fuzz.js <seed> <count> exec\|junk\|mut` | Same results, traps, memory and globals as V8 on generated modules |
| A/B fuzz | `BSB=new BSB2=old node bench/fuzz/fuzz.js <seed> <count> exec` | An optimisation changes neither results, traps nor fuel |

## Spec suite accounting

Each command is one of PASS, FAIL or SKIP. A command is SKIP only for a stated reason: non-integer types
(float, SIMD, reference), a module using an unimplemented feature, text-format modules, linking against modules we
cannot load, and modules rejected for an implementation limit (`TooLarge`). A module the suite says is valid but we reject for any other reason is a FAIL.
`bench/spec/baseline.json` is a floor: the run fails if fewer commands pass than recorded, so a loader that starts
rejecting modules cannot turn the run green by turning passes into skips.

The runner reports coverage (executed assertions / all assertions in the suite) next to the pass rate, because a
100% pass rate over a small subset says little.

## Fuzzer

`exec` modules are generated valid (checked against V8): any rejection is a failure. `junk` and `mut` modules compare
accept/reject with V8 and allow only a bounded rate of valid-module rejections for unsupported features.
Trap kinds are compared as families (memory/table out of bounds are both `oob`; null element and signature mismatch
are both `badcall`) because V8 messages do not distinguish them reliably.
