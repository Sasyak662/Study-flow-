#!/bin/bash
# Do study reminders arrive when StudyStarx is closed, asleep, with and without the battery permission, and after a dropped alarm?
P=app.studyflow.android; mkdir -p shots; exec > >(tee shots/log.txt) 2>&1
adb install -r test.apk; adb root; sleep 3
adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2>/dev/null
adb shell settings put global auto_time 0
adb shell svc wifi disable; adb shell svc data disable; adb shell cmd connectivity airplane-mode enable; sleep 3   # offline, so the website does not swap in its own reminders
D=/data/data/$P/shared_prefs
load(){ # minutes from now, id
  U=$(adb shell stat -c %u /data/data/$P | tr -d '\r'); NOW=$(adb shell date +%s | tr -d '\r'); AT=$(( (NOW + $1*60) * 1000 ))
  adb shell am force-stop $P; adb shell rm -rf /data/data/$P/app_webview /data/data/$P/cache
  J="[{&quot;id&quot;:&quot;$2&quot;,&quot;at&quot;:$AT,&quot;title&quot;:&quot;Reminder $2&quot;,&quot;body&quot;:&quot;Time to study&quot;}]"
  echo "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"json\">$J</string></map>" > r.xml
  adb shell mkdir -p $D; adb push r.xml $D/sf_reminders.xml >/dev/null; adb shell "chown -R $U:$U $D; chmod 771 $D; chmod 660 $D/sf_reminders.xml; restorecon -R $D"
  adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 4   # the app has been opened once
  adb shell am broadcast -a android.intent.action.MY_PACKAGE_REPLACED -n $P/.Reminders >/dev/null; sleep 3
  adb shell input keyevent KEYCODE_HOME; sleep 2; adb shell am kill $P; sleep 1
  adb shell run-as $P true 2>/dev/null; echo "  saved: $(adb shell cat $D/sf_reminders.xml | grep -c "Reminder $2")"; echo "  alarm: $(adb shell dumpsys alarm | grep -A4 "$P.*REMIND\|REMIND" | grep -oE 'window=[^ ]+|exactAllowReason=[^ ]+|policyWhenElapsed.*' | head -3 | tr '\n' ' ')"
}
jump(){ adb shell "date @$(( $(adb shell date +%s | tr -d '\r') + $1 ))" >/dev/null; adb shell am broadcast -a android.intent.action.TIME_SET >/dev/null 2>&1; }
seen(){ adb shell dumpsys notification --noredact | grep -c "Reminder $1"; }
check(){ [ "$(seen $1)" -gt 0 ] && echo "PASS $2" || echo "FAIL $2"; }
echo "== closed app, no battery permission"; load 2 A; sleep 130; echo "  on the minute without the permission: $(seen A)"; for i in $(seq 32); do [ "$(seen A)" -gt 0 ] && break; sleep 20; done; echo "  arrived after about $((130+i*20)) s"; check A "app closed"
echo "== asleep phone, battery permission given"; adb shell dumpsys deviceidle whitelist +$P >/dev/null; load 2 B; adb shell dumpsys battery unplug; adb shell input keyevent KEYCODE_SLEEP; adb shell dumpsys deviceidle force-idle; sleep 135; check B "asleep, on time"
adb shell dumpsys deviceidle unforce; adb shell dumpsys battery reset; adb shell input keyevent KEYCODE_WAKEUP
echo "== alarm dropped by the phone, back-up job"; load 1 C; adb shell cmd alarm help >/dev/null 2>&1; adb shell am broadcast -a none >/dev/null
U=$(adb shell stat -c %u /data/data/$P | tr -d '\r'); adb shell am force-stop $P; sleep 75; adb shell rm -rf /data/data/$P/app_webview; echo "  after force stop (alarms gone): $(seen C)"
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 3; adb shell input keyevent KEYCODE_HOME; adb shell cmd jobscheduler run -f $P 4107; sleep 5; check C "missed reminder shown by the back-up"
adb exec-out screencap -p > shots/end.png; adb shell cmd statusbar expand-notifications; sleep 2; adb exec-out screencap -p > shots/notifs.png
adb logcat -d | grep -E "FATAL|AndroidRuntime" | head -20 > shots/crashes.txt; echo "crashes $(wc -l < shots/crashes.txt)"; exit 0
