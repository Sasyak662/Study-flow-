package app.studyflow.android;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The "X is asleep" screen, shared by the focus overlay (WatchService) and BlockedActivity, so it always looks the same:
 *  StudyStarX's sunset, the blocked app asleep on a pile of books, when it wakes up, and one big button. */
final class ShieldUi {
    interface Actions { void stay(); void open(String page); }
    final LinearLayout root;
    final TextView timer;

    private final Context c;
    private int dp(float v) { return (int) (v * c.getResources().getDisplayMetrics().density); }
    private GradientDrawable round(int color, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    private TextView text(String s, int color, float size, boolean bold) {
        TextView t = new TextView(c); t.setText(s); t.setTextColor(color); t.setTextSize(size);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); t.setGravity(Gravity.CENTER); return t;
    }

    ShieldUi(Context ctx, String pkg, Actions a) {
        c = ctx;
        String app = "This app";
        Drawable icon = null;
        try { android.content.pm.PackageManager pm = c.getPackageManager(); app = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString(); icon = pm.getApplicationIcon(pkg); } catch (Exception ignored) {}
        int W = c.getResources().getDisplayMetrics().widthPixels;
        // swiping up anywhere on the lower part of the screen also leaves, like closing an app, even when the swipe starts on a button
        root = new LinearLayout(c) {
            private float y0 = -1; private boolean gone = false;
            private boolean up(android.view.MotionEvent e) {
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) { y0 = e.getY() > getHeight() * .5f && e.getY() < getHeight() - dp(40) ? e.getY() : -1; /* the bottom edge belongs to the phone's own swipe */ gone = false; }
                else if (!gone && y0 >= 0 && y0 - e.getY() > dp(90)) { gone = true; y0 = -1; a.stay(); }
                return gone;
            }
            @Override public boolean onInterceptTouchEvent(android.view.MotionEvent e) { return up(e); }
            @Override public boolean onTouchEvent(android.view.MotionEvent e) { up(e); return true; }
        };
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setPadding(dp(24), dp(56), dp(24), dp(38));
        root.setBackground(new Sky());
        root.setClickable(true);
        root.addView(new View(c), new LinearLayout.LayoutParams(1, 0, 1.15f));
        int art = Math.min(dp(260), (int) (W * .66f));
        root.addView(new Sleeper(c, icon), new LinearLayout.LayoutParams(art, (int) (art * .9f)));
        TextView t = text(app + " is asleep", 0xFFFFFFFF, 31f, true); t.setPadding(0, dp(18), 0, dp(6)); t.setMaxLines(3); root.addView(t, new LinearLayout.LayoutParams(-1, -2));
        timer = text("", 0xFFFFFFFF, 18f, true); root.addView(timer, new LinearLayout.LayoutParams(-1, -2));
        root.addView(new View(c), new LinearLayout.LayoutParams(1, 0, 1f));
        TextView go = text("Back to studying", 0xFF1B1147, 18.5f, true); go.setBackground(round(0xFFFFFFFF, 20)); go.setClickable(true); go.setFocusable(true);
        go.setOnClickListener(v -> a.open("focuslock"));
        root.addView(go, new LinearLayout.LayoutParams(-1, dp(60)));
        TextView home = text("Close", 0xFFFFFFFF, 17f, true); home.setClickable(true); home.setFocusable(true); home.setOnClickListener(v -> a.stay());
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(-1, dp(54)); hp.topMargin = dp(4); root.addView(home, hp);
    }

    /** Night sky over a sunset, stars and three hills. */
    static final class Sky extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private static final float[][] STARS = {{.10f,.11f},{.24f,.19f},{.85f,.08f},{.74f,.18f},{.15f,.31f},{.90f,.28f},{.49f,.06f},{.36f,.13f},{.64f,.11f},{.06f,.22f},{.94f,.39f},{.08f,.41f}};
        private static final int[] HILL = {0xFF7A2F6D, 0xFF4D2168, 0xFF26154F};
        @Override public void draw(Canvas k) {
            float w = getBounds().width(), h = getBounds().height(), d = w / 390f;
            p.setShader(new LinearGradient(0, 0, 0, h, new int[]{0xFF150F45, 0xFF3A1C6B, 0xFF8E3A72, 0xFFF0784A}, new float[]{0, .34f, .62f, .88f}, Shader.TileMode.CLAMP));
            k.drawRect(0, 0, w, h, p); p.setShader(null);
            for (int i = 0; i < STARS.length; i++) { p.setColor(0xFFFFFFFF); p.setAlpha(130 + i % 3 * 50); k.drawCircle(STARS[i][0] * w, STARS[i][1] * h, (1f + i % 3 * .6f) * d, p); }
            for (int i = 0; i < 3; i++) {
                float y = h * (.75f + i * .075f), a = h * (i == 2 ? .018f : .04f); Path q = new Path(); q.moveTo(0, y);
                q.cubicTo(w * .18f, y - a * 1.6f, w * .34f, y + a * .3f, w * .52f, y - a * .7f); q.cubicTo(w * .7f, y - a * 1.7f, w * .86f, y - a * 1.1f, w, y - a * .4f);
                q.lineTo(w, h); q.lineTo(0, h); q.close(); p.setColor(HILL[i]); k.drawPath(q, p);
            }
        }
        @Override public void setAlpha(int a) {}
        @Override public void setColorFilter(android.graphics.ColorFilter f) {}
        @Override public int getOpacity() { return android.graphics.PixelFormat.OPAQUE; }
    }

    /** The blocked app's own icon, asleep on two books: closed eyes, slow breathing, "z z Z". */
    static final class Sleeper extends View {
        private final Drawable icon; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final RectF r = new RectF(); private final Path path = new Path();
        private final boolean still;
        Sleeper(Context c, Drawable i) { super(c); icon = i; boolean s = false; try { s = android.provider.Settings.Global.getFloat(c.getContentResolver(), android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f; } catch (Exception ignored) {} still = s; }
        private void box(Canvas k, float x, float y, float w, float h, float rad, int col) { r.set(x, y, x + w, y + h); p.setStyle(Paint.Style.FILL); p.setColor(col); k.drawRoundRect(r, rad, rad, p); }
        private void book(Canvas k, float x, float y, float w, int cover, int lines) {
            box(k, x, y, w, 28, 7, cover); box(k, x + 9, y + 7, w - 9, 14, 7, 0xFFFFFFFF); box(k, x + w - 8, y + 7, 8, 14, 0, 0xFFFFFFFF);
            p.setColor(lines); k.drawRect(x + 16, y + 11.4f, x + w - 4, y + 13, p); k.drawRect(x + 16, y + 16.4f, x + w - 4, y + 18, p);
        }
        @Override protected void onDraw(Canvas k) {
            float s = getWidth() / 200f, t = still ? .25f : (SystemClock.uptimeMillis() % 3600) / 3600f; k.save(); k.scale(s, s);
            p.setStyle(Paint.Style.FILL); p.setColor(0x40000000); r.set(24, 164, 176, 176); k.drawOval(r, p);
            book(k, 34, 140, 132, 0xFF3A55E6, 0xFFD5DCF5); book(k, 44, 112, 120, 0xFF1FA39B, 0xFFCDEBE8);
            k.save(); k.scale(1, 1 - .045f * (float) (1 - Math.cos(t * 2 * Math.PI)) / 2, 100, 114);
            path.reset(); r.set(60, 34, 140, 114); path.addRoundRect(r, 22, 22, Path.Direction.CW);
            k.save(); k.clipPath(path); p.setColor(0xFFFFFFFF); k.drawRect(r, p); if (icon != null) { icon.setBounds(60, 34, 140, 114); icon.draw(k); } p.setColor(0x59150F45); k.drawRect(r, p); k.restore();
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(5.5f); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(0xFFFFFFFF); p.setShadowLayer(3, 0, 1, 0x99000000);
            for (float x : new float[]{71, 111}) { path.reset(); path.moveTo(x, 72); path.quadTo(x + 9, 82, x + 18, 72); k.drawPath(path, p); }
            p.clearShadowLayer(); k.restore();
            p.setStyle(Paint.Style.FILL); p.setTypeface(Typeface.DEFAULT_BOLD); p.setColor(0xFFFFFFFF);
            for (int i = 0; i < 3; i++) { float q = (t + 1 - i / 3f) % 1f; p.setTextSize(18 + i * 6); p.setAlpha((int) (255 * (q < .25f ? q * 4 : (1 - q) / .75f))); k.drawText(i == 2 ? "Z" : "z", 144 + 20 * q, 44 - 40 * q, p); }
            p.setAlpha(255); k.restore(); if (!still) postInvalidateOnAnimation();
        }
    }

    /** "Wakes up in 4:56" */
    void tick(Context ctx) {
        long left = Lock.until(ctx) - System.currentTimeMillis();
        if (left <= 0) { String why = Lock.ruleText(ctx); timer.setText(why != null ? why : "Your session is finished. Well done!"); return; }
        long s = left / 1000;
        timer.setText(s >= 3600 ? String.format(java.util.Locale.US, "Wakes up in %d:%02d:%02d", s / 3600, s % 3600 / 60, s % 60)
                : String.format(java.util.Locale.US, "Wakes up in %d:%02d", s / 60, s % 60));
    }
}
