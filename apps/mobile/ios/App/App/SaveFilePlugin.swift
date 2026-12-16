import Foundation
import Capacitor
import UIKit

/// Saving a file from the app (apps/web/src/native/save-file.ts): Export my data, a take, a calendar file,
/// a tool's exported MIDI or MusicXML.
///
/// The website saves a file by clicking a `blob:` link with `download`. In the app's web view that does
/// nothing: Capacitor hands a link it doesn't recognise to the system, which can't open `blob:` addresses,
/// so the download was silently lost. Here the web side sends the bytes, this writes them to a temporary
/// file under the name the app chose and opens the share sheet, where the musician picks Save to Files,
/// AirDrop, Mail or another app, as in other iOS apps. The file is deleted once the sheet closes.
///
/// The page sends the file in pieces of 2 MB (begin, append, finish), written to the file as they come, so
/// neither side ever holds a whole long take as one base64 message (M-6 of professionalization pass 3).
@objc(SaveFilePlugin)
public class SaveFilePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SaveFilePlugin"
    public let jsName = "SaveFile"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "append", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
    ]

    /// At most this many bytes in all: a long video take is the biggest thing the app saves.
    static let maxBytes = 512 * 1024 * 1024
    /// At most this many bytes in one `append` (the web side sends 2 MB): a message over the bridge is a
    /// base64 string in memory several times over, so no message carries a whole file (M-6 of
    /// professionalization pass 3).
    static let maxChunkBytes = 8 * 1024 * 1024
    /// At most this many bytes through `share`, the one-message way the first app builds used. The app's
    /// page now sends files in pieces (begin, append, finish); `share` stays for anything still calling it.
    static let maxShareBytes = 16 * 1024 * 1024
    /// Files being written, by id, at most this many at once (the oldest is dropped past it).
    static let maxPending = 4

    /// A file the page is sending in pieces.
    private struct Pending {
        let folder: URL
        let file: URL
        let handle: FileHandle
        var written: Int
        let started: Date
    }

    /// Only touched on `queue`: Capacitor may call the plugin's methods on any thread.
    private var pending: [String: Pending] = [:]
    private let queue = DispatchQueue(label: "com.practicelabmusic.save-file")

    /// `name` with anything that isn't allowed in a file name replaced, never empty, never a path.
    static func safeFileName(_ name: String) -> String {
        let banned = CharacterSet(charactersIn: "/\\:\0").union(.controlCharacters).union(.newlines)
        let cleaned = name.components(separatedBy: banned).joined(separator: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "."))
        let limited = String(cleaned.prefix(120))
        return limited.isEmpty ? "Practice Lab file" : limited
    }

    /// The most bytes `base64` can decode to, without decoding it.
    static func decodedSize(_ base64: String) -> Int {
        base64.utf8.count / 4 * 3
    }

    /// A new folder of its own under the temporary folder, for one saved file.
    private static func newFolder() -> URL {
        FileManager.default.temporaryDirectory
            .appendingPathComponent("saved-files", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
    }

    /// `{ name, data }`: `data` is the whole file in base64, at most `maxShareBytes`. Resolves
    /// `{ completed, activityType }`. The app's page uses begin, append and finish instead.
    @objc func share(_ call: CAPPluginCall) {
        guard let base64 = call.getString("data") else {
            call.reject("No file was given.", "save/argument-error")
            return
        }
        // Checked before decoding (base64 is 4 characters for every 3 bytes), so a huge one is never copied.
        guard Self.decodedSize(base64) <= Self.maxShareBytes else {
            call.reject("That file is too big to save from the app.", "save/too-big")
            return
        }
        guard let data = Data(base64Encoded: base64) else {
            call.reject("No file was given.", "save/argument-error")
            return
        }
        let name = Self.safeFileName(call.getString("name") ?? "")
        let folder = Self.newFolder()
        let file = folder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: file, options: [.atomic, .completeFileProtection])
        } catch {
            call.reject("The file couldn't be saved: \(error.localizedDescription)", "save/write-failed")
            return
        }
        present(file: file, folder: folder, call: call)
    }

    /// `{ name }`: starts a file the page sends in pieces. Resolves `{ id }` for append, finish and cancel.
    @objc func begin(_ call: CAPPluginCall) {
        let name = Self.safeFileName(call.getString("name") ?? "")
        queue.async {
            let folder = Self.newFolder()
            let file = folder.appendingPathComponent(name)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                guard FileManager.default.createFile(
                    atPath: file.path, contents: nil,
                    attributes: [.protectionKey: FileProtectionType.complete]) else {
                    throw CocoaError(.fileWriteUnknown)
                }
                let handle = try FileHandle(forWritingTo: file)
                // A page that stopped part-way (reloaded, killed) never finishes: drop the oldest.
                while self.pending.count >= Self.maxPending,
                      let oldest = self.pending.min(by: { $0.value.started < $1.value.started })?.key {
                    self.discard(oldest)
                }
                let id = UUID().uuidString
                self.pending[id] = Pending(folder: folder, file: file, handle: handle, written: 0, started: Date())
                call.resolve(["id": id])
            } catch {
                try? FileManager.default.removeItem(at: folder)
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "save/write-failed")
            }
        }
    }

    /// `{ id, data }`: the next piece of the file, in base64, at most `maxChunkBytes`.
    @objc func append(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let base64 = call.getString("data") else {
            call.reject("No file was given.", "save/argument-error")
            return
        }
        queue.async {
            guard var entry = self.pending[id] else {
                call.reject("That file isn't being saved any more.", "save/argument-error")
                return
            }
            guard Self.decodedSize(base64) <= Self.maxChunkBytes,
                  let data = Data(base64Encoded: base64) else {
                self.discard(id)
                call.reject("The file couldn't be saved: a piece of it was damaged.", "save/argument-error")
                return
            }
            guard entry.written + data.count <= Self.maxBytes else {
                self.discard(id)
                call.reject("That file is too big to save from the app.", "save/too-big")
                return
            }
            do {
                try entry.handle.write(contentsOf: data)
                entry.written += data.count
                self.pending[id] = entry
                call.resolve()
            } catch {
                self.discard(id)
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "save/write-failed")
            }
        }
    }

    /// `{ id }`: the file is complete; opens the share sheet. Resolves `{ completed, activityType }`.
    @objc func finish(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.reject("No file was given.", "save/argument-error")
            return
        }
        queue.async {
            guard let entry = self.pending.removeValue(forKey: id) else {
                call.reject("That file isn't being saved any more.", "save/argument-error")
                return
            }
            do {
                try entry.handle.close()
            } catch {
                try? FileManager.default.removeItem(at: entry.folder)
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "save/write-failed")
                return
            }
            self.present(file: entry.file, folder: entry.folder, call: call)
        }
    }

    /// `{ id }`: the page gave up on the file; it's deleted.
    @objc func cancel(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        queue.async {
            self.discard(id)
            call.resolve()
        }
    }

    /// On `queue`: closes and deletes a file being sent.
    private func discard(_ id: String) {
        guard let entry = pending.removeValue(forKey: id) else { return }
        try? entry.handle.close()
        try? FileManager.default.removeItem(at: entry.folder)
    }

    /// Opens the share sheet for `file`, and deletes its folder once the sheet closes.
    private func present(file: URL, folder: URL, call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController else {
                try? FileManager.default.removeItem(at: folder)
                call.reject("The app isn't ready to share a file.", "save/no-view")
                return
            }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            // iPad shows the sheet as a popover, which needs somewhere to point: the bottom middle.
            if let popover = sheet.popoverPresentationController, let view = presenter.view {
                popover.sourceView = view
                popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 1, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            sheet.completionWithItemsHandler = { activity, completed, _, _ in
                try? FileManager.default.removeItem(at: folder)
                call.resolve(["completed": completed, "activityType": activity?.rawValue ?? ""])
            }
            (presenter.presentedViewController ?? presenter).present(sheet, animated: true)
        }
    }
}
