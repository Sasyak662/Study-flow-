package app.studyflow.android;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Study-session reminders from the Smart Timetable. They fire even when the app is closed, and survive a restart. */
public class Reminders extends BroadcastReceiver {
    static final String ACTION = "app.studyflow.android.REMIND";
    static SharedPreferences p(Context c) { return c.getSharedPreferences("sf_reminders", Context.MODE_PRIVATE); }

    static PendingIntent intent(Context c, int code, String title, String body) { return intent(c, code, title, body, "", ""); }
    static PendingIntent intent(Context c, int code, String title, String body, String key, String go) {
        Intent i = new Intent(c, Reminders.class).setAction(ACTION).putExtra("title", title).putExtra("body", body).putExtra("key", key).putExtra("go", go);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** json: [{"id":"...","at":epochMillis,"title":"...","body":"..."}] — replaces every reminder set before. */
    static synchronized void schedule(Context c, String json) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        String old = p(c).getString("codes", "");
        for (String s : old.split(",")) {
            if (s.isEmpty()) continue;
            try { am.cancel(intent(c, Integer.parseInt(s), "", "")); } catch (Exception ignored) {}
        }
        StringBuilder codes = new StringBuilder();
        long now = System.currentTimeMillis();
        try {
            JSONArray a = new JSONArray(json == null ? "[]" : json);
            int n = 0;
            for (int k = 0; k < a.length() && n < 60; k++) {
                JSONObject o = a.getJSONObject(k);
                long at = o.optLong("at", 0);
                if (at <= now) continue;
                int code = 5000 + (o.optString("id", String.valueOf(k)).hashCode() & 0x7ffff);
                PendingIntent pi = intent(c, code, o.optString("title", "Time to study"), o.optString("body", ""), key(o), o.optString("go", ""));
                set(am, at, pi);
                codes.append(code).append(',');
                n++;
            }
            p(c).edit().putString("json", json).putString("codes", codes.toString()).apply();
        } catch (Exception ignored) {}
        ReminderJob.keep(c);
    }

    /** On the minute when the phone allows it (always, once StudyStarX may run in the background), otherwise as near as it lets us. */
    static boolean exact(AlarmManager am) { return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms(); }
    private static void set(AlarmManager am, long at, PendingIntent pi) {
        try {
            if (Build.VERSION.SDK_INT < 23) am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
            else if (exact(am)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); }
    }

    /** What the Settings page shows: the next reminder, the last one that was really shown, and what may delay them. */
    static String info(Context c) {
        JSONObject o = new JSONObject();
        try {
            long now = System.currentTimeMillis(), next = 0; int n = 0; String t = "";
            JSONArray a = new JSONArray(p(c).getString("json", "[]"));
            for (int k = 0; k < a.length(); k++) { long at = a.getJSONObject(k).optLong("at", 0); if (at <= now) continue; n++; if (next == 0 || at < next) { next = at; t = a.getJSONObject(k).optString("title", ""); } }
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            o.put("count", n); o.put("next", next); o.put("title", t); o.put("last", p(c).getLong("shownAt", 0)); o.put("lastTitle", p(c).getString("shown", ""));
            o.put("exact", am != null && exact(am)); o.put("battery", BuildConfig.PLAY || Lock.batteryOk(c));
            if (Build.VERSION.SDK_INT >= 28) { android.app.ActivityManager m = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE); o.put("limited", m != null && m.isBackgroundRestricted()); }
        } catch (Exception ignored) {}
        return o.toString();
    }

    private static String key(JSONObject o) { return o.optString("id", "") + "@" + o.optLong("at", 0); }

    /** Shows one reminder, once only: the alarm and the catch-up job may both reach it. */
    private static synchronized void show(Context c, String key, String title, String body, String go) {
        if (key != null && !key.isEmpty()) {
            String done = p(c).getString("done", "");
            if (("\n" + done + "\n").contains("\n" + key + "\n")) return;
            String[] all = (done + "\n" + key).split("\n");
            StringBuilder b = new StringBuilder();
            for (int k = Math.max(0, all.length - 80); k < all.length; k++) if (!all[k].isEmpty()) b.append(all[k]).append('\n');
            p(c).edit().putString("done", b.toString().trim()).commit();
        }
        Lock.nudge(c, title, body, go);
        p(c).edit().putLong("shownAt", System.currentTimeMillis()).putString("shown", title == null ? "" : title).apply();
    }

    static void again(Context c) { final Context a = c.getApplicationContext(); new Thread(() -> { try { schedule(a, p(a).getString("json", "[]")); } catch (Exception ignored) {} }).start(); }

    /** Some phones delay or drop alarms to save battery. This shows the newest reminder that was missed in the last
     *  3 hours, then sets the coming alarms again. */
    static void catchUp(Context c) {
        try {
            long now = System.currentTimeMillis();
            String json = p(c).getString("json", "[]");
            JSONArray a = new JSONArray(json);
            JSONObject last = null;
            for (int k = 0; k < a.length(); k++) {
                JSONObject o = a.getJSONObject(k);
                long at = o.optLong("at", 0);
                if (at <= now && now - at < 3 * 3600000L && (last == null || at > last.optLong("at", 0))) last = o;
            }
            if (last != null) show(c, key(last), last.optString("title", "Time to study"), last.optString("body", ""), last.optString("go", ""));
            schedule(c, json);
        } catch (Exception ignored) {}
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.MY_PACKAGE_REPLACED".equals(a)) {
            schedule(c, p(c).getString("json", "[]"));
            if (Lock.needWatch(c)) WatchService.start(c);
            return;
        }
        if (ACTION.equals(a)) show(c, i.getStringExtra("key"), i.getStringExtra("title"), i.getStringExtra("body"), i.getStringExtra("go"));
    }
}
