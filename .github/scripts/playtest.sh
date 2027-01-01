#!/bin/bash
# The Google Play app on an emulator: does it open, does the back button work, does Focus Lock block an app?
set -x
PKG=app.studystarx.android; ACT=$PKG/app.studyflow.android.MainActivity
mkdir -p shots; shot(){ adb exec-out screencap -p > shots/$1.png; }
adb install -r test.apk; adb logcat -c
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell am start -n $ACT; sleep 25; shot 1-open
adb shell input keyevent KEYCODE_HOME; sleep 2; shot 2-home
adb shell am force-stop $PKG
adb shell appops set $PKG GET_USAGE_STATS allow; adb shell appops set $PKG SYSTEM_ALERT_WINDOW allow
adb root; sleep 3
U=$(adb shell stat -c %u /data/data/$PKG | tr -d '\r'); UNTIL=$(( ($(adb shell date +%s | tr -d '\r') + 900) * 1000 ))
cat > prefs.xml <<XML
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><long name="until" value="$UNTIL" /><long name="halfAt" value="$(( ($(adb shell date +%s | tr -d '\r') + 25) * 1000 ))" /><set name="blocked"><string>com.google.android.dialer</string><string>com.android.dialer</string></set></map>
XML
adb shell mkdir -p /data/data/$PKG/shared_prefs; adb push prefs.xml /data/data/$PKG/shared_prefs/studyflow.xml
adb shell chown -R $U:$U /data/data/$PKG/shared_prefs; adb shell restorecon -R /data/data/$PKG/shared_prefs
adb shell am start -n $ACT; sleep 12; shot 3-lock-on
adb shell dumpsys activity services $PKG | grep -E "ServiceRecord|isForeground" | tee shots/service.txt
adb shell input keyevent KEYCODE_HOME; sleep 2
adb shell am start -a android.intent.action.DIAL; sleep 4; shot 4-blocked
adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell am start -n com.android.settings/.Settings; sleep 4; shot 5-not-blocked
adb shell am start -n $ACT; sleep 4; adb shell input keyevent KEYCODE_BACK; sleep 2; shot 6-back
# a reminder that talks about flashcards must open flashcards
adb shell input keyevent KEYCODE_HOME; sleep 2
adb shell am broadcast -n $PKG/app.studyflow.android.Reminders -a app.studyflow.android.REMIND --es title "Flashcards-test" --es body "Tap-me" --es key "k1" --es go makecards; sleep 2
adb shell cmd statusbar expand-notifications; sleep 2; shot 8-reminders
adb shell uiautomator dump /sdcard/u.xml >/dev/null; XY=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep 'Flashcards-test' | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | head -1 | tr '[],' '   ' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}')
echo "found at: $XY" > shots/xy.txt; adb shell input tap ${XY:-100 277}; sleep 9; shot 9-after-tap
adb shell dumpsys activity activities | grep -m3 -E "dat=|intent=.*go=" > shots/tap.txt; adb shell dumpsys notification --noredact | grep -E "android.title=|android.text=" | sort -u > shots/notes.txt
# uninstall protection: Android's own switch-on screen, then a delete must be refused, then switched off it must be allowed again
adb shell am start -a android.app.action.ADD_DEVICE_ADMIN --ecn android.app.extra.DEVICE_ADMIN $PKG/app.studyflow.android.Guard; sleep 4; shot 7-guard-ask
adb shell input keyevent KEYCODE_BACK
{ echo "ON: $(adb shell dpm set-active-admin $PKG/app.studyflow.android.Guard 2>&1)"; echo "DELETE WHILE ON: $(adb shell pm uninstall $PKG 2>&1)"; echo "STILL HERE: $(adb shell pm path $PKG)"; } > shots/guard.txt
adb shell dumpsys package $PKG | grep -E "versionName|versionCode|targetSdk|permission\." > shots/package.txt
adb logcat -d | grep -E "AndroidRuntime|FATAL|SXLock|chromium.*(ERROR|CONSOLE)" | cut -c1-240 | tail -80 > shots/log.txt || true
exit 0
