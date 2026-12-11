#!/bin/bash
# Emulator: Chrome is blocked, opened in a pop-up (freeform) window playing a video. Expected: the window stays
# open, its video is paused again and again, and a not-blocked app still works.
set -x
PKG=app.studyflow.android
mkdir -p shots
adb install -r test.apk
adb shell appops set $PKG GET_USAGE_STATS allow
adb shell appops set $PKG SYSTEM_ALERT_WINDOW allow
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell settings put global enable_freeform_support 1
adb shell settings put global force_resizable_activities 1
adb shell settings put global enable_non_resizable_multi_window 1
adb reboot; adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done; sleep 8
adb shell input keyevent 82
adb shell cmd notification allow_listener $PKG/$PKG.MediaWatch || true
adb shell settings get secure enabled_notification_listeners | tee shots/listeners.txt
# Chrome first-run screens off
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
adb shell am start -n $PKG/.MainActivity; sleep 10
adb shell dumpsys activity services $PKG | grep -E "ServiceRecord" | tee shots/svc-before.txt
grep -q WatchService shots/svc-before.txt || { adb shell am start-foreground-service -n $PKG/.WatchService; sleep 3; adb shell dumpsys activity services $PKG | grep ServiceRecord | tee -a shots/svc-before.txt; }
adb shell cat /data/data/$PKG/shared_prefs/studyflow.xml | head -20 > shots/prefs-after-start.txt
adb shell input keyevent KEYCODE_HOME; sleep 2
# a not-blocked app full screen in front (Settings), then Chrome in a pop-up window on top of it
adb shell am start -n com.android.settings/.Settings; sleep 3
adb logcat -c
adb shell am start --windowingMode 5 -a android.intent.action.VIEW -d "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" com.android.chrome; sleep 10
T=$(adb shell am stack list 2>/dev/null | tr -d '\r' | grep -i chrome | grep -oE "taskId=[0-9]+" | head -1 | cut -d= -f2)
[ -z "$T" ] && T=$(adb shell dumpsys activity activities | tr -d '\r' | grep -E "Task\{.*com.android.chrome" | grep -oE "#[0-9]+" | head -1 | tr -d '#')
SZ=$(adb shell wm size | tr -d "\r" | grep -oE "[0-9]+x[0-9]+" | tail -1); W=${SZ%x*}; H=${SZ#*x}
echo "screen $SZ chrome task $T" | tee shots/result.txt
adb shell am task resize $T $((W/8)) $((H/2)) $((W*7/8)) $((H*7/8)) || adb shell cmd activity task resize $T $((W/8)) $((H/2)) $((W*7/8)) $((H*7/8))
sleep 3
adb shell dumpsys activity services app.studyflow.android | grep -E "ServiceRecord" | tee -a shots/result.txt
adb exec-out screencap -p > shots/1-popup-opened.png
adb shell dumpsys activity activities | grep -E "windowingMode=5|mode=freeform" | head -3 | tee -a shots/result.txt
# press play in the pop-up a few times (centre of the Chrome window), check the media state after each
B=$(adb shell dumpsys window windows | tr -d '\r' | grep -A40 "com.android.chrome" | grep -oE "mFrame=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]" | head -1)
echo "chrome frame: $B" | tee -a shots/result.txt
N=$(echo "$B" | grep -oE "[0-9]+"); set -- $N
if [ -n "$4" ]; then CX=$(( ($1 + $3) / 2 )); CY=$(( ($2 + $4) / 2 )); else CX=540; CY=900; fi
adb shell dumpsys window windows | tr -d '\r' | grep -E "Window #.*chrome|mFrame|isVisible|mHasSurface" | grep -A3 chrome | head -12 | tee -a shots/result.txt
for k in 1 2 3; do
  adb shell input tap ${CX:-540} ${CY:-900}; sleep 0.4
  adb shell dumpsys media_session | grep -A3 "package=com.android.chrome" | grep -E "state=PlaybackState" | cut -c1-90 | head -2 | tee -a shots/result.txt
  sleep 3
  echo "--- 3 s after play tap $k ---" | tee -a shots/result.txt
  adb shell dumpsys media_session | grep -A3 "package=com.android.chrome" | grep -E "state=PlaybackState" | cut -c1-90 | head -2 | tee -a shots/result.txt
  adb exec-out screencap -p > shots/2-after-play-$k.png
done
echo "=== chrome window still open? ===" | tee -a shots/result.txt
adb shell dumpsys activity activities | grep -E "com.android.chrome" | head -3 | tee -a shots/result.txt
# control: not-blocked app still usable
adb shell am start -n com.android.settings/.Settings; sleep 3
adb shell dumpsys window | grep -E "mCurrentFocus" | tee -a shots/result.txt
adb exec-out screencap -p > shots/3-settings.png
adb logcat -d | grep -E "SXLock|FATAL|AndroidRuntime: (FATAL|java)|START u0.*chrome" | cut -c1-220 | tail -60 > shots/log.txt || true
adb shell cat /data/data/$PKG/files/lock.log | tail -60 > shots/locklog.txt
adb shell cat /data/data/$PKG/shared_prefs/studyflow.xml | head -30 > shots/prefs-end.txt
exit 0
