#!/usr/bin/env python3
"""Interleaved benchmark harness. Usage: bench/run.py --config bench/tools.json --out bench/receipts.json

Each workload is run for N rounds; within a round every tool runs once (interleaved) so thermal drift hits all
tools alike. Reports medians plus min/max, max RSS (from /usr/bin/time) and binary sizes. Workload wasm files
come from bench/wat/*.wat compiled with wat2wasm (or prebuilt .wasm next to them).
"""
import argparse, json, os, platform, resource, statistics, subprocess, sys, time

def sh(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("command failed (%d): %s" % (r.returncode, " ".join(cmd)))
    return r

def timed(cmd, expect=None):
    """Run once; fail loudly if the tool errors or (when `expect` is given) prints something else."""
    s = time.perf_counter()
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    ms = (time.perf_counter() - s) * 1000.0
    if r.returncode != 0:
        sys.exit("benchmark run failed (exit %d): %s" % (r.returncode, " ".join(cmd)))
    if expect is not None and r.stdout.decode(errors="replace").strip() != expect:
        sys.exit("benchmark output mismatch for %s: got %r, expected %r" % (" ".join(cmd), r.stdout[:80], expect))
    return ms

def rss_kb(cmd, expect=None):
    """Max resident set size in KB (GNU time on Linux, BSD time -l on macOS)."""
    if sys.platform == "darwin":
        r = subprocess.run(["/usr/bin/time", "-l"] + cmd, capture_output=True, text=True)
        if expect is not None and r.stdout.strip() != expect:
            sys.exit("RSS run output mismatch for " + " ".join(cmd))
        if r.returncode != 0:
            sys.exit("RSS run failed: " + " ".join(cmd))
        import re
        hits = [int(m.group(1)) for m in re.finditer(r"^\s*(\d+)\s+maximum resident set size\s*$", r.stderr, re.M)]
        if len(hits) != 1:
            sys.exit("ambiguous or missing RSS report (%d matches) for %s" % (len(hits), " ".join(cmd)))
        return hits[0] // 1024
    r = subprocess.run(["/usr/bin/time", "-f", "%M"] + cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("RSS run failed: " + " ".join(cmd))
    if expect is not None and r.stdout.strip() != expect:
        sys.exit("RSS run output mismatch for " + " ".join(cmd))
    return int(r.stderr.strip().splitlines()[-1])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--wasm-dir", required=True)
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    out = {"host": {"machine": platform.machine(), "kernel": platform.release(), "cpu": next((l.split(":", 1)[1].strip() for l in open("/proc/cpuinfo") if l.startswith("model name")), "?") if os.path.exists("/proc/cpuinfo") else platform.processor()},
           "tools": {}, "workloads": {}}
    for name, t in cfg["tools"].items():
        v = sh(t["version_cmd"]).stdout.strip().splitlines()[:1] if "version_cmd" in t else []
        if "version_cmd" in t and not v:
            sys.exit("empty version output for " + name)
        out["tools"][name] = {"version": v[0] if v else t.get("version", "?"), "metered": t.get("metered", False),
                              "binary_bytes": os.path.getsize(t["exe"]), "note": t.get("note", "")}
    for wl in cfg["workloads"]:
        wasm = os.path.join(a.wasm_dir, wl["name"] + ".wasm")
        if not os.path.exists(wasm):
            sys.exit("missing workload: " + wasm)
        expect = wl.get("expect_stdout")
        res = {k: [] for k in cfg["tools"]}
        names = list(cfg["tools"])
        for rnd in range(wl["rounds"] + 1):  # round 0 is a discarded warm-up
            order = names[rnd % len(names):] + names[:rnd % len(names)]  # rotate start tool each round
            for name in order:
                t = cfg["tools"][name]
                ms = timed([x.replace("{wasm}", wasm) for x in t["cmd"]], expect)
                if rnd > 0:
                    res[name].append(ms)
        out["workloads"][wl["name"]] = {k: {"median_ms": statistics.median(v), "min_ms": min(v), "max_ms": max(v), "rounds": len(v),
                                            "median_peak_rss_kb": statistics.median([rss_kb([x.replace("{wasm}", wasm) for x in cfg["tools"][k]["cmd"]], expect) for _ in range(3)])} for k, v in res.items()}
        print(wl["name"], {k: round(v["median_ms"], 2) for k, v in out["workloads"][wl["name"]].items()})
    json.dump(out, open(a.out, "w"), indent=2)

if __name__ == "__main__":
    main()
