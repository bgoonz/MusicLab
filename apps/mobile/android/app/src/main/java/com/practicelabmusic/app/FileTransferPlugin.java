package com.practicelabmusic.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.json.JSONException;

/** Both the permanent library and the share-only fallback take the same bounded chunks. */
public abstract class FileTransferPlugin extends Plugin {
    private PracticeFiles files;

    interface Operation {
        JSObject run(PracticeFiles files) throws IOException, JSONException;
    }

    abstract boolean temporary();

    void run(PluginCall call, Operation operation) {
        try {
            if (files == null) {
                Path cache = getContext().getCacheDir().toPath();
                Path root = temporary() ? cache.resolve("shared") : getContext().getFilesDir().toPath().resolve("my-files");
                Path staging = cache.resolve(temporary() ? "share-parts" : "library-parts");
                // Drop incomplete transfers from an earlier process. Keep shared copies long enough
                // for the receiving app to read them after the chooser returns.
                PracticeFiles.deleteTree(staging);
                if (temporary() && Files.isDirectory(root)) {
                    try (var entries = Files.newDirectoryStream(root)) {
                        for (Path dir : entries) {
                            if (System.currentTimeMillis() - Files.getLastModifiedTime(dir).toMillis() > 86400000L)
                                PracticeFiles.deleteTree(dir);
                        }
                    }
                }
                files = new PracticeFiles(root, staging);
            }
            JSObject result = operation.run(files);
            if (result != null) call.resolve(result); // The chooser answers asynchronously.
        } catch (IllegalArgumentException | JSONException badName) {
            call.reject("That name can't be used.", "files/bad-name");
        } catch (IOException | SecurityException error) {
            call.reject("Couldn't access the file. Check the file and available space.", "files/io");
        }
    }

    static List<?> path(PluginCall call, String key) throws JSONException {
        JSArray parts = call.getArray(key);
        if (parts == null) throw new IllegalArgumentException();
        return parts.toList();
    }

    static JSObject describe(Path file) throws IOException {
        return new JSObject().put("name", file.getFileName().toString())
            .put("size", Files.isDirectory(file) ? 0 : Files.size(file))
            .put("modified", Files.getLastModifiedTime(file).toMillis());
    }

    @PluginMethod
    public void begin(PluginCall call) {
        run(call, files -> {
            List<?> folder = temporary() ? Collections.singletonList(UUID.randomUUID().toString()) : path(call, "path");
            return new JSObject().put("id", files.begin(folder, call.getString("name")));
        });
    }

    @PluginMethod
    public void append(PluginCall call) {
        run(call, files -> {
            files.append(call.getString("id"), call.getString("data"));
            return new JSObject();
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        run(call, files -> {
            files.cancel(call.getString("id"));
            return new JSObject();
        });
    }

    @PluginMethod
    public void finish(PluginCall call) {
        run(call, files -> {
            Path saved = files.finish(call.getString("id"));
            return temporary() ? showChooser(call, saved) : describe(saved);
        });
    }

    JSObject showChooser(PluginCall call, Path file) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file.toFile());
        String type = getContext().getContentResolver().getType(uri);
        Intent send = new Intent(Intent.ACTION_SEND)
            .setType(type == null ? "application/octet-stream" : type)
            .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().runOnUiThread(() -> {
            try {
                startActivityForResult(call, Intent.createChooser(send, null), "shared");
            } catch (RuntimeException unavailable) {
                call.reject("Couldn't open the share sheet.", "files/no-view");
            }
        });
        return null;
    }

    @ActivityCallback
    protected void shared(PluginCall call, ActivityResult result) {
        // Android receivers don't always report completion. Never infer it from opening the sheet.
        if (call != null) call.resolve(new JSObject()
            .put("completed", result.getResultCode() == Activity.RESULT_OK).put("activityType", ""));
    }
}
