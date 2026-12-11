"""
Baseline / Load Test for Muta-Primer C Backend
Simulates N concurrent virtual users (default: 100) sending requests continuously
for D seconds (default: 60s / 1 minute) and reports RPS and response time stats.
"""
import argparse
import http.client
import json
import random
import statistics
import threading
import time
from collections import defaultdict

GAPDH_SEQUENCE = (
    "GTTCGACAGTCAGCCGCATCTTCTTTTGCGTCGCCAGCCGAGCCACATCGCTCAGACACC"
    "ATGGGGAAGGTGAAGGTCGGAGTCAACGGATTTGGTCGTATTGGGCGCCTGGTCACCAGGGCT"
)

THERMO_PAYLOADS = [
    json.dumps({"sequence": "ATGCGTACGTTAGCTAGCTAGCTA", "temperature_c": 37.0, "na_conc_mm": 50.0}),
    json.dumps({"sequence": "GCGCAAATTTGCGC", "temperature_c": 37.0, "na_conc_mm": 50.0}),
    json.dumps({"sequence": "AAGGTCGGAGTCAACGGATT", "sequence2": "AGCCCTGGTGACCAGGCGCC", "temperature_c": 37.0, "na_conc_mm": 50.0}),
    json.dumps({"sequence": "GTTCGACAGTCAGCCGCATCTTCT", "temperature_c": 55.0, "na_conc_mm": 50.0}),
]


def seed_baseline_job(host: str, port: int) -> int:
    conn = http.client.HTTPConnection(host, port, timeout=10)
    payload = json.dumps({
        "user_id": 1,
        "sequence": GAPDH_SEQUENCE,
        "name": "Baseline Load Test GAPDH Job",
        "primer_len_min": 18,
        "primer_len_max": 25,
        "gc_min": 40.0,
        "gc_max": 60.0,
        "tm_min": 55.0,
        "tm_max": 65.0,
    })
    conn.request("POST", "/jobs", body=payload, headers={"Content-Type": "application/json", "Accept": "application/json"})
    resp = conn.getresponse()
    body = json.loads(resp.read().decode())
    conn.close()
    if resp.status not in (200, 201) or "job_id" not in body:
        raise RuntimeError(f"Failed to seed job: HTTP {resp.status} {body}")
    return int(body["job_id"])


def percentile(sorted_vals, pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = (len(sorted_vals) - 1) * (pct / 100.0)
    lo = int(idx)
    hi = min(lo + 1, len(sorted_vals) - 1)
    frac = idx - lo
    return sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac


def main():
    parser = argparse.ArgumentParser(description="Muta-Primer Baseline Load Tester")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5000)
    parser.add_argument("--users", type=int, default=100, help="Concurrent virtual users")
    parser.add_argument("--duration", type=int, default=60, help="Duration in seconds")
    parser.add_argument("--think-ms", type=float, default=0.0, help="Think time between requests per user (ms)")
    args = parser.parse_args()

    print("=" * 72)
    print("MUTA-PRIMER BASELINE / LOAD TEST")
    print(f"Target:        http://{args.host}:{args.port}")
    print(f"Virtual Users: {args.users} concurrent users")
    print(f"Duration:      {args.duration} seconds (continuous)")
    print(f"Think Time:    {args.think_ms:.1f} ms")
    print("=" * 72)

    job_id = seed_baseline_job(args.host, args.port)
    print(f"[Setup] Seeded analysis job_id={job_id} for read endpoints.\n")

    # Weighted endpoint mix representing normal Muta-Primer user traffic
    workload = [
        ("GET",  "/", None),
        ("GET",  f"/dashboard/1", None),
        ("GET",  f"/primers/{job_id}?limit=50", None),
        ("GET",  f"/primers/top5/{job_id}", None),
        ("GET",  f"/primers/summary/{job_id}", None),
        ("GET",  f"/robustness/{job_id}?threshold=90", None),
        ("POST", "/thermodynamics/structure", THERMO_PAYLOADS[0]),
        ("POST", "/thermodynamics/structure", THERMO_PAYLOADS[1]),
        ("POST", "/thermodynamics/structure", THERMO_PAYLOADS[2]),
        ("POST", "/thermodynamics/structure", THERMO_PAYLOADS[3]),
    ]

    start_barrier = threading.Barrier(args.users + 1)
    stop_event = threading.Event()
    lock = threading.Lock()

    all_latencies_ms = []
    endpoint_latencies = defaultdict(list)
    ok_count = 0
    err_count = 0
    error_samples = []

    def virtual_user(uid: int):
        nonlocal ok_count, err_count
        rng = random.Random(uid + 1000)
        conn = None
        local_lat = []
        local_ep = defaultdict(list)
        local_ok = 0
        local_err = 0
        local_err_msgs = []

        start_barrier.wait()

        while not stop_event.is_set():
            method, path, body = workload[rng.randrange(len(workload))]
            ep_label = f"{method} {path.split('?')[0]}"
            headers = {"Accept": "application/json", "Connection": "keep-alive"}
            if body is not None:
                headers["Content-Type"] = "application/json"

            t0 = time.perf_counter()
            try:
                if conn is None:
                    conn = http.client.HTTPConnection(args.host, args.port, timeout=10)
                conn.request(method, path, body=body, headers=headers)
                resp = conn.getresponse()
                resp.read()
                dt_ms = (time.perf_counter() - t0) * 1000.0
                if 200 <= resp.status < 400:
                    local_ok += 1
                    local_lat.append(dt_ms)
                    local_ep[ep_label].append(dt_ms)
                else:
                    local_err += 1
                    if len(local_err_msgs) < 3:
                        local_err_msgs.append(f"HTTP {resp.status} on {ep_label}")
            except Exception as exc:
                dt_ms = (time.perf_counter() - t0) * 1000.0
                local_err += 1
                if len(local_err_msgs) < 3:
                    local_err_msgs.append(f"{type(exc).__name__}: {exc}")
                try:
                    if conn is not None:
                        conn.close()
                except Exception:
                    pass
                conn = None

            if args.think_ms > 0:
                time.sleep(args.think_ms / 1000.0)

        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass

        with lock:
            ok_count += local_ok
            err_count += local_err
            all_latencies_ms.extend(local_lat)
            for k, v in local_ep.items():
                endpoint_latencies[k].extend(v)
            if local_err_msgs and len(error_samples) < 10:
                error_samples.extend(local_err_msgs[: 10 - len(error_samples)])

    threads = [threading.Thread(target=virtual_user, args=(i,), daemon=True) for i in range(args.users)]
    for t in threads:
        t.start()

    start_barrier.wait()
    t_start = time.perf_counter()

    # Print progress every 10 seconds
    elapsed = 0.0
    while elapsed < args.duration:
        step = min(10.0, args.duration - elapsed)
        time.sleep(step)
        elapsed = time.perf_counter() - t_start
        print(f"  [{elapsed:5.1f}s / {args.duration}s] {args.users} virtual users active...")

    stop_event.set()
    for t in threads:
        t.join(timeout=15)
    total_elapsed = time.perf_counter() - t_start

    total_requests = ok_count + err_count
    rps = total_requests / total_elapsed if total_elapsed > 0 else 0.0

    print("\n" + "=" * 72)
    print("BASELINE LOAD TEST RESULTS")
    print("=" * 72)
    print(f"Elapsed Time:       {total_elapsed:.2f} s")
    print(f"Virtual Users:      {args.users}")
    print(f"Total Requests:     {total_requests:,}")
    print(f"Successful (2xx):   {ok_count:,}")
    print(f"Failed / Errors:    {err_count:,}")
    print(f"Requests / sec:     {rps:.2f} req/sec")

    if all_latencies_ms:
        sorted_lat = sorted(all_latencies_ms)
        avg_ms = statistics.fmean(sorted_lat)
        min_ms = sorted_lat[0]
        max_ms = sorted_lat[-1]
        p50_ms = percentile(sorted_lat, 50)
        p95_ms = percentile(sorted_lat, 95)
        p99_ms = percentile(sorted_lat, 99)
        print("-" * 72)
        print("Response Time (ms):")
        print(f"  Average:          {avg_ms:.2f} ms")
        print(f"  Min:              {min_ms:.2f} ms")
        print(f"  Max:              {max_ms:.2f} ms")
        print(f"  Median (P50):     {p50_ms:.2f} ms")
        print(f"  P95:              {p95_ms:.2f} ms")
        print(f"  P99:              {p99_ms:.2f} ms")
        print("-" * 72)
        print("Per-Endpoint Breakdown:")
        for ep in sorted(endpoint_latencies.keys()):
            vals = sorted(endpoint_latencies[ep])
            print(
                f"  {ep:<34} count={len(vals):>7,}  "
                f"avg={statistics.fmean(vals):>6.2f}ms  min={vals[0]:>5.2f}ms  max={vals[-1]:>7.2f}ms"
            )

    if error_samples:
        print("-" * 72)
        print("Sample Errors:")
        for e in error_samples:
            print(f"  - {e}")
    print("=" * 72)


if __name__ == "__main__":
    main()

