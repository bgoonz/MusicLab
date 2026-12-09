package com.practicelabmusic.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The copy of the sandbox inside the app, for running tools offline (docs/plans/mobile-offline.md).
        bridge.setWebViewClient(new OfflineSandboxWebViewClient(bridge));
    }
}
