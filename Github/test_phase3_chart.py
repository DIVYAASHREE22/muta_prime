import urllib.request
import json
import sqlite3

BASE_URL = "http://127.0.0.1:5000"

def get(endpoint):
    req = urllib.request.Request(f"{BASE_URL}{endpoint}")
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read().decode()) if e.code in (400, 404, 500) else {}
        return e.code, body

print("=" * 70)
print("PHASE 3: ROBUSTNESS GRAPH & SCORE DISTRIBUTION VERIFICATION")
print("=" * 70)

conn = sqlite3.connect('instance/muta_primer.db')
c = conn.cursor()
c.execute("SELECT id FROM users LIMIT 1")
user_id = c.fetchone()[0]

# -------------------------------------------------------------
# TEST 1: EMPTY DATASET (ZERO SCORES)
# -------------------------------------------------------------
print("\n[TEST 1] Empty Dataset Verification...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'Empty Job P3', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
empty_job_id = c.lastrowid
conn.commit()

code, res = get(f"/robustness/{empty_job_id}")
print(f"Status: {code}, Total: {res.get('total')}, Bins: {len(res.get('histogram', []))}")
assert code == 200, f"Expected 200, got {code}"
assert res.get('total') == 0
assert len(res.get('histogram', [])) == 6
for b in res.get('histogram', []):
    assert b['count'] == 0, f"Expected 0 count for bin {b['range']}, got {b['count']}"
    assert b['percent'] == 0.0
print("--> PASS: Empty dataset handled gracefully with 6 zero-count bins and no crashes.")

# -------------------------------------------------------------
# TEST 2: MULTI-TIER SCORE DISTRIBUTION (REAL SPREAD ACROSS INTERVALS)
# -------------------------------------------------------------
print("\n[TEST 2] Multi-Tier Score Distribution (<50, 60s, 70s, 80s, 90s)...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'Spread Job P3', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
spread_job_id = c.lastrowid

spread_primers = [
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 1.0, 0.0, 100), # 90-100 (Robust)
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 1.0, 0.0, 95),  # 90-100 (Robust)
    ('GCGTACGTTAGCTAGCTAAT', 20, 50.0, 60.0, 1.0, 0.0, 90),  # 90-100 (Robust)
    ('CGTACGTTAGCTAGCTAATG', 20, 50.0, 60.0, 3.0, 1.0, 85),  # 80-89
    ('GTACGTTAGCTAGCTAATGC', 20, 50.0, 60.0, 4.0, 1.0, 80),  # 80-89
    ('TACGTTAGCTAGCTAATGCA', 20, 50.0, 60.0, 5.0, 2.0, 75),  # 70-79
    ('ACGTTAGCTAGCTAATGCAT', 20, 50.0, 60.0, 7.0, 2.0, 65),  # 60-69
    ('CGTTAGCTAGCTAATGCATG', 20, 50.0, 60.0, 8.0, 3.0, 55),  # 50-59
    ('GTTAGCTAGCTAATGCATGC', 20, 30.0, 50.0, 10.0, 4.0, 40), # <50
]
for p in spread_primers:
    c.execute("""INSERT INTO primers (job_id, user_id, sequence, length, gc_percent, tm, self_comp, three_comp, robustness_score, position, strand)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'forward')""", (spread_job_id, user_id, p[0], p[1], p[2], p[3], p[4], p[5], p[6]))
conn.commit()

code, res = get(f"/robustness/{spread_job_id}?threshold=90")
print(f"Status: {code}, Total Candidates: {res.get('total')}, Robust Candidates: {res.get('robust_count')}")
histogram = res.get('histogram', [])
for b in histogram:
    print(f"  Bin [{b['range']}]: count={b['count']} ({b['percent']}%), is_robust={b['is_robust']}")

assert res.get('total') == 9, f"Expected 9, got {res.get('total')}"
assert res.get('robust_count') == 3, f"Expected 3, got {res.get('robust_count')}"
bin_map = {b['range']: b['count'] for b in histogram}
assert bin_map['90-100'] == 3
assert bin_map['80-89'] == 2
assert bin_map['70-79'] == 1
assert bin_map['60-69'] == 1
assert bin_map['50-59'] == 1
assert bin_map['0-49'] == 1
print("--> PASS: All 6 real score intervals populated accurately from candidate data.")

# -------------------------------------------------------------
# TEST 3: DYNAMIC THRESHOLD SHIFT (e.g. threshold = 80)
# -------------------------------------------------------------
print("\n[TEST 3] Dynamic Threshold Change (threshold=80)...")
code, res = get(f"/robustness/{spread_job_id}?threshold=80")
print(f"Threshold: {res.get('threshold')}, Robust count: {res.get('robust_count')}")
assert res.get('robust_count') == 5, f"Expected 5 candidates >= 80, got {res.get('robust_count')}"
bin_80 = [b for b in res.get('histogram', []) if b['range'] == '80-89'][0]
assert bin_80['is_robust'] is True
print("--> PASS: Histogram threshold line and robust classification shift dynamically to 80%.")

# Cleanup
c.execute("DELETE FROM primers WHERE job_id IN (?, ?)", (empty_job_id, spread_job_id))
c.execute("DELETE FROM analysis_jobs WHERE id IN (?, ?)", (empty_job_id, spread_job_id))
conn.commit()
conn.close()

print("\n" + "=" * 70)
print("ALL PHASE 3 GRAPH & SCORE DISTRIBUTION TESTS PASSED!")
print("=" * 70)
