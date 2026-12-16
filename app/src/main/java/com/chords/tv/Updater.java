package com.chords.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * עדכון אוטומטי מ-GitHub.
 *
 * איך זה עובד:
 *  1. בכל פתיחה של האפליקציה בודקים ב-GitHub מהי הגרסה האחרונה שפורסמה (Release).
 *  2. אם היא חדשה יותר מהגרסה המותקנת - מוצגת הודעה עם הטקסט שנכתב לגרסה ("מה חדש").
 *  3. בלחיצה על "עדכן עכשיו" הקובץ יורד, ומערכת אנדרואיד מבקשת אישור להתקנה.
 */
public class Updater {

    // כתובת "הגרסה האחרונה" במאגר ב-GitHub
    static final String LATEST_RELEASE = "https://api.github.com/repos/goldy1964/chords-tv/releases/latest";
    static final String APK_NAME = "chords-tv.apk";

    private final Activity act;
    // true בזמן עדכון, כדי שהאפליקציה לא תיסגר כשמסך ההתקנה מופיע מעליה
    static volatile boolean busy = false;

    Updater(Activity act) {
        this.act = act;
    }

    void checkInBackground() {
        new Thread(() -> {
            try {
                JSONObject rel = new JSONObject(httpGet(LATEST_RELEASE));
                int remote = versionFromTag(rel.optString("tag_name"));
                int local = installedVersion();
                if (remote <= local) return;

                String apkUrl = null;
                JSONArray assets = rel.optJSONArray("assets");
                for (int i = 0; assets != null && i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if (a.optString("name").endsWith(".apk")) {
                        apkUrl = a.optString("browser_download_url");
                        break;
                    }
                }
                if (apkUrl == null) return;

                String notes = rel.optString("body", "").trim();
                final String url = apkUrl;
                act.runOnUiThread(() -> ask(remote, notes, url));
            } catch (Exception ignored) {
                // אין אינטרנט / GitHub לא זמין - פשוט ממשיכים כרגיל
            }
        }).start();
    }

    private void ask(int remote, String notes, String url) {
        if (act.isFinishing()) return;
        String msg = "יש גרסה חדשה של האפליקציה (גרסה " + remote + ").";
        if (!notes.isEmpty()) msg += "\n\nמה חדש:\n" + notes;
        new AlertDialog.Builder(act)
                .setTitle("עדכון זמין")
                .setMessage(msg)
                .setPositiveButton("עדכן עכשיו", (d, w) -> startUpdate(url))
                .setNegativeButton("אחר כך", null)
                .show();
    }

    private void startUpdate(String url) {
        busy = true;
        // אנדרואיד 8 ומעלה: צריך לאשר פעם אחת שהאפליקציה רשאית להתקין עדכונים
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            Toast.makeText(act, "אשרו \"התקנת אפליקציות לא מוכרות\" עבור אקורדים, וחזרו כדי לעדכן", Toast.LENGTH_LONG).show();
            try {
                act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + act.getPackageName())));
            } catch (Exception ignored) { }
            return;
        }
        Toast.makeText(act, "מוריד את העדכון...", Toast.LENGTH_LONG).show();
        new Thread(() -> {
            try {
                install(url);
            } catch (Exception e) {
                busy = false;
                act.runOnUiThread(() -> Toast.makeText(act, "העדכון נכשל. נסו שוב מאוחר יותר.", Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    /** הורדת הקובץ ישירות למתקין של אנדרואיד. */
    private void install(String url) throws Exception {
        PackageInstaller pi = act.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        int id = pi.createSession(params);
        try (PackageInstaller.Session session = pi.openSession(id)) {
            HttpURLConnection c = open(url);
            try (InputStream in = c.getInputStream();
                 OutputStream out = session.openWrite(APK_NAME, 0, -1)) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            } finally {
                c.disconnect();
            }
            Intent done = new Intent(act, UpdateReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent p = PendingIntent.getBroadcast(act, id, done, flags);
            session.commit(p.getIntentSender());
        }
    }

    private int installedVersion() throws Exception {
        PackageInfo info = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
        return info.versionCode;
    }

    /** "v12" -> 12 */
    static int versionFromTag(String tag) {
        String digits = tag == null ? "" : tag.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) return -1;
        try {
            return Integer.parseInt(digits);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("Accept", "application/vnd.github+json");
        c.setRequestProperty("User-Agent", "chords-tv-app");
        return c;
    }

    private static String httpGet(String url) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }
}
