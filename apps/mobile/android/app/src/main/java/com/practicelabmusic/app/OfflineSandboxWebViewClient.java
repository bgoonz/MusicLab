package com.practicelabmusic.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.json.JSONObject;

/**
 * Serves the copy of the sandbox that ships in the app (assets/public/offline-sandbox, built by
 * scripts/build-prod.mjs native) at https://offline-sandbox.practicelabmusic.com, so templates and saved
 * tools run with no network (docs/plans/phone-apps/mobile-offline.md). The name never reaches the network. It is an
 * origin of its own, never the app's, and sends the live sandbox's own headers (headers-android.json, from
 * apps/sandbox/headers.mjs). The host must match deploy.json offlineSandboxOrigins. Every other request
 * goes to Capacitor as before.
 */
public class OfflineSandboxWebViewClient extends BridgeWebViewClient {

    static final String HOST = "offline-sandbox.practicelabmusic.com";
    private static final String ROOT = "public/offline-sandbox";

    private final AssetManager assets;
    private Map<String, Map<String, String>> rules;

    public OfflineSandboxWebViewClient(Bridge bridge) {
        super(bridge);
        this.assets = bridge.getContext().getAssets();
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) {
            return super.shouldInterceptRequest(view, request);
        }
        return serve(url.getPath());
    }

    private WebResourceResponse serve(String path) {
        Map<String, String> headers = path == null || path.contains("..") ? null : headersFor(path);
        if (headers == null) return notFound();
        try {
            InputStream body = assets.open(ROOT + path);
            String type = contentType(path);
            String encoding = type.startsWith("text/") ? "utf-8" : null;
            return new WebResourceResponse(type, encoding, 200, "OK", headers, body);
        } catch (IOException missing) {
            return notFound();
        }
    }

    private synchronized Map<String, String> headersFor(String path) {
        if (rules == null) rules = loadRules();
        Map<String, String> exact = rules.get(path);
        if (exact != null) return new HashMap<>(exact);
        for (Map.Entry<String, Map<String, String>> rule : rules.entrySet()) {
            if (rule.getKey().endsWith("/") && path.startsWith(rule.getKey())) return new HashMap<>(rule.getValue());
        }
        return null;
    }

    private Map<String, Map<String, String>> loadRules() {
        Map<String, Map<String, String>> loaded = new HashMap<>();
        try (InputStream in = assets.open(ROOT + "/headers-android.json")) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) > 0;) text.write(buffer, 0, n);
            JSONObject json = new JSONObject(new String(text.toByteArray(), StandardCharsets.UTF_8));
            for (Iterator<String> keys = json.keys(); keys.hasNext();) {
                String key = keys.next();
                JSONObject values = json.getJSONObject(key);
                Map<String, String> headers = new HashMap<>();
                for (Iterator<String> names = values.keys(); names.hasNext();) {
                    String name = names.next();
                    headers.put(name, values.getString(name));
                }
                loaded.put(key, headers);
            }
        } catch (Exception unreadable) {
            // No copy in this build: every request answers 404 and tools use the live sandbox.
        }
        return loaded;
    }

    private static WebResourceResponse notFound() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    static String contentType(String path) {
        String lower = path.toLowerCase(java.util.Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".ogg")) return "audio/ogg";
        if (lower.endsWith(".wav")) return "audio/wav";
        if (lower.endsWith(".m4a")) return "audio/mp4";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }
}
