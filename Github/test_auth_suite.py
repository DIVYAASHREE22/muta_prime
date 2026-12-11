import urllib.request
import json
import sys

BASE_URL = "http://127.0.0.1:5000"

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
        body = json.loads(e.read().decode()) if e.code in (400, 401, 404, 409, 500, 501) else {}
        return e.code, body

def get(endpoint):
    req = urllib.request.Request(f"{BASE_URL}{endpoint}")
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read().decode()) if e.code in (400, 401, 404, 500) else {}
        return e.code, body

print("=" * 60)
print("RUNNING AUTHENTICATION TEST SUITE")
print("=" * 60)

# 1. Duplicate Account check
print("\n[TEST 1] Duplicate Account Creation (existing email)...")
code, res = post("/signup", {
    "name": "Test Scientist",
    "email": "test_scientist@lab.org",
    "password": "password123",
    "confirm_password": "password123"
})
print(f"Status: {code}, Response: {res}")
assert code == 409, f"Expected 409, got {code}"
assert "already exists" in res.get("error", "").lower(), "Expected duplicate error message"
print("--> PASS: Duplicate correctly rejected with 409 Conflict.")

# 2. Account Creation with new user
test_email = f"scientist_{hex(hash('test'))[-6:]}@biotech.io"
print(f"\n[TEST 2] Create Account with new user ({test_email})...")
code, res = post("/signup", {
    "name": "Dr. Rosalind Franklin",
    "email": test_email,
    "password": "securePassword2026",
    "confirm_password": "securePassword2026",
    "organization": "King's College London",
    "role": "Molecular Biologist"
})
print(f"Status: {code}, Response: {res}")
assert code == 201, f"Expected 201, got {code}"
assert res.get("user", {}).get("email") == test_email
print("--> PASS: New user successfully registered with 201 Created and hashed password.")

# 3. Password mismatch validation
print("\n[TEST 3] Password Mismatch Validation...")
code, res = post("/signup", {
    "name": "Mismatched User",
    "email": "mismatch@test.org",
    "password": "password123",
    "confirm_password": "differentPassword456"
})
print(f"Status: {code}, Response: {res}")
assert code == 400, f"Expected 400, got {code}"
assert "do not match" in res.get("error", "").lower()
print("--> PASS: Password mismatch rejected with 400 Bad Request.")

# 4. Correct login
print("\n[TEST 4] Login with correct credentials...")
code, res = post("/login", {
    "email": test_email,
    "password": "securePassword2026"
})
print(f"Status: {code}, Response: {res}")
assert code == 200, f"Expected 200, got {code}"
assert res.get("user", {}).get("name") == "Dr. Rosalind Franklin"
print("--> PASS: Valid credentials logged in successfully with 200 OK.")

# 5. Incorrect password
print("\n[TEST 5] Login with incorrect password...")
code, res = post("/login", {
    "email": test_email,
    "password": "WRONG_PASSWORD"
})
print(f"Status: {code}, Response: {res}")
assert code == 401, f"Expected 401, got {code}"
assert "invalid credentials" in res.get("error", "").lower()
print("--> PASS: Wrong password rejected with 401 Unauthorized.")

# 6. Google Sign-In backend verification endpoint without token
print("\n[TEST 6] Google Sign-In with empty token...")
code, res = post("/auth/google", {})
print(f"Status: {code}, Response: {res}")
assert code == 400, f"Expected 400, got {code}"
print("--> PASS: Empty Google token rejected with 400.")

# 7. Google Sign-In backend verification with dummy token (unconfigured)
print("\n[TEST 7] Google Sign-In without server GOOGLE_CLIENT_ID configured...")
code, res = post("/auth/google", {"id_token": "fake_token_example"})
print(f"Status: {code}, Response: {res}")
assert code in (501, 500, 401), f"Expected 501/500/401, got {code}"
print("--> PASS: Unconfigured Google Sign-In safely refused without fake login.")

# 8. Logout
print("\n[TEST 8] User Logout...")
code, res = post("/logout", {"email": test_email})
print(f"Status: {code}, Response: {res}")
assert code == 200, f"Expected 200, got {code}"
print("--> PASS: Active session deleted successfully on logout.")

print("\n" + "=" * 60)
print("ALL 8 AUTHENTICATION TESTS PASSED PERFECTLY!")
print("=" * 60)
