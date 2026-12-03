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
    private String front = "app.studyflow.android";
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
        w.goHome();
        w.closeLater(pkg);
        return true;
    }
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
            if (!Lock.active(WatchService.this)) { ui.post(() -> { hideShield(); hidePill(); }); stopSelf(); return; }
            lastPoll = System.currentTimeMillis();
            try { check(); } catch (Exception ignored) {}
            if (lastPoll - lastTick > 900) { lastTick = lastPoll; ui.post(() -> { try { tickShield(); updatePill(); } catch (Exception ignored) {} }); }
            h.postDelayed(this, screenOn() ? 60 : 3000);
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
            if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND && e.getTimeStamp() >= newest) {
                events++;
                front = e.getPackageName() == null ? "" : e.getPackageName();
                newest = e.getTimeStamp(); frontAt = newest;
            }
        }
        if (newest > since) android.util.Log.i("SXWatch", "front=" + front + " t=" + newest + " lag=" + (now - newest));
        since = Math.max(since, newest);
        boolean bad = !front.isEmpty() && !front.equals(getPackageName()) && Lock.isBlocked(this, front);
        // once the blocked app is gone, the focus screen clears itself after a few seconds
        if (!bad) { if (shieldUp && (Lock.pausedUntil(this) > 0 || (!front.isEmpty() && (frontAt > lastShow + 1200 || now - lastShow > 6000)))) ui.post(() -> hideShield()); return; }
        if (now < graceUntil) return;
        if (now - lastShow < 1200) return;
        lastShow = now; if (!shieldUp) blocks++;
        android.util.Log.i("SXWatch", "BLOCK " + front);
        String blockedPkg = front;
        // 1) cover the blocked app at once (works even when Android refuses to switch screens)
        ui.post(() -> showShield(blockedPkg));
        hushMedia();
        // 2) send the blocked app to the background, then stop it so nothing keeps playing
        goHome();
        closeLater(blockedPkg);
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
                Intent open = new Intent(this, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(android.net.Uri.parse("https://study-flow-app-ecru.vercel.app/?go=focuslock"));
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

    /** Open StudyStarx on one of its pages (used by the tiles on the focus screen and the floating timer). */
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
    /** A "study instead" tile: coloured card with a small label and a title. */
    private android.view.View tile(String small, String title, int c1, int c2, String page) {
        android.widget.LinearLayout t = new android.widget.LinearLayout(this);
        t.setOrientation(android.widget.LinearLayout.VERTICAL); t.setGravity(android.view.Gravity.BOTTOM);
        t.setPadding(dp(12), dp(12), dp(12), dp(12));
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TL_BR, new int[]{c1, c2}); g.setCornerRadius(dp(16));
        t.setBackground(g);
        android.widget.TextView a = text(small, 0xD9FFFFFF, 11.5f, false); a.setGravity(android.view.Gravity.START);
        android.widget.TextView b = text(title, 0xFFFFFFFF, 14f, true); b.setGravity(android.view.Gravity.START);
        t.addView(a); t.addView(b);
        t.setOnClickListener(v -> { openApp(page); hideShieldSmooth(); });
        android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(0, dp(96), 1f); lp.setMargins(dp(4), 0, dp(4), 0); t.setLayoutParams(lp);
        return t;
    }

    private void showShield(String pkg) {
        if (shield != null || !Lock.hasOverlay(this)) return;
        hidePill();
        shieldUp = true;
        android.view.WindowManager wm = (android.view.WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) { shieldUp = false; return; }
        String app = "This app";
        android.graphics.drawable.Drawable appIcon = null;
        try { android.content.pm.PackageManager pm = getPackageManager(); app = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString(); appIcon = pm.getApplicationIcon(pkg); } catch (Exception ignored) {}
        // dark night-blue focus screen (same look as Focus Lock in the app): brand, the blocked app, time left,
        // three ways to study instead, and one clear "Stay in focus" button
        android.widget.LinearLayout root = new android.widget.LinearLayout(this);
        root.setOrientation(android.widget.LinearLayout.VERTICAL);
        root.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        root.setPadding(dp(20), dp(56), dp(20), dp(36));
        root.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF1A3A9E, 0xFF0B1A55, 0xFF070B26}));
        root.setClickable(true);
        root.addView(text("\u2605 StudyStarx", 0xFFC9D6FF, 14f, true));
        // the blocked app's own icon in a white circle with a lock badge
        android.widget.FrameLayout badgeWrap = new android.widget.FrameLayout(this);
        android.widget.FrameLayout circle = new android.widget.FrameLayout(this);
        android.graphics.drawable.GradientDrawable cb = new android.graphics.drawable.GradientDrawable(); cb.setShape(android.graphics.drawable.GradientDrawable.OVAL); cb.setColor(0xFFFFFFFF); circle.setBackground(cb);
        if (appIcon != null) { android.widget.ImageView iv = new android.widget.ImageView(this); iv.setImageDrawable(appIcon); android.widget.FrameLayout.LayoutParams ip = new android.widget.FrameLayout.LayoutParams(dp(46), dp(46), android.view.Gravity.CENTER); circle.addView(iv, ip); }
        else { android.widget.TextView q = text("\uD83D\uDCF1", 0xFF000000, 30f, false); circle.addView(q, new android.widget.FrameLayout.LayoutParams(-1, -1)); }
        badgeWrap.addView(circle, new android.widget.FrameLayout.LayoutParams(dp(76), dp(76)));
        android.widget.TextView lock = text("\uD83D\uDD12", 0xFFFFFFFF, 13f, false);
        android.graphics.drawable.GradientDrawable lb = new android.graphics.drawable.GradientDrawable(); lb.setShape(android.graphics.drawable.GradientDrawable.OVAL); lb.setColor(0xFFFF9F43); lb.setStroke(dp(3), 0xFF0B1A55); lock.setBackground(lb);
        android.widget.FrameLayout.LayoutParams blp = new android.widget.FrameLayout.LayoutParams(dp(30), dp(30), android.view.Gravity.END | android.view.Gravity.BOTTOM); badgeWrap.addView(lock, blp);
        android.widget.LinearLayout.LayoutParams bwp = new android.widget.LinearLayout.LayoutParams(dp(82), dp(82)); bwp.topMargin = dp(44); bwp.bottomMargin = dp(18);
        root.addView(badgeWrap, bwp);
        shieldMsg = text(app + " is blocked\nduring focus", 0xFFFFFFFF, 26f, true); root.addView(shieldMsg);
        shieldTimer = text("", 0xFFC9D6FF, 16f, false); shieldTimer.setPadding(0, dp(10), 0, dp(22)); root.addView(shieldTimer);
        // "Want to study instead?" card with three tiles that open StudyStarx
        android.widget.LinearLayout card = new android.widget.LinearLayout(this);
        card.setOrientation(android.widget.LinearLayout.VERTICAL); card.setPadding(dp(10), dp(14), dp(10), dp(14)); card.setBackground(round(0x66050C2D, 22));
        android.widget.LinearLayout row = new android.widget.LinearLayout(this); row.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        row.addView(tile("I\u2019m lost", "Learn a topic from zero", 0xFFFF9A4D, 0xFFE8452F, "lost"));
        row.addView(tile("Quick quiz", "5 questions", 0xFF4F8DFF, 0xFF2459E0, "quiz"));
        row.addView(tile("Flashcards", "Review in 2 min", 0xFF2FD0C0, 0xFF119A8F, "flashcards"));
        card.addView(row);
        android.widget.TextView want = text("Want to study instead? Tap one.", 0xFFDBE6FF, 14f, true); want.setPadding(0, dp(12), 0, 0); card.addView(want);
        root.addView(card, new android.widget.LinearLayout.LayoutParams(-1, -2));
        android.view.View gap = new android.view.View(this); root.addView(gap, new android.widget.LinearLayout.LayoutParams(1, 0, 1f));
        android.widget.Button stay = new android.widget.Button(this); stay.setText("Stay in focus"); stay.setAllCaps(false); stay.setTextColor(0xFF0B1440); stay.setTextSize(17); stay.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        stay.setBackground(round(0xFFFFFFFF, 26)); stay.setPadding(dp(26), dp(16), dp(26), dp(16));
        stay.setOnClickListener(v -> {
            graceUntil = System.currentTimeMillis() + 1500;
            try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)); } catch (Exception ignored) {}
            hideShieldSmooth();
        });
        root.addView(stay, new android.widget.LinearLayout.LayoutParams(-1, -2));
        android.widget.TextView open = text("Open StudyStarx", 0xFFC9D6FF, 15f, true); open.setPadding(0, dp(16), 0, dp(4));
        open.setOnClickListener(v -> { openApp("focuslock"); hideShieldSmooth(); });
        root.addView(open, new android.widget.LinearLayout.LayoutParams(-1, -2));
        android.view.WindowManager.LayoutParams lp = new android.view.WindowManager.LayoutParams(-1, -1,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | android.view.WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                android.graphics.PixelFormat.OPAQUE);
        lp.windowAnimations = 0; // appears at once, so the blocked app is hidden immediately
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        if (Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0);
        try { wm.addView(root, lp); shield = root; tickShield(); } catch (Exception e) { shield = null; shieldUp = false; return; }
        try { for (int i = 0; i < root.getChildCount(); i++) { android.view.View c = root.getChildAt(i); c.setAlpha(0f); c.setTranslationY(dp(18)); c.animate().alpha(1f).translationY(0f).setStartDelay(40L * i).setDuration(320).setInterpolator(new android.view.animation.DecelerateInterpolator()).start(); } } catch (Exception ignored) {}
    }

    // ---- Floating focus timer (like Regain): a small pill on the edge of the screen while a lock runs and you are
    // outside StudyStarx. Drag it up or down; it snaps to the nearest side. Tap it to go back to StudyStarx.
    private android.view.View pill;
    private android.widget.TextView pillTime;
    private android.view.WindowManager.LayoutParams pillLp;
    private boolean pillRight = false;
    private void updatePill() {
        if (!Lock.active(this) || shieldUp || !Lock.hasOverlay(this) || front.isEmpty() || front.equals(getPackageName())) { hidePill(); return; }
        if (pill == null) showPill();
        if (pillTime != null) { long s = Math.max(0, (Lock.until(this) - System.currentTimeMillis()) / 1000); pillTime.setText(s >= 3600 ? String.format(java.util.Locale.US, "%d:%02d:%02d", s / 3600, s % 3600 / 60, s % 60) : String.format(java.util.Locale.US, "%d:%02d", s / 60, s % 60)); }
    }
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
        pillLp = new android.view.WindowManager.LayoutParams(-2, -2,
                Build.VERSION.SDK_INT >= 26 ? android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : android.view.WindowManager.LayoutParams.TYPE_PHONE,
                android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                android.graphics.PixelFormat.TRANSLUCENT);
        pillLp.gravity = android.view.Gravity.TOP | (pillRight ? android.view.Gravity.END : android.view.Gravity.START);
        pillLp.x = 0; pillLp.y = Lock.p(this).getInt("pillY", (int) (getResources().getDisplayMetrics().heightPixels * 0.45f));
        final float[] d0 = new float[3]; final boolean[] moved = {false};
        p.setOnTouchListener((v, e) -> {
            switch (e.getActionMasked()) {
                case android.view.MotionEvent.ACTION_DOWN: d0[0] = e.getRawX(); d0[1] = e.getRawY(); d0[2] = pillLp.y; moved[0] = false; v.animate().scaleX(.95f).scaleY(.95f).setDuration(90).start(); return true;
                case android.view.MotionEvent.ACTION_MOVE:
                    if (Math.abs(e.getRawY() - d0[1]) > dp(6) || Math.abs(e.getRawX() - d0[0]) > dp(6)) moved[0] = true;
                    pillLp.y = (int) (d0[2] + e.getRawY() - d0[1]);
                    try { wm.updateViewLayout(v, pillLp); } catch (Exception ignored) {}
                    return true;
                case android.view.MotionEvent.ACTION_UP:
                case android.view.MotionEvent.ACTION_CANCEL:
                    v.animate().scaleX(1f).scaleY(1f).setDuration(120).start();
                    if (!moved[0]) { openApp("focuslock"); return true; }
                    boolean right = e.getRawX() > getResources().getDisplayMetrics().widthPixels / 2f;
                    Lock.p(this).edit().putInt("pillY", pillLp.y).apply();
                    if (right != pillRight) { pillRight = right; hidePill(); showPill(); }
                    return true;
            }
            return false;
        });
        try { wm.addView(p, pillLp); pill = p; p.setAlpha(0f); p.setTranslationX(pillRight ? dp(40) : -dp(40)); p.animate().alpha(1f).translationX(0f).setDuration(260).start(); } catch (Exception e) { pill = null; }
    }
    private float[] pillCorners() { float r = dp(22); return pillRight ? new float[]{r, r, 0, 0, 0, 0, r, r} : new float[]{0, 0, r, r, r, r, 0, 0}; }
    private void hidePill() {
        if (pill == null) return;
        final android.view.View v = pill; pill = null; pillTime = null;
        try { ((android.view.WindowManager) getSystemService(WINDOW_SERVICE)).removeView(v); } catch (Exception ignored) {}
    }

    private void tickShield() {
        if (shield == null || shieldTimer == null) return;
        long s = Math.max(0, (Lock.until(this) - System.currentTimeMillis()) / 1000);
        shieldTimer.setText(String.format(java.util.Locale.US, "%d:%02d left \u00B7 Stay with it", s / 60, s % 60));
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
            // wait a moment so StudyStarx is already showing underneath, then fade the whole screen out
            v.animate().alpha(0f).scaleX(1.04f).scaleY(1.04f).setStartDelay(260).setDuration(280).setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator()).withEndAction(gone).start();
            ui.postDelayed(gone, 900);
        } catch (Exception e) { gone.run(); }
    }

    @Override public void onDestroy() { releaseMedia(); running = false; me = null; if (h != null) h.removeCallbacks(loop); if (th != null) th.quitSafely(); hideShield(); hidePill(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
