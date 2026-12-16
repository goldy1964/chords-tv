package com.chords.tv;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * עקיפת השרת המתווך (Proxy).
 *
 * האתר שולח את כל החיפושים דרך שרת מתווך של Cloudflare
 * (chords-proxy.tommer1999.workers.dev). מאז 16.12.2026 האתרים Tab4U ו-Ultimate Guitar
 * חוסמים את השרת הזה ומחזירים לו תשובה ריקה / דף "Just a moment".
 *
 * כאן, בתוך האפליקציה, אנחנו "תופסים" כל בקשה שהאתר שולח לשרת המתווך,
 * ומבצעים אותה ישירות מהטלוויזיה / הטלפון עצמו (מהאינטרנט של הבית, שלא חסום).
 * התשובה מוחזרת לאתר כאילו הגיעה מהשרת המתווך, כך שהאתר לא מרגיש בהבדל.
 */
final class ProxyBypass {
    private static final String PROXY_HOST = "chords-proxy.tommer1999.workers.dev";
    private static final String DEFAULT_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

    private ProxyBypass() { }

    /** מחזיר תשובה מוכנה אם זו בקשה לשרת המתווך, אחרת null (והבקשה ממשיכה כרגיל). */
    static WebResourceResponse intercept(WebResourceRequest req) {
        Uri u = req.getUrl();
        if (u == null || !PROXY_HOST.equalsIgnoreCase(u.getHost())) return null;

        Map<String, String> cors = new HashMap<>();
        cors.put("Access-Control-Allow-Origin", "*");
        cors.put("Access-Control-Allow-Headers", "*");
        cors.put("Access-Control-Expose-Headers", "x-final-url");

        if ("OPTIONS".equalsIgnoreCase(req.getMethod())) {
            return new WebResourceResponse("text/plain", "utf-8", 204, "No Content", cors,
                    new ByteArrayInputStream(new byte[0]));
        }

        String target = u.getQueryParameter("url");
        String ua = u.getQueryParameter("ua");
        if (ua == null || ua.isEmpty()) ua = DEFAULT_UA;
        if (target == null || !isAllowed(target)) {
            return text(403, "Forbidden", "host not allowed", cors);
        }

        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(target).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestProperty("User-Agent", ua);
            c.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
            c.setRequestProperty("Accept-Language", "he,en;q=0.8");
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            byte[] body = in == null ? new byte[0] : readAll(in);
            String charset = charsetOf(c.getContentType());
            String bodyText = new String(body, charset);
            cors.put("x-final-url", c.getURL().toString());
            String reason = c.getResponseMessage();
            if (reason == null || reason.isEmpty()) reason = status < 400 ? "OK" : "Error";
            return new WebResourceResponse("text/plain", "utf-8", status, reason, cors,
                    new ByteArrayInputStream(bodyText.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return text(502, "Bad Gateway", "fetch failed: " + e.getMessage(), cors);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** רק האתרים שהאפליקציה צריכה, כמו בשרת המתווך המקורי. */
    private static boolean isAllowed(String target) {
        Uri t = Uri.parse(target);
        String h = t.getHost();
        if (h == null || !"https".equalsIgnoreCase(t.getScheme())) return false;
        h = h.toLowerCase();
        return h.equals("tab4u.com") || h.endsWith(".tab4u.com")
                || h.equals("ultimate-guitar.com") || h.endsWith(".ultimate-guitar.com");
    }

    private static String charsetOf(String contentType) {
        if (contentType != null) {
            for (String part : contentType.split(";")) {
                part = part.trim();
                if (part.toLowerCase().startsWith("charset=")) {
                    String cs = part.substring(8).replace("\"", "").trim();
                    try { java.nio.charset.Charset.forName(cs); return cs; } catch (Exception ignored) { }
                }
            }
        }
        return "UTF-8";
    }

    private static WebResourceResponse text(int status, String reason, String msg, Map<String, String> headers) {
        return new WebResourceResponse("text/plain", "utf-8", status, reason, headers,
                new ByteArrayInputStream(msg.getBytes(StandardCharsets.UTF_8)));
    }

    private static byte[] readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toByteArray();
    }
}
