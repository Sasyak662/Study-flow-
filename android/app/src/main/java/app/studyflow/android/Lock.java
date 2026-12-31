package app.studyflow.android;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;

import android.content.pm.ResolveInfo;

import org.json.JSONArray;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Shared state for the focus lock: blocked apps, lock end time, widget numbers. */
public final class Lock {
    private Lock() {}
    static final String PREFS = "studyflow";
    static final String CH_FOCUS = "focus";
    static final String CH_NUDGE = "nudges";
    static final int NOTIF_LOCK = 1;

    static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static Set<String> blocked(Context c) { return new HashSet<>(p(c).getStringSet("blocked", new HashSet<String>())); }
    static void setBlocked(Context c, Set<String> s) { p(c).edit().putStringSet("blocked", new HashSet<>(s)).apply(); }

    static long until(Context c) { return p(c).getLong("until", 0L); }
    static boolean active(Context c) { return until(c) > System.currentTimeMillis(); }

    static void start(Context c, int minutes) {
        int m = Math.max(1, Math.min(600, minutes));
        long end = System.currentTimeMillis() + m * 60_000L;
        p(c).edit().putLong("until", end).putLong("halfAt", m >= 20 ? end - m * 30_000L : 0L).apply();
        log(c, "lock start " + m + " min");
        showLockNotification(c, end);
        WatchService.start(c);
    }

    /** Halfway through a session: a few words of help, once, only when StudyStarX itself is not on the screen (it shows its own there). */
    static void half(Context c) {
        long t = p(c).getLong("halfAt", 0L), n = System.currentTimeMillis();
        if (t == 0L || n < t || !active(c)) return;
        p(c).edit().putLong("halfAt", 0L).apply();
        if (MainActivity.front || n - t > 120_000L) return;
        nudge(c, "\uD83D\uDCAA Halfway! You can do this", "The hard half is behind you. " + Math.max(1, (until(c) - n + 59_999L) / 60_000L) + " minutes to go.", "focuslock");
    }

    /** Apps blocked only for the current lock (picked by name on the website, e.g. "youtube"). */
    static Set<String> session(Context c) { return new HashSet<>(p(c).getStringSet("sess", new HashSet<String>())); }
    /** an earned break: blocked apps open again until this time, then the lock carries on by itself */
    static long pausedUntil(Context c) { long t = p(c).getLong("pause", 0L); return t > System.currentTimeMillis() && active(c) ? t : 0L; }
    static void pause(Context c, int minutes) {
        int m = Math.max(1, Math.min(60, minutes));
        long end = Math.min(until(c), System.currentTimeMillis() + m * 60_000L);
        p(c).edit().putLong("pause", end).apply();
    }
    static void endPause(Context c) { p(c).edit().putLong("pause", 0L).apply(); }
    /** "Study instead" tiles for the focus screen, sent by the website: [label, title, page]. */
    static void setTips(Context c, String json) { p(c).edit().putString("tips", json == null ? "" : json).apply(); }
    static String[][] tips(Context c) {
        try {
            org.json.JSONArray a = new org.json.JSONArray(p(c).getString("tips", "[]"));
            java.util.List<String[]> out = new java.util.ArrayList<>();
            for (int i = 0; i < a.length() && out.size() < 4; i++) {
                org.json.JSONObject o = a.getJSONObject(i);
                String page = o.optString("go", "focuslock");
                if (!page.matches("[a-z]{2,20}")) continue;
                out.add(new String[]{o.optString("label", ""), o.optString("title", ""), page});
            }
            if (!out.isEmpty()) return out.toArray(new String[0][]);
        } catch (Exception ignored) {}
        return new String[][]{{"I\u2019m lost", "Learn a topic from zero", "lost"}, {"Quick quiz \u00B7 5 questions", "Test yourself", "quiz"}, {"Flashcards", "Review in 2 minutes", "flashcards"}};
    }
    static boolean isBlocked(Context c, String pkg) {
        if (pkg == null || isPay(pkg) || pkg.equals(c.getPackageName())) return false;
        if (active(c) && pausedUntil(c) == 0 && (blocked(c).contains(pkg) || session(c).contains(pkg))) return true;
        if (scheduleBlocks(c, pkg) != null) return true;
        return overLimit(c, pkg);
    }

    // ---- Schedules: blocking turns on by itself at set times. [{"n":"School hours","s":480,"e":870,"d":[1,2,3,4,5],"apps":["com..."],"all":false}]
    //      s/e are minutes after midnight (e < s means it runs past midnight); d uses 1 = Monday ... 7 = Sunday.
    static void setSchedules(Context c, String json) { p(c).edit().putString("sched", json == null ? "[]" : json).apply(); WatchService.start(c); }
    static String schedules(Context c) { return p(c).getString("sched", "[]"); }
    /** The name of the schedule that blocks this app right now, or null. Pass null as pkg for "is any schedule on". */
    static String scheduleBlocks(Context c, String pkg) {
        try {
            JSONArray a = new JSONArray(schedules(c));
            if (a.length() == 0) return null;
            java.util.Calendar cal = java.util.Calendar.getInstance();
            int now = cal.get(java.util.Calendar.HOUR_OF_DAY) * 60 + cal.get(java.util.Calendar.MINUTE);
            int dow = ((cal.get(java.util.Calendar.DAY_OF_WEEK) + 5) % 7) + 1;          // Monday = 1
            int yday = dow == 1 ? 7 : dow - 1;
            for (int i = 0; i < a.length(); i++) {
                org.json.JSONObject o = a.getJSONObject(i);
                if (o.optBoolean("off", false)) continue;
                int st = o.optInt("s", 0), en = o.optInt("e", 0);
                JSONArray d = o.optJSONArray("d"); Set<Integer> days = new HashSet<>();
                if (d != null) for (int k = 0; k < d.length(); k++) days.add(d.optInt(k));
                boolean on = st <= en ? (days.contains(dow) && now >= st && now < en)
                                      : ((days.contains(dow) && now >= st) || (days.contains(yday) && now < en));
                if (!on) continue;
                if (pkg == null) return o.optString("n", "Schedule");
                if (o.optBoolean("all", false)) { if (!isEssential(c, pkg)) return o.optString("n", "Schedule"); continue; }
                JSONArray ap = o.optJSONArray("apps");
                if (ap != null) for (int k = 0; k < ap.length(); k++) if (pkg.equals(ap.optString(k))) return o.optString("n", "Schedule");
            }
        } catch (Exception ignored) {}
        return null;
    }
    /** Apps a "block everything" schedule never blocks: phone, messages, clock, settings, the home screen, payments. */
    static boolean isEssential(Context c, String pkg) {
        String p = pkg.toLowerCase(Locale.ROOT);
        if (isPay(pkg) || p.contains("dialer") || p.contains("telecom") || p.contains(".phone") || p.contains("contacts") || p.contains("mms") || p.contains("messag")
                || p.contains("deskclock") || p.contains("clock") || p.contains("settings") || p.contains("launcher") || p.contains("systemui") || p.contains("inputmethod") || p.contains("keyboard")) return true;
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo r : c.getPackageManager().queryIntentActivities(home, 0)) if (pkg.equals(r.activityInfo.packageName)) return true;
        } catch (Exception ignored) {}
        return false;
    }

    // ---- Daily limits: {"com.instagram.android":30} = 30 minutes a day, then blocked until midnight.
    static void setLimits(Context c, String json) { p(c).edit().putString("limits", json == null ? "{}" : json).apply(); usedAt = 0; WatchService.start(c); }
    static String limits(Context c) { return p(c).getString("limits", "{}"); }
    private static java.util.Map<String, Long> used = new java.util.HashMap<>();
    private static long usedAt = 0;
    /** Minutes each app was used today (since midnight). Cached for 20 s. */
    static synchronized java.util.Map<String, Long> usedToday(Context c) {
        long now = System.currentTimeMillis();
        if (now - usedAt < 20000) return used;
        usedAt = now;
        java.util.Map<String, Long> out = new java.util.HashMap<>();
        try {
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.set(java.util.Calendar.HOUR_OF_DAY, 0); cal.set(java.util.Calendar.MINUTE, 0); cal.set(java.util.Calendar.SECOND, 0); cal.set(java.util.Calendar.MILLISECOND, 0);
            android.app.usage.UsageStatsManager um = (android.app.usage.UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE);
            // add up foreground time from the open/close events (more exact than the daily buckets)
            android.app.usage.UsageEvents ev = um.queryEvents(cal.getTimeInMillis(), now);
            android.app.usage.UsageEvents.Event e = new android.app.usage.UsageEvents.Event();
            java.util.Map<String, Long> openAt = new java.util.HashMap<>();
            java.util.Map<String, Long> ms = new java.util.HashMap<>();
            while (ev.hasNextEvent()) {
                ev.getNextEvent(e);
                String k = e.getPackageName(); if (k == null) continue;
                if (e.getEventType() == 1) openAt.put(k, e.getTimeStamp());
                else if ((e.getEventType() == 2 || e.getEventType() == 23) && openAt.containsKey(k)) { ms.put(k, (ms.containsKey(k) ? ms.get(k) : 0L) + e.getTimeStamp() - openAt.remove(k)); }
            }
            for (java.util.Map.Entry<String, Long> en : openAt.entrySet()) ms.put(en.getKey(), (ms.containsKey(en.getKey()) ? ms.get(en.getKey()) : 0L) + now - en.getValue());
            for (java.util.Map.Entry<String, Long> en : ms.entrySet()) out.put(en.getKey(), en.getValue() / 60000L);
        } catch (Exception ignored) {}
        used = out;
        return out;
    }
    static boolean overLimit(Context c, String pkg) {
        try {
            org.json.JSONObject l = new org.json.JSONObject(limits(c));
            if (!l.has(pkg)) return false;
            int lim = l.optInt(pkg, 0);
            if (lim <= 0) return false;
            Long u = usedToday(c).get(pkg);
            return u != null && u >= lim;
        } catch (Exception e) { return false; }
    }
    /** Why an app is blocked when no focus session is running, e.g. "School hours is on until 2:30 PM". */
    static String ruleText(Context c) {
        String n = scheduleBlocks(c, null);
        if (n != null) return n + " is on \u2014 blocking turns off by itself";
        if (hasRules(c)) return "Daily limit reached \u2014 opens again tomorrow";
        return null;
    }
    static boolean hasRules(Context c) {
        try { return new JSONArray(schedules(c)).length() > 0 || new org.json.JSONObject(limits(c)).length() > 0; } catch (Exception e) { return false; }
    }
    /** The watcher must run: a lock, a schedule or a daily limit is set. */
    static boolean needWatch(Context c) { return active(c) || hasRules(c); }

    /** Payment, UPI, bank, ID, trading and other sensitive apps are never blocked or covered: they refuse to work while another app draws over
     *  them (PhonePe, GPay, Paytm and bank apps treat that as a fraud risk). */
    private static final Set<String> PAY = new HashSet<>(java.util.Arrays.asList(
            "com.phonepe.app", "com.google.android.apps.nbu.paisa.user", "net.one97.paytm", "in.org.npci.upiapp",
            "in.amazon.mShop.android.shopping", "com.mobikwik_new", "com.freecharge.android", "com.whatsapp.w4b",
            "com.dreamplug.androidapp", "money.super.payments", "com.myairtelapp", "com.csam.icici.bank.imobile",
            "com.sbi.lotusintouch", "com.sbi.SBIFreedomPlus", "com.snapwork.hdfc", "com.msf.kbank.mobile", "com.axis.mobile",
            "com.bankofbaroda.mconnect", "com.infrasofttech.indianBank", "com.fss.pnbpsp", "com.canarabank.mobility",
            "com.unionbankofindia.vyom", "com.idbibank.abhay_card", "com.yesbank", "com.kotak811mobilebankingapp.instantsavingsupiscanandpayrecharge",
            "com.samsung.android.spay", "com.samsung.android.samsungpay.gear", "com.google.android.apps.walletnfcrel",
            // ID, government, trading, investing, lending, insurance and sign-in apps also refuse Accessibility
            "in.gov.uidai.mAadhaarPlus", "com.digilocker.android", "in.gov.umang.negd.g2c", "com.nic.mparivahan",
            "com.nextbillion.groww", "com.zerodha.kite3", "com.zerodha.coin", "in.upstox.pro", "com.msf.angelmobile",
            "com.dhan.live", "com.fivepaisa.trade", "in.indwealth", "com.naviapp", "com.sliceit.app", "money.jupiter",
            "com.epifi.paisa", "com.policybazaar", "com.jio.myjio", "com.jio.jiofinance", "com.samsung.android.samsungpass",
            "com.google.android.apps.authenticator2", "com.azure.authenticator", "com.icicidirect.markets", "com.hdfcsky",
            "com.mstock.app", "com.paytmmoney", "com.phonepe.app.share", "com.bajajfinserv.app", "com.kreditbee.android",
            "com.lic.customer", "com.licindia.app"));
    static boolean isPay(String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        if (PAY.contains(pkg)) return true;
        String p = pkg.toLowerCase(java.util.Locale.ROOT);
        if (p.startsWith("in.gov.") || p.startsWith("gov.in.") || p.contains(".gov.in")) return true;
        String[] k = {"bank", ".upi", "upiapp", "phonepe", "paytm", "wallet", ".pay.", "payments", "aadhaar", "uidai", "digilocker",
                "trade", "trading", "invest", "broking", "securities", "finance", "finserv", "fintech", "insurance", "loan", "credit",
                "lending", "mutualfund", "authenticator", "zerodha", "upstox", "groww", "sbi", "hdfc", "icici", "axis", "kotak"};
        for (String w : k) if (p.contains(w)) return true;
        return p.endsWith(".pay");
    }
    static boolean strict(Context c) { return !BuildConfig.PLAY && active(c) && p(c).getBoolean("strict", false); }

    /** Finds installed apps whose package name or app name contains one of the given words. */
    static Set<String> resolve(Context c, String json) {
        Set<String> out = new HashSet<>();
        try {
            JSONArray a = new JSONArray(json == null ? "[]" : json);
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> apps = c.getPackageManager().queryIntentActivities(i, 0);
            for (int k = 0; k < a.length(); k++) {
                String w = a.optString(k, "").toLowerCase(Locale.ROOT).trim();
                if (w.length() < 2) continue;
                String bare = w.replace(".com", "");
                for (ResolveInfo r : apps) {
                    String pkg = r.activityInfo.packageName;
                    if (pkg.equals(c.getPackageName())) continue;
                    String label = String.valueOf(r.loadLabel(c.getPackageManager())).toLowerCase(Locale.ROOT);
                    String lp = pkg.toLowerCase(Locale.ROOT);
                    boolean hit = lp.contains(bare) || label.equals(bare) || label.startsWith(bare + " ") || label.contains(bare);
                    if (bare.equals("x")) hit = lp.equals("com.twitter.android") || label.equals("x");
                    if (bare.equals("tiktok")) hit = hit || lp.startsWith("com.zhiliaoapp.musically") || lp.startsWith("com.ss.android.ugc");
                    if (hit) out.add(pkg);
                }
            }
        } catch (Exception ignored) {}
        return out;
    }

    static void startNames(Context c, int minutes, String json, boolean strict) {
        Set<String> s = active(c) ? session(c) : new HashSet<String>();
        s.addAll(resolve(c, json));
        p(c).edit().putStringSet("sess", s).putBoolean("strict", strict || strict(c)).apply();
        long old = until(c);
        start(c, minutes);
        if (old > until(c)) { p(c).edit().putLong("until", old).apply(); showLockNotification(c, old); }
        WatchService.start(c);
    }

    static void stopNames(Context c, String json) {
        if (strict(c)) return;
        Set<String> s = session(c);
        s.removeAll(resolve(c, json));
        p(c).edit().putStringSet("sess", s).apply();
        if (s.isEmpty() && blocked(c).isEmpty()) stop(c);
    }

    static void stop(Context c) {
        if (strict(c)) return;
        log(c, "lock stop");
        p(c).edit().putLong("until", 0L).putStringSet("sess", new HashSet<String>()).putBoolean("strict", false).apply();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_LOCK);
        if (hasRules(c)) WatchService.start(c); else WatchService.stop(c);
    }

    /** "Usage access": lets the app see which app is open (needed for blocking without Accessibility). */
    static boolean hasUsage(Context c) {
        try {
            android.app.AppOpsManager ao = (android.app.AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
            if (ao == null) return false;
            int mode = Build.VERSION.SDK_INT >= 29
                    ? ao.unsafeCheckOpNoThrow(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), c.getPackageName())
                    : ao.checkOpNoThrow(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), c.getPackageName());
            return mode == android.app.AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) { return false; }
    }
    /** "Display over other apps": lets the Stay-focused screen appear over a blocked app. */
    static boolean hasOverlay(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
    static boolean batteryOk(Context c) {
        if (Build.VERSION.SDK_INT < 23) return true;
        android.os.PowerManager pm = (android.os.PowerManager) c.getSystemService(Context.POWER_SERVICE);
        return pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName());
    }
    static boolean isXiaomi() { String m = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT); return m.contains("xiaomi") || m.contains("redmi") || m.contains("poco"); }
    /** Blocking works if both new permissions are on, or the older Accessibility switch is on. */
    static boolean ready(Context c) { return hasUsage(c) && hasOverlay(c); }

    static boolean serviceEnabled(Context c) {
        if (BuildConfig.PLAY) return false;
        String on = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (TextUtils.isEmpty(on)) return false;
        String me = new ComponentName(c, BlockService.class).flattenToString();
        String meShort = new ComponentName(c, BlockService.class).flattenToShortString();
        for (String s : on.split(":")) if (s.equalsIgnoreCase(me) || s.equalsIgnoreCase(meShort)) return true;
        return false;
    }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel(CH_FOCUS, "Focus lock", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(CH_NUDGE, "Study nudges", NotificationManager.IMPORTANCE_HIGH));
    }

    static Notification.Builder builder(Context c, String channel) {
        channels(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, channel) : new Notification.Builder(c);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return b.setSmallIcon(android.R.drawable.ic_lock_idle_lock).setContentIntent(pi).setAutoCancel(true);
    }

    static void showLockNotification(Context c, long end) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        try { nm.notify(NOTIF_LOCK, lockNotification(c, end).build()); } catch (SecurityException ignored) {}
    }

    static Notification.Builder lockNotification(Context c, long end) {
        Set<String> all = blocked(c); all.addAll(session(c)); int n = all.size();
        if (end <= System.currentTimeMillis()) {
            // no session running: the watcher only keeps schedules and daily limits working
            String sn = scheduleBlocks(c, null);
            return builder(c, CH_FOCUS).setContentTitle(sn != null ? sn + " is on" : "Daily limits are on")
                    .setContentText(sn != null ? "Blocking turns off by itself at the end of the schedule" : "Apps you set a limit for close once their time is used up")
                    .setOngoing(true).setAutoCancel(false);
        }
        Notification.Builder b = builder(c, CH_FOCUS)
                .setContentTitle("Focus lock is on")
                .setContentText(n == 0 ? "No apps chosen yet — open StudyStarX to pick apps to block." : n + (n == 1 ? " app" : " apps") + " blocked until your session ends")
                .setOngoing(true).setAutoCancel(false)
                .setWhen(end).setShowWhen(true);
        if (Build.VERSION.SDK_INT >= 24) b.setUsesChronometer(true).setChronometerCountDown(true);
        // Android 16 "Live Updates": the countdown is shown in the pill at the top of the screen, next to the
        // camera (OnePlus Live Alerts, Samsung Now Bar, Pixel status chip) - like Spotify or a timer.
        if (Build.VERSION.SDK_INT >= 36) {
            android.os.Bundle x = new android.os.Bundle(); x.putBoolean("android.requestPromotedOngoing", true); b.addExtras(x);
            // the short text in the status-bar chip, e.g. "24m" (Android 16 setShortCriticalText)
            long mins = Math.max(1, (end - System.currentTimeMillis() + 59999) / 60000);
            try { b.getClass().getMethod("setShortCriticalText", String.class).invoke(b, mins + "m"); } catch (Throwable ignored) {}
            try { b.getClass().getMethod("setRequestPromotedOngoing", boolean.class).invoke(b, true); } catch (Throwable ignored) {}
        }
        return b;
    }
    /** True when this phone shows our focus countdown at the top of the screen (Android 16 Live Updates), so the
     *  floating timer on the side is not needed. */
    static boolean island(Context c) {
        if (Build.VERSION.SDK_INT < 36) return false;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || !nm.areNotificationsEnabled()) return false;
            Object ok = nm.getClass().getMethod("canPostPromotedNotifications").invoke(nm);
            if (!Boolean.TRUE.equals(ok)) return false;
            NotificationChannel ch = nm.getNotificationChannel(CH_FOCUS);
            return ch == null || ch.getImportance() > NotificationManager.IMPORTANCE_MIN;
        } catch (Throwable t) { return false; }
    }

    static void nudge(Context c, String title, String body) { nudge(c, title, body, ""); }
    /** go: the page this reminder talks about, for example "makecards". Tapping it opens that page, not just Home. */
    static void nudge(Context c, String title, String body, String go) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification.Builder b = builder(c, CH_NUDGE).setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body));
        if (go != null && go.matches("[a-z]{1,20}")) {
            Intent open = new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(android.net.Uri.parse(MainActivity.SITE + "/?go=" + go)).putExtra("go", go)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            b.setContentIntent(PendingIntent.getActivity(c, 700 + (go.hashCode() & 0xffff), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        try { nm.notify((int) (System.currentTimeMillis() % 100000) + 10, b.build()); } catch (SecurityException ignored) {}
    }

    // ---- Focus Lock report: a short diary of what Focus Lock saw and did, so problems can be sent and fixed.
    private static final java.util.ArrayDeque<String> LOG = new java.util.ArrayDeque<>();
    static synchronized void log(Context c, String msg) {
        String line = new java.text.SimpleDateFormat("HH:mm:ss.SSS", Locale.ROOT).format(new java.util.Date()) + " " + msg;
        android.util.Log.i("SXLock", msg);
        if (LOG.isEmpty()) {
            try { java.io.File f = new java.io.File(c.getFilesDir(), "lock.log"); if (f.exists()) for (String l : new String(java.nio.file.Files.readAllBytes(f.toPath()), "UTF-8").split("\n")) if (!l.isEmpty()) LOG.add(l); } catch (Exception ignored) {}
        }
        LOG.add(line);
        while (LOG.size() > 400) LOG.removeFirst();
        try { java.io.FileWriter w = new java.io.FileWriter(new java.io.File(c.getFilesDir(), "lock.log"), true); w.write(line + "\n"); w.close();
              java.io.File f = new java.io.File(c.getFilesDir(), "lock.log"); if (f.length() > 60000) { java.io.FileWriter o = new java.io.FileWriter(f, false); for (String l : LOG) o.write(l + "\n"); o.close(); } } catch (Exception ignored) {}
    }
    static synchronized String report(Context c) {
        StringBuilder b = new StringBuilder("StudyStarX Focus Lock report\n");
        try { b.append("app build ").append(c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName).append('\n'); } catch (Exception ignored) {}
        b.append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append(" Android ").append(Build.VERSION.RELEASE).append(" (SDK ").append(Build.VERSION.SDK_INT).append(")\n");
        b.append("lock active=").append(active(c)).append(" strict=").append(strict(c)).append(" paused=").append(pausedUntil(c) > 0)
         .append(" minsLeft=").append(Math.max(0, (until(c) - System.currentTimeMillis()) / 60000)).append('\n');
        b.append("blocked=").append(blocked(c)).append(" session=").append(session(c)).append('\n');
        b.append("usage=").append(hasUsage(c)).append(" overlay=").append(hasOverlay(c)).append(" accessibility=").append(serviceEnabled(c)).append(" battery=").append(batteryOk(c)).append('\n');
        b.append("watcher running=").append(WatchService.me != null).append("\n--- last events ---\n");
        if (LOG.isEmpty()) log(c, "report opened");
        for (String l : LOG) b.append(l).append('\n');
        return b.toString();
    }
}
