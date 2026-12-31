package com.practicelabmusic.app;

import android.net.Uri;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;

/** Android half of apps/web/src/files/storage/native-store.ts. Only checked names inside files/my-files. */
@CapacitorPlugin(name = "FileLibrary")
public class FileLibraryPlugin extends FileTransferPlugin {
    @Override
    boolean temporary() { return false; }

    @PluginMethod
    public void list(PluginCall call) {
        run(call, files -> {
            List<?> parts = path(call, "path");
            JSArray entries = new JSArray();
            collect(files.folder(parts), parts, call.getBoolean("deep", false), entries);
            return new JSObject().put("entries", entries);
        });
    }

    private void collect(Path dir, List<?> parts, boolean deep, JSArray entries) throws IOException {
        if (!Files.isDirectory(dir)) return;
        try (var children = Files.newDirectoryStream(dir)) {
            for (Path child : children) {
                if (Files.isSymbolicLink(child)) continue;
                boolean folder = Files.isDirectory(child);
                if (folder && deep) {
                    if (parts.size() >= PracticeFiles.MAX_DEPTH) continue;
                    List<Object> next = new ArrayList<>(parts);
                    next.add(child.getFileName().toString());
                    collect(child, next, true, entries);
                } else {
                    entries.put(describe(child).put("path", new JSArray(parts)).put("folder", folder));
                }
            }
        }
    }

    private Path existing(PracticeFiles files, PluginCall call) throws IOException, JSONException {
        Path file = PracticeFiles.child(files.folder(path(call, "path")), call.getString("name"));
        if (!Files.isRegularFile(file)) throw new IOException();
        return file;
    }

    @PluginMethod
    public void rename(PluginCall call) {
        run(call, files -> {
            Path file = existing(files, call);
            return describe(files.move(file, PracticeFiles.child(file.getParent(), call.getString("to"))));
        });
    }

    @PluginMethod
    public void move(PluginCall call) {
        run(call, files -> {
            Path file = existing(files, call);
            return describe(files.move(file, PracticeFiles.child(files.folder(path(call, "to")), file.getFileName().toString())));
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        run(call, files -> {
            files.remove(PracticeFiles.child(files.folder(path(call, "path")), call.getString("name")));
            return new JSObject();
        });
    }

    @PluginMethod
    public void url(PluginCall call) {
        run(call, files -> new JSObject().put("url", Uri.fromFile(existing(files, call).toFile()).toString()));
    }

    @PluginMethod
    public void share(PluginCall call) {
        run(call, files -> showChooser(call, existing(files, call)));
    }
}
