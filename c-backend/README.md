# Muta-Primer C Backend

Pure C HTTP/1.1 REST backend for the **Muta-Primer** platform, replacing the Python/Flask backend on `http://127.0.0.1:5000` with zero external runtime dependencies.

## Architecture

- `include/muta_backend.h` — Domain models, JSON AST, thermodynamic & primer APIs, storage interfaces
- `src/main.c` — Entry point, environment config (`PORT`, `MUTA_DATA_DIR`, `GOOGLE_CLIENT_ID`)
- `src/http_server.c` — Multi-threaded Winsock2 / POSIX HTTP/1.1 server with full CORS support
- `src/routes.c` — REST router implementing all Muta-Primer endpoints (`/signup`, `/login`, `/auth/google`, `/profile/<id>`, `/jobs`, `/primers/*`, `/robustness/<id>`, `/mutations`, `/dimers`, `/thermodynamics/structure`, `/dashboard/<id>`)
- `src/primer.c` — Forward & reverse-complement primer design, Wallace Tm, GC%, self/3' complementarity, and continuous PCR robustness scoring
- `src/thermo.c` — SantaLucia (1998) Nearest-Neighbor DNA thermodynamics engine (hairpins, homodimers, heterodimers with `[Na+]` salt correction)
- `src/storage.c` — Thread-safe persistent TSV storage under `data/` (with automatic seeding of `test_scientist@lab.org`)
- `src/json.c` — Built-in JSON parser and escaped JSON serializer
- `src/sha256.c` — Pure C FIPS 180-4 SHA-256 and salted password stretching/verification

## Build & Run (Windows / MinGW GCC)

```bat
cd c-backend
build.bat
muta_backend.exe
```

Or with Make:

```bash
mingw32-make
./muta_backend.exe
```

The server listens on `http://127.0.0.1:5000` by default (matching `muta-primer-mobile/src/api/client.js`).

