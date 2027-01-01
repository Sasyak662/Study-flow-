package app.studyflow.android;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The "X is blocked during focus" screen, shared by the focus overlay (WatchService) and BlockedActivity,
 *  so it always looks the same: dark screen, the app's icon, swipeable "study instead" tiles, Stay in focus. */
final class ShieldUi {
    interface Actions { void stay(); void open(String page); }
    final LinearLayout root;
    final TextView timer;

    private final Context c;
    private final boolean shortPhone;
    private int dp(float v) { return (int) (v * c.getResources().getDisplayMetrics().density); }
    private GradientDrawable round(int color, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    private TextView text(String s, int color, float size, boolean bold) {
        TextView t = new TextView(c); t.setText(s); t.setTextColor(color); t.setTextSize(size);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); t.setGravity(Gravity.CENTER); return t;
    }

    ShieldUi(Context ctx, String pkg, Actions a) {
        c = ctx;
        String app = "This app";
        android.graphics.drawable.Drawable icon = null;
        try { android.content.pm.PackageManager pm = c.getPackageManager(); app = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString(); icon = pm.getApplicationIcon(pkg); } catch (Exception ignored) {}
        int W = c.getResources().getDisplayMetrics().widthPixels;
        // short phones: less empty space, so everything and the button fit
        shortPhone = c.getResources().getDisplayMetrics().heightPixels < dp(740);
        // swiping up anywhere on the lower part of the screen also leaves, like closing an app, even when the swipe starts on a button
        final android.widget.ScrollView sc = new android.widget.ScrollView(c);
        root = new LinearLayout(c) {
            private float y0 = -1; private boolean gone = false;
            private boolean up(android.view.MotionEvent e) {
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) { y0 = !sc.canScrollVertically(1) && e.getY() > getHeight() * .5f && e.getY() < getHeight() - dp(40) ? e.getY() : -1; /* the bottom edge belongs to the phone's own swipe */ gone = false; }
                else if (!gone && y0 >= 0 && y0 - e.getY() > dp(90)) { gone = true; y0 = -1; a.stay(); }
                return gone;
            }
            // looked at before the buttons and the scrolling part get the touch, so neither can swallow the swipe
            @Override public boolean dispatchTouchEvent(android.view.MotionEvent e) {
                boolean was = gone;
                if (!up(e)) return super.dispatchTouchEvent(e);
                if (!was) { android.view.MotionEvent x = android.view.MotionEvent.obtain(e); x.setAction(android.view.MotionEvent.ACTION_CANCEL); super.dispatchTouchEvent(x); x.recycle(); }
                return true;
            }
            @Override public boolean onTouchEvent(android.view.MotionEvent e) { return true; }
        };
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setPadding(dp(20), dp(shortPhone ? 34 : 64), dp(20), dp(shortPhone ? 24 : 34));
        root.setBackgroundColor(0xFF090C16);
        root.setClickable(true);
        // the button below always keeps its place: with very big letters only this part scrolls
        sc.setVerticalScrollBarEnabled(false); sc.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout top = new LinearLayout(c); top.setOrientation(LinearLayout.VERTICAL); top.setGravity(Gravity.CENTER_HORIZONTAL);
        sc.addView(top, new FrameLayout.LayoutParams(-1, -2)); LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-1, 0, 1f); sp.bottomMargin = dp(12); root.addView(sc, sp);
        top.addView(text("★ StudyStarX", 0xFFC4CBE3, 15f, true));
        FrameLayout badgeWrap = new FrameLayout(c);
        FrameLayout circle = new FrameLayout(c);
        GradientDrawable cb = new GradientDrawable(); cb.setShape(GradientDrawable.OVAL); cb.setColor(0xFFFFFFFF); circle.setBackground(cb);
        if (icon != null) { ImageView iv = new ImageView(c); iv.setImageDrawable(icon); circle.addView(iv, new FrameLayout.LayoutParams(dp(44), dp(44), Gravity.CENTER)); }
        badgeWrap.addView(circle, new FrameLayout.LayoutParams(dp(72), dp(72)));
        TextView no = text("⊘", 0xFFFFFFFF, 16f, true);
        GradientDrawable lb = new GradientDrawable(); lb.setShape(GradientDrawable.OVAL); lb.setColor(0xFFFF9F43); lb.setStroke(dp(3), 0xFF090C16); no.setBackground(lb);
        badgeWrap.addView(no, new FrameLayout.LayoutParams(dp(28), dp(28), Gravity.END | Gravity.BOTTOM));
        LinearLayout.LayoutParams bwp = new LinearLayout.LayoutParams(dp(76), dp(76)); bwp.topMargin = dp(shortPhone ? 18 : 52); bwp.bottomMargin = dp(shortPhone ? 14 : 22);
        top.addView(badgeWrap, bwp);
        top.addView(text(app + " is blocked\nduring focus", 0xFFFFFFFF, 27f, true));
        timer = text("", 0xFF8E99BD, 14f, false); timer.setPadding(0, dp(8), 0, dp(shortPhone ? 14 : 24)); top.addView(timer);
        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL); card.setPadding(0, dp(16), 0, dp(18)); card.setBackground(round(0xFF131A2E, 24));
        HorizontalScrollView hs = new HorizontalScrollView(c); hs.setHorizontalScrollBarEnabled(false); hs.setClipToPadding(false); hs.setPadding(dp(16), 0, dp(6), 0);
        LinearLayout row = new LinearLayout(c); row.setOrientation(LinearLayout.HORIZONTAL);
        int tw = (int) ((W - dp(40)) * 0.44f);
        int[][] cols = {{0xFFFF9A4D, 0xFFD9542B}, {0xFF4F8DFF, 0xFF2459E0}, {0xFF2FD0C0, 0xFF119A8F}};
        String[][] tips = Lock.tips(c);
        for (int i = 0; i < tips.length; i++) row.addView(tile(tips[i][0], tips[i][1], cols[i % 3][0], cols[i % 3][1], tips[i][2], tw, a));
        hs.addView(row); card.addView(hs);
        TextView want = text("Want to study instead?", 0xFFFFFFFF, 15f, true); want.setPadding(0, dp(14), 0, dp(2)); card.addView(want);
        TextView open = text("Open StudyStarX ›", 0xFF79DCB0, 14.5f, true);
        open.setOnClickListener(v -> a.open("focuslock"));
        card.addView(open);
        top.addView(card, new LinearLayout.LayoutParams(-1, -2));
        Button stay = new Button(c); stay.setText("Stay in focus"); stay.setAllCaps(false); stay.setTextColor(0xFF0B1022); stay.setTextSize(17); stay.setTypeface(Typeface.DEFAULT_BOLD);
        stay.setBackground(round(0xFFFFFFFF, 22)); stay.setPadding(dp(26), dp(16), dp(26), dp(16)); stay.setStateListAnimator(null);
        stay.setOnClickListener(v -> a.stay());
        root.addView(stay, new LinearLayout.LayoutParams(-1, -2));
    }

    private View tile(String small, String title, int c1, int c2, String page, int w, Actions a) {
        LinearLayout t = new LinearLayout(c);
        t.setOrientation(LinearLayout.VERTICAL);
        t.setPadding(dp(14), dp(14), dp(14), dp(14));
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{c1, c2}); g.setCornerRadius(dp(18));
        t.setBackground(g);
        TextView s = text(small, 0xD9FFFFFF, 13f, false); s.setGravity(Gravity.START);
        t.addView(s, new LinearLayout.LayoutParams(-1, -2));
        t.addView(new View(c), new LinearLayout.LayoutParams(1, 0, 1f));
        TextView b = text(title, 0xFFFFFFFF, 16f, true); b.setGravity(Gravity.START);
        t.addView(b, new LinearLayout.LayoutParams(-1, -2));
        t.setOnClickListener(v -> a.open(page));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, dp(shortPhone ? 112 : 140)); lp.setMargins(0, 0, dp(10), 0); t.setLayoutParams(lp);
        return t;
    }

    /** "4:56 left in your focus session" */
    void tick(Context ctx) {
        long left = Lock.until(ctx) - System.currentTimeMillis();
        if (left <= 0) { String why = Lock.ruleText(ctx); timer.setText(why != null ? why : "Session finished — well done!"); return; }
        long s = left / 1000;
        timer.setText(s >= 3600 ? String.format(java.util.Locale.US, "%d:%02d:%02d left in your focus session", s / 3600, s % 3600 / 60, s % 60)
                : String.format(java.util.Locale.US, "%d:%02d left in your focus session", s / 60, s % 60));
    }
}
