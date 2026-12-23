package com.nexora.pay;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.DialogInterface;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Locale;

/**
 * Nexora Pay - the whole mockup (assets/www) runs inside this one WebView.
 * The web app is served from https://appassets.androidplatform.net/assets/  (secure origin:
 * camera, localStorage, fetch and the face-matching models all work like in a browser).
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/index.html";
    private static final int REQ_FILE = 21, REQ_CAM = 22;
    private static final int ICON_COUNT = 3;   // = number of <activity-alias> in AndroidManifest.xml

    private WebView web;
    private ValueCallback<Uri[]> fileCb;
    private PermissionRequest pendingPerm;
    private volatile float topDp = 0;   // status-bar height in CSS px (dp) - the web app draws its own colour under it

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        setupSystemBars();
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF373737);   // dark area under the navigation bar / around the keyboard (same dark as the app's page bars)
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // first guess of the status-bar height (exact value arrives with the window insets below)
        int sbId = getResources().getIdentifier("status_bar_height", "dimen", "android");
        float density = getResources().getDisplayMetrics().density;
        topDp = sbId > 0 ? getResources().getDimensionPixelSize(sbId) / density : 24f;
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int top, bottom;
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets sb = insets.getInsets(WindowInsets.Type.statusBars() | WindowInsets.Type.displayCutout());
                    android.graphics.Insets nav = insets.getInsets(WindowInsets.Type.navigationBars());
                    android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                    top = sb.top;
                    bottom = Math.max(nav.bottom, ime.bottom);
                } else {
                    top = insets.getSystemWindowInsetTop();
                    bottom = insets.getSystemWindowInsetBottom();   // navigation bar (+ keyboard while typing)
                }
                v.setPadding(0, 0, 0, bottom);   // web page sits above the navigation bar / keyboard, never under it
                topDp = top / getResources().getDisplayMetrics().density;
                pushInsets();
                return insets;
            }
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);   // http:// relay (local WiFi) from the https app page
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);   // phone font-size setting must not break the fixed layout
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0xFFFFFFFF);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true;   // no text-selection / image menu on long press (the app has its own long-press)
            }
        });
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);   // chrome://inspect for debug builds only
        }

        web.addJavascriptInterface(new Bridge(), "NexoraNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pushInsets();
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String p = u.getPath();
                if (HOST.equals(u.getHost()) && p != null && p.startsWith("/assets/")) {
                    String path = p.substring("/assets/".length());
                    try {
                        InputStream is = getAssets().open("www/" + path);
                        return new WebResourceResponse(mimeOf(path), null, is);
                    } catch (IOException e) {
                        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                                new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (HOST.equals(u.getHost())) return false;
                openExternal(u);   // any other link opens in the phone's browser
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = callback;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);   // gallery / files
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        handleWebPermission(request);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingPerm == request) pendingPerm = null;
            }
        });

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START_URL);
    }

    // ---------------------------------------------------------------- status bar: transparent, the app draws under it
    private void setupSystemBars() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) {
            w.setNavigationBarContrastEnforced(false);
            w.setStatusBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private void pushInsets() {
        if (web == null) return;
        final float t = topDp;
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript("window.nxSetInsets&&window.nxSetInsets(" + t + ")", null);
            }
        });
    }

    // ---------------------------------------------------------------- camera permission for the web page
    private void handleWebPermission(PermissionRequest request) {
        boolean wantsCamera = false;
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) wantsCamera = true;
        }
        if (!wantsCamera || !HOST.equals(request.getOrigin().getHost())) {
            request.deny();
            return;
        }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        } else {
            pendingPerm = request;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAM);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CAM && pendingPerm != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingPerm.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                pendingPerm.deny();
            }
            pendingPerm = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCb = null;
        }
    }

    // ---------------------------------------------------------------- phone Back button
    @Override
    public void onBackPressed() {
        // The web app decides: close the top-most page, or tell us there is nothing to close (-> go to background).
        web.evaluateJavascript(
                "(function(){try{return window.nxAndroidBack?window.nxAndroidBack():false}catch(e){return false}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"true".equals(value)) moveTaskToBack(true);
                    }
                });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    // ---------------------------------------------------------------- helpers
    private void openExternal(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
        }
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
            }
        });
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".gif")) return "image/gif";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".mp4")) return "video/mp4";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".zip")) return "application/zip";
        return "application/octet-stream";
    }

    private static String safeName(String name) {
        String n = (name == null || name.isEmpty()) ? "file" : name;
        return n.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private File writeCache(String name, byte[] bytes) throws IOException {
        File dir = new File(getCacheDir(), "shared");
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, safeName(name));
        FileOutputStream os = new FileOutputStream(f);
        try {
            os.write(bytes);
        } finally {
            os.close();
        }
        return f;
    }

    private ComponentName aliasOf(int index) {
        return new ComponentName(this, "com.nexora.pay.Alias" + (index + 1));
    }

    private boolean aliasActive(PackageManager pm, int index) {
        ComponentName cn = aliasOf(index);
        int st = pm.getComponentEnabledSetting(cn);
        if (st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return true;
        if (st == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) {
            try {
                return pm.getActivityInfo(cn, PackageManager.MATCH_DISABLED_COMPONENTS).enabled;   // value from the manifest
            } catch (PackageManager.NameNotFoundException e) {
                return false;
            }
        }
        return false;
    }

    private static String iconToBase64(Drawable d) {
        int size = 192;
        Bitmap bm = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bm);
        d.setBounds(0, 0, size, size);
        d.draw(c);
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        bm.compress(Bitmap.CompressFormat.PNG, 100, bo);
        return Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
    }

    // ================================================================ real fingerprint (phone's own enrolled fingerprints)
    private android.os.CancellationSignal bioCancel;
    private String bioActive;
    private int bioFails;

    /** "ok" = sensor + at least one enrolled fingerprint, "none" = no fingerprint enrolled, "nohw" = no sensor. */
    @SuppressWarnings("deprecation")
    private String bioStatusText() {
        try {
            android.hardware.fingerprint.FingerprintManager fm =
                    (android.hardware.fingerprint.FingerprintManager) getSystemService(Context.FINGERPRINT_SERVICE);
            if (fm == null || !fm.isHardwareDetected()) return "nohw";
            return fm.hasEnrolledFingerprints() ? "ok" : "none";
        } catch (Exception e) {
            return "nohw";
        }
    }

    /** Sends the result ("ok" | "fail" | "cancel" | "unavailable:...") to window.nxBioCb(id, result) - once per request. */
    private void bioDone(final String id, final String res) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (id == null || !id.equals(bioActive)) return;   // already answered
                bioActive = null;
                if (web != null) web.evaluateJavascript("window.nxBioCb&&window.nxBioCb(" + JSONObject.quote(id) + "," + JSONObject.quote(res) + ")", null);
            }
        });
    }

    @android.annotation.TargetApi(28)
    private void startBioPrompt(final String id, String title, String sub) {
        android.hardware.biometrics.BiometricPrompt.Builder b = new android.hardware.biometrics.BiometricPrompt.Builder(this);
        b.setTitle(title == null || title.isEmpty() ? "Nexora" : title);
        if (sub != null && !sub.isEmpty()) b.setSubtitle(sub);
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(0x000F);   // BIOMETRIC_STRONG (fingerprint), no PIN/pattern fallback
        b.setNegativeButton("Use MPIN", getMainExecutor(), new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface dialog, int which) {
                bioDone(id, "cancel");
            }
        });
        android.hardware.biometrics.BiometricPrompt prompt = b.build();
        prompt.authenticate(bioCancel, getMainExecutor(), new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult result) {
                bioDone(id, "ok");
            }

            @Override
            public void onAuthenticationFailed() {   // wrong finger: after 3 misses -> "fail" (Login Failed popup)
                bioFails++;
                if (bioFails >= 3) {
                    bioDone(id, "fail");
                    try {
                        bioCancel.cancel();
                    } catch (Exception ignored) {
                    }
                }
            }

            @Override
            public void onAuthenticationError(int errorCode, CharSequence errString) {
                bioDone(id, (errorCode == 7 || errorCode == 9) ? "fail" : "cancel");   // 7/9 = too many attempts (lockout)
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void startBioLegacy(final String id) {   // Android 8 / 8.1: no system sheet, sensor listens directly
        android.hardware.fingerprint.FingerprintManager fm =
                (android.hardware.fingerprint.FingerprintManager) getSystemService(Context.FINGERPRINT_SERVICE);
        toast("Fingerprint sensor par ungli rakhen");
        fm.authenticate(null, bioCancel, 0, new android.hardware.fingerprint.FingerprintManager.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(android.hardware.fingerprint.FingerprintManager.AuthenticationResult result) {
                bioDone(id, "ok");
            }

            @Override
            public void onAuthenticationFailed() {
                bioFails++;
                if (bioFails >= 3) {
                    bioDone(id, "fail");
                    try {
                        bioCancel.cancel();
                    } catch (Exception ignored) {
                    }
                }
            }

            @Override
            public void onAuthenticationError(int errorCode, CharSequence errString) {
                bioDone(id, (errorCode == 7 || errorCode == 9) ? "fail" : "cancel");
            }
        }, null);
    }

    // ================================================================ JavaScript <-> Android bridge
    // In the web app this object is  window.NexoraNative  (see www/js/native-bridge.js).
    public class Bridge {

        /** Status-bar height in CSS px; the web app sets --sat from it before it paints. */
        @JavascriptInterface
        public float getTop() {
            return topDp;
        }

        /** JSON: [{index, label, active, png}] - one entry per <activity-alias> (icon + name pair). */
        @JavascriptInterface
        public String getIcons() {
            PackageManager pm = getPackageManager();
            JSONArray arr = new JSONArray();
            for (int i = 0; i < ICON_COUNT; i++) {
                try {
                    ActivityInfo ai = pm.getActivityInfo(aliasOf(i), PackageManager.MATCH_DISABLED_COMPONENTS);
                    JSONObject o = new JSONObject();
                    o.put("index", i);
                    o.put("label", ai.loadLabel(pm).toString());
                    o.put("active", aliasActive(pm, i));
                    o.put("png", "data:image/png;base64," + iconToBase64(ai.loadIcon(pm)));
                    arr.put(o);
                } catch (Exception ignored) {
                }
            }
            return arr.toString();
        }

        /** Enable alias #index (icon + name) and disable the others. Returns "ok" or an error text. */
        @JavascriptInterface
        public String setAppIcon(int index) {
            if (index < 0 || index >= ICON_COUNT) return "bad index";
            try {
                PackageManager pm = getPackageManager();
                // enable the new one first, then disable the others
                pm.setComponentEnabledSetting(aliasOf(index), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
                for (int i = 0; i < ICON_COUNT; i++) {
                    if (i == index) continue;
                    pm.setComponentEnabledSetting(aliasOf(i), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
                }
                return "ok";
            } catch (Exception e) {
                return String.valueOf(e.getMessage());
            }
        }

        /**
         * Phone app bridge (Admin 18): ContentResolver.call(content://<authority>, method, arg, {key, items_json}).
         * Answer -> window.nxPhoneCb(id, '{"ok":..,"error":"..","items":N,"items_json":".."}').
         */
        @JavascriptInterface
        public void phoneCall(final String id, final String authority, final String method, final String key, final String arg, final String itemsJson) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    JSONObject out = new JSONObject();
                    try {
                        Bundle extras = new Bundle();
                        extras.putString("key", key == null ? "" : key);
                        if (itemsJson != null && !itemsJson.isEmpty()) extras.putString("items_json", itemsJson);
                        Bundle r = getContentResolver().call(Uri.parse("content://" + authority), method, (arg == null || arg.isEmpty()) ? null : arg, extras);
                        if (r == null) {
                            out.put("ok", false);
                            out.put("error", "phone_app_not_found");
                        } else {
                            out.put("ok", r.getBoolean("ok"));
                            String e = r.getString("error");
                            if (e != null) out.put("error", e);
                            out.put("items", r.getInt("items"));
                            String ij = r.getString("items_json");
                            if (ij != null) out.put("items_json", ij);
                        }
                    } catch (Exception e) {
                        try {
                            out.put("ok", false);
                            out.put("error", "phone_app_not_found");
                        } catch (Exception ignored) {
                        }
                    }
                    final String res = out.toString();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (web != null) web.evaluateJavascript("window.nxPhoneCb&&window.nxPhoneCb(" + JSONObject.quote(id) + "," + JSONObject.quote(res) + ")", null);
                        }
                    });
                }
            }).start();
        }

        /** Fingerprint state: "ok" | "none" (no fingerprint enrolled in phone settings) | "nohw". */
        @JavascriptInterface
        public String bioStatus() {
            return bioStatusText();
        }

        /** Real fingerprint check against the fingerprints enrolled on the phone. Answer -> window.nxBioCb(id, result). */
        @JavascriptInterface
        public void bioAuth(final String id, final String title, final String sub) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    String st = bioStatusText();
                    bioActive = id;
                    if (!"ok".equals(st)) {
                        bioDone(id, "unavailable:" + st);
                        return;
                    }
                    try {
                        if (bioCancel != null) bioCancel.cancel();
                    } catch (Exception ignored) {
                    }
                    bioCancel = new android.os.CancellationSignal();
                    bioFails = 0;
                    try {
                        if (Build.VERSION.SDK_INT >= 28) startBioPrompt(id, title, sub);
                        else startBioLegacy(id);
                    } catch (Exception e) {
                        bioDone(id, "unavailable:" + e.getClass().getSimpleName());
                    }
                }
            });
        }

        /**
         * HTTP call for Admin 17 (my nexora personal data - Connect). Works with http://192.168.x.x:4100 and https://,
         * no CORS / mixed-content limits. The answer goes to window.nxNetCb(id, '{"status":..,"body":".."}' or '{"error":".."}').
         */
        @JavascriptInterface
        public void httpRequest(final String id, final String method, final String url, final String body, final int timeoutMs) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    JSONObject out = new JSONObject();
                    HttpURLConnection c = null;
                    try {
                        String sch = Uri.parse(url).getScheme();
                        if (sch == null || !(sch.equalsIgnoreCase("http") || sch.equalsIgnoreCase("https"))) throw new IOException("bad url");
                        c = (HttpURLConnection) new URL(url).openConnection();
                        int t = timeoutMs > 0 ? timeoutMs : 8000;
                        c.setConnectTimeout(t);
                        c.setReadTimeout(t);
                        c.setUseCaches(false);
                        c.setRequestProperty("Accept", "application/json");
                        if ("POST".equalsIgnoreCase(method)) {
                            c.setRequestMethod("POST");
                            c.setDoOutput(true);
                            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                            OutputStream os = c.getOutputStream();
                            try {
                                os.write((body == null ? "" : body).getBytes("UTF-8"));
                            } finally {
                                os.close();
                            }
                        } else {
                            c.setRequestMethod("GET");
                        }
                        int code = c.getResponseCode();
                        InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        if (is != null) {
                            byte[] buf = new byte[4096];
                            int n;
                            while ((n = is.read(buf)) > 0 && bo.size() < 65536) bo.write(buf, 0, n);
                            is.close();
                        }
                        out.put("status", code);
                        out.put("body", bo.toString("UTF-8"));
                    } catch (Exception e) {
                        try {
                            out.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
                        } catch (Exception ignored) {
                        }
                    } finally {
                        if (c != null) c.disconnect();
                    }
                    final String res = out.toString();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (web != null) web.evaluateJavascript("window.nxNetCb&&window.nxNetCb(" + JSONObject.quote(id) + "," + JSONObject.quote(res) + ")", null);
                        }
                    });
                }
            }).start();
        }

        /** Save a downloaded file: images -> Pictures/Nexora, everything else -> Downloads/Nexora. */
        @JavascriptInterface
        public void saveFile(String name, String mime, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String fname = safeName(name);
                boolean image = mime != null && mime.startsWith("image/");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, fname);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime == null ? "application/octet-stream" : mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, (image ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS) + "/Nexora");
                    Uri collection = image ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    Uri uri = getContentResolver().insert(collection, v);
                    if (uri == null) throw new IOException("insert failed");
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    try {
                        os.write(bytes);
                    } finally {
                        os.close();
                    }
                    toast("Saved: " + (image ? "Pictures" : "Downloads") + "/Nexora/" + fname);
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    File f = new File(dir, fname);
                    FileOutputStream os = new FileOutputStream(f);
                    try {
                        os.write(bytes);
                    } finally {
                        os.close();
                    }
                    toast("Saved: " + f.getAbsolutePath());
                }
            } catch (Exception e) {
                toast("Save failed: " + e.getMessage());
            }
        }

        /** Share a file (receipt image etc.) with any app. */
        @JavascriptInterface
        public void shareFile(String name, String mime, String base64, final String title, final String text) {
            try {
                File f = writeCache(name, Base64.decode(base64, Base64.DEFAULT));
                final Uri uri = ShareProvider.uriFor(getPackageName(), f.getName());
                final String type = (mime == null || mime.isEmpty()) ? "application/octet-stream" : mime;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType(type);
                        i.putExtra(Intent.EXTRA_STREAM, uri);
                        if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(i, (title == null || title.isEmpty()) ? "Share" : title));
                    }
                });
            } catch (Exception e) {
                toast("Share failed: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void shareText(final String title, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(i, (title == null || title.isEmpty()) ? "Share" : title));
                }
            });
        }

        /** Open a file (PDF preview) in a viewer app. */
        @JavascriptInterface
        public void openFile(String name, final String mime, String base64) {
            try {
                File f = writeCache(name, Base64.decode(base64, Base64.DEFAULT));
                final Uri uri = ShareProvider.uriFor(getPackageName(), f.getName());
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Intent i = new Intent(Intent.ACTION_VIEW);
                        i.setDataAndType(uri, mime);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try {
                            startActivity(Intent.createChooser(i, "Open"));
                        } catch (ActivityNotFoundException e) {
                            Toast.makeText(MainActivity.this, "No app found to open this file", Toast.LENGTH_LONG).show();
                        }
                    }
                });
            } catch (Exception e) {
                toast("Open failed: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openExternal(Uri.parse(url));
                }
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    finish();
                }
            });
        }
    }
}
