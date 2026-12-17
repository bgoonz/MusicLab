package com.practicelabmusic.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private static final Uri APP = Uri.parse("https://localhost/");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenAwakePlugin.class);
        registerPlugin(FileLibraryPlugin.class);
        registerPlugin(SaveFilePlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge == null) return; // Capacitor is showing its missing WebView screen.
        EdgeToEdge.enable(this);
        bridge.setWebViewClient(new OfflineSandboxWebViewClient(bridge));
        // Only the app requests capture on a tool's behalf. Never grant it to a tool frame.
        bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                if (!APP.equals(request.getOrigin()) || request.getResources().length == 0) {
                    request.deny();
                    return;
                }
                for (String resource : request.getResources()) {
                    if (!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)
                            && !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                        request.deny();
                        return;
                    }
                }
                super.onPermissionRequest(request);
            }
        });
    }
}
