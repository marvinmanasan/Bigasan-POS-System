#!/usr/bin/env bash
# Starts an Android emulator, checks the release app and tests the debug app.
set -euo pipefail
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
# Both tools must look for the virtual phone in the same place.
export ANDROID_USER_HOME="$HOME/.android" ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
image="system-images;android-35;google_apis;x86_64"
sudo chmod 666 /dev/kvm
(yes || true) | sdkmanager --install emulator platform-tools "$image" > /dev/null
echo no | avdmanager create avd --force --name shop --package "$image" --device pixel_6
emulator -avd shop -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect > /tmp/emulator.log 2>&1 &
timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' ||
  { tail -50 /tmp/emulator.log; adb devices; exit 1; }

out=android/app/build/outputs/apk
adb install "$out/release/app-release.apk"
adb shell am start -W -n ph.bigasan.pos/.MainActivity
sleep 15
mkdir -p test-results
adb exec-out screencap -p > /tmp/release.png
adb shell pidof ph.bigasan.pos
# Android must refuse to show the private files of the release app. The same
# setting keeps its page closed to debugging. That cannot be tried here, because
# this kind of emulator allows page debugging for every app.
if adb shell run-as ph.bigasan.pos ls; then
  echo "The release app is debuggable"
  exit 1
fi
adb uninstall ph.bigasan.pos

adb install "$out/debug/app-debug.apk"
npm run phone:test
cp /tmp/release.png test-results/phone-release.png
adb emu kill || true
