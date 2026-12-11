import urllib.request
import json
import sqlite3
import os

BASE_URL = "http://127.0.0.1:5000"

def get(endpoint):
    req = urllib.request.Request(f"{BASE_URL}{endpoint}")
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read().decode()) if e.code in (400, 404, 500) else {}
        return e.code, body

def post(endpoint, data):
    req = urllib.request.Request(
        f"{BASE_URL}{endpoint}",
        data=json.dumps(data).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read().decode()) if e.code in (400, 404, 500) else {}
        return e.code, body

print("=" * 70)
print("PHASE 2: PRIMER COUNTS & ROBUSTNESS TEST SUITE")
print("=" * 70)

db_path = 'instance/muta_primer.db'
conn = sqlite3.connect(db_path)
c = conn.cursor()

# Get a valid user_id
c.execute("SELECT id FROM users LIMIT 1")
user_row = c.fetchone()
user_id = user_row[0] if user_row else 1

# -------------------------------------------------------------
# TEST 1: ZERO CANDIDATES
# -------------------------------------------------------------
print("\n[TEST 1] Zero Candidates Handling...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'Zero Test Job', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
zero_job_id = c.lastrowid
conn.commit()

code, res = get(f"/robustness/{zero_job_id}")
print(f"Status: {code}, Response: {res}")
assert code == 200, f"Expected 200, got {code}"
assert res.get("total") == 0, f"Expected total=0, got {res.get('total')}"
assert res.get("robust_count") == 0, f"Expected robust_count=0, got {res.get('robust_count')}"
assert res.get("robust_count") <= res.get("total"), "Invariant violated: robust_count > total"
assert "no primer candidates" in res.get("message", "").lower(), "Expected empty state message"
print("--> PASS: Zero candidates returned total=0, robust_count=0 with suitable message.")

# -------------------------------------------------------------
# TEST 2: ALL CANDIDATES ARE ROBUST (Score >= 90)
# -------------------------------------------------------------
print("\n[TEST 2] All Candidates Robust (Score >= 90)...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'All Robust Job', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
all_robust_job_id = c.lastrowid

# Insert 3 unique primers all with score >= 90
primers_all = [
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 1.0, 0.0, 100),
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 1.0, 0.0, 95),
    ('GCGTACGTTAGCTAGCTAAT', 20, 50.0, 60.0, 1.0, 0.0, 92),
]
for p in primers_all:
    c.execute("""INSERT INTO primers (job_id, user_id, sequence, length, gc_percent, tm, self_comp, three_comp, robustness_score, position, strand)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'forward')""", (all_robust_job_id, user_id, p[0], p[1], p[2], p[3], p[4], p[5], p[6]))
conn.commit()

code, res = get(f"/robustness/{all_robust_job_id}")
print(f"Status: {code}, Total: {res.get('total')}, Robust: {res.get('robust_count')}")
assert res.get("total") == 3, f"Expected total=3, got {res.get('total')}"
assert res.get("robust_count") == 3, f"Expected robust_count=3, got {res.get('robust_count')}"
assert res.get("robust_count") <= res.get("total"), "Invariant violated: robust_count > total"
print("--> PASS: All candidates robust correctly evaluated: 3 total, 3 robust.")

# -------------------------------------------------------------
# TEST 3: SOME CANDIDATES ARE ROBUST (Mixed scores)
# -------------------------------------------------------------
print("\n[TEST 3] Some Candidates Robust (Distinct counts!)...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'Mixed Job', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
mixed_job_id = c.lastrowid

primers_mixed = [
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 1.0, 0.0, 100),  # Robust (>=90)
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 1.0, 0.0, 92),   # Robust (>=90)
    ('GCGTACGTTAGCTAGCTAAT', 20, 50.0, 60.0, 6.0, 0.0, 85),   # Medium (70-89)
    ('CGTACGTTAGCTAGCTAATG', 20, 50.0, 60.0, 8.0, 2.0, 75),   # Medium (70-89)
    ('GTACGTTAGCTAGCTAATGC', 20, 35.0, 52.0, 10.0, 4.0, 45),  # Low (<70)
]
for p in primers_mixed:
    c.execute("""INSERT INTO primers (job_id, user_id, sequence, length, gc_percent, tm, self_comp, three_comp, robustness_score, position, strand)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'forward')""", (mixed_job_id, user_id, p[0], p[1], p[2], p[3], p[4], p[5], p[6]))
conn.commit()

code, res = get(f"/robustness/{mixed_job_id}")
print(f"Status: {code}, Total: {res.get('total')}, Robust: {res.get('robust_count')}, Avg: {res.get('avg_score')}, HighRisk: {res.get('high_risk_count')}")
assert res.get("total") == 5, f"Expected total=5, got {res.get('total')}"
assert res.get("robust_count") == 2, f"Expected robust_count=2, got {res.get('robust_count')}"
assert res.get("total") != res.get("robust_count"), "Expected distinct counts!"
assert res.get("robust_count") <= res.get("total"), "Invariant violated: robust_count > total"
assert res.get("high_risk_count") == 1, f"Expected high_risk=1, got {res.get('high_risk_count')}"
print("--> PASS: Distinct counts verified! Total=5, Robust=2. Solves the KPI duplicate problem.")

# -------------------------------------------------------------
# TEST 4: NONE OF THE CANDIDATES ARE ROBUST (All score < 90)
# -------------------------------------------------------------
print("\n[TEST 4] None of Candidates Robust (All < 90)...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'No Robust Job', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
no_robust_job_id = c.lastrowid

primers_none = [
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 6.0, 0.0, 85),
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 7.0, 0.0, 70),
    ('GCGTACGTTAGCTAGCTAAT', 20, 35.0, 50.0, 9.0, 2.0, 50),
]
for p in primers_none:
    c.execute("""INSERT INTO primers (job_id, user_id, sequence, length, gc_percent, tm, self_comp, three_comp, robustness_score, position, strand)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'forward')""", (no_robust_job_id, user_id, p[0], p[1], p[2], p[3], p[4], p[5], p[6]))
conn.commit()

code, res = get(f"/robustness/{no_robust_job_id}")
print(f"Status: {code}, Total: {res.get('total')}, Robust: {res.get('robust_count')}")
assert res.get("total") == 3, f"Expected total=3, got {res.get('total')}"
assert res.get("robust_count") == 0, f"Expected robust_count=0, got {res.get('robust_count')}"
assert res.get("robust_count") <= res.get("total"), "Invariant violated: robust_count > total"
print("--> PASS: None robust correctly evaluated: 3 total, 0 robust.")

# -------------------------------------------------------------
# TEST 5: DUPLICATE CANDIDATE HANDLING (Unique counting)
# -------------------------------------------------------------
print("\n[TEST 5] Duplicate Candidates Deduplication...")
c.execute("INSERT INTO analysis_jobs (user_id, name, sequence, sequence_length, status) VALUES (?, 'Duplicate Test Job', 'ATGCGTACGTTAGCTAGCTA', 20, 'done')", (user_id,))
dup_job_id = c.lastrowid

# Insert duplicate sequence entries
primers_dup = [
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 1.0, 0.0, 100),
    ('ATGCGTACGTTAGCTAGCTA', 20, 50.0, 60.0, 1.0, 0.0, 100), # DUPLICATE!
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 1.0, 0.0, 80),
    ('TGCGTACGTTAGCTAGCTAA', 20, 50.0, 60.0, 1.0, 0.0, 80),  # DUPLICATE!
]
for p in primers_dup:
    c.execute("""INSERT INTO primers (job_id, user_id, sequence, length, gc_percent, tm, self_comp, three_comp, robustness_score, position, strand)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'forward')""", (dup_job_id, user_id, p[0], p[1], p[2], p[3], p[4], p[5], p[6]))
conn.commit()

code, res = get(f"/robustness/{dup_job_id}")
print(f"Status: {code}, Total Unique: {res.get('total')}, Robust Unique: {res.get('robust_count')}")
# Raw rows were 4, but unique sequences are 2!
assert res.get("total") == 2, f"Expected 2 unique candidates, got {res.get('total')}"
assert res.get("robust_count") == 1, f"Expected 1 robust unique candidate, got {res.get('robust_count')}"
assert res.get("robust_count") <= res.get("total"), "Invariant violated: robust_count > total"
print("--> PASS: Deduplication works! 4 database rows properly collapsed into 2 unique candidates (1 robust).")

# Clean up temporary test jobs
c.execute("DELETE FROM primers WHERE job_id IN (?, ?, ?, ?, ?)", (zero_job_id, all_robust_job_id, mixed_job_id, no_robust_job_id, dup_job_id))
c.execute("DELETE FROM analysis_jobs WHERE id IN (?, ?, ?, ?, ?)", (zero_job_id, all_robust_job_id, mixed_job_id, no_robust_job_id, dup_job_id))
conn.commit()
conn.close()

print("\n" + "=" * 70)
print("ALL 5 PHASE 2 ROBUSTNESS REQUIREMENTS VERIFIED AND PASSED!")
print("=" * 70)
