package app.studyflow.android;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.util.Locale;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;

/** StudyStarX website inside a WebView, plus a JavaScript bridge (window.SFNative) for native features. */
public class MainActivity extends Activity {
    static final String SITE = "https://" + BuildConfig.HOST;
    private static final int FILE_REQ = 41;
    private WebView web;
    private FrameLayout root;
    private int satDp = 0, sabDp = 0, salDp, sarDp;
    private TextToSpeech tts; private boolean ttsOk = false;
    private ProgressBar bar;
    private ValueCallback<Uri[]> fileCb;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Reminders.again(this); // a force-stop wipes the phone's alarms: set them again as soon as the app opens, even offline
        Lock.channels(this);
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        // no loading bar on top: the website shows its own launch animation
        root.setBackgroundColor(0xFF1238A8);
        web.setBackgroundColor(0xFF1238A8);
        setContentView(root);
        edgeToEdge();
        if (b == null) startIntro();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        WebView.setWebContentsDebuggingEnabled(false);
        s.setLoadWithOverviewMode(true);
        // Follow the phone's font size a little, but not so much that screens no longer fit (max 115%).
        float fontScale = getResources().getConfiguration().fontScale;
        s.setTextZoom(Math.max(85, Math.min(115, Math.round(fontScale * 100))));
        s.setUseWideViewPort(true);
        s.setCacheMode(isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
        s.setUserAgentString(s.getUserAgentString() + (BuildConfig.PLAY ? " StudyStarXPlay/1" : "") + " StudyFlowAndroid/1.0 StudyFlowLaunch/purple StudyFlowApp/" + appBuild());
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new Bridge(), "SFNative");
        // the phone's own Google voice for read-aloud (free, instant, works offline)
        try {
            tts = new TextToSpeech(this, st -> {
                if (st == TextToSpeech.SUCCESS) {
                    int r = tts.setLanguage(new Locale("en", "IN"));
                    if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.US);
                    ttsOk = true;
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) {}
                        @Override public void onDone(String id) { jsTts("done", id); }
                        @Override public void onError(String id) { jsTts("error", id); }
                        @Override public void onError(String id, int code) { jsTts("error", id); }
                    });
                }
            });
        } catch (Exception ignored) {}

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String host = u.getHost() == null ? "" : u.getHost();
                String scheme = u.getScheme() == null ? "" : u.getScheme();
                // While paying: the bank's page opens inside Razorpay's window, and UPI links open GPay, PhonePe and others.
                if (payOn && scheme.equals("https") && !r.isForMainFrame()) return false;
                if (!scheme.equals("https") && !scheme.equals("http")) { openApp(u.toString()); return true; }
                boolean ours = isOurHost(host);
                boolean payment = host.equals("accounts.google.com") || !BuildConfig.PLAY && (host.equals("razorpay.com") || host.endsWith(".razorpay.com"));
                // nothing is sold or installed from inside the Google Play version
                if (BuildConfig.PLAY && (host.endsWith("razorpay.com") || host.equals("rzp.io") || ours && u.getPath() != null && (u.getPath().startsWith("/pricing") || u.getPath().endsWith(".apk")))) return true;
                // a link to our newer address: open it at the address this app uses, where the student is signed in
                if (scheme.equals("https") && ours && r.isForMainFrame() && !SITE.equals("https://" + host) && (BuildConfig.PLAY || host.endsWith("studystarx.app"))) { v.loadUrl(here(u)); return true; }
                if (scheme.equals("https") && (ours || payment)) {
                    if (u.getPath() != null && u.getPath().endsWith(".apk")) { openOutside(u); return true; }
                    return false;
                }
                openOutside(u);
                return true;
            }
            // No internet and nothing saved yet: our own page with a "Try again" button, not the browser's error page.
            @Override public void onReceivedError(WebView v, WebResourceRequest q, android.webkit.WebResourceError e) {
                if (q.isForMainFrame()) { loadFailed = true; showOffline(); }
            }
            // The phone ran out of memory and closed the web part: open the app again instead of closing with an error.
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                if (v != web) return true;
                dead = true; root.removeView(web); try { web.destroy(); } catch (Exception ignored) {}
                long now = android.os.SystemClock.elapsedRealtime(); boolean again = lastGone > 0 && now - lastGone < 15000; lastGone = now;
                if (again) finish(); else recreate();
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, Bitmap f) { loadFailed = false; curUrl = url; if (payOn) setPay(false); }
            @Override public void doUpdateVisitedHistory(WebView v, String url, boolean reload) { curUrl = url; }
            @Override public void onPageFinished(WebView v, String url) { CookieManager.getInstance().flush(); tryAuth(); pushInsets(); if (!loadFailed) hideOffline(); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // Only while paying: the bank's own page (card OTP, net banking) opens in a sheet over the app and closes by itself.
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, android.os.Message msg) {
                if (!payOn) return false;
                closeBank();
                WebView w = new WebView(MainActivity.this);
                WebSettings ws = w.getSettings();
                ws.setJavaScriptEnabled(true); ws.setDomStorageEnabled(true); ws.setAllowFileAccess(false); ws.setAllowContentAccess(false);
                ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
                w.setWebViewClient(new WebViewClient() {
                    @Override public boolean shouldOverrideUrlLoading(WebView x, WebResourceRequest q) {
                        String sc = q.getUrl().getScheme();
                        if ("https".equals(sc)) return false;
                        if (!"http".equals(sc)) openApp(q.getUrl().toString());
                        return true;
                    }
                });
                w.setWebChromeClient(new WebChromeClient() { @Override public void onCloseWindow(WebView x) { closeBank(); } });
                showBank(w);
                ((WebView.WebViewTransport) msg.obj).setWebView(w);
                msg.sendToTarget();
                return true;
            }
            // no grey "play" picture before the opening video starts
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }

            @Override public void onProgressChanged(WebView v, int p) { }
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(() -> {
                    Uri o = req.getOrigin();
                    if (o == null || !"https".equals(o.getScheme()) || !isOurHost(o.getHost() == null ? "" : o.getHost())) { req.deny(); return; }
                    java.util.List<String> want = new java.util.ArrayList<>();
                    for (String r : req.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) || PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) want.add(r);
                    }
                    if (want.isEmpty()) { req.deny(); return; }
                    java.util.List<String> need = new java.util.ArrayList<>();
                    if (want.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.CAMERA);
                    if (want.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
                    if (need.isEmpty()) { req.grant(want.toArray(new String[0])); return; }
                    pendingMedia = req; pendingWant = want.toArray(new String[0]);
                    requestPermissions(need.toArray(new String[0]), 8);
                });
            }
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb; camUri = null;
                pickMany = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE; pickTypes = params.getAcceptTypes();
                // "Take a photo" opens the camera (after asking once); every other button opens the phone's files and photos
                if (params.isCaptureEnabled()) {
                    if (BuildConfig.PLAY || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) openCamera(); // the Play version asks for no camera permission: the phone's own camera app takes the photo
                    else requestPermissions(new String[]{Manifest.permission.CAMERA}, 9);
                } else openPicker();
                return true;
            }
        });
        web.setDownloadListener((url, ua, cd, mime, len) -> openOutside(Uri.parse(url)));

        // Notification permission is asked inside the StudyStarX setup survey, with an explanation.

        if (b == null || web.restoreState(b) == null) web.loadUrl(startUrl(getIntent()));
        takeAuth(getIntent());
    }

    // ---- Google sign-in: Google does not allow its sign-in inside app web views, so it happens in the phone's browser.
    // The website then opens studystarx://auth?code=... and we pass that one-time code to the page, which swaps it for a session.
    private String pendingAuth = null;
    private int authTries = 0;
    private boolean takeAuth(Intent i) {
        Uri d = i == null ? null : i.getData();
        if (d == null || !"studystarx".equals(d.getScheme()) || !"auth".equals(d.getHost())) return false;
        String c = d.getQueryParameter("code");
        if (c == null || !c.matches("[a-f0-9]{16,64}")) return true;
        pendingAuth = c; authTries = 0; tryAuth();
        return true;
    }
    private void tryAuth() {
        if (pendingAuth == null || web == null) return;
        final String c = pendingAuth;
        web.evaluateJavascript("(window.sfAppAuth?(sfAppAuth('" + c + "'),'ok'):'no')", v -> {
            if (v != null && v.contains("ok")) { if (c.equals(pendingAuth)) pendingAuth = null; }
            else if (authTries++ < 30) web.postDelayed(this::tryAuth, 700);
        });
    }

    /** The same page at the address this app uses. */
    private static String here(Uri u) {
        String p = u.getEncodedPath() == null ? "/" : u.getEncodedPath();
        return SITE + (p.startsWith("/") ? p : "/" + p) + (u.getEncodedQuery() == null ? "" : "?" + u.getEncodedQuery());
    }

    // ---- No internet
    private boolean loadFailed = false, dead = false; private static long lastGone = 0; private View offline;
    private final Runnable retry = new Runnable() { @Override public void run() { if (offline == null || dead) return; if (isOnline()) again(); else root.postDelayed(this, 3000); } };
    private void again() { if (web == null || dead) return; web.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT); String u = web.getUrl(); web.loadUrl(u != null && u.startsWith(SITE) ? u : startUrl(getIntent())); }
    private void showOffline() {
        dropIntro();
        if (offline != null) return;
        float k = getResources().getDisplayMetrics().density;
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setGravity(android.view.Gravity.CENTER); box.setBackgroundColor(0xFF1238A8); box.setClickable(true);
        int g = (int) (28 * k); box.setPadding(g, g, g, g);
        android.widget.TextView t = new android.widget.TextView(this); t.setText("No internet"); t.setTextSize(26); t.setTextColor(0xFFFFFFFF); t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); t.setGravity(android.view.Gravity.CENTER);
        android.widget.TextView m = new android.widget.TextView(this); m.setText("StudyStarX needs the internet the first time you open it. Turn on Wi-Fi or mobile data, then try again."); m.setTextSize(16); m.setTextColor(0xFFDCE6FF); m.setGravity(android.view.Gravity.CENTER); m.setPadding(0, g / 3, 0, g);
        android.widget.TextView b = new android.widget.TextView(this); b.setText("Try again"); b.setTextSize(17); b.setTextColor(0xFF1238A8); b.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); b.setGravity(android.view.Gravity.CENTER); b.setMinHeight((int) (52 * k)); b.setPadding(g, 0, g, 0);
        android.graphics.drawable.GradientDrawable w = new android.graphics.drawable.GradientDrawable(); w.setColor(0xFFFFFFFF); w.setCornerRadius(16 * k); b.setBackground(w);
        b.setContentDescription("Try again"); b.setOnClickListener(v -> again());
        android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(-2, -2);
        box.addView(t, new android.widget.LinearLayout.LayoutParams(-1, -2)); box.addView(m, new android.widget.LinearLayout.LayoutParams(-1, -2)); box.addView(b, lp);
        web.setVisibility(View.INVISIBLE); offline = box; root.addView(box, new FrameLayout.LayoutParams(-1, -1));
        root.postDelayed(retry, 3000);
    }
    private void hideOffline() { root.removeCallbacks(retry); if (offline != null) { root.removeView(offline); offline = null; if (!dead) web.setVisibility(View.VISIBLE); } }

    // ---- Photos and files
    private Uri camUri; private boolean pickMany = false; private String[] pickTypes;
    private void noFile() { ValueCallback<Uri[]> c = fileCb; fileCb = null; camUri = null; if (c != null) c.onReceiveValue(null); }
    private void openCamera() {
        try {
            java.io.File dir = FilesProvider.dir(this), old[] = dir.listFiles();
            if (old != null) for (java.io.File f : old) if (f.getName().startsWith("cam_") && System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
            String n = "cam_" + System.currentTimeMillis() + ".jpg";
            camUri = Uri.parse("content://" + FilesProvider.AUTH + "/" + n);
            Intent i = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, camUri);
            i.setClipData(android.content.ClipData.newRawUri("", camUri));
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(i, FILE_REQ);
        } catch (Exception e) { camUri = null; openPicker(); } // no camera app: choose a photo instead
    }
    private void openPicker() {
        try {
            java.util.LinkedHashSet<String> t = new java.util.LinkedHashSet<>();
            if (pickTypes != null) for (String x : pickTypes) for (String y : String.valueOf(x).split(",")) {
                y = y.trim().toLowerCase(Locale.ROOT); if (y.isEmpty()) continue;
                if (y.startsWith(".")) y = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(y.substring(1));
                if (y != null && y.contains("/")) t.add(y);
            }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(t.size() == 1 ? t.iterator().next() : "*/*");
            if (t.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, t.toArray(new String[0]));
            if (pickMany) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            startActivityForResult(i, FILE_REQ);
        } catch (Exception e) { noFile(); }
    }

    private String startUrl(Intent i) {
        Uri d = i == null ? null : i.getData();
        if (d != null && "https".equals(d.getScheme()) && isOurHost(d.getHost() == null ? "" : d.getHost())) return here(d);
        return SITE + "/?app=android";
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (takeAuth(i)) return;
        // a tapped reminder: the app is already open, so only the right page is opened, without loading everything again
        String go = i == null ? null : i.getStringExtra("go");
        if (go != null && go.matches("[a-z]{1,20}") && web.getUrl() != null && web.getUrl().startsWith(SITE)) {
            web.evaluateJavascript("(function(){if(window.sfOpen){sfOpen('" + go + "');return 1}return 0})()", v -> { if (!"1".equals(v)) web.loadUrl(startUrl(i)); });
            return;
        }
        if (i != null && i.getData() != null) web.loadUrl(startUrl(i));
    }

    private boolean isOnline() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (cm == null) return true;
        NetworkInfo n = cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }

    // ---- Paying inside the app
    volatile boolean payOn = false;
    private android.app.Dialog bank; private WebView bankWeb;
    private void showBank(WebView w) {
        android.app.Dialog d = new android.app.Dialog(this, android.R.style.Theme_Material_Light_NoActionBar);
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setBackgroundColor(0xFFFFFFFF); box.setFitsSystemWindows(true);
        android.widget.TextView x = new android.widget.TextView(this);
        x.setText("✕   Close payment page"); x.setTextSize(16); x.setTextColor(0xFFFFFFFF); x.setBackgroundColor(0xFF1D4ED8);
        int g = (int) (16 * getResources().getDisplayMetrics().density); x.setPadding(g, g, g, g);
        x.setOnClickListener(v -> closeBank());
        box.addView(x, new android.widget.LinearLayout.LayoutParams(-1, -2));
        box.addView(w, new android.widget.LinearLayout.LayoutParams(-1, 0, 1f));
        d.setContentView(box);
        d.setOnKeyListener((di, code, ev) -> {
            if (code != android.view.KeyEvent.KEYCODE_BACK) return false;
            if (ev.getAction() == android.view.KeyEvent.ACTION_UP) { if (w.canGoBack()) w.goBack(); else closeBank(); }
            return true;
        });
        d.setOnDismissListener(di -> { if (bankWeb == w) { bankWeb = null; bank = null; } w.post(() -> { try { box.removeView(w); w.destroy(); } catch (Exception ignored) {} }); });
        bank = d; bankWeb = w;
        try { d.show(); if (d.getWindow() != null) { d.getWindow().setLayout(-1, -1); d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE); } } catch (Exception ignored) {}
    }
    private void closeBank() { android.app.Dialog d = bank; if (d != null) try { d.dismiss(); } catch (Exception ignored) {} }
    void setPay(boolean want) {
        final boolean on = want && !BuildConfig.PLAY;
        payOn = on;
        runOnUiThread(() -> { try { web.getSettings().setSupportMultipleWindows(on); web.getSettings().setJavaScriptCanOpenWindowsAutomatically(on); } catch (Exception ignored) {} if (!on) closeBank(); });
    }
    /** Opens another app from a link (upi://, phonepe://, intent://...). A web page can only start a normal, public screen of that app. */
    private void openApp(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) {
                i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE); i.setComponent(null); i.setSelector(null);
                i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                String back = i.getStringExtra("browser_fallback_url");
                try { startActivity(i); }
                catch (ActivityNotFoundException e) { if (back != null && back.startsWith("https://")) openOutside(Uri.parse(back)); else noApp(); }
                return;
            }
            Uri u = Uri.parse(url); String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
            if (sc.equals("file") || sc.equals("content") || sc.equals("javascript") || sc.equals("data")) return;
            i = new Intent(Intent.ACTION_VIEW, u); i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (ActivityNotFoundException e) { noApp(); } catch (Exception ignored) {}
    }
    private void noApp() { if (payOn) android.widget.Toast.makeText(this, "That app isn't on this phone. Please choose another way to pay.", android.widget.Toast.LENGTH_LONG).show(); }

    private void openOutside(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == FILE_REQ && fileCb != null) {
            java.util.List<Uri> got = new java.util.ArrayList<>();
            if (res == RESULT_OK) {
                if (camUri != null) { java.io.File f = new java.io.File(FilesProvider.dir(this), String.valueOf(camUri.getLastPathSegment())); if (f.length() > 0) got.add(camUri); }
                else if (data != null && data.getClipData() != null) for (int n = 0; n < data.getClipData().getItemCount(); n++) { Uri u = data.getClipData().getItemAt(n).getUri(); if (u != null) got.add(u); }
                else if (data != null && data.getData() != null) got.add(data.getData());
            }
            ValueCallback<Uri[]> c = fileCb; fileCb = null; camUri = null;
            c.onReceiveValue(got.isEmpty() ? null : got.toArray(new Uri[0]));
        }
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); if (!dead) web.saveState(o); }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onResume() { super.onResume(); front = true; if (!dead) web.onResume(); if (Lock.active(this)) WatchService.start(this); }
    @Override protected void onPause() { front = false; if (!dead) web.onPause(); super.onPause(); }

    /** Methods the website can call as window.SFNative.*  */
    static volatile boolean front = false;
    volatile String curUrl = "";
    PermissionRequest pendingMedia; String[] pendingWant;
    static boolean isOurHost(String h) { return h.equals("studystarx.app") || h.equals("www.studystarx.app") || h.equals("study-flow-app-ecru.vercel.app") || h.equals("studystarx-app.vercel.app"); }
    /** The JavaScript bridge only works while our own website is open (never on payment or other pages). */
    int appBuild() {
        try { android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); return Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode; } catch (Exception e) { return 28; }
    }
    boolean trusted() {
        if (payOn) return false; // the bank's and Razorpay's pages are on the screen now
        return onOurPage();
    }
    boolean onOurPage() {
        try { Uri u = Uri.parse(curUrl); return "https".equals(u.getScheme()) && isOurHost(u.getHost() == null ? "" : u.getHost()); } catch (Exception e) { return false; }
    }
    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == 9 && fileCb != null) { if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) openCamera(); else openPicker(); return; }
        if (code == 8 && pendingMedia != null) {
            boolean ok = true; for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) ok = false;
            if (ok) pendingMedia.grant(pendingWant); else pendingMedia.deny();
            pendingMedia = null; pendingWant = null;
        }
    }
    private void jsTts(String what, String id) {
        runOnUiThread(() -> { try { web.evaluateJavascript("window.sfTtsEvent&&sfTtsEvent('" + what + "','" + (id == null ? "" : id.replaceAll("[^A-Za-z0-9_]", "")) + "')", null); } catch (Exception ignored) {} });
    }
    @Override protected void onDestroy() { dropIntro(); try { if (chimeMp != null) chimeMp.release(); } catch (Exception ignored) {} try { if (tts != null) { tts.stop(); tts.shutdown(); } } catch (Exception ignored) {} super.onDestroy(); }
    // ---- Google sign-in inside the app: the phone's Google account sheet (Credential Manager). The ID token goes to the
    //      website's own Google sign-in, which checks it with Google. If the sheet can't run, the page falls back to the browser.
    private void googleJs(String fn, String arg) {
        try { web.evaluateJavascript("window." + fn + "&&" + fn + "(" + org.json.JSONObject.quote(arg) + ")", null); } catch (Exception ignored) {}
    }
    private void nativeGoogle(String clientId) {
        try {
            if (clientId == null || !clientId.matches("[A-Za-z0-9._-]{10,200}")) { googleJs("sfGoogleNativeFail", "setup"); return; }
            com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption opt =
                    new com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption.Builder(clientId).build();
            androidx.credentials.GetCredentialRequest req = new androidx.credentials.GetCredentialRequest.Builder().addCredentialOption(opt).build();
            androidx.credentials.CredentialManager.create(this).getCredentialAsync(this, req, null, this::runOnUiThread,
                    new androidx.credentials.CredentialManagerCallback<androidx.credentials.GetCredentialResponse, androidx.credentials.exceptions.GetCredentialException>() {
                        @Override public void onResult(androidx.credentials.GetCredentialResponse r) {
                            try {
                                androidx.credentials.Credential c = r.getCredential();
                                if (c instanceof androidx.credentials.CustomCredential && com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                    String tok = com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
                                    googleJs("sfGoogleNative", tok); return;
                                }
                            } catch (Exception ignored) {}
                            googleJs("sfGoogleNativeFail", "type");
                        }
                        @Override public void onError(androidx.credentials.exceptions.GetCredentialException e) {
                            android.util.Log.w("SXGoogle", "sheet failed: " + e.getType() + " " + e.getMessage());
                            googleJs("sfGoogleNativeFail", e instanceof androidx.credentials.exceptions.GetCredentialCancellationException ? "cancel" : "error");
                        }
                    });
        } catch (Throwable t) { android.util.Log.w("SXGoogle", "sheet unavailable: " + t); googleJs("sfGoogleNativeFail", "error"); }
    }

    // ---- Edge to edge (like other apps): the page is drawn behind the clock/battery bar and the gesture bar.
    //      The bar sizes go to the page as CSS variables --sat / --sab, which its header and tab bar use as padding.
    @SuppressWarnings("deprecation")
    private void edgeToEdge() {
        android.view.Window w = getWindow();
        try {
            w.setStatusBarColor(0); w.setNavigationBarColor(0);
            if (Build.VERSION.SDK_INT >= 29) { w.setStatusBarContrastEnforced(false); w.setNavigationBarContrastEnforced(false); }
            if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams lp = w.getAttributes(); lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; w.setAttributes(lp); }
            if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
            else root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        } catch (Exception ignored) {}
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            float d = getResources().getDisplayMetrics().density;
            int top, bottom, left, right, ime = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets b = ins.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                top = b.top; bottom = b.bottom; left = b.left; right = b.right; ime = ins.getInsets(android.view.WindowInsets.Type.ime()).bottom;
            } else {
                top = ins.getSystemWindowInsetTop(); bottom = ins.getSystemWindowInsetBottom(); left = ins.getSystemWindowInsetLeft(); right = ins.getSystemWindowInsetRight();
                if (bottom > 120 * d) { ime = bottom; }          // the keyboard is open
            }
            // keyboard open: shrink the page above it (adjustResize does not do this once edge to edge)
            int pad = ime > 0 ? ime : 0;
            if (root.getPaddingBottom() != pad) root.setPadding(0, 0, 0, pad);
            int t = Math.round(top / d), b2 = ime > 0 ? 0 : Math.round(bottom / d);
            int l = Math.round(left / d), r2 = Math.round(right / d); // a camera at the side of a tablet held sideways
            if (t != satDp || b2 != sabDp || l != salDp || r2 != sarDp) { satDp = t; sabDp = b2; salDp = l; sarDp = r2; pushInsets(); }
            return ins;
        });
        root.requestApplyInsets();
    }
    private void pushInsets() {
        if (web == null) return;
        final String js = "(function(){var r=document.documentElement;r.style.setProperty('--sat','" + satDp + "px');r.style.setProperty('--sab','" + sabDp + "px');r.style.setProperty('--sal','" + salDp + "px');r.style.setProperty('--sar','" + sarDp + "px');r.classList.add('sf-edge')})()";
        runOnUiThread(() -> { try { web.evaluateJavascript(js, null); } catch (Exception ignored) {} });
    }
    /** The page says whether the area under the clock bar / gesture bar is light, so the icons there stay readable. */
    @SuppressWarnings("deprecation")
    private void setBarIcons(boolean lightTop, boolean lightBottom) {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController c = getWindow().getInsetsController();
                if (c == null) return;
                int L1 = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, L2 = android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance((lightTop ? L1 : 0) | (lightBottom ? L2 : 0), L1 | L2);
            } else if (Build.VERSION.SDK_INT >= 23) {
                int f = root.getSystemUiVisibility();
                f = lightTop ? (f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
                if (Build.VERSION.SDK_INT >= 26) f = lightBottom ? (f | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                root.setSystemUiVisibility(f);
            }
        } catch (Exception ignored) {}
    }


    // ---- Opening animation, played by the phone itself (smooth even while the website is still starting up).
    //      The website underneath skips its own opening video while this one shows, and says when it is ready.
    private FrameLayout introBox; private android.view.TextureView introV;
    private android.media.MediaPlayer introMp, chimeMp;
    private volatile boolean introOn = false; private boolean introEnded = false, webReady = false, introDone = false;
    private void startIntro() {
        try {
            android.content.SharedPreferences p = getSharedPreferences("sfintro", MODE_PRIVATE);
            if ("classic".equals(p.getString("mode", "video"))) return;
            final boolean sound = !"off".equals(p.getString("sound", "on"));
            boolean land = getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            final int res = land ? R.raw.intro_l : R.raw.intro_p;
            introOn = true;
            introBox = new FrameLayout(this);
            introBox.setBackgroundColor(0xFF1238A8);
            introBox.setClickable(true);
            introV = new android.view.TextureView(this);
            introBox.addView(introV, new FrameLayout.LayoutParams(-1, -1));
            root.addView(introBox, new FrameLayout.LayoutParams(-1, -1));
            introV.setSurfaceTextureListener(new android.view.TextureView.SurfaceTextureListener() {
                @Override public void onSurfaceTextureAvailable(android.graphics.SurfaceTexture st, int w, int h) {
                    try {
                        introMp = new android.media.MediaPlayer();
                        android.content.res.AssetFileDescriptor afd = getResources().openRawResourceFd(res);
                        introMp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        afd.close();
                        introMp.setSurface(new android.view.Surface(st));
                        introMp.setVolume(0f, 0f);
                        introMp.setOnPreparedListener(mp -> {
                            fitIntro(mp.getVideoWidth(), mp.getVideoHeight());
                            mp.start();
                            if (sound) try { chimeMp = android.media.MediaPlayer.create(MainActivity.this, R.raw.intro_chime); if (chimeMp != null) { chimeMp.setVolume(.8f, .8f); chimeMp.setOnCompletionListener(c -> { try { c.release(); } catch (Exception ignored) {} chimeMp = null; }); chimeMp.start(); } } catch (Exception ignored) {}
                        });
                        introMp.setOnCompletionListener(mp -> { introEnded = true; endIntro(); });
                        introMp.setOnErrorListener((mp, a, c) -> { introEnded = true; endIntro(); return true; });
                        introMp.prepareAsync();
                    } catch (Exception e) { introEnded = true; endIntro(); }
                }
                @Override public void onSurfaceTextureSizeChanged(android.graphics.SurfaceTexture st, int w, int h) { if (introMp != null) try { fitIntro(introMp.getVideoWidth(), introMp.getVideoHeight()); } catch (Exception ignored) {} }
                @Override public boolean onSurfaceTextureDestroyed(android.graphics.SurfaceTexture st) { return true; }
                @Override public void onSurfaceTextureUpdated(android.graphics.SurfaceTexture st) {}
            });
            // never stuck: the video ends within ~2 s; the website gets up to 6 s more to say it is ready
            root.postDelayed(() -> { introEnded = true; endIntro(); }, 3500);
            root.postDelayed(() -> { introEnded = true; webReady = true; endIntro(); }, 8000);
        } catch (Exception e) { introOn = false; dropIntro(); }
    }
    private void fitIntro(int vw, int vh) {
        if (introV == null || vw <= 0 || vh <= 0) return;
        float W = introV.getWidth(), H = introV.getHeight();
        if (W <= 0 || H <= 0) return;
        float vr = (float) vw / vh, r = W / H, sx = 1f, sy = 1f;
        if (vr > r) sx = vr / r; else sy = r / vr;
        android.graphics.Matrix m = new android.graphics.Matrix();
        m.setScale(sx, sy, W / 2f, H / 2f);
        introV.setTransform(m);
    }
    private void endIntro() {
        runOnUiThread(() -> {
            if (introDone || !introEnded || !webReady || introBox == null) return;
            introDone = true;
            introBox.animate().alpha(0f).setDuration(350).setInterpolator(new android.view.animation.DecelerateInterpolator()).withEndAction(this::dropIntro).start();
        });
    }
    private void dropIntro() {
        try { if (introBox != null) root.removeView(introBox); } catch (Exception ignored) {}
        introBox = null; introV = null;
        try { if (introMp != null) introMp.release(); } catch (Exception ignored) {}
        introMp = null;
    }

    class Bridge {
        @JavascriptInterface public boolean isApp() { return true; }
        /** "play" in the Google Play version: the website then shows nothing for sale. */
        @JavascriptInterface public String store() { return BuildConfig.PLAY ? "play" : ""; }
        /** true while this app plays the opening animation itself (the website then skips its own). */
        @JavascriptInterface public boolean nativeIntro() { return introOn; }
        /** the website is drawn and ready: the opening animation can fade away once it has finished. */
        @JavascriptInterface public void introReady() { webReady = true; endIntro(); }
        /** the opening-animation settings from the website ("video"/"classic", sound "on"/"off"), for the next start. */
        @JavascriptInterface public void introPrefs(String mode, String sound) {
            try { getSharedPreferences("sfintro", MODE_PRIVATE).edit().putString("mode", "classic".equals(mode) ? "classic" : "video").putString("sound", "off".equals(sound) ? "off" : "on").apply(); } catch (Exception ignored) {}
        }
        @JavascriptInterface public boolean ttsReady() { return ttsOk; }
        /** Speak one piece of text. gender "boy"/"girl" picks a matching voice when the phone has one. Ends with sfTtsEvent('done', id). */
        @JavascriptInterface public boolean ttsSpeak(String text, String id, float rate, String gender) {
            if (!ttsOk || tts == null) return false;
            try {
                tts.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
                try {
                    Voice best = null; int bestScore = -1;
                    for (Voice v : tts.getVoices()) {
                        Locale l = v.getLocale(); if (l == null || !"en".equals(l.getLanguage())) continue;
                        if (v.isNetworkConnectionRequired() && v.getQuality() < Voice.QUALITY_VERY_HIGH) continue;
                        String n = v.getName().toLowerCase(Locale.ROOT); int sc = v.getQuality() / 100;
                        if ("IN".equals(l.getCountry())) sc += 30; else if ("US".equals(l.getCountry()) || "GB".equals(l.getCountry())) sc += 10;
                        boolean male = n.contains("male") && !n.contains("female") || n.matches(".*-(iod|iol|iom|rjs|ene|end|enf|mal)-.*");
                        if ("boy".equals(gender) == male) sc += 20;
                        if (v.getFeatures() != null && v.getFeatures().contains("notInstalled")) sc -= 100;
                        if (sc > bestScore) { bestScore = sc; best = v; }
                    }
                    if (best != null) tts.setVoice(best);
                } catch (Exception ignored) {}
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void ttsStop() { try { if (tts != null) tts.stop(); } catch (Exception ignored) {} }
        @JavascriptInterface public boolean canGoogle() { return true; }
        @JavascriptInterface public void barStyle(boolean lightTop, boolean lightBottom) { runOnUiThread(() -> setBarIcons(lightTop, lightBottom)); }
        @JavascriptInterface public void edgeAgain() { pushInsets(); }
        @JavascriptInterface public void googleSignIn() { runOnUiThread(() -> openOutside(Uri.parse(SITE + "/?appgoogle=1"))); }
        /** Google's own sign-in panel inside the app (no browser). Calls back sfGoogleNative(idToken) or sfGoogleNativeFail(why). */
        @JavascriptInterface public void googleNative(String clientId) { runOnUiThread(() -> nativeGoogle(clientId)); }
        @JavascriptInterface public boolean blockerReady() { return Lock.ready(MainActivity.this); }
        /** Which permissions the focus lock has: {"usage":..,"overlay":..,"acc":..,"battery":..,"xiaomi":..,"ready":..} */
        @JavascriptInterface public String permState() {
            Activity a = MainActivity.this;
            try {
                org.json.JSONObject o = new org.json.JSONObject();
                o.put("usage", Lock.hasUsage(a)); o.put("overlay", Lock.hasOverlay(a)); o.put("acc", Lock.serviceEnabled(a));
                o.put("battery", BuildConfig.PLAY || Lock.batteryOk(a)); if (!BuildConfig.PLAY) o.put("media", MediaWatch.enabled(a)); o.put("xiaomi", Lock.isXiaomi()); o.put("ready", Lock.ready(a));
                o.put("sdk", Build.VERSION.SDK_INT); o.put("v", 8);
                o.put("watch", WatchService.running && System.currentTimeMillis() - WatchService.lastPoll < 8000);
                o.put("events", WatchService.events); o.put("blocks", WatchService.blocks);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void openPerm(String which) {
            if (!trusted()) return;
            runOnUiThread(() -> {
                Uri me = Uri.parse("package:" + getPackageName());
                Intent i;
                if ("usage".equals(which)) {
                    i = new Intent(android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS);
                    if (Build.VERSION.SDK_INT >= 29) i.setData(me);
                } else if ("overlay".equals(which)) {
                    i = new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, me);
                } else if ("battery".equals(which)) {
                    i = new Intent(BuildConfig.PLAY ? android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS : android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me);
                } else if ("popup".equals(which)) {
                    i = new Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", getPackageName());
                } else if ("media".equals(which)) {
                    if (Build.VERSION.SDK_INT >= 30) i = new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                            .putExtra(android.provider.Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new android.content.ComponentName(getPackageName(), MediaWatch.class.getName()).flattenToString());
                    else i = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
                } else if ("acc".equals(which)) {
                    i = new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS);
                } else {
                    i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me);
                }
                if (GuideActivity.open(MainActivity.this, which, i)) return;
                try { startActivity(i); } catch (Exception e) {
                    // some phones don't support the direct page: fall back to the general one / App info
                    try {
                        if ("usage".equals(which)) startActivity(new Intent(android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS));
                        else if ("media".equals(which)) startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
                        else startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me));
                    } catch (Exception ignored) {}
                }
            });
        }
        /** Which of the given app names are installed: {"youtube":["YouTube"],...} -> {"youtube":true,...} */
        @JavascriptInterface public String installed(String json) {
            try {
                org.json.JSONObject in = new org.json.JSONObject(json == null ? "{}" : json), out = new org.json.JSONObject();
                java.util.Iterator<String> it = in.keys();
                while (it.hasNext()) { String k = it.next(); out.put(k, !Lock.resolve(MainActivity.this, in.getJSONArray(k).toString()).isEmpty()); }
                return out.toString();
            } catch (Exception e) { return "{}"; }
        }
        /** The running lock: {"until":ms,"strict":bool,"apps":["YouTube",...],"extra":n} */
        /** Starts the watcher again if a lock is running but the watcher is not (e.g. permission was just granted). */
        @JavascriptInterface public void ensureWatch() {
            if (!trusted()) return;
            if (Lock.active(MainActivity.this)) WatchService.start(MainActivity.this);
        }
        @JavascriptInterface public String lockInfo() {
            Activity a = MainActivity.this;
            try {
                org.json.JSONObject o = new org.json.JSONObject();
                o.put("until", Lock.active(a) ? Lock.until(a) : 0); o.put("strict", Lock.strict(a)); o.put("pause", Lock.pausedUntil(a));
                org.json.JSONArray names = new org.json.JSONArray();
                java.util.Set<String> all = Lock.session(a); all.addAll(Lock.blocked(a));
                PackageManager pm = getPackageManager();
                for (String pkg : all) { try { names.put(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()); } catch (Exception ignored) {} }
                o.put("apps", names); o.put("chosen", Lock.blocked(a).size());
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        /** The phone's most-used apps over the last few days (needs Usage access): [{"label":"YouTube","pkg":"com.google...","mins":540},...] */
        @JavascriptInterface public String topApps(int days) {
            try {
                android.app.usage.UsageStatsManager um = (android.app.usage.UsageStatsManager) getSystemService(android.content.Context.USAGE_STATS_SERVICE);
                if (um == null) return "[]";
                long end = System.currentTimeMillis(), start = end - Math.max(1, Math.min(30, days)) * 86400000L;
                java.util.Map<String, android.app.usage.UsageStats> m = um.queryAndAggregateUsageStats(start, end);
                if (m == null || m.isEmpty()) return "[]";
                PackageManager pm = getPackageManager();
                java.util.Set<String> launch = new java.util.HashSet<>(), homes = new java.util.HashSet<>();
                for (android.content.pm.ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) launch.add(r.activityInfo.packageName);
                for (android.content.pm.ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) homes.add(r.activityInfo.packageName);
                java.util.List<android.app.usage.UsageStats> list = new java.util.ArrayList<>();
                for (android.app.usage.UsageStats u : m.values()) {
                    String pkg = u.getPackageName();
                    if (pkg == null || !launch.contains(pkg) || homes.contains(pkg) || pkg.equals(getPackageName())) continue;
                    if (pkg.equals("com.android.settings") || pkg.contains("dialer") || pkg.contains("contacts") || pkg.contains("camera") || pkg.contains("clock") || pkg.contains("calculator")) continue;
                    if (u.getTotalTimeInForeground() < 60000) continue;
                    list.add(u);
                }
                java.util.Collections.sort(list, (a, b) -> Long.compare(b.getTotalTimeInForeground(), a.getTotalTimeInForeground()));
                org.json.JSONArray out = new org.json.JSONArray();
                for (int i = 0; i < list.size() && i < 6; i++) {
                    android.app.usage.UsageStats u = list.get(i);
                    org.json.JSONObject o = new org.json.JSONObject();
                    String label = u.getPackageName();
                    try { label = pm.getApplicationLabel(pm.getApplicationInfo(u.getPackageName(), 0)).toString(); } catch (Exception ignored) {}
                    o.put("label", label); o.put("pkg", u.getPackageName()); o.put("mins", u.getTotalTimeInForeground() / 60000L);
                    out.put(o);
                }
                return out.toString();
            } catch (Exception e) { return "[]"; }
        }
        /** An app's real icon as a small PNG "data:" picture (48 dp), for the app lists on the Focus Lock page. */
        @JavascriptInterface public String appIcon(String pkg) {
            try {
                android.graphics.drawable.Drawable d = getPackageManager().getApplicationIcon(pkg);
                int px = Math.round(48 * getResources().getDisplayMetrics().density);
                android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(px, px, android.graphics.Bitmap.Config.ARGB_8888);
                android.graphics.Canvas cv = new android.graphics.Canvas(b);
                d.setBounds(0, 0, px, px); d.draw(cv);
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
                b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, o);
                return "data:image/png;base64," + android.util.Base64.encodeToString(o.toByteArray(), android.util.Base64.NO_WRAP);
            } catch (Exception e) { return ""; }
        }
        /** Every app with a home-screen icon: [{"pkg":"..","label":"YouTube","on":true}] (on = always blocked in focus). */
        @JavascriptInterface public String allApps() {
            try {
                PackageManager pm = getPackageManager();
                java.util.Set<String> on = Lock.blocked(MainActivity.this);
                java.util.TreeMap<String, String> byName = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
                for (android.content.pm.ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
                    String pkg = r.activityInfo.packageName;
                    if (pkg.equals(getPackageName()) || Lock.isPay(pkg)) continue;
                    byName.put(String.valueOf(r.loadLabel(pm)) + "\u0000" + pkg, pkg);
                }
                org.json.JSONArray out = new org.json.JSONArray();
                for (java.util.Map.Entry<String, String> en : byName.entrySet()) {
                    org.json.JSONObject o = new org.json.JSONObject();
                    o.put("pkg", en.getValue()); o.put("label", en.getKey().split("\u0000")[0]); o.put("on", on.contains(en.getValue()));
                    out.put(o);
                }
                return out.toString();
            } catch (Exception e) { return "[]"; }
        }
        /** The apps blocked in every focus session: ["com.google.android.youtube",...] */
        @JavascriptInterface public void setBlockedPkgs(String json) {
            if (!trusted()) return;
            try { org.json.JSONArray a = new org.json.JSONArray(json); java.util.Set<String> s = new java.util.HashSet<>(); for (int i = 0; i < a.length(); i++) s.add(a.getString(i)); Lock.setBlocked(MainActivity.this, s); } catch (Exception ignored) {}
        }
        /** Minutes each app was used today: [{"pkg":"..","label":"..","mins":42}], most used first. */
        @JavascriptInterface public String usageToday() {
            try {
                PackageManager pm = getPackageManager();
                java.util.List<java.util.Map.Entry<String, Long>> l = new java.util.ArrayList<>(Lock.usedToday(MainActivity.this).entrySet());
                java.util.Collections.sort(l, (x, y) -> Long.compare(y.getValue(), x.getValue()));
                java.util.Set<String> launch = new java.util.HashSet<>();
                for (android.content.pm.ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) launch.add(r.activityInfo.packageName);
                org.json.JSONArray out = new org.json.JSONArray();
                for (java.util.Map.Entry<String, Long> en : l) {
                    if (!launch.contains(en.getKey()) || en.getKey().equals(getPackageName()) || en.getValue() < 1) continue;
                    org.json.JSONObject o = new org.json.JSONObject();
                    String label = en.getKey(); try { label = pm.getApplicationLabel(pm.getApplicationInfo(en.getKey(), 0)).toString(); } catch (Exception ignored) {}
                    o.put("pkg", en.getKey()); o.put("label", label); o.put("mins", en.getValue()); out.put(o);
                    if (out.length() >= 20) break;
                }
                return out.toString();
            } catch (Exception e) { return "[]"; }
        }
        /** "Leave the app": go to the home screen, the timer keeps running at the top. */
        @JavascriptInterface public void leaveApp() { runOnUiThread(() -> moveTaskToBack(true)); }
        /** Floating timer on/off (Focus settings). */
        @JavascriptInterface public void setPill(boolean on) { if (!trusted()) return; Lock.p(MainActivity.this).edit().putBoolean("pillOff", !on).apply(); }
        /** Focus settings, "Study videos only": a blocked video app may be used while the video that is playing is a lesson. */
        @JavascriptInterface public void setStudyVideos(boolean on) { if (!trusted()) return; Lock.p(MainActivity.this).edit().putBoolean("svid", on).apply(); }
        @JavascriptInterface public boolean hasStudyVideos() { return !BuildConfig.PLAY; }
        /** The student's own subjects and chapters, so their lessons are recognised too. */
        @JavascriptInterface public void setStudyWords(String words) { if (!trusted()) return; String w = words == null ? "" : words.toLowerCase(java.util.Locale.ROOT); Lock.p(MainActivity.this).edit().putString("svidWords", w.length() > 8000 ? w.substring(0, 8000) : w).apply(); }
        @JavascriptInterface public String limits() { return Lock.limits(MainActivity.this); }
        @JavascriptInterface public void setLimits(String json) { if (!trusted()) return; Lock.setLimits(MainActivity.this, json); }
        @JavascriptInterface public String schedules() { return Lock.schedules(MainActivity.this); }
        @JavascriptInterface public void setSchedules(String json) { if (!trusted()) return; Lock.setSchedules(MainActivity.this, json); }
        /** Name of the schedule running right now ("" if none). */
        @JavascriptInterface public String scheduleNow() { String n = Lock.scheduleBlocks(MainActivity.this, null); return n == null ? "" : n; }
        @JavascriptInterface public void setStudyTips(String json) { if (!trusted()) return; Lock.setTips(MainActivity.this, json); }
        @JavascriptInterface public int blockedCount() { return Lock.blocked(MainActivity.this).size(); }
        @JavascriptInterface public void openBlocker() {
            if (!trusted()) return;
            runOnUiThread(() -> startActivity(new Intent(MainActivity.this, BlockerActivity.class)));
        }
        @JavascriptInterface public void startBlock(int minutes) {
            if (!trusted()) return;
            Lock.start(MainActivity.this, minutes);
            StudyWidget.refreshAll(MainActivity.this);
        }
        @JavascriptInterface public void stopBlock() {
            if (!trusted()) return;
            Lock.stop(MainActivity.this);
            StudyWidget.refreshAll(MainActivity.this);
        }
        @JavascriptInterface public void startBlockNames(int minutes, String json, boolean strict) {
            if (!trusted()) return;
            Lock.startNames(MainActivity.this, minutes, json, strict);
            StudyWidget.refreshAll(MainActivity.this);
        }
        @JavascriptInterface public void stopBlockNames(String json) {
            if (!trusted()) return;
            Lock.stopNames(MainActivity.this, json);
            StudyWidget.refreshAll(MainActivity.this);
        }
        @JavascriptInterface public boolean notifyOn() {
            if (!trusted()) return false;
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm == null || Build.VERSION.SDK_INT < 24) return true;
            if (!nm.areNotificationsEnabled()) return false;
            if (Build.VERSION.SDK_INT >= 26) { android.app.NotificationChannel ch = nm.getNotificationChannel(Lock.CH_NUDGE); if (ch != null && ch.getImportance() == android.app.NotificationManager.IMPORTANCE_NONE) return false; }
            return true;
        }
        @JavascriptInterface public void askNotify() {
            if (!trusted()) return;
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    if (shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) || !Lock.p(MainActivity.this).getBoolean("asked_notif", false)) {
                        Lock.p(MainActivity.this).edit().putBoolean("asked_notif", true).apply();
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
                    } else {
                        openNotifySettings();
                    }
                } else if (!notifyOn()) openNotifySettings();
            });
        }
        private void openNotifySettings() {
            try { startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())); }
            catch (Exception e) { try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) {} }
        }
        /** Opens the phone maker's "start by itself" list, where some phones stop apps from sending reminders. */
        @JavascriptInterface public void openAutostart() {
            if (!trusted()) return;
            runOnUiThread(() -> {
                String[][] all = {
                    {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                    {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
                    {"com.oplus.safecenter", "com.oplus.safecenter.startupapp.StartupAppListActivity"},
                    {"com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"},
                    {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                    {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}
                };
                for (String[] x : all) try { startActivity(new Intent().setComponent(new android.content.ComponentName(x[0], x[1]))); return; } catch (Exception ignored) {}
                try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) {}
            });
        }
        @JavascriptInterface public void openAccessibility() {
            if (BuildConfig.PLAY || !trusted()) return;
            runOnUiThread(() -> {
                if (GuideActivity.open(MainActivity.this, "acc", new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS))) return;
                try { startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS)); }
                catch (Exception e) { startActivity(new Intent(MainActivity.this, BlockerActivity.class)); }
            });
        }
        @JavascriptInterface public boolean lockStrict() { return Lock.strict(MainActivity.this); }
        /** The Focus Lock report as text, to show on screen. */
        @JavascriptInterface public String lockReportText() { if (!trusted()) return ""; return Lock.report(MainActivity.this); }
        /** Copies the Focus Lock report and opens the share sheet, so it can be pasted or sent. */
        @JavascriptInterface public void shareLockReport() {
            if (!trusted()) return;
            runOnUiThread(() -> {
                String r = Lock.report(MainActivity.this);
                try { ((android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("Focus Lock report", r)); } catch (Exception ignored) {}
                android.widget.Toast.makeText(MainActivity.this, "Report copied \u2014 paste it in your chat", android.widget.Toast.LENGTH_LONG).show();
                try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, r), "Send Focus Lock report")); } catch (Exception ignored) {}
            });
        }
        /** Strict mode's floating-window cover (Accessibility) is switched on right now */
        @JavascriptInterface public boolean strictCoverOn() { return BuildConfig.PLAY || Lock.serviceEnabled(MainActivity.this); }
        @JavascriptInterface public void pauseBlock(int minutes) {
            if (!trusted()) return;
            Activity a = MainActivity.this;
            if (!Lock.active(a)) return;
            Lock.pause(a, minutes);
        }
        @JavascriptInterface public void endPause() { if (!trusted()) return; Lock.endPause(MainActivity.this); }
        @JavascriptInterface public boolean guardOn() {
            if (!trusted()) return false;
            try {
                android.app.admin.DevicePolicyManager dpm = (android.app.admin.DevicePolicyManager) getSystemService(DEVICE_POLICY_SERVICE);
                return dpm != null && dpm.isAdminActive(new android.content.ComponentName(MainActivity.this, Guard.class));
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void askGuard() {
            if (!trusted()) return;
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(android.app.admin.DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                            .putExtra(android.app.admin.DevicePolicyManager.EXTRA_DEVICE_ADMIN, new android.content.ComponentName(MainActivity.this, Guard.class))
                            .putExtra(android.app.admin.DevicePolicyManager.EXTRA_ADD_EXPLANATION, BuildConfig.PLAY ? "This is optional. While it is on, StudyStarX can't be deleted until you switch it off. You can switch it off at any time in Settings, or in Focus settings after your focus ends. StudyStarX can't lock, erase or change anything on your phone with this." : "Stops StudyStarX being deleted while a focus lock is running. You can switch it off in Settings after your lock.");
                    startActivity(i);
                } catch (Exception ignored) {}
            });
        }
        @JavascriptInterface public void removeGuard() {
            if (!trusted()) return;
            if (Lock.active(MainActivity.this)) return;
            try {
                android.app.admin.DevicePolicyManager dpm = (android.app.admin.DevicePolicyManager) getSystemService(DEVICE_POLICY_SERVICE);
                if (dpm != null) dpm.removeActiveAdmin(new android.content.ComponentName(MainActivity.this, Guard.class));
            } catch (Exception ignored) {}
        }
        @JavascriptInterface public void notify(String title, String body) {
            if (!trusted()) return;
            Lock.nudge(MainActivity.this, title == null ? "StudyStarX" : title, body == null ? "" : body);
        }
        /** The website tells the app when its payment window opens and closes. */
        @JavascriptInterface public void payOpen(boolean on) { if (onOurPage()) setPay(on); }
        @JavascriptInterface public String remindInfo() { return trusted() ? Reminders.info(MainActivity.this) : "{}"; }
        @JavascriptInterface public void scheduleReminders(String json) {
            if (!trusted()) return; Reminders.schedule(MainActivity.this, json); }
        @JavascriptInterface public void updateWidget(int mins, String status) {
            if (!trusted()) return;
            String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
            Lock.p(MainActivity.this).edit().putInt("w_mins", Math.max(0, mins)).putString("w_status", status == null ? "idle" : status).putString("w_day", today).apply();
            StudyWidget.refreshAll(MainActivity.this);
        }
        /** Saves a file the website made (e.g. an exam paper PDF) to Downloads and opens it. */
        @JavascriptInterface public String saveFile(String name, String mime, String b64) {
            if (!trusted()) return "no";
            try {
                byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                String n = String.valueOf(name).replaceAll("[^A-Za-z0-9._\\- ]", "_");
                if (n.length() > 120) n = n.substring(n.length() - 120);
                if (mime == null || !mime.matches("^(application/pdf|text/plain|text/csv)$")) mime = "application/pdf";
                // a private copy any PDF app can open
                java.io.File f = new java.io.File(FilesProvider.dir(MainActivity.this), n);
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(bytes); }
                Uri view = Uri.parse("content://" + FilesProvider.AUTH + "/" + Uri.encode(n));
                boolean saved = false;
                if (Build.VERSION.SDK_INT >= 29) {
                    try {
                        android.content.ContentValues v = new android.content.ContentValues();
                        v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, n);
                        v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime);
                        v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS + "/StudyStarX");
                        Uri d = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                        if (d != null) { try (java.io.OutputStream o = getContentResolver().openOutputStream(d)) { o.write(bytes); saved = true; } }
                    } catch (Exception ignored) {}
                }
                final String m = mime;
                runOnUiThread(() -> {
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(view, m);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(i); } catch (Exception e) {
                        Intent sh = new Intent(Intent.ACTION_SEND); sh.setType(m); sh.putExtra(Intent.EXTRA_STREAM, view); sh.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try { startActivity(Intent.createChooser(sh, "Save or share")); } catch (Exception ignored) {}
                    }
                });
                return saved ? "ok" : "open";
            } catch (Exception e) { return "err"; }
        }
        @JavascriptInterface public void keepAwake(boolean on) {
            if (!trusted()) return;
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }
}
