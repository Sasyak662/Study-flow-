package app.studyflow.android;

import android.content.ComponentName;
import android.content.Context;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;

/**
 * "Pause blocked videos" switch (Notification access). StudyStarX never reads or stores notifications: the switch is
 * only how Android lets an app see which app is playing a video, so that during focus a blocked app's video in a
 * pop-up (floating) window can be paused, while everything else (study music, calls, UPI apps) keeps working.
 */
public class MediaWatch extends NotificationListenerService {

    static boolean enabled(Context c) {
        if (BuildConfig.PLAY) return false;
        try {
            String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
            return s != null && s.contains(new ComponentName(c, MediaWatch.class).flattenToString());
        } catch (Exception e) { return false; }
    }

    private static boolean playing(MediaController mc) {
        PlaybackState st = mc.getPlaybackState();
        if (st == null) return false;
        int s = st.getState();
        return s == PlaybackState.STATE_PLAYING || s == PlaybackState.STATE_BUFFERING || s == PlaybackState.STATE_FAST_FORWARDING;
    }

    /**
     * Pause what the blocked app pkg is playing.
     * Returns 1 if it was playing and got paused, 0 if it is not playing,
     * -1 if this can't be told (switch off), -2 if something else (an app that is not blocked) is playing too.
     */
    static int pauseApp(Context c, String pkg) {
        if (Build.VERSION.SDK_INT < 21 || !enabled(c)) return -1;
        try {
            MediaSessionManager m = (MediaSessionManager) c.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (m == null) return -1;
            java.util.List<MediaController> list = m.getActiveSessions(new ComponentName(c, MediaWatch.class));
            boolean hit = false, other = false;
            for (MediaController mc : list) {
                if (!playing(mc)) continue;
                if (pkg.equals(mc.getPackageName())) { mc.getTransportControls().pause(); hit = true; }
                else other = true;
            }
            return hit ? 1 : other ? -2 : 0;
        } catch (Exception e) { return -1; }
    }
}
