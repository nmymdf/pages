package tw.archiekuo.zhiyan;

// 紙研 Android 版 · 作者:ArchieKUO
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.ZyPdf;
import java.io.FileInputStream;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONObject;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewFeature;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/www/index.html";
    private static final int REQ_FILE = 41;

    private WebView web;
    private ValueCallback<Uri[]> fileCb;
    private Uri camUri;
    private String pending = null;
    private static final int MAX_BYTES = 40 * 1024 * 1024;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING))
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(s, false);
        applyBars(isNight());

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return loader.shouldInterceptRequest(req.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                camUri = null;
                Intent intent;
                boolean image = false;
                for (String t : p.getAcceptTypes()) if (t != null && t.startsWith("image")) image = true;
                try {
                    if (p.isCaptureEnabled() && image) {
                        File f = new File(getCacheDir(), "cam/" + System.currentTimeMillis() + ".jpg");
                        f.getParentFile().mkdirs();
                        camUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                        intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        intent.putExtra(MediaStore.EXTRA_OUTPUT, camUri);
                        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    } else {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType(image ? "image/*" : "*/*");
                        if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    startActivityForResult(intent, REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCb.onReceiveValue(null);
                    fileCb = null;
                    return false;
                }
            }
        });

        web.addJavascriptInterface(new Bridge(), "ZY");

        if (saved == null) handleIntent(getIntent());
        if (saved != null) web.restoreState(saved);
        else web.loadUrl(START);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
        web.evaluateJavascript("window.__zyOpen&&window.__zyOpen()", null);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        web.evaluateJavascript("window.__zySys&&window.__zySys(" + isNight() + ")", null);
    }

    private boolean isNight() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private void pdfDone(String token, boolean ok, String data) {
        String js = "window.__zyPdfDone&&window.__zyPdfDone(" + JSONObject.quote(token) + "," + ok + "," + JSONObject.quote(data) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private void makeTextPdf(String name, String size, boolean land, String token) {
        try {
            PrintAttributes.MediaSize ms = "Letter".equals(size) ? PrintAttributes.MediaSize.NA_LETTER
                    : "A5".equals(size) ? PrintAttributes.MediaSize.ISO_A5 : PrintAttributes.MediaSize.ISO_A4;
            if (land) ms = ms.asLandscape();
            PrintAttributes attrs = new PrintAttributes.Builder()
                    .setMediaSize(ms)
                    .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600))
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                    .build();
            File dir = new File(getCacheDir(), "share");
            dir.mkdirs();
            File out = new File(dir, "zy-text.pdf");
            PrintDocumentAdapter ad = web.createPrintDocumentAdapter(name);
            ZyPdf.write(ad, attrs, out, new ZyPdf.Done() {
                @Override
                public void ok(File f) {
                    new Thread(() -> {
                        try (FileInputStream is = new FileInputStream(f)) {
                            ByteArrayOutputStream bo = new ByteArrayOutputStream();
                            byte[] buf = new byte[65536];
                            int n;
                            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                            if (bo.size() < 200) { pdfDone(token, false, "empty"); return; }
                            pdfDone(token, true, Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                        } catch (Throwable t) {
                            pdfDone(token, false, t.toString());
                        }
                    }).start();
                }

                @Override
                public void fail(String why) { pdfDone(token, false, why); }
            });
        } catch (Throwable t) {
            pdfDone(token, false, t.toString());
        }
    }

    /** 狀態列、導覽列跟著 app 外觀變色 */
    @SuppressWarnings("deprecation")
    private void applyBars(boolean dark) {
        Window w = getWindow();
        w.setStatusBarColor(dark ? 0xFF0F131A : 0xFFE4E8EF);
        w.setNavigationBarColor(dark ? 0xFF1A202B : 0xFFFFFFFF);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : m, m);
            }
        } else {
            View d = w.getDecorView();
            int m = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int f = d.getSystemUiVisibility();
            d.setSystemUiVisibility(dark ? (f & ~m) : (f | m));
        }
        if (web != null) web.setBackgroundColor(dark ? 0xFF0F131A : 0xFFE4E8EF);
    }

    /** 從檔案管理員「開啟」或從其他 app「分享」過來的內容，先存起來等網頁來拿 */
    private void handleIntent(Intent in) {
        if (in == null) return;
        String act = in.getAction();
        JSONArray items = new JSONArray();
        try {
            if (Intent.ACTION_VIEW.equals(act) && in.getData() != null) {
                addUri(items, in.getData(), in.getType());
            } else if (Intent.ACTION_SEND.equals(act)) {
                Uri u = in.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) addUri(items, u, in.getType());
                else {
                    CharSequence t = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
                    if (t != null) {
                        JSONObject o = new JSONObject();
                        o.put("kind", "text");
                        o.put("text", t.toString());
                        String sub = in.getStringExtra(Intent.EXTRA_SUBJECT);
                        if (sub != null) o.put("subject", sub);
                        items.put(o);
                    }
                }
            } else if (Intent.ACTION_SEND_MULTIPLE.equals(act)) {
                ArrayList<Uri> list = in.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (list != null) for (Uri u : list) addUri(items, u, null);
            }
        } catch (Exception ignored) { }
        if (items.length() > 0) pending = items.toString();
        in.setAction(Intent.ACTION_MAIN);
    }

    private void addUri(JSONArray items, Uri u, String type) throws Exception {
        String name = null;
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) name = c.getString(0);
        } catch (Exception ignored) { }
        if (name == null) name = u.getLastPathSegment();
        String mime = getContentResolver().getType(u);
        if (mime == null) mime = type;
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        try (InputStream is = getContentResolver().openInputStream(u)) {
            byte[] buf = new byte[65536];
            int n, total = 0;
            while ((n = is.read(buf)) > 0) {
                total += n;
                if (total > MAX_BYTES) throw new Exception("too big");
                bo.write(buf, 0, n);
            }
        }
        JSONObject o = new JSONObject();
        o.put("kind", "file");
        o.put("name", name == null ? "檔案" : name);
        o.put("mime", mime == null ? "" : mime);
        o.put("b64", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
        items.put(o);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILE || fileCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK) {
            if (camUri != null) out = new Uri[]{camUri};
            else if (data != null) {
                ClipData cd = data.getClipData();
                if (cd != null) {
                    out = new Uri[cd.getItemCount()];
                    for (int i = 0; i < cd.getItemCount(); i++) out[i] = cd.getItemAt(i).getUri();
                } else if (data.getData() != null) out = new Uri[]{data.getData()};
            }
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.__zySave&&window.__zySave()", null);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__zyBack?window.__zyBack():false", v -> {
            if (!"true".equals(v)) MainActivity.super.onBackPressed();
        });
    }

    /** 給網頁呼叫：存檔到「下載」、分享。 */
    class Bridge {
        @JavascriptInterface
        public String saveFile(String name, String mime, String b64) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/紙研");
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (u == null) return "err:無法建立檔案";
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
                    return "ok:下載/紙研/" + name;
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) return "err:找不到儲存空間";
                    dir.mkdirs();
                    File f = new File(dir, name);
                    try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
                    return "ok:" + f.getAbsolutePath();
                }
            } catch (Exception e) {
                return "err:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String shareFile(String name, String mime, String b64) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "share");
                dir.mkdirs();
                File f = new File(dir, name);
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(mime);
                send.putExtra(Intent.EXTRA_STREAM, u);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(send, "分享 " + name)));
                return "ok";
            } catch (Exception e) {
                return "err:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String version() { return BuildConfig.VERSION_NAME; }

        /** 直接產生文字 PDF（不跳列印畫面），完成後呼叫 window.__zyPdfDone(token, ok, base64或原因) */
        @JavascriptInterface
        public void textPdf(String name, String size, boolean land, String token) {
            runOnUiThread(() -> makeTextPdf(name, size, land, token));
        }

        @JavascriptInterface
        public String takePending() { String p = pending; pending = null; return p == null ? "" : p; }

        @JavascriptInterface
        public boolean isDark() { return isNight(); }

        @JavascriptInterface
        public void setBars(boolean dark) { runOnUiThread(() -> applyBars(dark)); }
    }
}
