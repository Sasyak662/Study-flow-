package app.studyflow.android;

import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Small floating "how to" video (picture-in-picture, like Regain) shown while the student is in Android Settings
 * turning on a Focus Lock permission. It shows the Settings list with a finger tapping the StudyStarx switch.
 * When the permission is on, it says "Done" and brings StudyStarx back by itself.
 */
public class GuideActivity extends Activity {
    static final String EXTRA_WHICH = "which", EXTRA_TARGET = "target";
    private final Handler h = new Handler(Looper.getMainLooper());
    private String which = "usage";
    private Intent target;
    private boolean launched = false, finished = false;
    private View dot, knob, track;
    private TextView stepLbl;
    private int step = 0, meIndex = 0, total = 0;
    private String mode = "list", prevName = null;
    private android.widget.ScrollView scroller;
    private View meRow, accFirst;
    private View makeSwitch() {
        FrameLayout sw = new FrameLayout(this);
        track = new View(this); track.setBackground(round(0xFFC9CDD8, 99));
        sw.addView(track, new FrameLayout.LayoutParams(dp(34), dp(20), Gravity.CENTER_VERTICAL));
        knob = new View(this); GradientDrawable k = new GradientDrawable(); k.setShape(GradientDrawable.OVAL); k.setColor(0xFFFFFFFF); knob.setBackground(k);
        FrameLayout.LayoutParams kp = new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER_VERTICAL); kp.leftMargin = dp(2);
        sw.addView(knob, kp);
        return sw;
    }
    /** Centre of a view inside the guide's frame. */
    private float[] at(View v) {
        int[] a = new int[2], f = new int[2]; v.getLocationInWindow(a); ((View) dot.getParent()).getLocationInWindow(f);
        return new float[]{a[0] - f[0] + v.getWidth() / 2f - dp(13), a[1] - f[1] + v.getHeight() / 2f - dp(13)};
    }

    private int dp(float v) { return (int) (v * getResources().getDisplayMetrics().density); }
    private GradientDrawable round(int color, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    private TextView tv(String s, int color, float size, boolean bold) { TextView t = new TextView(this); t.setText(s); t.setTextColor(color); t.setTextSize(size); if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }

    private String title() {
        switch (which) {
            case "overlay": return "Display over other apps";
            case "acc": return "Accessibility";
            default: return "Usage access";
        }
    }
    private boolean granted() {
        switch (which) {
            case "overlay": return Lock.hasOverlay(this);
            case "acc": return Lock.serviceEnabled(this);
            default: return Lock.hasUsage(this);
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        which = String.valueOf(getIntent().getStringExtra(EXTRA_WHICH));
        target = getIntent().getParcelableExtra(EXTRA_TARGET);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF0C1124);
        frame.setPadding(dp(8), dp(8), dp(8), dp(8));
        LinearLayout screen = new LinearLayout(this);
        screen.setOrientation(LinearLayout.VERTICAL);
        screen.setBackground(round(0xFFF1F2F6, 14));
        screen.setPadding(dp(12), dp(12), dp(12), dp(12));
        screen.addView(tv(title(), 0xFF1A1C22, 15, true));
        // What the guide shows = what the phone really shows next:
        //  - "page": Android opens StudyStarx's own page straight away (Usage access on Android 10+): just the switch
        //  - "list": Android opens a list of apps (Display over other apps, older Usage access): the phone's REAL list,
        //            in the same order, scrolled down to StudyStarx so the student knows exactly where it is
        //  - "acc":  Accessibility: "Installed apps", then StudyStarx Focus Lock, then the switch
        mode = "acc".equals(which) ? "acc" : ("usage".equals(which) && Build.VERSION.SDK_INT >= 29) ? "page" : "list";
        if ("list".equals(mode)) {
            String perm = "overlay".equals(which) ? "android.permission.SYSTEM_ALERT_WINDOW" : "android.permission.PACKAGE_USAGE_STATS";
            java.util.TreeMap<String, String> apps = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
            android.content.pm.PackageManager pm = getPackageManager();
            try {
                for (android.content.pm.PackageInfo pi : pm.getPackagesHoldingPermissions(new String[]{perm}, 0)) {
                    if (pi.applicationInfo == null) continue;
                    boolean sys = (pi.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
                    if (sys && pm.getLaunchIntentForPackage(pi.packageName) == null && !pi.packageName.equals(getPackageName())) continue;
                    apps.put(String.valueOf(pm.getApplicationLabel(pi.applicationInfo)) + "\u0000" + pi.packageName, pi.packageName);
                }
            } catch (Exception ignored) {}
            if (!apps.containsValue(getPackageName())) apps.put("StudyStarx\u0000" + getPackageName(), getPackageName());
            scroller = new android.widget.ScrollView(this); scroller.setVerticalScrollBarEnabled(false);
            LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL);
            int idx = 0; String before = null;
            for (java.util.Map.Entry<String, String> en : apps.entrySet()) {
                String pkg = en.getValue(), label = en.getKey().split("\u0000")[0];
                boolean me = pkg.equals(getPackageName());
                LinearLayout r = new LinearLayout(this); r.setGravity(Gravity.CENTER_VERTICAL);
                r.setBackground(round(me ? 0xFFE6EEFF : 0xFFFFFFFF, 10)); r.setPadding(dp(10), dp(8), dp(10), dp(8));
                android.widget.ImageView ic = new android.widget.ImageView(this);
                try { ic.setImageDrawable(pm.getApplicationIcon(pkg)); } catch (Exception e) { ic.setBackground(round(0xFFD9DCE4, 6)); }
                r.addView(ic, new LinearLayout.LayoutParams(dp(20), dp(20)));
                TextView n = tv(label, 0xFF1A1C22, 12.5f, me); n.setPadding(dp(10), 0, 0, 0); n.setSingleLine(true);
                r.addView(n, new LinearLayout.LayoutParams(0, -2, 1f));
                if (me) { r.addView(makeSwitch(), new LinearLayout.LayoutParams(dp(34), dp(20))); meRow = r; meIndex = idx; prevName = before; }
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(6);
                col.addView(r, lp);
                before = label; idx++;
            }
            total = idx;
            scroller.addView(col);
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-1, 0, 1f); sp.topMargin = dp(4); sp.bottomMargin = dp(54);
            screen.addView(scroller, sp);
        } else if ("page".equals(mode)) {
            LinearLayout r = new LinearLayout(this); r.setGravity(Gravity.CENTER_VERTICAL);
            r.setBackground(round(0xFFFFFFFF, 10)); r.setPadding(dp(10), dp(10), dp(10), dp(10));
            TextView n = tv("Permit access to app usage data", 0xFF1A1C22, 12.5f, false);
            r.addView(n, new LinearLayout.LayoutParams(0, -2, 1f));
            r.addView(makeSwitch(), new LinearLayout.LayoutParams(dp(34), dp(20)));
            meRow = r;
            TextView app = tv("StudyStarx", 0xFF1A1C22, 14, true); app.setGravity(Gravity.CENTER); app.setPadding(0, dp(14), 0, dp(10));
            screen.addView(app);
            screen.addView(r, new LinearLayout.LayoutParams(-1, -2));
        } else {
            String[] names = {"Installed apps", "StudyStarx Focus Lock"};
            for (int i = 0; i < 2; i++) {
                LinearLayout r = new LinearLayout(this); r.setGravity(Gravity.CENTER_VERTICAL);
                r.setBackground(round(0xFFFFFFFF, 10)); r.setPadding(dp(10), dp(10), dp(10), dp(10));
                TextView n = tv(names[i], 0xFF1A1C22, 13, i == 1); r.addView(n, new LinearLayout.LayoutParams(0, -2, 1f));
                if (i == 1) { r.addView(makeSwitch(), new LinearLayout.LayoutParams(dp(34), dp(20))); meRow = r; } else { r.addView(tv("\u203A", 0xFF8A8F9E, 16, false)); accFirst = r; }
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(8);
                screen.addView(r, lp);
            }
        }
        frame.addView(screen, new FrameLayout.LayoutParams(-1, -1));
        dot = new View(this);
        GradientDrawable d = new GradientDrawable(); d.setShape(GradientDrawable.OVAL); d.setColor(0x402459E0); d.setStroke(dp(2), 0xFF2459E0); dot.setBackground(d);
        frame.addView(dot, new FrameLayout.LayoutParams(dp(26), dp(26)));
        stepLbl = tv("", 0xFFFFFFFF, 14, true);
        stepLbl.setGravity(Gravity.CENTER); stepLbl.setLineSpacing(0, 1.05f);
        stepLbl.setBackground(round(0xFF2459E0, 12)); stepLbl.setPadding(dp(10), dp(8), dp(10), dp(8));
        frame.addView(stepLbl, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        ((FrameLayout.LayoutParams) stepLbl.getLayoutParams()).setMargins(dp(6), 0, dp(6), dp(6));
        setContentView(frame);
        h.post(anim);
        h.postDelayed(check, 800);
    }

    /** The tap animation: 1) find StudyStarx 2) tap it 3) the switch turns on. Repeats until the permission is on. */
    private final Runnable anim = new Runnable() {
        @Override public void run() {
            if (finished || knob == null || meRow == null) return;
            View root = (View) dot.getParent();
            if (root.getWidth() == 0) { h.postDelayed(this, 100); return; }
            String sw = "overlay".equals(which) ? "Allow display over other apps" : "Permit usage access";
            dot.animate().cancel(); dot.setScaleX(1f); dot.setScaleY(1f);
            if ("page".equals(mode)) {
                step = step % 2 + 1;
                stepLbl.setText(step == 1 ? "Your StudyStarx page is open" : "Turn on \u201CPermit access to app usage data\u201D");
                if (step == 1) { setSwitch(false); float[] p = at(meRow); dot.setX(p[0] - dp(60)); dot.setY(p[1] + dp(40)); }
                else { float[] p = at(track); dot.animate().x(p[0]).y(p[1]).setDuration(700).withEndAction(() -> { tapPulse(); setSwitch(true); }).start(); }
                h.postDelayed(this, step == 2 ? 2600 : 1400);
                return;
            }
            if ("acc".equals(mode)) {
                step = step % 3 + 1;
                stepLbl.setText(step == 1 ? "Step 1 of 3\nTap \u201CInstalled apps\u201D (or \u201CDownloaded apps\u201D)" : step == 2 ? "Step 2 of 3\nTap \u201CStudyStarx Focus Lock\u201D" : "Step 3 of 3\nTurn it on, then tap Allow");
                if (step == 1) { setSwitch(false); float[] p = at(accFirst); dot.setX(p[0]); dot.setY(p[1] + dp(30)); dot.animate().y(p[1]).setDuration(600).withEndAction(GuideActivity.this::tapPulse).start(); }
                else if (step == 2) { float[] p = at(meRow); dot.animate().x(p[0]).y(p[1]).setDuration(700).withEndAction(GuideActivity.this::tapPulse).start(); }
                else { setSwitch(true); }
                h.postDelayed(this, step == 3 ? 2400 : 1900);
                return;
            }
            // list: scroll down to StudyStarx, tap it, turn the switch on
            step = step % 3 + 1;
            String where = prevName != null ? "It comes after \u201C" + prevName + "\u201D" : "It\u2019s near the top";
            stepLbl.setText(step == 1 ? "Step 1 of 3 \u00B7 Scroll down to StudyStarx\n" + where
                    : step == 2 ? "Step 2 of 3 \u00B7 Tap StudyStarx" : "Step 3 of 3 \u00B7 Turn on \u201C" + sw + "\u201D");
            if (step == 1) {
                setSwitch(false);
                scroller.scrollTo(0, 0);
                float[] p0 = at(scroller); dot.setX(p0[0]); dot.setY(p0[1] + scroller.getHeight() / 3f);
                // a finger swiping up while the list scrolls down to StudyStarx
                int y = Math.max(0, meRow.getTop() - scroller.getHeight() / 2 + meRow.getHeight() / 2);
                android.animation.ObjectAnimator.ofInt(scroller, "scrollY", 0, y).setDuration(Math.min(2600, 600 + y * 3L)).start();
                dot.animate().y(p0[1] - scroller.getHeight() / 4f).setDuration(Math.min(2600, 600 + y * 3L)).start();
                h.postDelayed(this, Math.min(3400, 1400 + y * 3L));
            } else if (step == 2) {
                float[] p = at(meRow); dot.animate().x(p[0] - dp(40)).y(p[1]).setDuration(600).withEndAction(GuideActivity.this::tapPulse).start();
                h.postDelayed(this, 1700);
            } else {
                float[] p = at(track); dot.animate().x(p[0]).y(p[1]).setDuration(500).withEndAction(() -> { tapPulse(); setSwitch(true); }).start();
                h.postDelayed(this, 2600);
            }
        }
    };
    private void tapPulse() { dot.animate().scaleX(.7f).scaleY(.7f).setDuration(140).withEndAction(() -> dot.animate().scaleX(1f).scaleY(1f).setDuration(160).start()).start(); }
    private void setSwitch(boolean on) {
        track.setBackground(round(on ? 0xFF2459E0 : 0xFFC9CDD8, 99));
        knob.animate().translationX(on ? dp(14) : 0).setDuration(220).start();
    }

    /** When the permission is on: say "Done" and bring StudyStarx back. */
    private final Runnable check = new Runnable() {
        @Override public void run() {
            if (finished) return;
            if (granted()) {
                finished = true;
                stepLbl.setText("Done ✓"); stepLbl.setBackground(round(0xFF1F9D63, 99)); setSwitch(true);
                h.postDelayed(() -> {
                    try { startActivity(new Intent(GuideActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP)); } catch (Exception ignored) {}
                    finishAndRemoveTask();
                }, 900);
                return;
            }
            h.postDelayed(this, 700);
        }
    };

    @Override protected void onResume() {
        super.onResume();
        if (launched) return;
        launched = true;
        // shrink into a small floating window first, then open the Settings page underneath it
        if (Build.VERSION.SDK_INT >= 26) {
            try { enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio("list".equals(mode) ? new Rational(3, 5) : new Rational(3, 4)).build()); } catch (Exception ignored) {}
        }
        h.postDelayed(() -> {
            if (target != null) try { startActivity(target.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) {
                try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) {}
            }
        }, 350);
        // stop showing the guide after 3 minutes
        h.postDelayed(() -> { if (!finished) { finished = true; finishAndRemoveTask(); } }, 180_000);
    }

    /** Tapping the floating video makes it big: close it and go back to StudyStarx instead. */
    @Override public void onPictureInPictureModeChanged(boolean pip, android.content.res.Configuration c) {
        super.onPictureInPictureModeChanged(pip, c);
        if (!pip && launched && !finished) {
            finished = true;
            try { startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)); } catch (Exception ignored) {}
            finishAndRemoveTask();
        }
    }

    @Override protected void onDestroy() { finished = true; h.removeCallbacksAndMessages(null); super.onDestroy(); }

    /** Open a Settings page with the floating guide on top (falls back to just Settings on old phones). */
    static boolean open(android.content.Context c, String which, Intent settings) {
        if (Build.VERSION.SDK_INT < 26 || !("usage".equals(which) || "overlay".equals(which) || "acc".equals(which))) return false;
        try {
            Intent g = new Intent(c, GuideActivity.class).putExtra(EXTRA_WHICH, which).putExtra(EXTRA_TARGET, settings)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_MULTIPLE_TASK);
            c.startActivity(g);
            return true;
        } catch (Exception e) { return false; }
    }
}
