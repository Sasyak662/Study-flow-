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
    private int step = 0;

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
        String[] names = "acc".equals(which) ? new String[]{"Installed apps", "StudyStarx Focus Lock", "Select to Speak"} : new String[]{"YouTube", "StudyStarx", "WhatsApp"};
        int[] cols = {0xFF8A8F9E, 0xFF2459E0, 0xFF8A8F9E};
        for (int i = 0; i < 3; i++) {
            LinearLayout r = new LinearLayout(this);
            r.setGravity(Gravity.CENTER_VERTICAL);
            r.setBackground(round(0xFFFFFFFF, 10));
            r.setPadding(dp(10), dp(9), dp(10), dp(9));
            // only StudyStarx (and, for Accessibility, the "Installed apps" row you tap first) is named: other apps are
            // plain grey bars, so nobody thinks they should switch something else on
            boolean real = i == 1 || ("acc".equals(which) && i == 0);
            View ic = new View(this); ic.setBackground(round(real ? cols[i] : 0xFFD9DCE4, 6));
            r.addView(ic, new LinearLayout.LayoutParams(dp(20), dp(20)));
            if (real) {
                TextView n = tv(names[i], 0xFF1A1C22, 13, i == 1); n.setPadding(dp(10), 0, 0, 0);
                r.addView(n, new LinearLayout.LayoutParams(0, -2, 1f));
            } else {
                View bar = new View(this); bar.setBackground(round(0xFFE3E6EC, 6));
                LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(0, dp(10), 1f); bp.leftMargin = dp(10); bp.rightMargin = dp(40);
                r.addView(bar, bp);
            }
            if (i == 1) {
                FrameLayout sw = new FrameLayout(this);
                track = new View(this); track.setBackground(round(0xFFC9CDD8, 99));
                sw.addView(track, new FrameLayout.LayoutParams(dp(34), dp(20), Gravity.CENTER_VERTICAL));
                knob = new View(this); GradientDrawable k = new GradientDrawable(); k.setShape(GradientDrawable.OVAL); k.setColor(0xFFFFFFFF); knob.setBackground(k);
                FrameLayout.LayoutParams kp = new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER_VERTICAL); kp.leftMargin = dp(2);
                sw.addView(knob, kp);
                r.addView(sw, new LinearLayout.LayoutParams(dp(34), dp(20)));
            } else if ("acc".equals(which) && i == 0) r.addView(tv("\u203A", 0xFF8A8F9E, 16, false));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(8);
            screen.addView(r, lp);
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
            if (finished || knob == null) return;
            View root = (View) dot.getParent();
            float w = root.getWidth(), hgt = root.getHeight();
            if (w == 0) { h.postDelayed(this, 100); return; }
            step = (step % 3) + 1;
            String sw = "overlay".equals(which) ? "Allow display over other apps" : "Permit usage access";
            stepLbl.setText("acc".equals(which)
                    ? (step == 1 ? "Step 1 of 3\nTap \u201CInstalled apps\u201D" : step == 2 ? "Step 2 of 3\nTap \u201CStudyStarx Focus Lock\u201D" : "Step 3 of 3\nTurn it on, then tap Allow")
                    : (step == 1 ? "Step 1 of 3\nFind StudyStarx in the list" : step == 2 ? "Step 2 of 3\nTap StudyStarx" : "Step 3 of 3\nTurn on \u201C" + sw + "\u201D"));
            if (step == 1) {
                setSwitch(false);
                dot.animate().cancel(); dot.setX(w * .35f); dot.setY(hgt * .36f);
                dot.animate().x(w * .4f).y(hgt * .52f).setDuration(700).start();
            } else if (step == 2) {
                dot.animate().x(w - dp(48)).y(hgt * .52f).setDuration(700).withEndAction(() -> dot.animate().scaleX(.75f).scaleY(.75f).setDuration(140).withEndAction(() -> dot.animate().scaleX(1f).scaleY(1f).setDuration(140).start()).start()).start();
            } else setSwitch(true);
            h.postDelayed(this, step == 3 ? 2400 : 1900);
        }
    };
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
            try { enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(3, 4)).build()); } catch (Exception ignored) {}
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
