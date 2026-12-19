package com.practicelabmusic.app;

import android.content.Context;
import android.util.AttributeSet;
import com.getcapacitor.CapacitorWebView;

/** Tools run in untrusted frames. Only Capacitor's origin-checked main-frame message listener
 * may reach plugins. Never install its legacy all-frame fallback or global cookie helpers. */
public final class PracticeWebView extends CapacitorWebView {
    public PracticeWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    @Override
    public void addJavascriptInterface(Object object, String name) {
        // Deliberately disabled even if WebView fails to register the modern listener.
    }
}
