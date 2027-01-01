package app.studyflow.android;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

/** Full-screen focus page shown when a blocked app is opened (used when the focus overlay can't be drawn).
 *  Same design as the overlay: see ShieldUi. */
public class BlockedActivity extends Activity {
    private final Handler h = new Handler(Looper.getMainLooper());
    private ShieldUi ui;
    private final Runnable tick = new Runnable() { @Override public void run() { if (ui != null) ui.tick(BlockedActivity.this); h.postDelayed(this, 1000); } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { getWindow().setStatusBarColor(0xFF090C16); getWindow().setNavigationBarColor(0xFF090C16); } catch (Exception ignored) {}
        String pkg = getIntent().getStringExtra("pkg");
        ui = new ShieldUi(this, pkg == null ? "" : pkg, new ShieldUi.Actions() {
            @Override public void stay() { goHome(); }
            @Override public void open(String page) {
                try {
                    startActivity(new Intent(BlockedActivity.this, MainActivity.class).setAction(Intent.ACTION_VIEW)
                            .setData(android.net.Uri.parse(MainActivity.SITE + "/?app=android&go=" + page))
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
                } catch (Exception ignored) {}
                finish();
            }
        });
        setContentView(ui.root);
    }
    private void goHome() {
        try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) {}
        // not finished here: StudyStarX is right behind this screen and would show for a moment. onStop closes it once home is there.
        h.postDelayed(() -> { if (!isFinishing() && hasWindowFocus()) moveTaskToBack(true); }, 1200);
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String p = i.getStringExtra("pkg"); String o = getIntent().getStringExtra("pkg"); setIntent(i); if (p != null && !p.equals(o)) recreate(); }
    @Override protected void onResume() { super.onResume(); h.post(tick); WatchService.blockedScreenShowing(); h.postDelayed(cover, 420); }
    /** The cover stays until this screen is really drawn and in place, so nothing else can flash between the two. */
    private final Runnable cover = WatchService::blockedScreenDrawn;
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(tick); h.removeCallbacks(cover); WatchService.blockedScreenDrawn(); }
    /** Swiping up to the home screen (or switching apps) closes the focus screen, like any normal app. */
    @Override protected void onStop() { super.onStop(); WatchService.blockedScreenGone(); if (!isChangingConfigurations()) finish(); }
    @Override public void onBackPressed() { goHome(); }
}
