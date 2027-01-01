#!/bin/bash
# Emulator: "Study videos only" with a stand-in video app, then every way out of the blocked screen (swipe up, Home, Back, Close), filmed.
set -x
PKG=app.studyflow.android; YT=com.google.android.youtube; mkdir -p shots
BT=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | tail -1); AJ=$(ls -d $ANDROID_HOME/platforms/android-3[4-6] | sort -V | tail -1)/android.jar
( cd .github/test/yt && mkdir -p /tmp/yt && javac -source 11 -target 11 -cp $AJ -d /tmp/yt test/Player.java && $BT/d8 --min-api 26 --lib $AJ --output /tmp/yt /tmp/yt/test/*.class && $BT/aapt2 link -o /tmp/yt/u.apk -I $AJ --manifest AndroidManifest.xml && cd /tmp/yt && zip -q u.apk classes.dex && $BT/zipalign -f 4 u.apk a.apk )
$BT/apksigner sign --ks t.jks --ks-pass pass:testtest --out /tmp/yt/yt.apk /tmp/yt/a.apk
adb install -r test.apk; adb install -r /tmp/yt/yt.apk
adb shell appops set $PKG GET_USAGE_STATS allow; adb shell appops set $PKG SYSTEM_ALERT_WINDOW allow; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell cmd notification allow_listener $PKG/$PKG.MediaWatch
adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural; sleep 4
adb shell am start -n $PKG/.MainActivity; sleep 6; adb shell am force-stop $PKG; adb root; sleep 3
U=$(adb shell stat -c %u /data/data/$PKG | tr -d '\r'); UNTIL=$(( ($(adb shell date +%s | tr -d '\r') + 1500) * 1000 ))
echo "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><long name=\"until\" value=\"$UNTIL\" /><boolean name=\"svid\" value=\"true\" /><string name=\"svidWords\">Business Studies&#10;Real Numbers</string><set name=\"blocked\"><string>$YT</string></set></map>" > prefs.xml
adb shell mkdir -p /data/data/$PKG/shared_prefs; adb push prefs.xml /data/data/$PKG/shared_prefs/studyflow.xml; adb shell chown -R $U:$U /data/data/$PKG/shared_prefs; adb shell restorecon -R /data/data/$PKG/shared_prefs
adb shell am start -n $PKG/.MainActivity; sleep 9; adb shell input keyevent KEYCODE_HOME; sleep 3
front(){ adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -oE "[A-Za-z0-9.]+/[A-Za-z0-9.]+" ; }
say(){ W=$(front); O=$(adb shell dumpsys window windows | grep -cE "ty=APPLICATION_OVERLAY.*fmt=OPAQUE"); R=PASS; case "$2" in blocked) echo "$W" | grep -q BlockedActivity || [ "$O" -gt 0 ] || R=FAIL;; open) echo "$W" | grep -q youtube || R=FAIL;; home) echo "$W" | grep -qi launcher || R=FAIL;; app) echo "$W" | grep -q "MainActivity" || R=FAIL;; esac; echo "$R  $1  (expected $2, front: $W)" | tee -a shots/result.txt; adb exec-out screencap -p > "shots/$3.png"; }
vid(){ if [ -n "$1" ]; then adb shell am start -n $YT/test.Player --es title "$1"; else adb shell am start -n $YT/test.Player; fi; }
vid ""; sleep 5; say "opened, nothing playing" open 01-idle
vid "Class_10_Maths_Quadratic_Equations_one_shot"; sleep 6; say "maths lesson" open 02-lesson
vid "Real_Numbers_full_guide"; sleep 5; say "own chapter name" open 03-chapter
vid "Funniest_prank_ever"; sleep 5; say "prank video" blocked 04-prank
adb shell input keyevent KEYCODE_HOME; sleep 4; say "home after block" home 05-home
vid "Minecraft_episode_12"; sleep 5; say "game video" blocked 06-game
SZ=$(adb shell wm size | grep -oE "[0-9]+x[0-9]+" | tail -1); X=$(( ${SZ%x*} / 2 )); H=${SZ#*x}
film(){ adb shell rm -f /sdcard/v.mp4; adb shell screenrecord --time-limit 6 /sdcard/v.mp4 & sleep 1.5; }
tap(){ adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep -m1 "text=\"$1" | grep -oE 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' '); set -- $B; [ -n "$4" ] && adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); }
save(){ wait %% 2>/dev/null; sleep 2; adb pull /sdcard/v.mp4 shots/$1.mp4; }
# control: the very same first swipe on a normal app (Settings) that we have nothing to do with
adb shell input keyevent KEYCODE_HOME; sleep 3
if [ "${CONTROL:-1}" = 1 ]; then for d in 280 280 200 280; do adb shell am start -n com.android.settings/.Settings; sleep 5; film; adb shell input swipe $X $((H-8)) $X $((H*45/100)) $d; sleep 5; save ctl; say "CONTROL normal app, swipe $d ms" home ctl; adb shell input keyevent KEYCODE_HOME; sleep 2; done; fi
for d in 280 280 200 280 400; do vid "Minecraft_episode_12"; sleep 5; film; adb shell input swipe $X $((H-8)) $X $((H*45/100)) $d; sleep 5; save blk; say "blocked screen, swipe $d ms" home blk; adb shell input keyevent KEYCODE_HOME; sleep 2; done
vid "Minecraft_episode_12"; sleep 5
film; adb shell input swipe $X $((H-8)) $X $((H*45/100)) 280; sleep 5; save out-swipe; say "swipe up from the edge" home 07-swipe
sleep 5; say "still home 5 s later" home 08-still
vid "Minecraft_episode_12"; sleep 5; film; adb shell input swipe $X $((H*80/100)) $X $((H*30/100)) 250; sleep 5; save out-swipe-inside; say "swipe up on the picture" home 09-inside
vid "Minecraft_episode_12"; sleep 5; film; adb shell input keyevent KEYCODE_BACK; sleep 5; save out-back; say "back" home 10-back
vid "Minecraft_episode_12"; sleep 5; film; adb shell input tap $X $((H*90/100)); sleep 5; save out-close; say "Stay in focus button" home 11-close
vid "Minecraft_episode_12"; sleep 5; film; tap "Open StudyStarX"; sleep 5; save out-study; say "Open StudyStarX" app 12-study
vid "Minecraft_episode_12"; sleep 5; tap "Flashcards"; sleep 5; say "Flashcards tile" app 12-tile
for n in 1 2 3; do
  vid "Minecraft_episode_12"; sleep 5; adb shell input swipe $X $((H-8)) $X $((H*45/100)) $((120+n*90)); sleep 4; say "edge swipe again $n" home r-edge$n
  vid "Minecraft_episode_12"; sleep 5; adb shell input tap $X $((H*90/100)); sleep 4; say "Stay again $n" home r-close$n
  vid "Minecraft_episode_12"; sleep 5; adb shell input keyevent KEYCODE_BACK; sleep 4; say "back again $n" home r-back$n
done
# straight after the block appears, as a quick student would do it
adb shell input keyevent KEYCODE_HOME; sleep 3; film; vid "Minecraft_episode_12"; sleep 1.6; adb shell input swipe $X $((H-8)) $X $((H*45/100)) 200; sleep 4; save out-fast; say "swipe at once" home 13-fast
adb logcat -d | grep -E "FATAL|E AndroidRuntime" | tail -20 > shots/crashes.txt; adb logcat -d | grep SXWatch | tail -80 > shots/log.txt
exit 0
