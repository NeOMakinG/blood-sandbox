#!/bin/bash
# build one-feature WAT probes and run on bsandbox
set -e
. "$(dirname "$0")/../env.sh"; cd "$SRC/probes"
H='(module (import "wasi_snapshot_preview1" "proc_exit" (func $pe (param i32))) %s (memory 1) (func (export "_start") %s (call $pe (i32.const 0))))'
mk(){ printf "$H" "$2" "$3" | wasm-tools parse - -o $1.wasm; }
mk base "" ""; mk signext "" "(drop (i32.extend8_s (i32.const 1)))"; mk bulk "" "(memory.fill (i32.const 0)(i32.const 1)(i32.const 4))"
mk float "" "(drop (f32.add (f32.const 1)(f32.const 2)))"; mk satf "" "(drop (i32.trunc_sat_f32_s (f32.const 1)))"
mk fdread '(import "wasi_snapshot_preview1" "fd_read" (func (param i32 i32 i32 i32) (result i32)))' ""
mk fdclose '(import "wasi_snapshot_preview1" "fd_close" (func (param i32) (result i32)))' ""
mk multival '(type $t (func (result i32 i32)))' "(drop (drop (block (type \$t) (i32.const 1)(i32.const 2))))"
mk simd "" "(drop (v128.const i32x4 0 0 0 0))"; mk reftype "(table 1 funcref)" "(drop (ref.null func))"
# padded LEB128 table index in call_indirect (as emitted by LLVM); hand-assembled
python3 - <<'PY'
body=bytes([0,0x41,0,0x11,0,0x80,0x80,0x80,0x80,0,0x0b])
def sec(i,b): return bytes([i,len(b)])+b
m=b"\0asm\1\0\0\0"+sec(1,bytes([1,0x60,0,0]))+sec(3,bytes([1,0]))+sec(4,bytes([1,0x70,0,1]))+sec(7,bytes([1,6])+b"_start"+bytes([0,0]))+sec(10,bytes([1,len(body)])+body)
open("paddedlebci.wasm","wb").write(m)
PY
for p in *.wasm; do rc=0; "$BSB" "$p" >/dev/null 2>&1 || rc=$?; echo "$p rc=$rc"; done
