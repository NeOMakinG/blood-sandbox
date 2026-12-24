# ADR 0001: Scope and differentiation

Status: accepted (2026-12-24)

## Context

Agent harnesses (opencode, Claude Code, Codex) increasingly run tools the agent
wrote itself. Today they isolate with OS mechanisms (bubblewrap, seatbelt,
landlock) or hosted sandboxes (e2b, Daytona, Vercel/Cloudflare). WebAssembly
gives a portable, capability-based alternative, but the mainstream runtimes are
large (wasmtime, wasmer), need a JIT, or have no agent-facing surface.

Blood issues #2907, #2909, #2913 ask for a Wasm runtime / WASI host. None has a
maintainer reply. The only existing Blood interpreter we found
(`0xZKnw/blood-wasm`, 0 stars, one day old) implements the 1.0 MVP subset with
two hard-coded imports: no WASI, no capability grants, no replay, no C ABI, no MCP.
`anomalyco/casket` is build isolation (OS level), not a Wasm runtime: no overlap.

## Decision

Build `blood-sandbox`: a small interpreter-based Wasm runtime in Blood, with an
explicit capability model for WASI preview 1, shipped as three surfaces:

1. CLI `bsandbox run plugin.wasm --allow-read DIR --allow-write DIR --allow-host H --env K=V --fuel N --max-memory N --max-output N`
2. C ABI library (`libbsandbox`, header `bsandbox.h`)
3. MCP server over stdio exposing a `run_wasm` tool

### Differentiation we intend to prove (and will report honestly if we do not)

| Axis | Claim | Incumbents |
|---|---|---|
| Binary size | CLI well under 1 MB | wasmtime ~15+ MB, wazero ~3+ MB; wasm3/WAMR are same order (we aim to stay in the same order; measured results will be in BENCHMARKS.md) |
| Cold start to first instruction | tens of microseconds in-process, ~1 ms process | wasmtime/wazero compile ahead of first instruction |
| Per-instance memory | tens of KB plus declared linear memory | |
| Capability model | one grant table, auditable in one file | Wasmtime CLI has `-W fuel`, `timeout`, `max-memory-size`, `max-table-elements`, `max-instances` and WASI preopens, so limits exist there; wasm3 `main` has gas metering and `m3_SetResourceLimit` (memory, table, gas) and v0.9.1-beta.1 has gas metering (`--gas-meter`, `--gas-limit`); the wazero CLI has `-mount`, `-env`, `-listen`, `-timeout`; WAMR `iwasm` has `--dir`, `--map-dir`, `--env`, `--addr-pool`, `--timeout`. See the 2026-12-24 (2) note |
| Deterministic replay | record host-call results, replay byte-identical | Wasmtime has record/replay on `main` (`wasmtime run -R path=TRACE`, `wasmtime replay`; experimental; CLI record/replay is on `main` only, v52.0.x has library groundwork behind the `rr` cargo feature, as of 2026-12-24); see the 2026-12-24 note |
| Agent surface | MCP tool with grants as arguments | Several ship MCP servers over Wasm: microsoft/wassette (components on Wasmtime, per-component permission policy), hyper-mcp (Extism plugins; archived at tuananh/hyper-mcp, continued at hyper-mcp-rs/hyper-mcp). See the 2026-12-24 note |

We do NOT claim raw throughput. An interpreter loses to wasmtime/wazero-compiler;
the benchmark must show whether the loss is acceptable for sub-100 ms tool calls.
We expect to be on par with or behind wasm3 and WAMR-interp on throughput.

### Early gate

After the first runnable slice (i32/i64 core + `fd_write`/`proc_exit`), benchmark
against wasmtime, wazero, wasm3, WAMR. If no axis shows a measurable win, stop and report.

## Scope

In: wasm core 1.0 + sign-extension, non-trapping float-to-int, multi-value,
bulk memory, reference types (staged); WASI preview 1 subset (args, environ,
clock, random, fd_*, path_* under preopens, proc_exit); fuel, memory, output
limits; replay log; CLI; C ABI; MCP stdio; wast spec-suite runner with reported pass rate.

## Non-goals

SIMD, threads, GC, component model / WASI p2, JIT, sockets beyond an
allow-list stub, Windows.

## Benchmarks that prove value

Cold start, instance RSS, binary size, CoreMark / JSON parse / regex workloads,
vs wasmtime, wazero, wasm3, WAMR. Interleaved, repeated, medians, receipts in
`bench/receipts.json`, method in `BENCHMARKS.md`.

## Note 2026-12-24: corrections to the differentiation table

Two claims above were wrong or outdated and have been corrected in the table.

- **Agent surface.** "None ship this" is false. microsoft/wassette (Rust, MIT, v0.8.1) serves WebAssembly
  components over MCP on Wasmtime with a deny-by-default permission policy (filesystem, HTTP host allow-list, env vars,
  optional memory cap). Capsule (capsulerun/runtime, MCP server under `integrations/mcp-server`) and hyper-mcp (Extism plugins) also exist. We do not claim
  the idea is new.
- **Deterministic replay.** Wasmtime has merged record/replay with CLI support (PR 15671, 2026-12-11) on `main`. It
  records host/guest boundary crossings and replays host calls from the trace. It is experimental. The CLI integration was not in a stable release (v52.0.1) when checked; v52.0.x
  carries only library groundwork behind the `rr` cargo feature. Ours has to be compared against it once
  implemented; until then the replay claim is a goal, not a differentiator.

Wassette runs Components; this project runs core modules (WASI preview 1 subset). They accept different workloads.

Security position: Wasmtime is widely deployed and heavily tested and fuzzed. This interpreter is new, written in a
young language, unaudited, and tested only against a 6.5% subset of the spec suite plus differential fuzzing against V8. Small size and a short code path are not a
security argument by themselves. The README keeps the "do not run untrusted code" warning until the
roadmap items for grants, spec coverage and review are done.

## Note 2026-12-24 (2): limits in wasm3 and Wasmtime, and workload coverage

- **wasm3**: `main` has gas metering and `m3_SetResourceLimit` (memory bytes, table elements, gas). The pre-release
  `v0.9.1-beta.1` has gas metering (`m3_SetGasLimit`, `--gas-meter`, `--gas-limit`) but not `m3_SetResourceLimit` or
  a table limit. The stable `v0.9.0` accepts `--gas-limit` only for modules pre-instrumented with wasm-metering.
  Our earlier text that wasm3 needs embedder code for limits was wrong for `main`. wasm3 results here are from `main`.
- **wazero and WAMR**: the wazero 1.12.0 CLI has `-mount`, `-env`, `-listen`, `-timeout`; WAMR `iwasm` (main) has
  `--dir`, `--map-dir`, `--env`, `--addr-pool`, `--timeout`. Earlier text saying they need embedder code for most
  grants was wrong.
- **Wasmtime** CLI has fuel, a wall-clock timeout, `max-memory-size`, `max-table-elements` and `max-instances`.
- What is left that neither wasm3 nor Wasmtime provides out of the box (in a stable release) is an output-size cap, a single auditable
  grant table and a combined MCP surface (Wassette provides a similar one on components). Replay is planned here;
  Wasmtime has an experimental version on `main`. Most of that could be
  a thin layer over wasm3 or Wasmtime instead of a new engine, which is a legitimate alternative to this project.
- **Workload coverage.** Of 11 small stdin/stdout WASI programs written for this test (some using real crates) and built with default Rust
  and C toolchain flags, wasmtime, wasm3 (main) and wazero run all of them. This project runs none yet (needs bulk memory, `fd_read`, floats, `trunc_sat`, several
  `fd_*` calls, and padded-LEB `call_indirect` table indexes). See `bench/corpus/RESULTS.md`. Without those the sandbox does not run real WASI tools.
