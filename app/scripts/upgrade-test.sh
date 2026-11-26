#!/usr/bin/env bash
# Runs on an Android emulator in CI. Installs the previous build, writes app data, then installs
# the new build over it exactly like tapping the APK on a phone. Fails if Android refuses the
# update (other signing key, lower version) or if the app's data did not survive.
set -euo pipefail
NEW="app/out/${APK_NAME}.apk"
AAPT=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)aapt2
PKG=$("$AAPT" dump badging "$NEW" | sed -n "s/^package: name='\([^']*\)'.*/\1/p")
VC=$("$AAPT" dump badging "$NEW" | sed -n "s/.*versionCode='\([0-9]*\)'.*/\1/p")
echo "new build: $PKG versionCode $VC"
adb wait-for-device
adb uninstall "$PKG" >/dev/null 2>&1 || true
if [ -f prev/prev.apk ]; then
  PVC=$("$AAPT" dump badging prev/prev.apk | sed -n "s/.*versionCode='\([0-9]*\)'.*/\1/p")
  echo "previous build: versionCode $PVC"
  adb install prev/prev.apk
  adb shell "run-as $PKG sh -c 'mkdir -p files && echo kept > files/upgrade-marker'"
  adb install -r "$NEW"
  adb shell "run-as $PKG cat files/upgrade-marker" | grep -q kept
  echo "✅ Update test: build $PVC → build $VC installed as an update, app data kept" | tee -a "$GITHUB_STEP_SUMMARY"
else
  adb install "$NEW"
  echo "✅ Install test: build $VC installs (no previous release to update from yet)" | tee -a "$GITHUB_STEP_SUMMARY"
fi
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 8
adb shell pidof "$PKG" >/dev/null && echo "app starts and keeps running" | tee -a "$GITHUB_STEP_SUMMARY"
