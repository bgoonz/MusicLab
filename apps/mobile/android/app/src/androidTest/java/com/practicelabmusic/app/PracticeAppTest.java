package com.practicelabmusic.app;

import static org.junit.Assert.*;

import android.net.Uri;
import android.os.SystemClock;
import android.webkit.PermissionRequest;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Run on a disposable emulator with the native bundle installed. No sound or external shares. */
@RunWith(AndroidJUnit4.class)
public class PracticeAppTest {
    private String read(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        scenario.onActivity(activity -> {
            assertTrue(activity.getBridge().getWebView() instanceof PracticeWebView);
            activity.getBridge().getWebView().evaluateJavascript(script, result::complete);
        });
        return result.get(5, TimeUnit.SECONDS);
    }

    private void await(ActivityScenario<MainActivity> scenario, String script, String expected) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 20000;
        String value;
        do {
            value = read(scenario, script);
            if (expected.equals(value)) return;
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < deadline);
        assertEquals(expected, value);
    }

    @Test public void noBridgeOrCaptureForTools() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            await(scenario, "!!document.querySelector('a[href=\"/files\"]')", "true");
            read(scenario, """
                const frame = document.createElement('iframe');
                frame.sandbox = 'allow-scripts';
                window.addEventListener('message', e => {
                    if (e.source === frame.contentWindow) window.frameBridge = e.data;
                });
                frame.srcdoc = '<script>parent.postMessage(typeof androidBridge, "*")</script>';
                document.body.appendChild(frame);
                """);
            await(scenario, "window.frameBridge", "\"undefined\"");
            scenario.onActivity(a -> {
                var request = new PermissionRequest() {
                    boolean denied;
                    public Uri getOrigin() { return Uri.parse("https://offline-sandbox.practicelabmusic.com/"); }
                    public String[] getResources() { return new String[]{RESOURCE_AUDIO_CAPTURE}; }
                    public void grant(String[] resources) { fail("Granted microphone to a tool"); }
                    public void deny() { denied = true; }
                };
                a.getBridge().getWebView().getWebChromeClient().onPermissionRequest(request);
                assertTrue(request.denied);
            });
        }
    }

    @Test public void guestLibraryAndNativeBridges() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            await(scenario, "!!document.querySelector('a[href=\"/files\"]')", "true");
            assertEquals("false", read(scenario, "!!document.querySelector('[data-testid=\"sign-in-chooser\"]')"));
            read(scenario, """
                void (async () => {
                    const call = (method, options) => Capacitor.nativePromise('FileLibrary', method, options);
                    const parent = 'Test-' + crypto.randomUUID();
                    const path = [parent, 'Drill'], name = 'Take #1 €.txt';
                    try {
                        const {id} = await call('begin', {path, name});
                        await call('append', {id, data: btoa('ab')});
                        await call('append', {id, data: btoa('cd')});
                        await call('finish', {id});
                        const {url} = await call('url', {path, name});
                        const text = await (await fetch(Capacitor.convertFileSrc(url))).text();
                        const {entries} = await call('list', {path: [parent], deep: true});
                        if (text !== 'abcd' || entries[0].path[1] !== 'Drill') throw Error('wrong contents');
                        await call('rename', {path, name, to: 'new.txt'});
                        await call('move', {path, name: 'new.txt', to: [parent]});
                    } finally {
                        await call('remove', {path: [], name: parent});
                    }
                    await Capacitor.nativePromise('ScreenAwake', 'setAwake', {on: true});
                })().then(() => window.testResult = 'ready', e => window.testResult = e.message)
                """);
            await(scenario, "window.testResult", "\"ready\"");
            scenario.onActivity(a -> assertTrue(a.getBridge().getWebView().getKeepScreenOn()));
            read(scenario, "void Capacitor.nativePromise('ScreenAwake','setAwake',{on:false}).then(()=>window.testResult='off')");
            await(scenario, "window.testResult", "\"off\"");
            scenario.onActivity(a -> assertFalse(a.getBridge().getWebView().getKeepScreenOn()));
        }
    }
}
