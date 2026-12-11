@echo off
cd /d "%~dp0"
gcc -O2 -Wall -Wextra -Iinclude -std=c11 -D_POSIX_C_SOURCE=200809L -o muta_backend.exe src\main.c src\http_server.c src\routes.c src\storage.c src\primer.c src\thermo.c src\json.c src\sha256.c -lws2_32 -lwinhttp -lm
if %ERRORLEVEL% NEQ 0 (
    echo Build failed!
    exit /b %ERRORLEVEL%
)
echo Build succeeded: muta_backend.exe

