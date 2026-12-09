package app.studyflow.android;

import android.accessibilityservice.AccessibilityService;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Strict mode helper. Only during a strict focus session: a blocked app in a floating (pop-up), split-screen or
 *  picture-in-picture window gets a "Blocked" cover laid exactly over it, and the cover follows the window when it
 *  is moved or resized. The window's edges and top bar stay free, so it can still be dragged, resized or closed.
 *
 *  Payment and bank apps (PhonePe, GPay, Paytm, banks) refuse to work while Accessibility is on for an app from
 *  outside the Play Store, so the moment one opens, this switches itself off (normal Focus Lock keeps running).
 *  It also switches itself off when the session ends. Android only lets the person switch it back on. */
public class BlockService extends AccessibilityService {
    static volatile BlockService me;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Map<Integer, View> covers = new HashMap<>();
    private final Map<Integer, Rect> coverAt = new HashMap<>();
    private WindowManager wm;
    private boolean off = false;

    /** true while a cover is on a blocked floating window (WatchService then leaves that window alone) */
    static boolean covering(String pkg) {
        BlockService s = me;
        return s != null && !s.off && pkg != null && pkg.equals(s.coveredPkg);
    }
    private volatile String coveredPkg = null;

    /** Is this app on screen only in a pop-up / split-screen / picture-in-picture window right now? (Strict mode only) */
    static boolean floating(String pkg) {
        BlockService s = me;
        if (s == null || s.off || pkg == null || Build.VERSION.SDK_INT < 24) return false;
        if (pkg.equals(s.coveredPkg)) return true;
        try {
            Rect full = s.screen();
            for (AccessibilityWindowInfo w : s.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r == null || r.getPackageName() == null || !pkg.equals(r.getPackageName().toString())) continue;
                Rect b = new Rect(); w.getBoundsInScreen(b);
                return isSmall(b, full) || (Build.VERSION.SDK_INT >= 26 && w.isInPictureInPictureMode());
            }
        } catch (Exception ignored) {}
        return false;
    }
    static boolean isSmall(Rect b, Rect full) { return !(b.width() >= full.width() * 0.97f && b.height() >= full.height() * 0.9f); }
    private Rect screen() {
        Rect full = new Rect();
        try { if (Build.VERSION.SDK_INT >= 30 && wm != null) { full.set(wm.getCurrentWindowMetrics().getBounds()); return full; } } catch (Exception ignored) {}
        DisplayMetrics dm = getResources().getDisplayMetrics();
        full.set(0, 0, dm.widthPixels, dm.heightPixels);
        return full;
    }

    @Override protected void onServiceConnected() {
        super.onServiceConnected();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        connAt = System.currentTimeMillis();
        me = this;
        Lock.log(this, "strict: Accessibility on");
        ui.postDelayed(this::tick, 1000);
    }

    /** every few seconds: session over, or not strict any more -> switch off; else refresh the covers */
    private void tick() {
        if (off) return;
        // not in a strict session: switch off (a 2-minute grace lets it be switched on just before a session starts)
        if (!Lock.strict(this)) { if (Lock.active(this) || System.currentTimeMillis() - connAt > 120_000) { turnOff(); return; } }
        else scan();
        ui.postDelayed(this::tick, 3000);
    }
    private long connAt = 0;

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (off || e == null) return;
        CharSequence p = e.getPackageName();
        // a payment / bank app: get out of its way at once
        if (p != null && Lock.isPay(p.toString())) { turnOff(); return; }
        if (!Lock.strict(this)) return;
        int t = e.getEventType();
        if (t == AccessibilityEvent.TYPE_WINDOWS_CHANGED || t == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) scan();
    }

    private void turnOff() {
        if (off) return;
        off = true;
        removeAll();
        me = null;
        Lock.log(this, "strict: switching Accessibility off");
        try { disableSelf(); } catch (Exception ignored) {}
    }

    /** Look at every window on screen and keep one cover on each blocked app window that is not full screen. */
    private void scan() {
        if (Build.VERSION.SDK_INT < 24 || wm == null) return;
        Set<Integer> keep = new HashSet<>();
        String cov = null;
        try {
            List<AccessibilityWindowInfo> ws = getWindows();
            Rect full = screen();
            for (AccessibilityWindowInfo w : ws) {
                AccessibilityNodeInfo r = w.getRoot();
                String pkg = r != null && r.getPackageName() != null ? r.getPackageName().toString() : "";
                if (Lock.isPay(pkg)) { turnOff(); return; }
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                if (pkg.isEmpty() || pkg.equals(getPackageName()) || !Lock.isBlocked(this, pkg)) continue;
                Rect b = new Rect(); w.getBoundsInScreen(b);
                if (b.width() < dp(60) || b.height() < dp(60)) continue;
                boolean pip = Build.VERSION.SDK_INT >= 26 && w.isInPictureInPictureMode();
                boolean fullScreen = !isSmall(b, full);
                if (fullScreen && !pip) continue;   // a full-screen blocked app is handled by the normal Focus Lock
                keep.add(w.getId());
                cov = pkg;
                place(w.getId(), b, pkg, pip);
            }
        } catch (Exception ignored) {}
        if (cov != null ? !cov.equals(coveredPkg) : coveredPkg != null) Lock.log(this, "strict: cover " + cov);
        coveredPkg = cov;
        for (Integer id : new HashSet<>(covers.keySet())) if (!keep.contains(id)) remove(id);
    }

    private void place(int id, Rect b, String pkg, boolean pip) {
        // leave the edges and the top bar free, so the window can still be moved, resized or closed
        int side = pip ? 0 : dp(10), top = pip ? 0 : dp(34), bottom = pip ? 0 : dp(10);
        Rect r = new Rect(b.left + side, b.top + top, b.right - side, b.bottom - bottom);
        if (r.width() < dp(40) || r.height() < dp(40)) r.set(b);
        View v = covers.get(id);
        Rect old = coverAt.get(id);
        if (v != null && r.equals(old)) return;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(r.width(), r.height(),
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = r.left; lp.y = r.top;
        try {
            if (v == null) { v = makeCover(pkg, r); wm.addView(v, lp); covers.put(id, v); }
            else wm.updateViewLayout(v, lp);
            coverAt.put(id, r);
        } catch (Exception e) { covers.remove(id); coverAt.remove(id); }
    }

    private View makeCover(String pkg, Rect r) {
        String name = pkg;
        try { name = String.valueOf(getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg, 0))); } catch (Exception ignored) {}
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(12), dp(12), dp(12), dp(12));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF14204A, 0xFF0C1124});
        bg.setCornerRadius(dp(14));
        box.setBackground(bg);
        box.setClickable(true);   // taps land here, not on the blocked app underneath
        box.setOnTouchListener((vv, ev) -> true);
        boolean small = r.height() < dp(160);
        TextView lock = new TextView(this);
        lock.setText("🔒"); lock.setTextSize(small ? 22 : 34); lock.setGravity(Gravity.CENTER);
        box.addView(lock);
        TextView t = new TextView(this);
        t.setText(name + " is blocked");
        t.setTextColor(0xFFFFFFFF); t.setTextSize(small ? 13 : 17); t.setGravity(Gravity.CENTER);
        t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(6), 0, 0);
        box.addView(t);
        if (!small) {
            TextView s = new TextView(this);
            s.setText("Strict focus session — back to studying!");
            s.setTextColor(0xFFB8C4E6); s.setTextSize(13); s.setGravity(Gravity.CENTER);
            s.setPadding(0, dp(4), 0, 0);
            box.addView(s);
        }
        return box;
    }

    private void remove(int id) {
        View v = covers.remove(id); coverAt.remove(id);
        if (v != null) try { wm.removeView(v); } catch (Exception ignored) {}
    }
    private void removeAll() { for (Integer id : new HashSet<>(covers.keySet())) remove(id); coveredPkg = null; }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override public void onInterrupt() {}
    @Override public void onDestroy() { removeAll(); if (me == this) me = null; super.onDestroy(); }
    @Override public boolean onUnbind(android.content.Intent i) { removeAll(); if (me == this) me = null; return super.onUnbind(i); }
}
