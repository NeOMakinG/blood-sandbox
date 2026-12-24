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
| Binary size | CLI well under 1 MB | wasmtime ~15+ MB, wazero ~3+ MB; wasm3/WAMR are same order (we aim for parity) |
| Cold start to first instruction | tens of microseconds in-process, ~1 ms process | wasmtime/wazero compile ahead of first instruction |
| Per-instance memory | tens of KB plus declared linear memory | |
| Capability model | one grant table, auditable in one file | WASI in wasmtime/wazero is broad; wasm3/WAMR need embedder code |
| Deterministic replay | record host-call results, replay byte-identical | not offered by incumbents out of the box |
| Agent surface | MCP tool with grants as arguments | none ship this |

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
