import urllib.request
import json

BASE_URL = "http://127.0.0.1:5000"

def post_thermo(data):
    req = urllib.request.Request(
        f"{BASE_URL}/thermodynamics/structure",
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
print("PHASE 4: 2D STRUCTURE DELTA G THERMODYNAMIC TEST SUITE")
print("=" * 70)

# -------------------------------------------------------------
# TEST 1: KNOWN STABLE HAIRPIN (Classic GC-rich stem, poly-T loop)
# Sequence: GCGCAAATTTGCGC (Inverted repeat GCGCA...TGCGC)
# -------------------------------------------------------------
print("\n[TEST 1] Testing Known Stable Hairpin (GCGCAAATTTGCGC)...")
status, res = post_thermo({'sequence': 'GCGCAAATTTGCGC', 'temperature_c': 37.0, 'na_conc_mm': 50.0})
print(f"Status: {status}")
assert status == 200, f"Expected 200, got {status}"
hp = res.get('hairpin', {})
print(f"Hairpin ΔG: {hp.get('delta_g')} kcal/mol, Stem: {hp.get('stem_bp')} bp, Loop: {hp.get('loop_size')} nt")
assert hp.get('delta_g') < 0, "Expected negative ΔG for stable hairpin"
assert hp.get('stem_bp') >= 4, "Expected >=4 bp stem"
assert hp.get('is_stable') is True
assert hp.get('units') == 'kcal/mol'
print("--> PASS: Stable hairpin thermodynamic free energy correctly predicted negative.")

# -------------------------------------------------------------
# TEST 2: LINEAR / UNSTABLE SEQUENCE (No complementary stems)
# Sequence: AAAAAATTTTTT (non-inverted) or AAAAAAAAAAAA
# -------------------------------------------------------------
print("\n[TEST 2] Testing Unfolded Linear Oligonucleotide (AAAAAAAAAAAA)...")
status, res = post_thermo({'sequence': 'AAAAAAAAAAAA'})
print(f"Status: {status}")
assert status == 200
hp = res.get('hairpin', {})
print(f"Hairpin ΔG: {hp.get('delta_g')} kcal/mol, Structure Type: {hp.get('structure_type')}")
assert hp.get('delta_g') >= 0.0 or hp.get('structure_type') == 'linear/unfolded'
assert hp.get('is_stable') is False
print("--> PASS: Linear poly-A oligomer correctly evaluated as unfolded (no negative hairpin ΔG).")

# -------------------------------------------------------------
# TEST 3: HAIRPIN vs PRIMER-DIMER DISTINCTION
# -------------------------------------------------------------
print("\n[TEST 3] Verifying Hairpin vs Dimer Thermodynamic Distinction...")
status, res = post_thermo({'sequence': 'CGCGCGCGCGCGCG'})
assert status == 200
hp = res.get('hairpin', {})
dimer = res.get('dimer', {})
print(f"Hairpin ΔG: {hp.get('delta_g')} kcal/mol | Dimer ΔG: {dimer.get('delta_g')} kcal/mol")
# Dimer and hairpin have distinct initiation penalties and folding topologies
assert hp.get('structure_type') != dimer.get('structure_type')
assert hp.get('units') == 'kcal/mol' and dimer.get('units') == 'kcal/mol'
print("--> PASS: Hairpin and Dimer values are distinctly computed and categorized.")

# -------------------------------------------------------------
# TEST 4: INVALID & SHORT SEQUENCES (Safe 'Unavailable' handling)
# -------------------------------------------------------------
print("\n[TEST 4] Testing Invalid DNA Alphabet & Short Sequences...")
# Empty sequence
s_empty, r_empty = post_thermo({'sequence': ''})
assert s_empty == 400
assert 'empty or invalid' in r_empty.get('explanation', '').lower()
print("  Empty sequence -> 400 with explanation PASS")

# Invalid non-canonical alphabet
s_inv, r_inv = post_thermo({'sequence': 'ATGCNXXYZ'})
assert s_inv == 400
assert 'non-canonical' in r_inv.get('explanation', '').lower()
print("  Non-canonical alphabet -> 400 with explanation PASS")

# Very short sequence (< 8 nt)
s_short, r_short = post_thermo({'sequence': 'ATGC'})
assert s_short == 200
assert r_short.get('hairpin', {}).get('stem_bp') == 0
assert 'too short' in r_short.get('hairpin', {}).get('explanation', '').lower()
print("  Short sequence (<8 nt) -> Safe unfolded explanation PASS")

# -------------------------------------------------------------
# TEST 5: REAL APP PRIMER CANDIDATE
# Sequence: ATGCGTACGTTAGCTAGCTAGCTA (from Analysis Job #1)
# -------------------------------------------------------------
print("\n[TEST 5] Testing Actual Muta-Primer Top Candidate (ATGCGTACGTTAGCTAGCTAGCTA)...")
status, res = post_thermo({'sequence': 'ATGCGTACGTTAGCTAGCTAGCTA'})
assert status == 200
print(f"Hairpin ΔG: {res['hairpin']['delta_g']} kcal/mol, Stable: {res['hairpin']['is_stable']}")
print(f"Self-Dimer ΔG: {res['dimer']['delta_g']} kcal/mol, Stable: {res['dimer']['is_stable']}")
print(f"Method: {res['hairpin']['method']}")
print(f"Assumptions: T={res['assumptions']['temperature_c']}°C, [Na+]={res['assumptions']['na_concentration_mm']} mM")
print("--> PASS: Real primer candidate successfully processed.")

print("\n" + "=" * 70)
print("ALL PHASE 4 THERMODYNAMIC TESTS PASSED PERFECTLY!")
print("=" * 70)
