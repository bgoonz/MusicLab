package com.practicelabmusic.app;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;

/** Internal app storage. Capacitor runs calls on one plugin thread. Files appear only after finish. */
final class PracticeFiles {
    static final int MAX_DEPTH = 8;
    private static final int MAX_CHUNK = 8 * 1024 * 1024;
    private static final int MAX_FILE = 512 * 1024 * 1024;
    private final Path root;
    private final Path staging;
    private final Map<String, Pending> pending = new LinkedHashMap<>();

    private static final class Pending {
        final Path temp;
        final Path target;

        Pending(Path temp, Path target) {
            this.temp = temp;
            this.target = target;
        }
    }

    PracticeFiles(Path root, Path staging) {
        this.root = root;
        this.staging = staging;
    }

    static String name(Object value) {
        if (!(value instanceof String)) throw new IllegalArgumentException();
        // As it is: a file put here by another app may have a space at either end. The app trims the names it makes.
        String name = (String) value;
        if (name.trim().isEmpty() || name.startsWith(".") || name.codePoints().anyMatch(Character::isISOControl)
                || name.contains("/") || name.contains("\\") || name.contains(":")
                || name.getBytes(StandardCharsets.UTF_8).length > 255) throw new IllegalArgumentException();
        return name;
    }

    static Path child(Path parent, Object part) throws IOException {
        Path path = parent.resolve(name(part));
        if (Files.isSymbolicLink(path)) throw new IOException();
        return path;
    }

    Path folder(List<?> parts) throws IOException {
        if (parts == null || parts.size() > MAX_DEPTH) throw new IllegalArgumentException();
        Path path = root;
        for (Object part : parts) path = child(path, part);
        return path;
    }

    String begin(List<?> parts, String filename) throws IOException {
        Path target = child(folder(parts), filename);
        Files.createDirectories(staging);
        if (pending.size() >= 4) cancel(pending.keySet().iterator().next());
        String id = UUID.randomUUID().toString();
        pending.put(id, new Pending(Files.createTempFile(staging, "write-", ".part"), target));
        return id;
    }

    void append(String id, String data) throws IOException {
        Pending entry = pending.get(id);
        if (entry == null) throw new IOException();
        try {
            if (data == null || data.length() > ((MAX_CHUNK + 2) / 3) * 4) throw new IOException();
            byte[] bytes = Base64.getDecoder().decode(data);
            if (bytes.length > MAX_CHUNK || Files.size(entry.temp) + bytes.length > MAX_FILE) throw new IOException();
            Files.write(entry.temp, bytes, StandardOpenOption.APPEND);
        } catch (IOException | IllegalArgumentException problem) {
            cancel(id);
            throw new IOException(problem);
        }
    }

    void cancel(String id) throws IOException {
        Pending entry = pending.remove(id);
        if (entry != null) Files.deleteIfExists(entry.temp);
    }

    Path finish(String id) throws IOException {
        Pending entry = pending.remove(id);
        if (entry == null) throw new IOException();
        try {
            return move(entry.temp, entry.target);
        } finally {
            Files.deleteIfExists(entry.temp);
        }
    }

    Path move(Path source, Path target) throws IOException {
        if (!Files.isRegularFile(source) || Files.isSymbolicLink(source)) throw new IOException();
        Path folder = Files.createDirectories(target.getParent());
        TreeSet<String> used = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        try (DirectoryStream<Path> entries = Files.newDirectoryStream(folder)) {
            for (Path entry : entries) {
                if (!entry.equals(source)) used.add(entry.getFileName().toString());
            }
        }
        String wanted = target.getFileName().toString();
        int dot = wanted.lastIndexOf('.');
        if (dot < 0) dot = wanted.length();
        String chosen = wanted;
        for (int n = 2; used.contains(chosen); n++) {
            chosen = wanted.substring(0, dot) + " (" + n + ")" + wanted.substring(dot);
        }
        Path saved = Files.move(source, child(folder, chosen));
        prune(source.getParent());
        return saved;
    }

    void remove(Path path) throws IOException {
        deleteTree(path);
        prune(path.getParent());
    }

    private void prune(Path folder) throws IOException {
        if (!folder.startsWith(root) || root.relativize(folder).getNameCount() < 2) return;
        try {
            Files.deleteIfExists(folder);
        } catch (java.nio.file.DirectoryNotEmptyException ignored) {
            // Other takes still use this tool folder.
        }
    }

    static void deleteTree(Path path) throws IOException {
        if (Files.isDirectory(path, java.nio.file.LinkOption.NOFOLLOW_LINKS)) {
            try (DirectoryStream<Path> children = Files.newDirectoryStream(path)) {
                for (Path child : children) deleteTree(child);
            }
        }
        Files.deleteIfExists(path);
    }
}
