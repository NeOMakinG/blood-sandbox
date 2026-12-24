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
| Binary size | CLI well under 1 MB | wasmtime ~15+ MB, wazero ~3+ MB; wasm3/WAMR are same order (we aim to stay in the same order; see BENCHMARKS) |
| Cold start to first instruction | tens of microseconds in-process, ~1 ms process | wasmtime/wazero compile ahead of first instruction |
| Per-instance memory | tens of KB plus declared linear memory | |
| Capability model | one grant table, auditable in one file | WASI in wasmtime/wazero is broad; wasm3/WAMR need embedder code |
| Deterministic replay | record host-call results, replay byte-identical | Wasmtime has record/replay on `main` (`wasmtime run -R path=TRACE`, `wasmtime replay`; experimental, `rr` feature, not in the v52.0.x releases as of 2026-12-24); see the 2026-12-24 note |
| Agent surface | MCP tool with grants as arguments | Several ship MCP servers over Wasm: microsoft/wassette (components on Wasmtime, per-component permission policy), hyper-mcp (Extism plugins, archived upstream, active fork). See the 2026-12-24 note |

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

Two claims above were wrong when written and have been corrected in the table.

- **Agent surface.** "None ship this" is false. microsoft/wassette (Rust, MIT, v0.8.1) serves WebAssembly
  components over MCP on Wasmtime with a deny-by-default permission policy (filesystem, network hosts, env vars,
  optional memory cap). Capsule (capsulerun/runtime) and hyper-mcp / Extism-based servers also exist. We do not claim
  the idea is new.
- **Deterministic replay.** Wasmtime has merged record/replay with CLI support (PR 15671, 2026-12-11) on `main`. It
  records host/guest boundary crossings and replays host calls from the trace. It is experimental, gated by the `rr`
  cargo feature, and was not in a stable release (v52.0.1) when checked. Ours has to be compared against it once
  implemented; until then the replay claim is a goal, not a differentiator.

Wassette runs Components; this project runs core modules (WASI preview 1 subset). They accept different workloads.

Security position: Wasmtime is widely deployed and heavily tested and fuzzed. This interpreter is new, written in a
young language, unaudited, and only differential-fuzzed against V8. Small size and a short code path are not a
security argument by themselves. The README says so, and keeps the "do not run untrusted code" warning until the
roadmap items for grants, spec coverage and review are done.
