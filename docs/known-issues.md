# Known issues

- Only the integer subset is implemented: no floats, bulk memory ops, reference types, SIMD, multi-memory.
  Modules using them fail to load as `Unsupported`.
- The start section is not supported (`Unsupported`), although valid modules may use it.
- Section 12 (data count) is accepted and cross-checked, which is newer than core 1.0 on purpose: the wast suite targets the current spec.
- Fuel is charged per basic block at compile time, including unreachable instructions that follow `br`/`return` in the same block (over-charging, never under-charging).
- WASI import signatures are checked by parameter and result count, not by exact type.
- Out-of-bounds active segments fail at load (`Malformed`); the spec classifies these as instantiation failures.
- `br_table` requires identical label arities; label type differences in dead code are rejected (stricter than wasm 2.0).
- Blood v0.0.22 only: `pkg/mcp` is not in that tag and will be vendored at a pinned commit.
- Constant expressions: only `i32.const` / `i64.const`. `global.get` and extended-const initialisers are `Unsupported`.
- Call depth is capped at 512 frames and the value stack at 32768 slots; deeper recursion traps with `CallStack`.
- Load-time work is bounded by a budget (20M units), nesting by 1024 and `br_table` by 65536 targets; modules over them are `TooLarge`.
- `proc_exit` codes are truncated to 8 bits by the CLI (a non-zero code that truncates to 0 reports 255).
- The 20M-unit load budget can reject a valid module close to the 16 MiB file cap (about 12 MiB of ordinary code loads fine).
- `call_indirect` accepts only a single `0x00` byte as table index. A padded LEB128 (`80 80 80 80 00`), which LLVM emits, is rejected as an invalid module. Every module in `bench/corpus` hits this. Not fixed yet (no feature work while the scope is under review).
- Bulk memory, `fd_read`, floating point, `trunc_sat` and several `fd_*` WASI calls are unsupported; see `bench/corpus/RESULTS.md`.
