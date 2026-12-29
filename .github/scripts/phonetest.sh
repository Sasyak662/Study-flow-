#!/bin/bash
# No internet on first open, links, a closed web part, the camera and several photos.
P=app.studyflow.android; mkdir -p shots; exec > >(tee shots/log.txt) 2>&1
adb root; sleep 4
shot(){ adb exec-out screencap -p > shots/$1.png; }
ui(){ adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml; }
tap(){ B=$(ui | grep -oE "(text|content-desc)=\"[^\"]*($1)[^\"]*\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" | tail -1 | grep -oE '[0-9]+,[0-9]+' | tail -2 | tr '\n' ',' ); [ -z "$B" ] && return 1; IFS=, read a b c d <<< "$B"; adb shell input tap $(((a+c)/2)) $(((b+d)/2)); }
has(){ ui | grep -qiE "$1"; }
ok(){ [ "$1" = 0 ] && echo "PASS $2" || echo "FAIL $2"; }
offline(){ adb shell svc wifi disable; adb shell svc data disable; adb shell cmd connectivity airplane-mode enable; sleep 5; }
online(){ adb shell cmd connectivity airplane-mode disable; adb shell svc wifi enable; adb shell svc data enable; sleep 14; }
adb install -r test.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2>/dev/null
offline; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; shot 1-no-internet; has "No internet"; ok $? "own page when there is no internet"; has "net::ERR|Webpage not available"; [ $? != 0 ]; ok $? "no browser error page on top"
online; sleep 20; shot 2-back-online; has "No internet"; [ $? != 0 ]; ok $? "opens by itself when the internet is back"
echo "page text: $(ui | grep -oE 'text="[^"]+"' | head -8 | tr '\n' ' ')"
PID=$(adb shell pidof $P | tr -d '\r'); R=$(adb shell ps -A | grep -E "sandboxed_process|webview" | grep -v zygote | awk '{print $2}' | tr '\r\n' '  '); echo "app $PID web part $R"; adb shell kill -9 $R; sleep 12; shot 3-after-web-part-died
PID2=$(adb shell pidof $P | tr -d '\r'); [ "$PID" = "$PID2" ]; ok $? "app stays open when the web part is closed ($PID $PID2)"; adb shell dumpsys activity activities | grep -m1 -i "ResumedActivity" | grep -q $P; ok $? "app is on the screen"
echo "page text: $(ui | grep -oE 'text="[^"]+"' | head -8 | tr '\n' ' ')"
for h in studystarx.app study-flow-app-ecru.vercel.app; do adb shell cmd package resolve-activity --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://$h/q/ABCDEF" $P | grep -q MainActivity; ok $? "$h quiz links belong to the app"; done
adb shell am start -W -a android.intent.action.VIEW -d "https://studystarx.app/q/ABCDEF" $P >/dev/null; sleep 12; shot 4-quiz-link
adb uninstall $P >/dev/null; adb install -r test2.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2>/dev/null
for i in 1 2 3; do adb shell "screencap -p /sdcard/Download/p$i.png"; done; adb shell content call --uri content://media/external/file --method scan_volume --arg external_primary
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; shot 5-test-page; D=$(adb shell wm density | grep -oE "[0-9]+" | tail -1); W1=$((45*D/160)); H1=$((70*D/160)); H2=$((270*D/160)); echo "density $D"
adb shell input tap $W1 $H1; sleep 4; shot 6-permission; tap "While using|WHILE USING|Allow|ALLOW"; sleep 8; shot 7-camera
adb shell dumpsys activity activities | grep -m1 -i "ResumedActivity"; adb shell dumpsys activity activities | grep -m1 -i "ResumedActivity" | grep -qi "camera"; ok $? "Take a photo opens the camera"
for k in 1 2 3 4; do tap "NEXT|Next|Got it|While using|Not now|DENY|Skip" && sleep 2; done; adb shell input keyevent 27; sleep 6; tap "Shutter|shutter|Take photo|Capture" ; sleep 5; shot 8-taken; tap "Done|DONE|OK|Confirm|done" ; sleep 6; shot 9-back
T=$(ui | grep -oE 'GOT[^"]*' | head -1); echo "camera result: $T"; echo "$T" | grep -qE "GOT 1 cam_[0-9]+.jpg [1-9][0-9]{2,}"; ok $? "photo arrives in the page"
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 10; adb shell input tap $W1 $H2; sleep 6; shot 10-picker; adb shell dumpsys activity activities | grep -A60 "documentsui\|photopicker" | grep -m3 -iE "intent=|ALLOW_MULTIPLE"
F=$(ui | grep -oE '(p1|p2|p3)\.png' | sort -u | tr '\n' ' '); echo "files seen: $F"
B=$(ui | grep -oE 'text="p1.png"[^>]*bounds="[^"]*"' | grep -oE '[0-9]+' | tail -4 | tr '\n' ' '); set -- $B; [ -n "$1" ] && adb shell input swipe $((($1+$3)/2)) $((($2+$4)/2-60)) $((($1+$3)/2)) $((($2+$4)/2-60)) 900; sleep 2; tap "p2.png"; sleep 1; tap "p3.png"; sleep 2; shot 11-chosen; tap "Select|SELECT|Open|OPEN"; sleep 5; shot 12-many
T=$(ui | grep -oE 'GOT[^"]*' | head -1); echo "many result: $T"; echo "$T" | grep -qE "GOT [23]"; ok $? "several photos at once"
adb logcat -d | grep -E -A12 "FATAL EXCEPTION" | head -60 | tee shots/crashes.txt; echo "crashes $(wc -l < shots/crashes.txt)"; exit 0
