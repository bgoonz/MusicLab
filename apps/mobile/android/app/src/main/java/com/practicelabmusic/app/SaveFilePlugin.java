package com.practicelabmusic.app;

import com.getcapacitor.annotation.CapacitorPlugin;

/** Share-only fallback for services/files/download.ts when a save to My files fails. */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends FileTransferPlugin {
    @Override
    boolean temporary() { return true; }
}
