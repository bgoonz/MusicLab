package com.practicelabmusic.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** sandbox/tool-view/wake-lock.ts shares one switch across all sounding and listening tools.
 * Android only honors a visible view's keepScreenOn flag. No power permission needed. */
@CapacitorPlugin(name = "ScreenAwake")
public class ScreenAwakePlugin extends Plugin {
    @PluginMethod
    public void setAwake(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().setKeepScreenOn(call.getBoolean("on", false));
            call.resolve();
        });
    }
}
