package com.chords.tv;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.ClipData;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.view.KeyEvent;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * המסך היחיד של האפליקציה: "חלון דפדפן" שמציג את אתר האקורדים,
 * ומוסיף לו תמיכה בשלט של טלוויזיה (הקובץ assets/tv.js).
 */
public class MainActivity extends Activity {

    // כתובת האתר: העותק ב-Vercel, שבו החיפוש עובר דרך שרת מתווך חדש שלא חסום
    private static final String SITE = "https://chords-proxy.vercel.app/";

    private WebView web;
    private String tvScript = "";
    private long lastBackPress = 0;
    private boolean showingError = false;
    // האם המשתמש נמצא עכשיו ב"מצב הקלדה" בתיבת החיפוש (מתעדכן מתוך tv.js)
    private volatile boolean editing = false;
    // האם הסימון נמצא עכשיו על תיבת טקסט (תיבת החיפוש) - מתעדכן מתוך tv.js
    private volatile boolean textFocus = false;
    // האתר מחכה לתמונות שהמשתמש בוחר (צילום מסך של פלייליסט, ב"ייבוא רשימת שירים")
    private static final int PICK_FILES = 7;
    private ValueCallback<Uri[]> picked;

    // צילומים ששותפו אל האפליקציה (צילום מסך של פלייליסט). האתר מביא אותם מהכתובת SHARED + מזהה.
    private static final String SHARED = "/__shared/";
    private static final int MAX_SHARED = 20;
    private final Map<String, Uri> shared = new ConcurrentHashMap<>();
    private final List<String> sharedNew = new ArrayList<>(); // כאלה שהאתר עוד לא לקח
    private int sharedCount = 0;
    private static final int MAX_SHARED_TEXT = 4000;
    private String sharedText = ""; // קישור ששותף (פלייליסט מ-YouTube) והאתר עוד לא לקח. נעול עם sharedNew.

    /** "חלון הדפדפן" שלנו: תופס את כפתור "חזור" עוד לפני שהמקלדת על המסך בולעת אותו. */
    private class TvWebView extends WebView {
        TvWebView() { super(MainActivity.this); }

        @Override
        public boolean dispatchKeyEventPreIme(KeyEvent event) {
            if (editing && event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
                if (event.getAction() == KeyEvent.ACTION_UP) {
                    endEditing();
                }
                return true;
            }
            return super.dispatchKeyEventPreIme(event);
        }
    }

    /** גשר קטן שדרכו tv.js מבקש לפתוח או לסגור את המקלדת. */
    private class Bridge {
        /** דגם המכשיר וגרסת אנדרואיד - לדיווח האוטומטי (בלי מידע אישי) */
        @JavascriptInterface
        public String model() {
            return android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL
                    + " | Android " + android.os.Build.VERSION.RELEASE + (isTv() ? " | TV" : " | phone");
        }

        @JavascriptInterface
        public String version() {
            return versionName();
        }

        /** האתר בודק כאן אם אפשר לבחור תמונה. בגרסאות ישנות הפונקציה לא קיימת. */
        @JavascriptInterface
        public boolean canPickFiles() {
            return !isTv();
        }

        /** המזהים של הצילומים ששותפו ועוד לא נלקחו, כרשימת JSON. בגרסאות ישנות הפונקציה לא קיימת. */
        @JavascriptInterface
        public String takeShared() {
            synchronized (sharedNew) {
                String ids = new JSONArray(sharedNew).toString();
                sharedNew.clear();
                return ids;
            }
        }

        /** הקישור ששותף אל האפליקציה ועוד לא נלקח, או "". בגרסאות ישנות הפונקציה לא קיימת. */
        @JavascriptInterface
        public String takeSharedText() {
            synchronized (sharedNew) {
                String text = sharedText;
                sharedText = "";
                return text;
            }
        }

        /** פותח דף של האתר שלנו בדפדפן של הטלפון: Google לא מאפשרת התחברות מתוך אפליקציה. */
        @JavascriptInterface
        public void openBrowser(String url) {
            // רק האתר שלנו, כדי ששום דף אחר לא יוכל לפתוח מכאן כתובות
            if (url == null || !url.startsWith(SITE)) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                            .addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "לא נמצא דפדפן במכשיר", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::exitApp);
        }

        @JavascriptInterface
        public void setTextFocus(boolean on) {
            textFocus = on;
            // יצאנו מתיבת החיפוש (למשל לתוצאות): כבר לא במצב הקלדה
            if (!on) editing = false;
            // הסימון רק עבר על תיבת החיפוש (בלי OK): לא נותנים למקלדת לקפוץ ולגנוב את החצים
            if (on && !editing) {
                runOnUiThread(() -> {
                    InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                    if (imm != null && !editing) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
                });
            }
        }

        @JavascriptInterface
        public void setEditing(boolean on) {
            editing = on;
            runOnUiThread(() -> {
                InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm == null) return;
                if (on) {
                    web.requestFocus();
                    imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
                } else {
                    imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
                }
            });
        }
    }

    private void endEditing() {
        editing = false;
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
        web.evaluateJavascript("window.__chordsTvEndEdit && window.__chordsTvEndEdit()", null);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // בטלוויזיה: המסך לא יכבה באמצע שיר
        if (isTv()) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        tvScript = readAsset("tv.js");

        web = new TvWebView();
        web.addJavascriptInterface(new Bridge(), "ChordsTvApp");
        web.setBackgroundColor(Color.parseColor("#121214"));
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // שמירת פלייליסטים והגדרות
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        // גודל טקסט קבוע 100%: בטלוויזיות רבות "גודל הגופן" של המערכת מוגדל,
        // וזה גרם לאתר לצאת מגבולות המסך. להגדלה יש באתר כפתורי A+ / A-.
        s.setTextZoom(100);

        // החיפוש: בקשות לשרת המתווך נעשות ישירות מהמכשיר (ראו ProxyBypass)
        if (android.os.Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) {
                    WebResourceResponse x = sharedImage(r);
                    return x != null ? x : ProxyBypass.intercept(r);
                }
            });
        }

        // מאפשר חלונות אישור של האתר (למשל "למחוק את הפלייליסט?")
        web.setWebChromeClient(new WebChromeClient() {
            // האתר ביקש לבחור קובץ: פותחים את הבחירה של אנדרואיד. לא נדרשת הרשאה לגלריה.
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams params) {
                if (picked != null) picked.onReceiveValue(null);
                picked = done;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("image/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try {
                    startActivityForResult(pick, PICK_FILES);
                } catch (ActivityNotFoundException e) {
                    picked = null;
                    Toast.makeText(MainActivity.this, "לא נמצאה אפליקציית תמונות במכשיר", Toast.LENGTH_LONG).show();
                    return false;
                }
                return true;
            }
        });
        // אנדרואיד מצייר מסגרת הדגשה גדולה סביב כל חלון הדפדפן כשאף כפתור בדף לא מסומן -
        // זה "הריבוע הצהוב הגדול". מכבים אותה; את הסימון בדף מצייר הקוד שלנו.
        if (android.os.Build.VERSION.SDK_INT >= 26) web.setDefaultFocusHighlightEnabled(false);
        // בחלק מהטלוויזיות (למשל סוני) יש גם רקע/קדמה "מודגשים" למסך שמסומן - מבטלים
        if (android.os.Build.VERSION.SDK_INT >= 23) web.setForeground(null);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                WebResourceResponse x = sharedImage(r);
                if (x == null) x = ProxyBypass.intercept(r);
                return x != null ? x : super.shouldInterceptRequest(v, r);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                // רק כתובות אינטרנט רגילות נפתחות בתוך האפליקציה
                return !("http".equals(scheme) || "https".equals(scheme));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!showingError) {
                    view.evaluateJavascript(tvScript, null);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    showOffline();
                }
            }
        });

        // כשהמקלדת על המסך נסגרת (בכל דרך שהיא) - יוצאים ממצב הקלדה, כדי שהחצים יחזרו לנווט
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            web.setOnApplyWindowInsetsListener((v, insets) -> {
                boolean imeVisible = insets.isVisible(android.view.WindowInsets.Type.ime());
                if (!imeVisible && editing) {
                    editing = false;
                    web.evaluateJavascript("window.__chordsTvEndEdit && window.__chordsTvEndEdit()", null);
                }
                return v.onApplyWindowInsets(insets);
            });
        }

        setContentView(web);
        web.requestFocus();

        // פתיחה מרשימת האפליקציות האחרונות מביאה שוב את השיתוף הישן, ולכן מתעלמים ממנו
        if (savedInstanceState == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            keepShared(getIntent());
        }
        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(SITE);
        }

        // בדיקת עדכון חדש ב-GitHub (פעם אחת בכל פתיחה)
        new Updater(this).checkInBackground();
    }

    /** המשתמש בחר תמונות (או ביטל): מעבירים אותן לאתר. חייבים לענות גם בביטול, אחרת הכפתור לא יגיב שוב. */
    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_FILES || picked == null) return;
        Uri[] files = null;
        if (result == RESULT_OK && data != null) {
            ClipData many = data.getClipData();
            if (many != null) {
                files = new Uri[many.getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = many.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                files = new Uri[]{data.getData()};
            }
        }
        picked.onReceiveValue(files);
        picked = null;
    }

    /** שיתפו אלינו צילום או קישור כשהאפליקציה כבר פתוחה. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (keepShared(intent)) {
            web.evaluateJavascript("window.__importShared && window.__importShared()", null);
        }
    }

    private boolean keepShared(Intent intent) {
        if (intent == null || isTv()) return false;
        String action = intent.getAction();
        ArrayList<Uri> files = new ArrayList<>();
        try {
            if (Intent.ACTION_SEND.equals(action) && !intent.hasExtra(Intent.EXTRA_STREAM)) {
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (text == null || text.length() == 0 || text.length() > MAX_SHARED_TEXT) return false;
                synchronized (sharedNew) {
                    sharedText = text.toString();
                }
                return true;
            }
            if (Intent.ACTION_SEND.equals(action)) {
                Uri one = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (one != null) files.add(one);
            } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
                ArrayList<Uri> many = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (many != null) files.addAll(many);
            }
        } catch (RuntimeException e) { // אפליקציה אחרת שלחה משהו שאינו קובץ
            return false;
        }
        boolean any = false;
        synchronized (sharedNew) {
            for (Uri u : files) {
                // רק קבצים שאפליקציה אחרת נתנה לנו, ולא נתיבים בתוך האחסון שלנו
                if (u == null || !"content".equals(u.getScheme()) || sharedNew.size() >= MAX_SHARED) continue;
                String id = String.valueOf(++sharedCount);
                shared.put(id, u);
                sharedNew.add(id);
                any = true;
            }
        }
        return any;
    }

    /** האתר מבקש צילום ששותף: קוראים אותו מהמכשיר. כל צילום נמסר פעם אחת, ורק לאתר שלנו. */
    private WebResourceResponse sharedImage(WebResourceRequest r) {
        Uri u = r.getUrl();
        String path = u.getPath();
        if (path == null || !path.startsWith(SHARED) || !Uri.parse(SITE).getHost().equals(u.getHost())) return null;
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        Uri file = shared.remove(path.substring(SHARED.length()));
        try {
            String type = file == null ? null : getContentResolver().getType(file);
            InputStream in = type == null || !type.startsWith("image/") ? null : getContentResolver().openInputStream(file);
            if (in != null) return new WebResourceResponse(type, null, 200, "OK", headers, in);
        } catch (Exception e) {
            // הקובץ נמחק, או שההרשאה אליו פגה
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private boolean isTv() {
        UiModeManager m = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        // חלק מהטלוויזיות (וסטרימרים) לא מדווחות "מצב טלוויזיה" - בודקים גם תמיכה בממשק טלוויזיה
        return getPackageManager().hasSystemFeature("android.software.leanback");
    }

    private void showOffline() {
        showingError = true;
        String html = "<html dir='rtl'><body style='background:#121214;color:#ececf0;font-family:sans-serif;"
                + "display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;font-size:24px;padding:24px'>"
                + getString(R.string.offline) + "</body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private void retry() {
        showingError = false;
        web.loadUrl(SITE);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() != KeyEvent.ACTION_DOWN) {
            int c = event.getKeyCode();
            if (c == KeyEvent.KEYCODE_BACK || c == KeyEvent.KEYCODE_ESCAPE) return true;
            // שחרור של מקש שהעברנו בעצמנו - לא שולחים לחלון הדפדפן
            if (c == routedDown) { routedDown = -1; return true; }
            if (navKeyFor(c) != null && !(textFocus && editing)) return true;
            return super.dispatchKeyEvent(event);
        }
        int code = event.getKeyCode();

        // כפתור "חזור" בשלט (וגם Esc במקלדת)
        if (code == KeyEvent.KEYCODE_BACK || code == KeyEvent.KEYCODE_ESCAPE) {
            if (event.getRepeatCount() == 0) {
                // שלוש לחיצות מהירות על "חזור" (תוך 2.5 שניות) = יציאה מהאפליקציה, מכל מסך
                long now = SystemClock.uptimeMillis();
                backTimes[backIdx++ % 3] = now;
                long oldest = Math.min(backTimes[0], Math.min(backTimes[1], backTimes[2]));
                if (oldest > 0 && now - oldest < 2500) { exitApp(); return true; }
                handleBack();
            }
            // לחיצה ארוכה על "חזור" = יציאה מיידית מהאפליקציה, מכל מקום
            else if (event.getRepeatCount() == 3) exitApp();
            return true;
        }

        if (showingError && (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER)) {
            retry();
            return true;
        }

        // ---- כל החצים וכפתור OK עוברים ישירות לקוד הניווט (tv.js) ----
        // כך "חלון הדפדפן" לא מתחרה בנו על הסימון, ולחיצה אחת = פעולה אחת.
        String navKey = navKeyFor(code);
        if (navKey != null) {
            boolean isOk = "Enter".equals(navKey);
            // בזמן הקלדה: ימינה/שמאלה מזיזים את הסמן בטקסט, ו-OK שולח את החיפוש - כרגיל
            // OK על תיבת החיפוש: הטלוויזיה עצמה פותחת את המקלדת שעל המסך
            // לחיצה ארוכה על OK שולחת "חזרות" - מתעלמים מהן, כדי שלחיצה אחת = פעולה אחת
            if (isOk && event.getRepeatCount() > 0) return true;
            // לחיצות שנתקעו בתור בזמן שהאתר היה עסוק - זורקים, כדי שלא "יקפצו" כולן בבת אחת
            if (SystemClock.uptimeMillis() - event.getEventTime() > 600) return true;
            if (textFocus && isOk && !editing) {
                // כמו בגרסה 114: הטלוויזיה עצמה פותחת את המקלדת, ואנחנו רק מסמנים "מצב הקלדה"
                editing = true;
                web.evaluateJavascript("window.__chordsTvMarkEditing && window.__chordsTvMarkEditing()", null);
                return super.dispatchKeyEvent(event);
            }
            if (textFocus && editing && (isOk || "ArrowLeft".equals(navKey) || "ArrowRight".equals(navKey))) {
                return super.dispatchKeyEvent(event);
            }
            // כל לחיצה שעוברת לניווט סוגרת את המקלדת שעל המסך, אם היא פתוחה.
            // (בדיווח מהטלוויזיה ראינו שהמקלדת נשארה פתוחה ומכסה חצי מסך - ולכן כפתורים "לא הגיבו")
            editing = false;
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
            routedDown = code;
            web.evaluateJavascript("if(!window.__chordsTv){" + tvScript + "\n}"
                    + "window.__chordsTvNav && window.__chordsTvNav('" + navKey + "', "
                    + (SystemClock.uptimeMillis() - event.getEventTime()) + ")", null);
            return true;
        }

        // כפתור 0 / INFO / MENU בשלט: מסך אבחון (מה נלחץ ואיפה הסימון)
        if (code == KeyEvent.KEYCODE_0 || code == KeyEvent.KEYCODE_INFO || code == KeyEvent.KEYCODE_MENU) {
            web.evaluateJavascript("window.__chordsTvDebug && window.__chordsTvDebug()", null);
            return true;
        }

        // כפתורי ערוצים / קדימה-אחורה בשלט: גלילה של השיר
        if (code == KeyEvent.KEYCODE_CHANNEL_DOWN || code == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) {
            web.evaluateJavascript("window.__chordsTvScroll && window.__chordsTvScroll(1)", null);
            return true;
        }
        if (code == KeyEvent.KEYCODE_CHANNEL_UP || code == KeyEvent.KEYCODE_MEDIA_REWIND) {
            web.evaluateJavascript("window.__chordsTvScroll && window.__chordsTvScroll(-1)", null);
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    /** מה קורה בלחיצה על "חזור": סגירת תפריט -> חזרה לעמוד הקודם -> מסך הבית -> יציאה (בלחיצה כפולה). */
    private void handleBack() {
        if (showingError) {
            exitApp();
            return;
        }
        web.evaluateJavascript("window.__chordsTvBack ? window.__chordsTvBack() : false", result -> {
            if ("true".equals(result)) {
                return;
            }
            // במסך הבית ואין מה לסגור: לא חוזרים ב"היסטוריה" של האתר (היא יכולה להיות ארוכה מאוד),
            // אלא מציעים יציאה - ולחיצה נוספת יוצאת.
            long now = System.currentTimeMillis();
            if (now - lastBackPress < 2000) {
                exitApp();
            } else {
                lastBackPress = now;
                Toast.makeText(this, getString(R.string.exit_hint) + " (גרסה " + versionName() + ")", Toast.LENGTH_SHORT).show();
            }
        });
    }

    /** יציאה מלאה: סוגרים את המסך, מוחקים מרשימת האפליקציות האחרונות, ועוצרים את התהליך. */
    private int routedDown = -1;
    private final long[] backTimes = new long[3];
    private int backIdx = 0;

    /** איזה מקש של השלט הוא חץ / OK, ובאיזה שם הקוד באתר מכיר אותו. */
    private static String navKeyFor(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP: return "ArrowUp";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "ArrowDown";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "ArrowLeft";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "ArrowRight";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: return "Enter";
            default: return null;
        }
    }

    private void exitApp() {
        finishAndRemoveTask();
        android.os.Process.killProcess(android.os.Process.myPid());
    }

    @Override
    protected void onStop() {
        super.onStop();
        // בטלוויזיה: יציאה למסך הבית (כפתור הבית בשלט) סוגרת את האפליקציה לגמרי,
        // חוץ מאשר בזמן התקנת עדכון (שאז מסך ההתקנה של אנדרואיד מוצג מעליה).
        if (isTv() && !Updater.busy && !isChangingConfigurations()) {
            exitApp();
        }
    }

    // כפתור הבית בשלט: אנדרואיד מודיע שהמשתמש עוזב - סוגרים את האפליקציה לגמרי
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (isTv() && !Updater.busy) exitApp();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }
}
