package test;
import android.app.Activity; import android.content.Intent; import android.media.MediaMetadata; import android.media.session.*; import android.os.Bundle; import android.widget.TextView;
/** Only for the emulator test: says it is a video app and is playing a video with the title it is given. */
public class Player extends Activity {
    MediaSession s; TextView t;
    @Override protected void onCreate(Bundle b) { super.onCreate(b); t = new TextView(this); t.setTextSize(30); t.setPadding(60, 300, 60, 0); setContentView(t); s = new MediaSession(this, "t"); s.setActive(true); play(getIntent()); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); play(i); }
    void play(Intent i) { String n = i.getStringExtra("title"); t.setText(n == null ? "Searching, nothing playing" : "Playing: " + n.replace('_', ' '));
        if (n != null) s.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, n.replace('_', ' ')).build());
        s.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PAUSE).setState(n == null ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_PLAYING, 0, 1f).build()); }
}
