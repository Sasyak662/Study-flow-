package app.studyflow.android;

import android.app.Notification;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/**
 * Focus lock without Accessibility: while a lock runs, this checks which app is in front
 * (Usage access) about every 0.6 s and covers blocked apps with the "Stay focused" screen
 * (needs "Display over other apps"). It stops itself when the lock ends.
 */
public class WatchService extends Service {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private android.os.HandlerThread th;
    private Handler h; // background thread: the checks never slow down the app's own screen
    private volatile boolean shieldUp = false;
    private String front = BuildConfig.APPLICATION_ID;
    private long frontAt = 0;
    private long since = 0, lastT = 0;
    private volatile long lastShow = 0, graceUntil = 0;
    private android.view.View shield;
    private android.widget.TextView shieldTimer, shieldMsg;
    /** For the app's own "is blocking really running?" check. */
    static volatile boolean running = false;
    static volatile WatchService me;
    /** Called by the Accessibility service the instant a blocked app's window appears. */
    static boolean blockNow(String pkg) {
        WatchService w = me;
        if (w == null || !running) return false;
        long now = System.currentTimeMillis();
        if (now < w.graceUntil) return true;
        w.lastShow = now; if (!w.shieldUp) blocks++;
        w.ui.post(() -> w.showShield(pkg));
        w.closeLater(pkg);
        return true;
    }
    /** The focus screen as a normal app screen on top of the home screen, so the usual swipe up / Home / Back
     *  gestures close it. The overlay covers the blocked app at once and is removed the moment
     *  this screen is showing; if the phone refuses to open it, the overlay simply stays. */
    void openBlocked(String pkg) {
        try {
            // opened inside StudyStarX's own window (its normal card in Recent apps), not as a separate hidden window
            // that flashes in Recent apps and then vanishes
            Intent main = new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            Intent blk = new Intent(this, BlockedActivity.class).putExtra("pkg", pkg)
                    .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivities(new Intent[]{ main, blk });
        } catch (Exception ignored) {}
    }
    static void blockedScreenShowing() { WatchService w = me; if (w != null) w.ui.post(() -> w.shieldUp = true); }
    static void blockedScreenDrawn() { WatchService w = me; if (w != null) w.ui.post(() -> { if (w.shield != null) { w.hideShield(); w.shieldUp = true; } }); }
    static void blockedScreenGone() { WatchService w = me; if (w != null) w.ui.post(() -> { if (w.shield == null) w.shieldUp = false; }); }
    /** Once the blocked app has been sent to the background, stop it so nothing keeps playing. */
    private void closeLater(String pkg) {
        if (h == null) return;
        Runnable k = () -> { try { ((android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE)).killBackgroundProcesses(pkg); } catch (Exception ignored) {} };
        h.postDelayed(k, 700); h.postDelayed(k, 1500); h.postDelayed(k, 4000);
    }
    static volatile long lastPoll = 0;
    static volatile int events = 0, blocks = 0;
    private final Runnable loop = new Runnable() {
        @Override public void run() {
            if (!Lock.needWatch(WatchService.this)) { ui.post(() -> { hideShield(); hidePill(); hideFloatBanner(); }); stopSelf(); return; }
            lastPoll = System.currentTimeMillis();
            try { Lock.half(WatchService.this); check(); } catch (Exception ignored) {}
            if (lastPoll - lastTick > 900) { lastTick = lastPoll; ui.post(() -> { try { tickShield(); updatePill(); } catch (Exception ignored) {} }); }
            // only schedules / daily limits (no lock running): check less often to save battery
            h.postDelayed(this, !screenOn() ? 3000 : Lock.active(WatchService.this) || Lock.scheduleBlocks(WatchService.this, null) != null ? 60 : 400);
        }
    };

    static void start(Context c) {
        if (!Lock.hasUsage(c)) return;
        Intent i = new Intent(c, WatchService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception ignored) {}
    }
    static void stop(Context c) { try { c.stopService(new Intent(c, WatchService.class)); } catch (Exception ignored) {} }

    @Override public void onCreate() {
        super.onCreate();
        since = System.currentTimeMillis() - 15_000;
        running = true; me = this;
        th = new android.os.HandlerThread("sxwatch"); th.start();
        h = new Handler(th.getLooper());
        Notification n = Lock.lockNotification(this, Lock.until(this)).build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(Lock.NOTIF_LOCK, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(Lock.NOTIF_LOCK, n);
        } catch (Exception e) { stopSelf(); }
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        h.removeCallbacks(loop);
        h.post(loop);
        return START_STICKY;
    }

    private boolean screenOn() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        return pm == null || pm.isInteractive();
    }

    private void check() {
        UsageStatsManager um = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        if (um == null) return;
        nudge();
        long now = System.currentTimeMillis();
        UsageEvents ev = um.queryEvents(since, now + 1000);
        UsageEvents.Event e = new UsageEvents.Event();
        long newest = since;
        while (ev != null && ev.hasNextEvent()) {
            ev.getNextEvent(e);
            int ty = e.getEventType();
            if ((ty == 1 || ty == 2 || ty == 23) && e.getPackageName() != null) vis.put(e.getPackageName(), new long[]{ty, e.getTimeStamp()});
            if ((ty == 1 || ty == 2 || ty == 23) && e.getPackageName() != null && e.getTimeStamp() > loggedTo
                    && (Lock.isBlocked(this, e.getPackageName()) || e.getPackageName().equals(front))) {
                loggedTo = e.getTimeStamp();
                Lock.log(this, "ev " + e.getPackageName() + " " + (ty == 1 ? "resumed" : ty == 2 ? "paused" : "stopped"));
            }
            // the pop-up was closed or sent away: it is not a pop-up any more
            if (ty == 23 && e.getPackageName() != null && e.getPackageName().equals(popupPkg) && e.getTimeStamp() > popupSince) { Lock.log(this, "pop-up gone: " + popupPkg); popupPkg = null; }
            if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND && e.getTimeStamp() >= newest) {
                events++;
                front = e.getPackageName() == null ? "" : e.getPackageName();
                newest = e.getTimeStamp(); frontAt = newest;
            }
        }
        if (newest > since) Lock.log(this, "front=" + front + " t=" + newest + " lag=" + (now - newest));
        since = Math.max(since, newest);
        boolean bad = !front.isEmpty() && !front.equals(getPackageName()) && Lock.isBlocked(this, front) && !MediaWatch.studyVideo(this, front);
        // A blocked app we sent Home that is still showing (not stopped) 2 s later is in a pop-up window: going Home
        // does not close pop-ups. From then on, tapping it must not bring up the full block screen again (the pop-up
        // floats on top of it, which looked glitchy); it gets the quiet treatment below instead.
        if (popupPkg == null && lastBlockedPkg != null && now - lastShow > 2000 && now - lastShow < 15000) {
            long[] v = vis.get(lastBlockedPkg);
            // ...and only while another app is in front: if the blocked app came back to the front itself (a slow app
            // finishing its start-up), it is full screen and the normal block handles it
            if (v != null && (v[0] == 1 || v[0] == 2) && v[1] > lastShow + 300 && !front.equals(lastBlockedPkg) && somethingElseShowing(lastBlockedPkg)) {
                popupPkg = lastBlockedPkg; popupSince = now; Lock.log(this, "pop-up window: " + popupPkg);
                ui.post(this::hideShield);
            }
            lastBlockedPkg = popupPkg == null && now - lastShow > 6000 ? null : lastBlockedPkg;
        }
        if (bad && front.equals(popupPkg)) {
            // still a pop-up only while something else is also on screen; if nothing else is, it was made full screen
            if (somethingElseShowing(popupPkg)) bad = false;
            else { Lock.log(this, "pop-up went full screen: " + popupPkg); popupPkg = null; }
        }
        // a payment / bank app is in front: nothing of ours may be on screen, or it refuses to work
        if (Lock.isPay(front)) { if (shieldUp || shield != null || pill != null || floatBanner != null || floatNote != null) ui.post(() -> { hideShield(); hidePill(); hideFloatBanner(); hideFloatNote(); }); return; }
        // once the blocked app is gone, the focus screen clears itself after a few seconds
        String fp = bad ? null : (popupPkg != null && Lock.isBlocked(this, popupPkg) ? popupPkg : floatingBlocked(now));
        floatPkg = fp;
        // the blocked app is "in front" only because its pop-up window was tapped: treat it as a pop-up, not full screen
        if (bad && BlockService.floating(front)) { fp = front; floatPkg = fp; bad = false; }
        // a pop-up that was made full screen (maximised) gives no "opened" event, so it looks like a pop-up still.
        // If the app we think is in front has gone off screen (stopped) since then, the blocked app is all that is
        // showing: block it like any full-screen app.
        if (fp != null && !BlockService.floating(fp)) {
            long[] fv = vis.get(front), bv = vis.get(fp);
            boolean frontGone = front.isEmpty() || (fv != null && fv[0] == 23 && bv != null);
            if (frontGone) {
                Lock.log(this, "pop-up went full screen: " + fp);
                front = fp; frontAt = now; fp = null; floatPkg = null; bad = true;
                ui.post(this::hideFloatBanner);
            }
        }
        // A blocked app that is "paused" but not "stopped" is still on screen, just behind a pop-up from another app
        // (Android's "Allow notifications?" box, a share sheet, an account picker...). That pop-up is "in front", so
        // without this the blocked app could be used right behind it. Block it like a full-screen app.
        if (!bad && fp == null && dialogHost(front) && now - behindAt > 8000) {
            String behind = pausedBlocked(now);
            if (behind != null) behindAt = now;
            if (behind != null) {
                Lock.log(this, "blocked app on screen behind a pop-up: " + behind + " (front " + front + ")");
                front = behind; frontAt = now; bad = true;
            }
        }
        if (fp != null) { coverFloating(fp, now); return; }
        if (now - floatTry > 60000) floatTries = 0; floatStart = 0;   // at most 2 pull-backs a minute, so a pop-up can never make the app bounce
        if (floatBanner != null) ui.post(this::hideFloatBanner);
        if (!bad) { if (shieldUp && (Lock.pausedUntil(this) > 0 || (!front.isEmpty() && (frontAt > lastShow + 1200 || now - lastShow > 6000)))) ui.post(() -> hideShield()); return; }
        if (now < graceUntil) return;
        if (now - lastShow < 1200) return;
        lastShow = now; if (!shieldUp) blocks++;
        Lock.log(this, "BLOCK " + front);
        String blockedPkg = front;
        lastBlockedPkg = blockedPkg;
        vis.remove(blockedPkg);
        // 1) cover the blocked app at once (works even when Android refuses to switch screens)
        ui.post(() -> { if (shield != null) { goHome(); openBlocked(blockedPkg); } else showShield(blockedPkg); });
        hushMedia();
        // 2) send the blocked app to the background, then stop it so nothing keeps playing
        // (going Home and opening the focus screen happen in showShield, once the cover is on screen: newer
        //  Android only lets an app open screens from the background while one of its windows is visible)
        closeLater(blockedPkg);
    }

    // ---- Blocked app in a floating / split-screen window: it can be on screen while another app is "in front".
    //      Android 10+ reports each app's screens as resumed/paused/stopped, so we know it is still visible.
    private final java.util.HashMap<String, long[]> vis = new java.util.HashMap<>();
    private volatile String floatPkg = null;
    private int floatTries = 0; private long floatTry = 0, floatStart = 0;
    private String floatingBlocked(long now) {
        if (Build.VERSION.SDK_INT < 29) return null;
        for (java.util.Map.Entry<String, long[]> en : vis.entrySet()) {
            String p = en.getKey(); long[] v = en.getValue();
            if (p.equals(front) || p.equals(getPackageName())) continue;
            // only an app Android reports as running on screen (resumed) counts; a leftover "paused" record from an
            // app we already sent away must never keep the block going
            boolean visible = v[0] == 1;
            if (visible && Lock.isBlocked(this, p)) return p;
        }
        return null;
    }
    private long behindAt = 0, loggedTo = 0, popupSince = 0;
    private volatile String popupPkg = null, lastBlockedPkg = null;
    private boolean somethingElseShowing(String p) {
        for (java.util.Map.Entry<String, long[]> en : vis.entrySet()) {
            String k = en.getKey(); long[] v = en.getValue();
            if (k.equals(p) || k.equals(getPackageName()) || k.contains("systemui")) continue;
            if ((v[0] == 1 || v[0] == 2) && System.currentTimeMillis() - v[1] < 30 * 60_000L) return true;
        }
        return false;
    }
    /** Apps that only ever show a small box over another app (permission prompts, share sheets, account pickers).
     *  Only when one of these is "in front" can a paused blocked app still be on screen behind it. */
    private static boolean dialogHost(String p) {
        if (p == null || p.isEmpty()) return false;
        return p.contains("permissioncontroller") || p.contains("intentresolver") || p.equals("android") || p.equals("com.google.android.gms")
                || p.contains("packageinstaller") || p.equals("com.android.chooser") || p.equals("com.samsung.android.app.sharelive");
    }
    private String pausedBlocked(long now) {
        for (java.util.Map.Entry<String, long[]> en : vis.entrySet()) {
            String p = en.getKey(); long[] v = en.getValue();
            if (p.equals(getPackageName())) continue;
            // paused for over 1.5 s without being stopped: still showing (leaving an app pauses and stops it within a moment)
            if (v[0] == 2 && now - v[1] > 1500 && now - v[1] < 10 * 60_000L && Lock.isBlocked(this, p)) return p;
        }
        return null;
    }
    /** A blocked app in a floating / pop-up window. Its sound is kept paused, a small banner says it is blocked,
     *  and now and then it is brought to full screen so the normal block sends it away. Nothing here ever covers
     *  the whole screen, so the phone can never get stuck: you can always close the pop-up or open other apps. */
    private long floatHush = 0;
    private void coverFloating(String fp, long now) {
        if (floatTries == 0 && floatStart == 0) floatStart = now;
        if (shield != null) ui.post(this::hideShield);
        long[] v = vis.get(fp);
        // it is no longer on screen: forget it
        if (v != null && v[0] != 1) { vis.remove(fp); floatTries = 0; floatStart = 0; floatNotePkg = null; ui.post(this::hideFloatBanner); return; }
        // strict mode already has a "Blocked" cover laid over this window: no banner, no pulling it to full screen
        if (BlockService.covering(fp)) { floatTries = 0; floatStart = 0; ui.post(this::hideFloatBanner); return; }
        // Otherwise the pop-up (floating) window of a blocked app stays: it can still be moved, resized or closed,
        // and payment / UPI apps are never touched. What is blocked is its video: whenever it starts playing it is
        // paused again within a moment. (A pop-up made full screen is caught above and blocked like any app.)
        ui.post(this::hideFloatBanner);
        if (now - floatHush < 350) return;
        floatHush = now;
        int r = MediaWatch.pauseApp(this, fp);
        if (r == 1) { floatPaused++; if (floatPaused == 1 || floatPaused % 20 == 0) Lock.log(this, "paused video in pop-up: " + fp); }
        else if (r == -1) {
            // "Pause blocked videos" switch is off: Android can't say which app is playing, so press pause only while
            // something is playing, and not too often (this pauses the app that played last: the pop-up's video)
            try {
                android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
                if (am != null && am.isMusicActive() && now - floatKey > 1200) { floatKey = now; pauseMedia(this); }
            } catch (Exception ignored) {}
        }
        if (r == 1 || r == -1) ui.post(() -> showFloatNote(fp));
    }
    private long floatKey = 0; private int floatPaused = 0;
    /** Small note at the top of the screen (not touchable, covers nothing) the first time a pop-up's video is paused. */
    private android.view.View floatNote; private String floatNotePkg;
    private void showFloatNote(String pkg) {
        if (pkg.equals(floatNotePkg) || !Lock.hasOverlay(this)) return;
        floatNotePkg = pkg;
        android.view.WindowManager wm = (android.view.WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;
        String name = pkg;
        try { name = String.valueOf(getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg, 0))); } catch (Exception ignored) {}
        android.widget.TextView t = new android.widget.TextView(this);
        t.setText("\uD83D\uDD12  " + name + " is blocked during focus. Videos stay paused.");
        t.setTextColor(0xFFFFFFFF); t.setTextSize(14); t.setPadding(dp(18), dp(11), dp(18), dp(11));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(0xF00C1636); bg.setCornerRadius(dp(22)); t.setBackground(bg);
        android.view.WindowManager.LayoutParams lp = new android.view.WindowManager.LayoutParams(-2, -2,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                android.graphics.PixelFormat.TRANSLUCENT);
        lp.gravity = android.view.Gravity.TOP | android.view.Gravity.CENTER_HORIZONTAL; lp.y = dp(40);
        hideFloatNote();
        try { wm.addView(t, lp); floatNote = t; } catch (Exception ignored) { floatNote = null; }
        final android.view.View mine = t;
        ui.postDelayed(() -> { if (floatNote == mine) hideFloatNote(); }, 4000);
    }
    private void hideFloatNote() {
        if (floatNote == null) return;
        final android.view.View v = floatNote; floatNote = null;
        try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {}
    }
    private long peekUntil = 0, coverSince = 0;
    private android.view.View floatBanner;
    private String floatBannerPkg;
    /** A blocked app in a pop-up (floating) or split-screen window. Android does not tell an app where another app's
     *  pop-up is, so the whole screen gets a "blocked" cover (pop-ups float above everything else, only covers go
     *  higher). A button lifts the cover for 6 seconds, so the pop-up can be closed, moved or resized; if it is still
     *  open after that, the cover comes back. The phone's Home / Back / Recent apps keep working, payment apps clear it. */
    private void showFloatBanner(String pkg) {
        if (!Lock.hasOverlay(this)) return;
        if (floatBanner != null && pkg.equals(floatBannerPkg)) return;
        hideFloatBanner();
        android.view.WindowManager wm = (android.view.WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;
        String name = pkg;
        try { name = String.valueOf(getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg, 0))); } catch (Exception ignored) {}
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setPadding(dp(32), dp(32), dp(32), dp(32));
        box.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xF20C1636, 0xF2050A1A}));
        box.setClickable(true);
        android.widget.TextView lock = new android.widget.TextView(this);
        lock.setText("\uD83D\uDD12"); lock.setTextSize(44); lock.setGravity(android.view.Gravity.CENTER);
        box.addView(lock);
        android.widget.TextView t = new android.widget.TextView(this);
        t.setText(name + " is blocked during focus");
        t.setTextColor(0xFFFFFFFF); t.setTextSize(22); t.setGravity(android.view.Gravity.CENTER);
        t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); t.setPadding(0, dp(14), 0, 0);
        box.addView(t);
        android.widget.TextView s2 = new android.widget.TextView(this);
        s2.setText("It\u2019s open in a pop-up window. Close it to get your screen back.");
        s2.setTextColor(0xFFB8C4E6); s2.setTextSize(15); s2.setGravity(android.view.Gravity.CENTER); s2.setPadding(0, dp(8), 0, dp(26));
        box.addView(s2);
        android.widget.TextView b = new android.widget.TextView(this);
        b.setText("Close or move the pop-up");
        b.setTextColor(0xFF0C1636); b.setTextSize(16); b.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        b.setGravity(android.view.Gravity.CENTER); b.setPadding(dp(26), dp(14), dp(26), dp(14));
        android.graphics.drawable.GradientDrawable bb = new android.graphics.drawable.GradientDrawable(); bb.setColor(0xFFFFFFFF); bb.setCornerRadius(dp(26)); b.setBackground(bb);
        b.setOnClickListener(vv -> { peekUntil = System.currentTimeMillis() + 6000; Lock.log(this, "pop-up cover lifted for 6 s: " + pkg); hideFloatBanner(); hushMedia(); });
        box.addView(b);
        android.widget.TextView s3 = new android.widget.TextView(this);
        s3.setText("You get 6 seconds to close, move or resize it.");
        s3.setTextColor(0xFF8794BA); s3.setTextSize(13); s3.setGravity(android.view.Gravity.CENTER); s3.setPadding(0, dp(10), 0, 0);
        box.addView(s3);
        android.view.WindowManager.LayoutParams lp = new android.view.WindowManager.LayoutParams(-1, -1,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                android.graphics.PixelFormat.TRANSLUCENT);
        try { wm.addView(box, lp); floatBanner = box; floatBannerPkg = pkg; coverSince = System.currentTimeMillis(); Lock.log(this, "pop-up cover: " + pkg); } catch (Exception ignored) { floatBanner = null; }
    }
    private void hideFloatBanner() {
        if (floatBanner == null) return;
        final android.view.View v = floatBanner; floatBanner = null; floatBannerPkg = null;
        try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {}
    }

    /** Android releases the newest "app opened" event only when another event follows it; reporting our own
     *  tiny event (a shortcut use) each check makes the real one show up at once. */
    private long lastNudge = 0, lastTick = 0;
    private void nudge() {
        if (Build.VERSION.SDK_INT < 25) return;
        long n = System.currentTimeMillis(); if (n - lastNudge < 60) return; lastNudge = n;
        try {
            android.content.pm.ShortcutManager sm = getSystemService(android.content.pm.ShortcutManager.class);
            if (sm == null) return;
            if (!shortcutMade) {
                shortcutMade = true;
                Intent open = new Intent(this, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(android.net.Uri.parse(MainActivity.SITE + "/?go=focuslock"));
                sm.addDynamicShortcuts(java.util.Collections.singletonList(new android.content.pm.ShortcutInfo.Builder(this, "focus")
                        .setShortLabel("Focus Lock").setIntent(open).build()));
            }
            sm.reportShortcutUsed("focus");
        } catch (Exception ignored) {}
    }
    private boolean shortcutMade = false;

    private void goHome() {
        // NO_USER_ACTION: the blocked app is not told "the user pressed Home", so it does not pop into a floating
        // picture-in-picture video that keeps playing on top of everything
        try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)); } catch (Exception ignored) {}
        hushMedia();
    }
    /** Take the phone's sound focus so any video or music the blocked app was playing pauses at once. */
    private Object focusReq;
    private void hushMedia() {
        pauseMedia(this);
        if (h != null) { h.postDelayed(() -> pauseMedia(this), 700); h.postDelayed(() -> pauseMedia(this), 1800); }
        try {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                android.media.AudioFocusRequest r = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_MOVIE).build())
                        .setOnAudioFocusChangeListener(fc -> {}).build();
                am.requestAudioFocus(r); focusReq = r;
            } else am.requestAudioFocus(null, android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.AUDIOFOCUS_GAIN);
        } catch (Exception ignored) {}
    }
    /** Press "pause" on whatever video or music is playing (works for floating videos too). */
    static void pauseMedia(android.content.Context c) {
        try {
            android.media.AudioManager am = (android.media.AudioManager) c.getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            long t = android.os.SystemClock.uptimeMillis();
            am.dispatchMediaKeyEvent(new android.view.KeyEvent(t, t, android.view.KeyEvent.ACTION_DOWN, android.view.KeyEvent.KEYCODE_MEDIA_PAUSE, 0));
            am.dispatchMediaKeyEvent(new android.view.KeyEvent(t, t, android.view.KeyEvent.ACTION_UP, android.view.KeyEvent.KEYCODE_MEDIA_PAUSE, 0));
        } catch (Exception ignored) {}
    }
    private void releaseMedia() {
        try {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
            if (am != null && Build.VERSION.SDK_INT >= 26 && focusReq != null) am.abandonAudioFocusRequest((android.media.AudioFocusRequest) focusReq);
            focusReq = null;
        } catch (Exception ignored) {}
    }

    private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density); }

    /** Open StudyStarX on one of its pages (used by the tiles on the focus screen and the floating timer). */
    private void openApp(String page) {
        graceUntil = System.currentTimeMillis() + 1500;
        try {
            Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            if (page != null) i.setAction(Intent.ACTION_VIEW).setData(android.net.Uri.parse(MainActivity.SITE + "/?app=android&go=" + page));
            startActivity(i);
        } catch (Exception ignored) {}
    }
    private android.graphics.drawable.GradientDrawable round(int color, int radiusDp) {
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(radiusDp)); return g;
    }
    private android.widget.TextView text(String s, int color, float size, boolean bold) {
        android.widget.TextView t = new android.widget.TextView(this); t.setText(s); t.setTextColor(color); t.setTextSize(size);
        if (bold) t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); t.setGravity(android.view.Gravity.CENTER); return t;
    }
    private ShieldUi shieldUi;
    private void showShield(String pkg) { showShield(pkg, true); }
    private void showShield(String pkg, boolean jump) {
        if (shield != null || !Lock.hasOverlay(this)) return;
        hidePill();
        shieldUp = true;
        android.view.WindowManager wm = (android.view.WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) { shieldUp = false; return; }
        shieldUi = new ShieldUi(this, pkg, new ShieldUi.Actions() {
            @Override public void stay() {
                graceUntil = System.currentTimeMillis() + 1500;
                try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)); } catch (Exception ignored) {}
                hideShieldSmooth();
            }
            @Override public void open(String page) { openApp(page); hideShieldSmooth(); }
        });
        android.widget.LinearLayout root = shieldUi.root;
        shieldTimer = shieldUi.timer;
        android.view.WindowManager.LayoutParams lp = new android.view.WindowManager.LayoutParams(-1, -1,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | android.view.WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                android.graphics.PixelFormat.OPAQUE);
        lp.windowAnimations = 0;
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        if (Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0);
        try { wm.addView(root, lp); shield = root; tickShield(); } catch (Exception e) { shield = null; shieldUp = false; goHome(); openBlocked(pkg); return; }
        // now that the cover is visible: send the blocked app away and open the focus screen as a normal screen,
        // so swipe up / Home / Back close it like any app (the cover is removed as soon as that screen shows)
        if (jump) ui.postDelayed(() -> { goHome(); openBlocked(pkg); }, 60);
        try { for (int i = 0; i < root.getChildCount(); i++) { android.view.View c = root.getChildAt(i); c.setAlpha(0f); c.setTranslationY(dp(18)); c.animate().alpha(1f).translationY(0f).setStartDelay(40L * i).setDuration(320).setInterpolator(new android.view.animation.DecelerateInterpolator()).start(); } } catch (Exception ignored) {}
    }

    // ---- Floating focus timer: a small pill on the edge of the screen while a lock runs and you are
    // outside StudyStarX. Drag it up or down; it snaps to the nearest side. Tap it to go back to StudyStarX.
    private android.view.View pill;
    private android.widget.TextView pillTime;
    private android.view.WindowManager.LayoutParams pillLp;
    private boolean pillRight = false, pillSmall = false;
    private long pillOpenAt = 0;
    private android.view.View pillIc, pillLab;
    private void updatePill() {
        if (!Lock.active(this) || Lock.p(this).getBoolean("pillOff", false) || shieldUp || Lock.isPay(front) || island() || !Lock.hasOverlay(this) || front.isEmpty() || front.equals(getPackageName())) { hidePill(); return; }
        if (pill == null) showPill();
        if (!pillSmall && System.currentTimeMillis() - pillOpenAt > 4000) setPillSmall(true);
        if (pillTime != null && pillSmall) { long s = Math.max(0, (Lock.until(this) - System.currentTimeMillis()) / 1000); pillTime.setText(s >= 3600 ? (s / 3600) + "h" : ((s + 59) / 60) + "m"); return; }
        if (pillTime != null) { long s = Math.max(0, (Lock.until(this) - System.currentTimeMillis()) / 1000); pillTime.setText(s >= 3600 ? String.format(java.util.Locale.US, "%d:%02d:%02d", s / 3600, s % 3600 / 60, s % 60) : String.format(java.util.Locale.US, "%d:%02d", s / 60, s % 60)); }
    }
    private long islandAt = 0; private boolean islandOk = false;
    private boolean island() { long n = System.currentTimeMillis(); if (n - islandAt > 5000) { islandAt = n; islandOk = Lock.island(this); } return islandOk; }
    private void showPill() {
        android.view.WindowManager wm = (android.view.WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;
        android.widget.LinearLayout p = new android.widget.LinearLayout(this);
        p.setOrientation(android.widget.LinearLayout.HORIZONTAL); p.setGravity(android.view.Gravity.CENTER_VERTICAL);
        p.setPadding(dp(10), dp(8), dp(14), dp(8));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0xFF2459E0, 0xFF13308A});
        bg.setCornerRadii(pillCorners()); p.setBackground(bg); p.setElevation(dp(8));
        android.widget.TextView ic = text("\uD83D\uDD12", 0xFFFFFFFF, 15f, false);
        android.graphics.drawable.GradientDrawable ib = new android.graphics.drawable.GradientDrawable(); ib.setShape(android.graphics.drawable.GradientDrawable.OVAL); ib.setColor(0x33FFFFFF); ic.setBackground(ib);
        p.addView(ic, new android.widget.LinearLayout.LayoutParams(dp(34), dp(34)));
        android.widget.LinearLayout col = new android.widget.LinearLayout(this); col.setOrientation(android.widget.LinearLayout.VERTICAL); col.setPadding(dp(10), 0, 0, 0);
        pillTime = text("", 0xFFFFFFFF, 19f, true); pillTime.setGravity(android.view.Gravity.START); col.addView(pillTime);
        android.widget.TextView lab = text("Focus left", 0xD9FFFFFF, 11.5f, false); lab.setGravity(android.view.Gravity.START); col.addView(lab);
        p.addView(col);
        pillIc = ic; pillLab = lab; pillSmall = false; pillOpenAt = System.currentTimeMillis();
        pillLp = new android.view.WindowManager.LayoutParams(-2, -2,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                android.graphics.PixelFormat.TRANSLUCENT);
        pillLp.gravity = android.view.Gravity.TOP | (pillRight ? android.view.Gravity.END : android.view.Gravity.START);
        pillLp.x = 0; pillLp.y = pillClamp(Lock.p(this).getInt("pillY", (int) (getResources().getDisplayMetrics().heightPixels * 0.45f)));
        final float[] d0 = new float[3]; final boolean[] moved = {false};
        p.setOnTouchListener((v, e) -> {
            switch (e.getActionMasked()) {
                case android.view.MotionEvent.ACTION_DOWN: d0[0] = e.getRawX(); d0[1] = e.getRawY(); d0[2] = pillLp.y; moved[0] = false; v.animate().scaleX(.95f).scaleY(.95f).setDuration(90).start(); return true;
                case android.view.MotionEvent.ACTION_MOVE:
                    if (Math.abs(e.getRawY() - d0[1]) > dp(6) || Math.abs(e.getRawX() - d0[0]) > dp(6)) moved[0] = true;
                    pillLp.y = pillClamp((int) (d0[2] + e.getRawY() - d0[1]));
                    try { wm.updateViewLayout(v, pillLp); } catch (Exception ignored) {}
                    return true;
                case android.view.MotionEvent.ACTION_UP:
                case android.view.MotionEvent.ACTION_CANCEL:
                    v.animate().scaleX(1f).scaleY(1f).setDuration(120).start();
                    if (!moved[0]) { if (pillSmall) { setPillSmall(false); updatePill(); } else openApp("focuslock"); return true; }
                    boolean right = e.getRawX() > getResources().getDisplayMetrics().widthPixels / 2f;
                    Lock.p(this).edit().putInt("pillY", pillLp.y).apply();
                    if (right != pillRight) { pillRight = right; hidePill(); showPill(); }
                    return true;
            }
            return false;
        });
        try { wm.addView(p, pillLp); pill = p; p.setAlpha(0f); p.setTranslationX(pillRight ? dp(40) : -dp(40)); p.animate().alpha(1f).translationX(0f).setDuration(260).start(); } catch (Exception e) { pill = null; }
    }
    /** Keep the timer below the status bar (touches there open the notification shade, so it could not be
     *  grabbed again) and above the bottom gesture bar. */
    private int pillClamp(int y) {
        int sb = dp(28);
        try { int id = getResources().getIdentifier("status_bar_height", "dimen", "android"); if (id > 0) sb = getResources().getDimensionPixelSize(id); } catch (Exception ignored) {}
        int max = getResources().getDisplayMetrics().heightPixels - dp(150);
        return Math.max(sb + dp(16), Math.min(max, y));
    }
    /** Small: just "24m" in a slim tab on the edge, out of the way. Open: lock icon, time and "Focus left". */
    private void setPillSmall(boolean small) {
        if (pill == null || pillTime == null) return;
        pillSmall = small; if (!small) pillOpenAt = System.currentTimeMillis();
        try {
            android.transition.TransitionManager.beginDelayedTransition((android.view.ViewGroup) pill);
            if (pillIc != null) pillIc.setVisibility(small ? android.view.View.GONE : android.view.View.VISIBLE);
            if (pillLab != null) pillLab.setVisibility(small ? android.view.View.GONE : android.view.View.VISIBLE);
            pillTime.setTextSize(small ? 13f : 19f);
            ((android.view.View) pillTime.getParent()).setPadding(small ? 0 : dp(10), 0, 0, 0);
            pill.setPadding(small ? dp(8) : dp(10), small ? dp(6) : dp(8), small ? dp(9) : dp(14), small ? dp(6) : dp(8));
            pill.setAlpha(small ? 0.88f : 1f);
        } catch (Exception ignored) {}
    }
    private float[] pillCorners() { float r = dp(22); return pillRight ? new float[]{r, r, 0, 0, 0, 0, r, r} : new float[]{0, 0, r, r, r, r, 0, 0}; }
    private void hidePill() {
        if (pill == null) return;
        final android.view.View v = pill; pill = null; pillTime = null; pillIc = null; pillLab = null;
        try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {}
    }

    private void tickShield() {
        if (shield == null || shieldTimer == null) return;
        long s = Math.max(0, (Lock.until(this) - System.currentTimeMillis()) / 1000);
        if (s == 0 && Lock.ruleText(this) != null) { shieldTimer.setText(Lock.ruleText(this)); return; }
        if (shieldUi != null) shieldUi.tick(this);
    }

    private void hideShield() {
        shieldUp = false;
        if (shield == null) return;
        final android.view.View v = shield;
        shield = null; shieldTimer = null; shieldMsg = null;
        final Runnable gone = () -> { try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {} };
        // removed at once: a fade would let the blocked app show through the focus screen
        gone.run();
    }

    private void hideShieldSmooth() {
        shieldUp = false;
        if (shield == null) return;
        final android.view.View v = shield;
        shield = null; shieldTimer = null; shieldMsg = null;
        final boolean[] done = {false};
        final Runnable gone = () -> { if (done[0]) return; done[0] = true; try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {} };
        try {
            if (v instanceof android.view.ViewGroup) { android.view.ViewGroup g = (android.view.ViewGroup) v; for (int i = 0; i < g.getChildCount(); i++) g.getChildAt(i).animate().alpha(0f).translationY(-dp(12)).setDuration(200).start(); }
            // wait a moment so StudyStarX is already showing underneath, then fade the whole screen out
            v.animate().alpha(0f).scaleX(1.04f).scaleY(1.04f).setStartDelay(260).setDuration(280).setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator()).withEndAction(gone).start();
            ui.postDelayed(gone, 900);
        } catch (Exception e) { gone.run(); }
    }

    @Override public void onDestroy() { releaseMedia(); running = false; me = null; if (h != null) h.removeCallbacks(loop); if (th != null) th.quitSafely(); hideShield(); hidePill(); hideFloatBanner(); hideFloatNote(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
