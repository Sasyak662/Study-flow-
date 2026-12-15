#!/bin/bash
# Emulator: Focus Lock on (Chrome blocked), phone in split screen.
# A) StudyStarx + Settings (nothing blocked on screen): nothing should flicker.
# B) StudyStarx + Chrome (blocked): Chrome must be blocked once, cleanly, with no on/off loop.
set -x
PKG=app.studyflow.android
mkdir -p shots
adb install -r test.apk
adb shell appops set $PKG GET_USAGE_STATS allow
adb shell appops set $PKG SYSTEM_ALERT_WINDOW allow
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell settings put global force_resizable_activities 1
adb shell settings put global enable_non_resizable_multi_window 1
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome || true
adb shell am start -n $PKG/.MainActivity; sleep 6
adb shell am force-stop $PKG
adb root; sleep 3
U=$(adb shell stat -c %u /data/data/$PKG | tr -d '\r')
UNTIL=$(( ($(adb shell date +%s | tr -d '\r') + 900) * 1000 ))
cat > prefs.xml <<XML
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <long name="until" value="$UNTIL" />
    <set name="blocked">
        <string>com.android.chrome</string>
    </set>
</map>
XML
adb shell mkdir -p /data/data/$PKG/shared_prefs
adb push prefs.xml /data/data/$PKG/shared_prefs/studyflow.xml
adb shell chown -R $U:$U /data/data/$PKG/shared_prefs
adb shell restorecon -R /data/data/$PKG/shared_prefs
adb shell am start -n $PKG/.MainActivity; sleep 12
adb shell dumpsys activity services $PKG | grep ServiceRecord | tee shots/svc.txt
grep -q WatchService shots/svc.txt || { adb shell am start-foreground-service -n $PKG/.WatchService; sleep 3; }
R=shots/result.txt
snap() { # name, count, gap
  for k in $(seq 1 $2); do
    adb exec-out screencap -p > shots/$1-$k.png
    echo "[$1 $k] $(adb shell dumpsys window | tr -d '\r' | grep -E 'mCurrentFocus' | head -1)" | tee -a $R
    sleep $3
  done
}
split() { # top-activity bottom-args...
  local top=$1; shift
  adb shell am start --windowingMode 3 -n $top; sleep 3
  adb shell am start --windowingMode 4 "$@"; sleep 1
}
echo "=== A: StudyStarx + Settings ===" | tee -a $R
adb shell input keyevent KEYCODE_HOME; sleep 2
split $PKG/.MainActivity -n com.android.settings/.Settings
adb shell dumpsys activity activities | tr -d '\r' | grep -E "windowingMode=[34]|mode=split" | head -4 | tee -a $R
snap A 4 1.5
adb shell cat /data/data/$PKG/files/lock.log | tail -15 > shots/lockA.txt
echo "=== B: StudyStarx + Chrome (blocked) ===" | tee -a $R
adb shell input keyevent KEYCODE_HOME; sleep 2
adb logcat -c
split $PKG/.MainActivity -a android.intent.action.VIEW -d "https://example.com" com.android.chrome
adb shell dumpsys activity activities | tr -d '\r' | grep -E "windowingMode=[34]|mode=split" | head -4 | tee -a $R
snap B 10 1.2
echo "=== B: BLOCK lines ===" | tee -a $R
adb shell cat /data/data/$PKG/files/lock.log | tail -60 > shots/lockB.txt
grep -c "BLOCK" shots/lockB.txt | tee -a $R
echo "=== C: tap Chrome half again ===" | tee -a $R
SZ=$(adb shell wm size | tr -d "\r" | grep -oE "[0-9]+x[0-9]+" | tail -1); W=${SZ%x*}; H=${SZ#*x}
adb shell am start --windowingMode 4 -a android.intent.action.VIEW -d "https://example.com" com.android.chrome; sleep 1
snap C 6 1.2
adb shell cat /data/data/$PKG/files/lock.log | tail -60 > shots/lockC.txt
adb logcat -d | grep -E "SXLock|FATAL|AndroidRuntime: (FATAL|java)" | cut -c1-220 | tail -60 > shots/log.txt || true
exit 0
