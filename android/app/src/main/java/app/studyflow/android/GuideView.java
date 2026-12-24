package app.studyflow.android;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.SystemClock;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import java.util.ArrayList;
import java.util.List;

/**
 * The moving picture in the permission guide. It draws this phone's own Settings pages (its wording, its layout, its
 * apps, light or dark) and a finger that shows where to tap. Everything is drawn on a canvas of a fixed width and then
 * scaled to the window, so nothing is ever cut off, however small the floating window is.
 */
public class GuideView extends View {
    static final int LIST = 0, PAGE = 1, MENU = 2, DIALOG = 3, ROWS = 4;
    static class App { String name; Drawable icon; boolean me; App(String n, Drawable i, boolean m) { name = n; icon = i; me = m; } }
    /** One page of Settings. */
    static class Page {
        int kind; String title, label, note = "", ok = "", no = "";
        boolean tabs, inline, under; // under: Allowed / Not allowed is written under the app's name (Pixel and similar). tabs: All / Allowed / Not allowed (OnePlus, Oppo, Realme). inline: the switch is in the list (Samsung, Vivo)
        List<App> apps = new ArrayList<>(); int me; List<String> rows = new ArrayList<>(); int row;
    }
    /** One thing to do on a page. */
    static class Step { Page page; int act; String text, sub; Step(Page p, int a, String t, String s) { page = p; act = a; text = t; sub = s; } }
    static final int SCROLL = 0, TAP = 1, SWITCH = 2;

    final List<Step> steps = new ArrayList<>();
    String tAll = "All", tYes = "Allowed", tNo = "Not allowed", appName = "StudyStarx", version = "";
    Drawable appIcon;
    boolean dark, small, done; // small: the floating window (bigger letters, only what matters)
    int freeze = -1; float freezeAt; // tests: hold one moment still

    private final TextPaint tx = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF(), tgt = new RectF();
    private long t0 = SystemClock.uptimeMillis();
    private float W, H;
    private int bg, card, ink, dim, line;
    static final int BLUE = 0xFF2F6BFF, GOLD = 0xFFFFC21A, GREEN = 0xFF1FA765;

    GuideView(Context c) { super(c); }
    void restart() { t0 = SystemClock.uptimeMillis(); invalidate(); }
    private static long dur(Step s) { return s.act == SCROLL ? 3000 : s.act == TAP ? 2300 : 3000; }
    /** The step being shown now, so the written list can light up the same one. */
    int current() { if (freeze >= 0) return Math.min(freeze, steps.size() - 1); long n = now(); for (int i = 0; i < steps.size(); i++) { n -= dur(steps.get(i)); if (n < 0) return i; } return 0; }
    private long now() { long all = 0; for (Step s : steps) all += dur(s); return all == 0 ? 0 : (SystemClock.uptimeMillis() - t0) % all; }

    @Override protected void onDraw(Canvas c) {
        super.onDraw(c);
        if (steps.isEmpty() || getWidth() == 0) return;
        W = small ? 292 : 330; float k = getWidth() / W; H = getHeight() / k;
        c.save(); c.scale(k, k);
        bg = dark ? 0xFF000000 : 0xFFF2F3F7; card = dark ? 0xFF1C1C1F : 0xFFFFFFFF; ink = dark ? 0xFFF1F1F4 : 0xFF17181C; dim = dark ? 0xFF9A9BA3 : 0xFF7D808A; line = dark ? 0x1FFFFFFF : 0x14000000;
        c.drawColor(bg);
        int i = 0; float f;
        if (freeze >= 0) { i = current(); f = freezeAt; }
        else { long n = now(); while (i < steps.size() - 1 && n >= dur(steps.get(i))) { n -= dur(steps.get(i)); i++; } f = (float) n / dur(steps.get(i)); }
        Step s = steps.get(i);
        float cap = small ? 50 : 0; // the caption bar in the floating window
        boolean fresh = i == 0 || steps.get(i - 1).page != s.page;
        c.save(); c.clipRect(0, 0, W, H - cap);
        if (fresh && f < .1f && freeze < 0) c.translate((1 - ease(f / .1f)) * W * .35f, 0); // a new page slides in, like on the phone
        page(c, s, f, H - cap);
        c.restore();
        if (s.act != SCROLL && !done) pointer(c, f, s.act == SWITCH);
        else if (!done) swipe(c, f, H - cap);
        if (small) caption(c, s, i, cap);
        c.restore();
        if (freeze < 0) postInvalidateOnAnimation();
    }

    // ---------------------------------------------------------------- pages
    private void page(Canvas c, Step s, float f, float h) {
        Page g = s.page; float y = small ? 8 : 12; float hd = small ? 38 : 44;
        tgt.setEmpty();
        if (small && g.kind != MENU) hd = 0; // the floating strip shows only what to tap
        else if (g.kind != DIALOG) { back(c, 20, y + hd / 2); text(c, g.title, 40, y + hd / 2, small ? 17 : 18, ink, true, W - 40 - (g.kind == MENU ? 44 : 12)); }
        y += hd;
        switch (g.kind) {
            case LIST: list(c, s, f, y, h); break;
            case PAGE: onePage(c, s, f, y); break;
            case ROWS: rows(c, s, y); break;
            case MENU: menu(c, s, f, y); break;
            default: dialog(c, s, h);
        }
    }

    private void list(Canvas c, Step s, float f, float y, float h) {
        Page g = s.page; float rh = small ? 50 : 54, m = small ? 8 : 14;
        if (g.tabs && !small) {
            float th = small ? 30 : 34; box(c, m, y, W - m, y + th, 15, card);
            float w = (W - 2 * m) / 3; box(c, m + 3, y + 3, m + w - 3, y + th - 3, 12, dark ? 0xFF3A3A40 : 0xFFE9EAEF);
            String[] t = {tAll, tYes, tNo};
            for (int i = 0; i < 3; i++) center(c, t[i], m + w * i + w / 2, y + th / 2, small ? 11.5f : 13, i == 0 ? ink : dim, i == 0, w - 6);
            y += th + 10;
        }
        float room = h - y, all = g.apps.size() * rh, want = Math.max(0, Math.min(g.me * rh - room / 2 + rh / 2, all - room + 8));
        float sc = s.act == SCROLL ? want * ease(clamp((f - .12f) / .62f)) : want;
        c.save(); c.clipRect(0, y, W, h);
        box(c, m, y - sc, W - m, y - sc + all, 16, card);
        for (int i = 0; i < g.apps.size(); i++) {
            float ry = y - sc + i * rh; if (ry > h || ry + rh < y) continue;
            App a = g.apps.get(i);
            boolean hot = a.me && (s.act != SCROLL || f > .7f);
            if (hot) { box(c, m + 2, ry + 2, W - m - 2, ry + rh - 2, 13, dark ? 0xFF16305F : 0xFFE3ECFF); ring(c, m + 2, ry + 2, W - m - 2, ry + rh - 2, 13); }
            float ic = small ? 28 : 32; icon(c, a.icon, m + 12, ry + rh / 2 - ic / 2, ic);
            boolean on = a.me && s.act == SWITCH && f > .55f;
            float right = W - m - 12;
            if (g.inline) { toggle(c, right - 38, ry + rh / 2, a.me ? (s.act == SWITCH ? clamp((f - .55f) / .1f) : 0) : (i % 3 == 0 ? 1 : 0)); if (a.me) tgt.set(right - 38, ry, right, ry + rh); right -= 46; }
            else if (g.under) { if (a.me) tgt.set(m + 70, ry, W * .8f, ry + rh); }
            else { chevron(c, right - 4, ry + rh / 2); if (a.me) { float w = small ? 0 : right(c, tNo, right - 14, ry + rh / 2, 13, dim); right -= w + 20; tgt.set(m + 90, ry, W * .72f, ry + rh); } else right -= 18; }
            float nx = m + 12 + ic + 11, up = g.under ? 9 : 0;
            text(c, a.name, nx, ry + rh / 2 - up, 16, ink, a.me, right - nx - 4);
            if (g.under) text(c, tNo, nx, ry + rh / 2 + 10, 12.5f, dim, false, right - nx);
            if (i < g.apps.size() - 1 && !hot) { p.setColor(line); c.drawRect(m + 52, ry + rh - 1, W - m - 12, ry + rh, p); }
        }
        c.restore();
    }

    private void onePage(Canvas c, Step s, float f, float y) {
        float m = small ? 8 : 14, ic = small ? 30 : 58; y += small ? 2 : 12;
        if (small) { // icon and name side by side, so the switch always fits
            tx.setTextSize(17); tx.setTypeface(Typeface.DEFAULT_BOLD); float w = Math.min(tx.measureText(appName), W - 70), x = W / 2 - (ic + 9 + w) / 2;
            icon(c, appIcon, x, y, ic); text(c, appName, x + ic + 9, y + ic / 2, 17, ink, true, w + 2); y += ic + 3;
        } else { icon(c, appIcon, W / 2 - ic / 2, y, ic); y += ic + 20; center(c, appName, W / 2, y, 20, ink, true, W - 40); y += 18; }
        if (!small && !version.isEmpty()) { center(c, version, W / 2, y + 4, 12.5f, dim, false, W); y += 18; }
        y += 6; float on = s.act == SWITCH ? clamp((f - .55f) / .1f) : 0;
        tx.setTextSize(small ? 15 : 16); tx.setTypeface(Typeface.DEFAULT); // long labels go onto two lines
        List<String> ls = wrap(s.page.label, W - 2 * m - 76, 3); float lh = small ? 19 : 21, rh = Math.max(small ? 48 : 56, ls.size() * lh + (small ? 14 : 20));
        box(c, m, y, W - m, y + rh, 16, card); ring(c, m, y, W - m, y + rh, 16);
        for (int i = 0; i < ls.size(); i++) text(c, ls.get(i), m + 14, y + rh / 2 + (i - (ls.size() - 1) / 2f) * lh, small ? 15 : 16, ink, false, W);
        toggle(c, W - m - 52, y + rh / 2, on); tgt.set(W - m - 52, y, W - m - 14, y + rh);
        y += rh + 14;
        if (!small && !s.page.note.isEmpty()) { tx.setTextSize(12.5f); for (String l : wrap(s.page.note, W - 2 * m - 28, 3)) { text(c, l, m + 14, y, 12.5f, dim, false, W); y += 17; } }
    }

    private void rows(Canvas c, Step s, float y) {
        Page g = s.page; float m = small ? 8 : 14, rh = small ? 48 : 54;
        box(c, m, y, W - m, y + g.rows.size() * rh, 16, card);
        for (int i = 0; i < g.rows.size(); i++) {
            float ry = y + i * rh; boolean hot = i == g.row;
            if (hot) { box(c, m + 2, ry + 2, W - m - 2, ry + rh - 2, 13, dark ? 0xFF16305F : 0xFFE3ECFF); ring(c, m + 2, ry + 2, W - m - 2, ry + rh - 2, 13); tgt.set(m + 70, ry, W * .7f, ry + rh); }
            text(c, g.rows.get(i), m + 16, ry + rh / 2, small ? 15 : 16, hot ? ink : dim, hot, W - 2 * m - 46); chevron(c, W - m - 16, ry + rh / 2);
        }
    }

    private void menu(Canvas c, Step s, float f, float y) {
        float m = small ? 8 : 14, ic = small ? 44 : 58, top = y - (small ? 19 : 22);
        icon(c, appIcon, W / 2 - ic / 2, y + 10, ic); center(c, appName, W / 2, y + ic + 28, small ? 17 : 20, ink, true, W);
        for (int i = 0; i < 3; i++) { box(c, m, y + ic + 50 + i * 46, W - m, y + ic + 90 + i * 46, 14, card); p.setColor(line); c.drawRoundRect(m + 14, y + ic + 66 + i * 46, W * (.62f - i * .1f), y + ic + 74 + i * 46, 4, 4, p); }
        p.setColor(ink); for (int i = -1; i < 2; i++) c.drawCircle(W - 24, top + i * 6, 2.1f, p);
        if (s.act == TAP && s.page.row == 0) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2.5f); p.setColor(alpha(GOLD, .6f + .4f * pulse())); c.drawCircle(W - 24, top, 17, p); p.setStyle(Paint.Style.FILL); tgt.set(W - 40, top - 16, W - 8, top + 16); }
        else {
            tx.setTextSize(15); List<String> ls = wrap(s.page.label, W - 90, 2); float bw = 0; for (String l : ls) bw = Math.max(bw, tx.measureText(l)); bw += 34; float h = ls.size() * 20 + 26, x = W - m - bw;
            p.setShadowLayer(14, 0, 5, 0x55000000); box(c, x, top + 14, W - m, top + 14 + h, 14, dark ? 0xFF2B2B30 : 0xFFFFFFFF); p.clearShadowLayer(); ring(c, x, top + 14, W - m, top + 14 + h, 14);
            for (int i = 0; i < ls.size(); i++) text(c, ls.get(i), x + 16, top + 14 + 23 + i * 20, 15, ink, true, W); tgt.set(x + 30, top + 14, W - m - 10, top + 14 + h);
        }
    }

    private void dialog(Canvas c, Step s, float h) {
        c.drawColor(0x66000000); Page g = s.page; float m = small ? 10 : 18;
        tx.setTextSize(small ? 16 : 18); tx.setTypeface(Typeface.DEFAULT_BOLD); List<String> ls = wrap(g.title, W - 2 * m - 36, small ? 1 : 4);
        float lh = small ? 21 : 24, bh = small ? 88 : 24 + ls.size() * lh + 74, y = Math.max(6, h / 2 - bh / 2);
        box(c, m, y, W - m, y + bh, 22, card);
        for (int i = 0; i < ls.size(); i++) center(c, ls.get(i), W / 2, y + (small ? 19 : 28) + i * lh, small ? 16 : 18, ink, true, W);
        float by = y + bh - (small ? 50 : 54), mid = W / 2;
        box(c, m + 12, by, mid - 5, by + 40, 20, dark ? 0xFF303036 : 0xFFECEDF2); center(c, g.no, (m + 12 + mid - 5) / 2, by + 20, 14.5f, dim, false, mid - m - 24);
        box(c, mid + 5, by, W - m - 12, by + 40, 20, BLUE); center(c, g.ok, (mid + 5 + W - m - 12) / 2, by + 20, 14.5f, 0xFFFFFFFF, true, mid - m - 24);
        ring(c, mid + 5, by, W - m - 12, by + 40, 20); tgt.set(mid + 5, by, W - m - 12, by + 40);
    }

    // ---------------------------------------------------------------- finger, caption
    private void pointer(Canvas c, float f, boolean sw) {
        if (tgt.isEmpty()) return;
        float e = ease(clamp((f - .1f) / .35f)), tap = clamp((f - .48f) / .2f), x = tgt.centerX() + (1 - e) * 50, y = tgt.centerY() + (1 - e) * 90;
        if (tap > 0 && tap < 1) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3); p.setColor(alpha(GOLD, 1 - tap)); c.drawCircle(x, y, 8 + 26 * tap, p); p.setStyle(Paint.Style.FILL); }
        hand(c, x, y, f > .48f && f < .58f ? .88f : 1f);
    }
    private void swipe(Canvas c, float f, float h) {
        float e = clamp((f - .12f) / .62f); if (f > .8f) return;
        float a = h * .78f, b = h * .42f, u = (e * 2.2f) % 1f; hand(c, W * .62f, a + (b - a) * ease(u), 1f);
    }
    /** A pointing hand with its fingertip at x, y. */
    private void hand(Canvas c, float x, float y, float s) {
        c.save(); c.translate(x, y); c.scale(s * 1.15f, s * 1.15f); c.rotate(-14);
        Path q = new Path(); q.addRoundRect(new RectF(-5, 0, 5, 27), 5, 5, Path.Direction.CW);
        Path b = new Path(); b.addRoundRect(new RectF(-5, 16, 23, 41), 10, 10, Path.Direction.CW); q.op(b, Path.Op.UNION);
        b.reset(); b.addRoundRect(new RectF(3, 12, 12, 30), 4.5f, 4.5f, Path.Direction.CW); q.op(b, Path.Op.UNION);
        b.reset(); b.addRoundRect(new RectF(10, 13.5f, 18, 30), 4, 4, Path.Direction.CW); q.op(b, Path.Op.UNION);
        b.reset(); b.moveTo(-4, 31); b.lineTo(-13, 21); b.quadTo(-15, 16.5f, -10, 16.5f); b.lineTo(1, 27); b.close(); q.op(b, Path.Op.UNION);
        p.setShadowLayer(6, 0, 3, 0x70000000); p.setColor(0xFFFFFFFF); c.drawPath(q, p); p.clearShadowLayer();
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.8f); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(0xFF17181C); c.drawPath(q, p); p.setStyle(Paint.Style.FILL); c.restore();
    }
    private void caption(Canvas c, Step s, int i, float cap) {
        float y = H - cap; p.setColor(done ? GREEN : BLUE); c.drawRect(0, y, W, H, p);
        if (done) { center(c, "Done ✓", W / 2, y + cap / 2, 22, 0xFFFFFFFF, true, W); return; }
        p.setColor(0xFFFFFFFF); c.drawCircle(21, y + cap / 2, 12.5f, p); center(c, String.valueOf(i + 1), 21, y + cap / 2, 16, BLUE, true, 30);
        tx.setTextSize(16.5f); tx.setTypeface(Typeface.DEFAULT_BOLD); boolean sub = !s.sub.isEmpty(); List<String> ls = wrap(s.text, W - 46, sub ? 1 : 2);
        if (sub) { text(c, ls.get(0), 40, y + cap / 2 - 10, 16.5f, 0xFFFFFFFF, true, W - 44); text(c, s.sub, 40, y + cap / 2 + 11, 13, 0xFFE3ECFF, false, W - 44); }
        else for (int j = 0; j < ls.size(); j++) text(c, ls.get(j), 40, y + cap / 2 + (j - (ls.size() - 1) / 2f) * 20, 16.5f, 0xFFFFFFFF, true, W - 44);
    }

    // ---------------------------------------------------------------- small helpers
    private static float clamp(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    private static float ease(float v) { v = clamp(v); return v * v * (3 - 2 * v); }
    private float pulse() { return freeze >= 0 ? 1 : (float) (.5 + .5 * Math.sin(SystemClock.uptimeMillis() / 180.0)); }
    private static int alpha(int col, float a) { return (col & 0xFFFFFF) | ((int) (255 * clamp(a)) << 24); }
    private void box(Canvas c, float a, float b, float d, float e, float rad, int col) { p.setStyle(Paint.Style.FILL); p.setColor(col); r.set(a, b, d, e); c.drawRoundRect(r, rad, rad, p); }
    private void ring(Canvas c, float a, float b, float d, float e, float rad) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2.5f); p.setColor(alpha(GOLD, .55f + .45f * pulse())); r.set(a, b, d, e); c.drawRoundRect(r, rad, rad, p); p.setStyle(Paint.Style.FILL); }
    private void icon(Canvas c, Drawable d, float x, float y, float s) { if (d == null) { box(c, x, y, x + s, y + s, s / 3, dark ? 0xFF3A3A40 : 0xFFD9DCE4); return; } c.save(); c.translate(x, y); c.scale(s / 96f, s / 96f); d.setBounds(0, 0, 96, 96); d.draw(c); c.restore(); }
    private void toggle(Canvas c, float x, float cy, float on) { box(c, x, cy - 11, x + 38, cy + 11, 11, on > .5f ? BLUE : (dark ? 0xFF4A4A52 : 0xFFC9CDD8)); p.setColor(0xFFFFFFFF); c.drawCircle(x + 11 + 16 * on, cy, 8, p); }
    private void back(Canvas c, float x, float y) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(ink); c.drawLine(x - 7, y, x + 8, y, p); c.drawLine(x - 7, y, x - 1, y - 6, p); c.drawLine(x - 7, y, x - 1, y + 6, p); p.setStyle(Paint.Style.FILL); }
    private void chevron(Canvas c, float x, float y) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.8f); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(dim); c.drawLine(x - 3, y - 5, x + 2, y, p); c.drawLine(x + 2, y, x - 3, y + 5, p); p.setStyle(Paint.Style.FILL); }
    private String set(String s, float size, int col, boolean bold, float max) { tx.setTextSize(size); tx.setColor(col); tx.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT); return TextUtils.ellipsize(s, tx, Math.max(10, max), TextUtils.TruncateAt.END).toString(); }
    private float base(float y) { return y - (tx.ascent() + tx.descent()) / 2; }
    private void text(Canvas c, String s, float x, float y, float size, int col, boolean bold, float max) { s = set(s, size, col, bold, max); c.drawText(s, x, base(y), tx); }
    private void center(Canvas c, String s, float x, float y, float size, int col, boolean bold, float max) { s = set(s, size, col, bold, max); c.drawText(s, x - tx.measureText(s) / 2, base(y), tx); }
    private float right(Canvas c, String s, float x, float y, float size, int col) { s = set(s, size, col, false, 110); float w = tx.measureText(s); c.drawText(s, x - w, base(y), tx); return w; }
    private List<String> wrap(String s, float w, int max) {
        List<String> o = new ArrayList<>(); String cur = "";
        for (String q : s.split(" ")) { String n = cur.isEmpty() ? q : cur + " " + q; if (tx.measureText(n) > w && !cur.isEmpty() && o.size() < max - 1) { o.add(cur); cur = q; } else cur = n; }
        o.add(TextUtils.ellipsize(cur, tx, w, TextUtils.TruncateAt.END).toString()); return o;
    }
}
