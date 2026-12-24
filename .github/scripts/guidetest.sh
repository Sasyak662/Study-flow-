#!/bin/bash
# Photographs the permission guide: the big card, the floating window over the real Settings page, and other makers' layouts.
set -x
P=app.studyflow.android; mkdir -p shots
adb install -r test.apk
adb root; sleep 3
G="adb shell am start -S -n $P/.GuideActivity"
snap(){ sleep 3; adb exec-out screencap -p > "shots/$1.png"; }
API=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
# still moments of the picture, as each phone maker lays it out
for st in oplus samsung xiaomi stock; do
  $G --es which overlay --es style $st --ei freeze 0 --ef at 0.95; snap "card-overlay-$st"
  $G --es which overlay --es style $st --ez small true --ei freeze 1 --ef at 0.5; snap "small-overlay-$st"
done
$G --es which overlay --es style oplus --ez dark true --ei freeze 2 --ef at 0.75; snap "card-overlay-oplus-dark-switch"
$G --es which usage --es style oplus --ei freeze 0 --ef at 0.5; snap "card-usage-oplus"
$G --es which acc --es style stock --ei freeze 3 --ef at 0.5; snap "card-acc-allow"
$G --es which appinfo --es style stock --ei freeze 1 --ef at 0.5; snap "card-restricted"
$G --es which media --es style stock --ei freeze 0 --ef at 0.5; snap "card-media"
$G --es which usage --es style oplus --ez small true --ei freeze 0 --ef at 0.5; snap "small-usage-oplus"
$G --es which acc --es style stock --ez small true --ei freeze 3 --ef at 0.5; snap "small-acc-allow"
# the real thing, started from inside the app like a student does
real(){ # which
  adb shell am force-stop com.android.settings; adb shell am force-stop $P
  adb shell "am start -n $P/.GuideActivity --es which $1 --es style ${2:-stock}"; sleep 3
  adb shell uiautomator dump /sdcard/w.xml >/dev/null; adb pull /sdcard/w.xml w.xml >/dev/null
  B=$(python3 -c "
import re;s=open('w.xml').read();m=re.search(r'text=\"Open Settings\".*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',s);print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2)")
  adb shell input tap $B; sleep 1
  adb shell am start -a "$3" $4; sleep 3; adb exec-out screencap -p > "shots/real-$1-1.png"; sleep 3; adb exec-out screencap -p > "shots/real-$1-2.png"
}
adb shell screenrecord --time-limit 60 --size 540x1140 /sdcard/v.mp4 & sleep 1
real overlay stock android.settings.action.MANAGE_OVERLAY_PERMISSION
tap(){ adb shell uiautomator dump /sdcard/w.xml >/dev/null; adb pull /sdcard/w.xml w.xml >/dev/null; B=$(python3 -c "
import re,sys;s=open('w.xml').read()
m=re.search(r'text=\"$1\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')"); [ -n "$B" ] && adb shell input tap $B; }
sleep 5; H=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | cut -dx -f2); adb shell input swipe 60 $((H*7/10)) 60 $((H*4/10)) 900; sleep 2; tap StudyStarx; sleep 3; tap 'Allow display over other apps'; sleep 1; adb exec-out screencap -p > shots/real-overlay-3-done.png; sleep 3; adb exec-out screencap -p > shots/real-overlay-4-back.png
sleep 3; adb shell pkill -2 screenrecord; sleep 3; adb pull /sdcard/v.mp4 shots/demo.mp4
adb shell appops set $P SYSTEM_ALERT_WINDOW default
real usage oplus android.settings.USAGE_ACCESS_SETTINGS "-d package:$P"
adb logcat -d | grep -E "AndroidRuntime|FATAL" | tail -30 > shots/crashes.txt
adb shell dumpsys package $P | grep versionName > shots/version.txt
exit 0
