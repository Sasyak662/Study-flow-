package app.studyflow.android;

import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * Shows how to turn on a permission. The real Settings page opens straight away, and this card lies on top of it: a
 * moving picture of that page and the steps in words. "Got it" shrinks the picture into a small floating window, and the
 * student is already in the right place.
 * When the permission is on it says "Done" and brings StudyStarX back by itself.
 */
public class GuideActivity extends Activity {
    static final String EXTRA_WHICH = "which";
    private final Handler h = new Handler(Looper.getMainLooper());
    private String which = "usage", style = "stock";
    private boolean floating = false, finished = false, english = true;
    private GuideView view;
    private LinearLayout card, list;
    private FrameLayout root, holder;
    private Resources sys;
    private static final int DIM = 0xA6000000; // the real page stays visible behind the card

    private int dp(float v) { return (int) (v * getResources().getDisplayMetrics().density); }
    private static GradientDrawable round(int color, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(r); return g; }
    private TextView tv(String s, int color, float size, boolean bold) { TextView t = new TextView(this); t.setText(s); t.setTextColor(color); t.setTextSize(size); if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }

    private boolean granted() {
        switch (which) {
            case "overlay": return Lock.hasOverlay(this);
            case "acc": return Lock.serviceEnabled(this);
            case "media": return MediaWatch.enabled(this);
            case "appinfo": return false;
            default: return Lock.hasUsage(this);
        }
    }

    // ---------------------------------------------------------------- what this phone's Settings look like
    /** Which kind of Settings app this phone has. The pages are laid out differently on each. */
    static String styleOf(String maker) {
        String m = String.valueOf(maker).toLowerCase(Locale.ROOT);
        if (m.contains("oneplus") || m.contains("oppo") || m.contains("realme")) return "oplus";
        if (m.contains("samsung")) return "samsung";
        if (m.contains("xiaomi") || m.contains("redmi") || m.contains("poco")) return "xiaomi";
        if (m.contains("vivo") || m.contains("iqoo")) return "vivo";
        return "stock";
    }
    /** The phone's own words for something, in the phone's language, read from its Settings app. */
    private String word(String fallback, String... names) {
        if (sys != null) for (String n : names) try {
            int id = sys.getIdentifier(n, "string", "com.android.settings");
            if (id != 0) { String s = sys.getString(id).replaceAll("<[^>]+>", "").trim(); if (!s.isEmpty() && !s.contains("%") && s.length() < 60) return s; }
        } catch (Exception ignored) {}
        return fallback;
    }
    private String known(String oplusWords, String fallback, String... names) { return english && "oplus".equals(style) ? oplusWords : word(fallback, names); }

    private void build() {
        view.steps.clear();
        PackageManager pm = getPackageManager();
        view.appName = "StudyStarX";
        try { view.appIcon = pm.getApplicationIcon(getPackageName()); view.version = pm.getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) {}
        view.tAll = word("All", "filter_all_apps_short", "accessibility_all"); if (english) view.tAll = "All";
        view.tYes = word("Allowed", "app_permission_summary_allowed"); view.tNo = word("Not allowed", "app_permission_summary_not_allowed");
        if ("overlay".equals(which)) {
            String title = known("Display over other apps", "samsung".equals(style) ? "Appear on top" : "Display over other apps", "draw_overlay", "system_alert_window_settings");
            String label = known("Display over other apps", "samsung".equals(style) ? "Appear on top" : "Allow display over other apps", "permit_draw_overlay");
            list(title, label, "android.permission.SYSTEM_ALERT_WINDOW");
        } else if ("media".equals(which)) {
            String title = word("Notification access", "manage_notification_access_title"), label = word("Allow notification access", "notification_access_detail_switch");
            if (Build.VERSION.SDK_INT >= 30) {
                GuideView.Page g = page(title, label, "");
                view.steps.add(new GuideView.Step(g, GuideView.SWITCH, "Turn on this switch", label));
            } else rows(title, new String[]{"StudyStarX"}, 0, "Tap StudyStarX");
            view.steps.add(new GuideView.Step(dialog("Allow notification access for StudyStarX?"), GuideView.TAP, "Tap " + q(word("Allow", "allow")), ""));
        } else if ("appinfo".equals(which)) {
            GuideView.Page a = page(word("App info", "application_info_label"), word("Allow restricted settings", "app_restricted_settings_lockscreen_title_menu", "allow_restricted_settings"), ""); a.kind = GuideView.MENU; a.row = 0;
            GuideView.Page b = page(a.title, a.label, ""); b.kind = GuideView.MENU; b.row = 1;
            view.steps.add(new GuideView.Step(a, GuideView.TAP, "Tap the 3 dots", "At the top right"));
            view.steps.add(new GuideView.Step(b, GuideView.TAP, "Tap this", a.label));
        } else if ("acc".equals(which)) {
            String title = word("Accessibility", "accessibility_settings"), group = word("samsung".equals(style) ? "Installed apps" : "Downloaded apps", "user_installed_services_category_title", "accessibility_menu_item_settings_downloaded");
            rows(title, new String[]{group}, 0, "Scroll down to " + q(group));
            rows(group, new String[]{"StudyStarX Focus Lock"}, 0, "Tap StudyStarX Focus Lock");
            GuideView.Page g = page("StudyStarX Focus Lock", "Use StudyStarX Focus Lock", "");
            view.steps.add(new GuideView.Step(g, GuideView.SWITCH, "Turn on the switch", ""));
            view.steps.add(new GuideView.Step(dialog("Allow StudyStarX Focus Lock to have full control of your device?"), GuideView.TAP, "Tap " + q(word("Allow", "accessibility_dialog_button_allow", "allow")), ""));
        } else {
            String title = known("Usage access", "Usage access", "usage_access", "usage_access_title"), label = known("Permit access to app usage data", "samsung".equals(style) ? "Usage data access" : "Permit usage access", "permit_usage_access");
            // Android 10 and newer open StudyStarX's own page straight away; older phones open the list
            if (Build.VERSION.SDK_INT >= 29) view.steps.add(new GuideView.Step(page(title, label, "This is already StudyStarX’s own page. There is only one switch."), GuideView.SWITCH, "Turn on this switch", label));
            else list(title, label, "android.permission.PACKAGE_USAGE_STATS");
        }
    }
    private static String q(String s) { return "“" + s + "”"; }
    private GuideView.Page page(String title, String label, String note) { GuideView.Page g = new GuideView.Page(); g.kind = GuideView.PAGE; g.title = title; g.label = label; g.note = note; return g; }
    private GuideView.Page dialog(String title) { GuideView.Page g = page(title, "", ""); g.kind = GuideView.DIALOG; g.ok = word("Allow", "accessibility_dialog_button_allow", "allow"); g.no = word("Deny", "accessibility_dialog_button_deny", "deny"); return g; }
    private void rows(String title, String[] names, int hot, String text) { GuideView.Page g = page(title, "", ""); g.kind = GuideView.ROWS; for (String n : names) g.rows.add(n); g.row = hot; view.steps.add(new GuideView.Step(g, GuideView.TAP, text, "")); }

    /** The phone's real list: its own apps with their icons, in the same order, so the student sees where StudyStarX is. */
    private void list(String title, String label, String perm) {
        PackageManager pm = getPackageManager(); GuideView.Page g = page(title, label, ""); g.kind = GuideView.LIST;
        g.tabs = "oplus".equals(style); g.inline = "samsung".equals(style) || "vivo".equals(style); g.under = "stock".equals(style);
        java.text.Collator order = java.text.Collator.getInstance(); order.setStrength(java.text.Collator.SECONDARY);
        TreeMap<String, String> apps = new TreeMap<>((x, y) -> { int d = order.compare(x.split("\u0000")[0], y.split("\u0000")[0]); return d != 0 ? d : x.compareTo(y); });
        try {
            // every app that asks for this permission, switched on or not (just like the real list)
            for (PackageInfo pi : pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)) {
                if (pi.applicationInfo == null || pi.requestedPermissions == null || !java.util.Arrays.asList(pi.requestedPermissions).contains(perm)) continue;
                if (pi.applicationInfo.uid < 10000) continue; // the phone's own parts (Settings, SIM) are not in this list
                boolean system = (pi.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
                if (system && pm.getLaunchIntentForPackage(pi.packageName) == null) continue;
                apps.put(pm.getApplicationLabel(pi.applicationInfo) + "\u0000" + pi.packageName, pi.packageName);
            }
        } catch (Exception ignored) {}
        if (!apps.containsValue(getPackageName())) apps.put("StudyStarX\u0000" + getPackageName(), getPackageName());
        for (Map.Entry<String, String> e : apps.entrySet()) {
            boolean me = e.getValue().equals(getPackageName()); String name = e.getKey().split("\u0000")[0];
            if (me) g.me = g.apps.size();
            android.graphics.drawable.Drawable ic = null; try { ic = pm.getApplicationIcon(e.getValue()); } catch (Exception ignored) {}
            g.apps.add(new GuideView.App(name, ic, me));
        }
        if (g.apps.size() > 5) view.steps.add(new GuideView.Step(g, GuideView.SCROLL, "Scroll to StudyStarX", "A to Z, look under S"));
        if (g.inline) view.steps.add(new GuideView.Step(g, GuideView.SWITCH, "Turn on the switch", "Next to StudyStarX"));
        else {
            view.steps.add(new GuideView.Step(g, GuideView.TAP, "Tap StudyStarX", ""));
            view.steps.add(new GuideView.Step(page(title, label, ""), GuideView.SWITCH, "Turn on this switch", label));
        }
    }

    // ---------------------------------------------------------------- the card
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent in = getIntent();
        which = String.valueOf(in.getStringExtra(EXTRA_WHICH));
        style = in.getStringExtra("style") != null ? in.getStringExtra("style") : styleOf(Build.MANUFACTURER + " " + Build.BRAND);
        english = "en".equals(Locale.getDefault().getLanguage());
        try { sys = createPackageContext("com.android.settings", 0).getResources(); } catch (Exception ignored) {}
        getWindow().setStatusBarColor(0); getWindow().setNavigationBarColor(0);
        view = new GuideView(this);
        view.dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (in.hasExtra("dark")) view.dark = in.getBooleanExtra("dark", false);
        build();

        root = new FrameLayout(this); root.setBackgroundColor(DIM);
        card = new LinearLayout(this); card.setOrientation(LinearLayout.VERTICAL); card.setBackground(round(0xFF1B1147, dp(28))); card.setClipToOutline(true);
        holder = new FrameLayout(this); card.addView(holder, new LinearLayout.LayoutParams(-1, 0, 1f));
        view.setClipToOutline(true); view.setOutlineProvider(new android.view.ViewOutlineProvider() { @Override public void getOutline(View v, android.graphics.Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), view.small ? 0 : dp(22)); } });
        holder.addView(view, picture());
        list = new LinearLayout(this); list.setOrientation(LinearLayout.VERTICAL); list.setPadding(dp(20), dp(18), dp(20), dp(4));
        for (int i = 0; i < view.steps.size(); i++) {
            GuideView.Step s = view.steps.get(i);
            LinearLayout r = new LinearLayout(this); r.setPadding(0, 0, 0, dp(12)); r.setGravity(Gravity.CENTER_VERTICAL);
            TextView n = tv(String.valueOf(i + 1), 0xFF2B0D00, 15, true); n.setGravity(Gravity.CENTER); n.setBackground(round(0xFFFF7A3C, dp(14))); r.addView(n, new LinearLayout.LayoutParams(dp(28), dp(28)));
            LinearLayout w = new LinearLayout(this); w.setOrientation(LinearLayout.VERTICAL); w.setPadding(dp(14), 0, 0, 0);
            w.addView(tv(s.text, 0xFFFFFFFF, 18, true)); if (!s.sub.isEmpty()) w.addView(tv(s.sub, 0xFFE0D8F5, 14.5f, false));
            r.addView(w, new LinearLayout.LayoutParams(0, -2, 1f)); list.addView(r);
        }
        card.addView(list);
        TextView go = tv("Got it", 0xFF2B0D00, 18, true); go.setGravity(Gravity.CENTER); go.setBackground(round(0xFFFF7A3C, dp(28))); go.setClickable(true); go.setFocusable(true); go.setOnClickListener(v -> shrink());
        LinearLayout.LayoutParams gp = new LinearLayout.LayoutParams(-1, dp(56)); gp.setMargins(dp(20), dp(4), dp(20), 0); card.addView(go, gp);
        TextView no = tv("Not now", 0xFFE0D8F5, 16, false); no.setGravity(Gravity.CENTER); no.setClickable(true); no.setFocusable(true); no.setOnClickListener(v -> back());
        card.addView(no, new LinearLayout.LayoutParams(-1, dp(50)));
        root.addView(card, new FrameLayout.LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, x) -> { if (!floating) margins(x.getSystemWindowInsetTop(), x.getSystemWindowInsetBottom()); return x; });
        margins(dp(28), dp(16));
        setContentView(root);
        if (in.hasExtra("freeze")) { view.freeze = in.getIntExtra("freeze", 0); view.freezeAt = in.getFloatExtra("at", .5f); }
        if (in.getBooleanExtra("small", false)) { floating = true; look(); } // tests
        h.post(light); h.postDelayed(check, 800);
    }
    // Some Settings apps finish opening a little after this card and cover it. open() watches for that and brings it back.
    private static boolean front = false, over = false; private static int turn = 0;
    @Override protected void onResume() { super.onResume(); front = true; }
    @Override protected void onPause() { super.onPause(); front = false; }

    private void margins(int top, int bottom) { ((FrameLayout.LayoutParams) card.getLayoutParams()).setMargins(dp(20), top + dp(56), dp(20), bottom + dp(20)); card.requestLayout(); }

    /** Lights up the written step that the picture is showing. */
    private final Runnable light = new Runnable() { @Override public void run() {
        if (finished) return; int c = view.current(); for (int i = 0; i < list.getChildCount(); i++) list.getChildAt(i).setAlpha(i == c ? 1f : .5f); h.postDelayed(this, 150);
    } };

    /** The picture sits inside the card like a phone screen, with room around it. */
    private FrameLayout.LayoutParams picture() { FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(-1, -1); l.setMargins(dp(20), dp(20), dp(20), 0); return l; }

    /** Big card or small floating picture. */
    private void look() {
        view.small = floating; ViewGroup was = (ViewGroup) view.getParent(); if (was != null) was.removeView(view);
        card.setVisibility(floating ? View.GONE : View.VISIBLE); root.setBackgroundColor(floating ? 0 : DIM);
        (floating ? root : holder).addView(view, floating ? new FrameLayout.LayoutParams(-1, -1) : picture()); view.invalidateOutline(); view.restart();
    }

    /** The real page is already open behind this card: get out of the way and stay as a small floating picture. */
    private void shrink() {
        if (floating || finished) return; floating = true; over = true; look();
        boolean pip = false;
        if (Build.VERSION.SDK_INT >= 26) try {
            PictureInPictureParams.Builder b = new PictureInPictureParams.Builder().setAspectRatio(new Rational(2, 1));
            Rect r = new Rect(); if (holder.getGlobalVisibleRect(r)) b.setSourceRectHint(r);
            pip = enterPictureInPictureMode(b.build());
        } catch (Exception ignored) {}
        if (!pip) { finished = true; finishAndRemoveTask(); return; } // floating windows are switched off here: the card was already read
        h.postDelayed(() -> { if (!finished && floating) { finished = true; finishAndRemoveTask(); } }, 300_000);
    }
    private void back() {
        if (finished) return; finished = true; over = true;
        try { startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP)); } catch (Exception ignored) {}
        finishAndRemoveTask();
    }
    @Override public void onBackPressed() { back(); }

    /** When the permission is on: say "Done" and bring StudyStarX back. */
    private final Runnable check = new Runnable() { @Override public void run() {
        if (finished) return;
        if (granted() && view.freeze < 0) { view.done = true; view.invalidate(); h.postDelayed(GuideActivity.this::back, 900); return; }
        h.postDelayed(this, 700);
    } };

    /** Made big again: show the full card with the steps. Closed with its X: just stop. */
    @Override public void onPictureInPictureModeChanged(boolean pip, Configuration c) {
        super.onPictureInPictureModeChanged(pip, c);
        if (pip || finished || !floating) return;
        h.postDelayed(() -> { if (finished) return; if (hasWindowFocus()) { floating = false; look(); } else { finished = true; finishAndRemoveTask(); } }, 500);
    }
    /** Asked for again while still open (another permission): show the new one. */
    @Override protected void onNewIntent(Intent in) {
        super.onNewIntent(in);
        if (!String.valueOf(in.getStringExtra(EXTRA_WHICH)).equals(which) || floating) { setIntent(in); floating = false; finished = false; recreate(); }
    }
    @Override protected void onDestroy() { if (finished) over = true; finished = true; h.removeCallbacksAndMessages(null); super.onDestroy(); }

    /** Opens the guide for a Settings page. Returns false when there is no guide for it (then just open Settings). */
    static boolean open(Context c, String which, Intent settings) {
        if (Build.VERSION.SDK_INT < 26 || !java.util.Arrays.asList("usage", "overlay", "acc", "media", "appinfo").contains(which)) return false;
        try {
            if ("acc".equals(which)) { // asks Settings to scroll to StudyStarX and light it up, where the phone supports it
                String me = new android.content.ComponentName(c, BlockService.class).flattenToString(); Bundle b = new Bundle(); b.putString(":settings:fragment_args_key", me);
                settings.putExtra(":settings:fragment_args_key", me).putExtra(":settings:show_fragment_args", b);
            }
            Intent guide = new Intent(c, GuideActivity.class).putExtra(EXTRA_WHICH, which).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            // Settings starts fresh, so an old page left open there never shows instead of the right one
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            Intent plain = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            // the right Settings page straight away...
            try { c.startActivity(settings); } catch (android.content.ActivityNotFoundException e) { c.startActivity(plain); }
            // ...and a moment later the steps on top of it. For the first seconds, if Settings covers the steps, they come
            // back on top. (If the student presses Home, Android refuses that, so it never gets in the way.)
            final int me = ++turn; front = false; over = false;
            final Handler h = new Handler(Looper.getMainLooper());
            final int[] n = {0};
            h.postDelayed(new Runnable() { @Override public void run() {
                if (me != turn || over || n[0]++ > 9) return;
                if (!front) try { c.startActivity(guide); } catch (Exception ignored) {}
                h.postDelayed(this, 500);
            } }, 600);
            return true;
        } catch (Exception e) { return false; }
    }
}
