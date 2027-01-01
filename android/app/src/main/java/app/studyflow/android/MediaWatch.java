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

    private static final java.util.regex.Pattern LESSON = java.util.regex.Pattern.compile("\\b(lessons?|lectures?|chapters?|class \\d+|grade \\d+|class (ix|x|xi|xii)|revision|revise|syllabus|exams?|one shot|explained|tutorials?|ncert|cbse|icse|igcse|gcse|a level|as level|jee|neet|upsc|board exam|past papers?|homework|study|maths?|mathematics|algebra|geometry|trigonometry|calculus|physics|chemistry|biology|science|history|geography|civics|economics|accounting|accountancy|business studies|commerce|grammar|essay|computer science|coding|programming|python|java)\\b");
    private static final java.util.regex.Pattern FUN = java.util.regex.Pattern.compile("\\b(prank|funny|comedy|meme|memes|gameplay|trailer|official (music )?video|song|vlog|reaction|roast)\\b");
    /**
     * "Study videos only": true when pkg is a video app that may stay open now. Nothing playing (searching for a lesson) is
     * fine; once a video plays, its title decides. Only the title of the playing video is read, and it never leaves the phone.
     */
    static boolean studyVideo(Context c, String pkg) {
        if (Build.VERSION.SDK_INT < 21 || !"com.google.android.youtube".equals(pkg) || !Lock.p(c).getBoolean("svid", false) || !enabled(c)) return false;
        try {
            MediaSessionManager m = (MediaSessionManager) c.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (m == null) return false;
            for (MediaController mc : m.getActiveSessions(new ComponentName(c, MediaWatch.class))) {
                if (!pkg.equals(mc.getPackageName()) || !playing(mc)) continue;
                android.media.MediaMetadata d = mc.getMetadata(); CharSequence t = d == null ? null : d.getText(android.media.MediaMetadata.METADATA_KEY_TITLE);
                return t == null || t.length() == 0 || isLesson(t.toString(), Lock.p(c).getString("svidWords", ""));
            }
            return true;
        } catch (Exception e) { return false; }
    }
    static boolean isLesson(String title, String words) {
        String t = title.toLowerCase(java.util.Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
        if (FUN.matcher(t).find()) return false;
        if (LESSON.matcher(t).find()) return true;
        for (String w : words.toLowerCase(java.util.Locale.ROOT).split("\n")) { w = w.replaceAll("[^\\p{L}\\p{N}]+", " ").trim(); if (w.length() >= 4 && (" " + t + " ").contains(" " + w + " ")) return true; }
        return false;
    }
}
