package com.practicelabmusic.app;

import static org.junit.Assert.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.List;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class PracticeFilesTest {
    @Rule public TemporaryFolder temp = new TemporaryFolder();
    private PracticeFiles library;
    private Path root;
    private final List<String> folder = List.of("Recordings", "Timing Trainer");

    @Before public void setup() {
        root = temp.getRoot().toPath().resolve("files");
        library = new PracticeFiles(root, root.resolveSibling("parts"));
    }

    @Test public void writesInPiecesAndNeverOverwrites() throws IOException {
        String first = library.begin(folder, "Take.wav");
        String second = library.begin(folder, "take.wav");
        library.append(first, "AQI=");
        library.append(first, "Aw==");
        assertFalse(Files.exists(root));
        Path saved = library.finish(first);
        Path other = library.finish(second);
        assertEquals("take (2).wav", other.getFileName().toString());
        assertArrayEquals(new byte[]{1, 2, 3}, Files.readAllBytes(saved));
        library.remove(other);
        Path renamed = library.move(saved, saved.resolveSibling("TAKE.wav"));
        Path moved = library.move(renamed, root.resolve("Other/TAKE.wav"));
        assertFalse(Files.exists(saved.getParent()));
        assertTrue(Files.isDirectory(root.resolve("Recordings")));
        assertEquals(3, Files.size(moved));
        library.remove(root.resolve("Other"));
        assertFalse(Files.exists(moved));
    }

    @Test public void discardsBrokenCancelledAndAbandonedWrites() throws IOException {
        String id = library.begin(folder, "take");
        assertThrows(IOException.class, () -> library.append(id, "???"));
        assertThrows(IOException.class, () -> library.finish(id));
        String cancelled = library.begin(folder, "take");
        library.cancel(cancelled);
        assertThrows(IOException.class, () -> library.finish(cancelled));
        String oldest = library.begin(folder, "take");
        for (int i = 0; i < 4; i++) library.begin(folder, "take");
        assertThrows(IOException.class, () -> library.finish(oldest));
        assertFalse(Files.exists(root));
    }

    @Test public void opensAFileWhoseNameBeginsWithASpace() throws IOException {
        Path there = root.resolve("Other").resolve(" Etude.pdf");
        Files.createDirectories(there.getParent());
        Files.write(there, new byte[] {1});
        assertEquals(there, PracticeFiles.child(library.folder(List.of("Other")), " Etude.pdf"));
    }

    @Test public void rejectsPathsAndLinksOutsideTheLibrary() throws IOException {
        for (String name : List.of("", "..", ".hidden", "a/b", "a\\b", "a:b", "\n", "é".repeat(128))) {
            assertThrows(IllegalArgumentException.class, () -> library.begin(folder, name));
            assertThrows(IllegalArgumentException.class, () -> library.folder(List.of(name)));
        }
        assertThrows(IllegalArgumentException.class, () -> library.folder(Collections.nCopies(9, "deep")));
        Files.createDirectories(root);
        Files.createSymbolicLink(root.resolve("escape"), root.getParent());
        assertThrows(IOException.class, () -> library.begin(List.of("escape"), "secret"));
    }
}
