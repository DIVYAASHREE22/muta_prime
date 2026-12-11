#!/usr/bin/env bash
set -euo pipefail

mkdir -p "appium-automation/Test Results/Logs"
echo "Waiting for Android emulator device..."
adb wait-for-device
adb devices -l

echo "Installing APK: ${APK_PATH}"
adb install -r -g "${APK_PATH}"

echo "Starting Appium Server on port 4723..."
nohup appium --port 4723 --log "appium-automation/Test Results/Logs/appium-server.log" > /tmp/appium-stdout.log 2>&1 < /dev/null &
APPIUM_PID=$!
trap 'kill $APPIUM_PID 2>/dev/null || true' EXIT

APPIUM_READY=false
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:4723/status > /dev/null; then
    echo "Appium Server Healthy!"
    APPIUM_READY=true
    break
  fi
  sleep 2
done

if [ "$APPIUM_READY" != "true" ]; then
  echo "::error::Appium server failed to start within 60s"
  cat /tmp/appium-stdout.log || true
  exit 1
fi

cd appium-automation
export APP_PACKAGE="${APP_PACKAGE:-com.example.muta_prime}"
export APP_ACTIVITY="${APP_ACTIVITY:-.MainActivity}"
export ANDROID_PLATFORM_VERSION="${ANDROID_PLATFORM_VERSION:-10}"
export ANDROID_UDID="${ANDROID_SERIAL:-emulator-5554}"

set +e
npm test > /tmp/appium-test.out 2>&1
RC=$?
set -e
cat /tmp/appium-test.out
if [ $RC -ne 0 ]; then
  ERR_MSG=$(tail -n 15 /tmp/appium-test.out | tr '\n' ' ' | cut -c1-800)
  echo "::error::Appium test exited ${RC}: ${ERR_MSG}"
  exit $RC
fi

