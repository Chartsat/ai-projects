package gr.timenei.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int EXPORT = 1, IMPORT = 2, ASK = 3;
    private static final String NOTIFY = "android.permission.POST_NOTIFICATIONS";
    private boolean waitNotify;
    private WebView web;
    private SharedPreferences store;
    private volatile String pendingImport, pendingOpen;
    private boolean night;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        store = getSharedPreferences("timenei", Context.MODE_PRIVATE);
        night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 26) {
            getWindow().setNavigationBarColor(getResources().getColor(R.color.paper, getTheme()));
            if (!night) {
                View d = getWindow().getDecorView();
                // 0x10 = SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (API 26)
                d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10);
            }
        }
        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.page, getTheme()));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowContentAccess(false);
        if (s.getTextZoom() > 130) s.setTextZoom(130);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        if (b == null) receive(getIntent());
        setContentView(web);
        web.requestFocus();
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Αρχείο παρέας που άνοιξε από WhatsApp, Viber, Αρχεία κ.λπ. */
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        receive(i);
        if (pendingImport != null) web.evaluateJavascript("window.onImport && onImport()", null);
        if (pendingOpen != null) web.evaluateJavascript("window.onOpen && onOpen()", null);
    }

    private void receive(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        pendingOpen = i.getStringExtra("open");
        Uri u = null;
        if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
        else if (Intent.ACTION_SEND.equals(i.getAction())) u = (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u == null || !"content".equals(u.getScheme())) return;
        try { pendingImport = read(u); } catch (Exception e) { say("Το αρχείο δεν άνοιξε. Δοκίμασε ξανά."); }
    }

    private String read(Uri uri) throws Exception {
        InputStream i = getContentResolver().openInputStream(uri);
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        try {
            byte[] b = new byte[8192]; int n;
            while ((n = i.read(b)) > 0 && buf.size() < 8000000) buf.write(b, 0, n);
        } finally { i.close(); }
        return buf.toString("UTF-8");
    }

    /** Android 13+: ρωτάει μία φορά. Αν έχει κοπεί, ανοίγει τις ρυθμίσεις ειδοποιήσεων της εφαρμογής. */
    private void askNotify() {
        boolean asked = store.getBoolean("askedNotify", false);
        if (Build.VERSION.SDK_INT >= 33 && (!asked || shouldShowRequestPermissionRationale(NOTIFY))) {
            store.edit().putBoolean("askedNotify", true).commit();
            requestPermissions(new String[] { NOTIFY }, ASK);
            return;
        }
        try {
            startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName())
                .putExtra("app_package", getPackageName()).putExtra("app_uid", getApplicationInfo().uid));
            waitNotify = true;
        } catch (Exception e) { answerNotify(false); }
    }

    private void answerNotify(boolean ok) { web.evaluateJavascript("window.onNotify && onNotify(" + ok + ")", null); }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        super.onRequestPermissionsResult(code, p, r);
        if (code == ASK) answerNotify(Alerts.allowed(this));
    }

    @Override protected void onResume() {
        super.onResume();
        if (waitNotify) { waitNotify = false; if (Alerts.allowed(this)) answerNotify(true); }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack ? onBack() : false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"true".equals(r)) finish(); }
        });
    }

    @Override protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (code == EXPORT) {
                OutputStream o = getContentResolver().openOutputStream(uri);
                try { o.write(store.getString("data", "").getBytes("UTF-8")); } finally { o.close(); }
                say("Το αντίγραφο αποθηκεύτηκε");
            } else if (code == IMPORT) {
                pendingImport = read(uri);
                web.evaluateJavascript("window.onImport && onImport()", null);
            }
        } catch (Exception e) {
            say(code == EXPORT ? "Το αρχείο δεν αποθηκεύτηκε. Δοκίμασε άλλον φάκελο." : "Το αρχείο δεν άνοιξε. Δοκίμασε ξανά.");
        }
    }

    private void say(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    private void pick(final Intent i, final int code) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try { startActivityForResult(i, code); }
                catch (Exception e) { say("Δεν βρέθηκε εφαρμογή αρχείων στο κινητό"); }
            }
        });
    }

    /** Ό,τι μπορεί να ζητήσει η σελίδα από το κινητό. */
    private class Bridge {
        @JavascriptInterface public String load() { return store.getString("data", null); }
        @JavascriptInterface public void save(String t) { store.edit().putString("data", t).commit(); }
        @JavascriptInterface public String takeImport() { String t = pendingImport; pendingImport = null; return t; }
        /** Ελαφριά δόνηση πλήκτρου. Ακολουθεί τη ρύθμιση δόνησης αφής του κινητού. */
        @JavascriptInterface public void tick() {
            runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP); } });
        }
        /** Η μπάρα κατάστασης σκουραίνει μαζί με τη σελίδα όταν ανοίγει φύλλο. */
        @JavascriptInterface public void dim(final boolean on) {
            runOnUiThread(new Runnable() { @Override public void run() {
                getWindow().setStatusBarColor(on ? (night ? 0xFF06080E : 0xFF8D939E) : getResources().getColor(R.color.page, getTheme()));
            } });
        }
        @JavascriptInterface public void shareText(String t) {
            send(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t));
        }
        @JavascriptInterface public void shareFile(String name, String t) {
            try {
                File dir = ShareProvider.dir(MainActivity.this);
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                name = name.replace("/", "-").replace("..", "-");
                FileOutputStream o = new FileOutputStream(new File(dir, name));
                try { o.write(t.getBytes("UTF-8")); } finally { o.close(); }
                Uri u = new Uri.Builder().scheme("content").authority(ShareProvider.AUTHORITY).appendPath(name).build();
                Intent i = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, u);
                i.setClipData(ClipData.newRawUri("", u));
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send(i);
            } catch (Exception e) {
                runOnUiThread(new Runnable() { @Override public void run() { say("Το αρχείο δεν ετοιμάστηκε. Δοκίμασε ξανά."); } });
            }
        }
        @JavascriptInterface public String takeOpen() { String t = pendingOpen; pendingOpen = null; return t; }
        /** Οι επόμενες πληρωμές, έτοιμες για το widget. */
        @JavascriptInterface public void widget(String json) {
            store.edit().putString("widget", json).commit();
            BillsWidget.refresh(MainActivity.this);
        }
        @JavascriptInterface public void pinWidget() {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (!BillsWidget.pin(MainActivity.this)) say("Κράτα πατημένη την αρχική οθόνη, πάτα Widget και βρες το «Τι μένει»");
            } });
        }
        /** Ειδοποιήσεις: το πρόγραμμα, η άδεια και μια δοκιμαστική. */
        @JavascriptInterface public void alerts(String json) { Alerts.save(MainActivity.this, json); }
        @JavascriptInterface public void alertDone(String key) { Alerts.cancel(MainActivity.this, key); }
        @JavascriptInterface public void notifyTest() { Alerts.show(MainActivity.this, "test", "Δοκιμή: έτσι θα έρχονται", "Πάτα για να δεις τις πληρωμές σου"); }
        @JavascriptInterface public String notifyState() { return Alerts.allowed(MainActivity.this) ? "on" : "off"; }
        @JavascriptInterface public boolean notifyAsk() {
            if (Alerts.allowed(MainActivity.this)) return true;
            runOnUiThread(new Runnable() { @Override public void run() { askNotify(); } });
            return false;
        }
        private void send(final Intent i) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivity(Intent.createChooser(i, null)); } catch (Exception e) { say("Δεν βρέθηκε εφαρμογή για αποστολή"); }
            } });
        }
        @JavascriptInterface public void exportFile(String name) {
            pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), EXPORT);
        }
        @JavascriptInterface public void importFile() {
            pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), IMPORT);
        }
    }
}
