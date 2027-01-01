import Foundation
import Capacitor
import UIKit

/// My files in the app (apps/web/src/files/storage/native-store.ts, docs/plans/product/my-files.md): everything the musician
/// saves (takes, tool files, a tool's MIDI or MusicXML, backups, calendar files) is kept in the app's Documents
/// folder, sorted into folders by the page. Info.plist's UIFileSharingEnabled and
/// LSSupportsOpeningDocumentsInPlace show the same folder in the Files app under On My iPhone › Practice Lab
/// (the app's display name), so a take can be dragged to a Mac or opened in GarageBand.
///
/// Paths come from the page as lists of folder names. Every name is checked (no "/", "..", hidden or control
/// characters), so nothing here can reach outside Documents. The page sends a file in pieces of 2 MB like
/// SaveFilePlugin (begin, append, finish): it is written to a temporary file and moved into place under a free
/// name only once it is complete, so the Files app never shows half a file. The page reads a file through the
/// web view's own address for it (`url`, then `Capacitor.convertFileSrc`), so its bytes don't cross the bridge.
@objc(FileLibraryPlugin)
public class FileLibraryPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FileLibraryPlugin"
    public let jsName = "FileLibrary"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "append", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "rename", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "move", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "url", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
    ]

    /// The biggest file kept (a long video take), the same as SaveFilePlugin.
    static let maxBytes = 512 * 1024 * 1024
    /// At most this many bytes in one `append` (the page sends 2 MB).
    static let maxChunkBytes = 8 * 1024 * 1024
    /// Files being written at once; the oldest is dropped past it (a page reloaded part-way never finishes).
    static let maxPending = 4
    /// How deep a folder may be: My files uses two levels; the Files app can make more.
    static let maxDepth = 8

    private struct Pending {
        let staging: URL
        let file: URL
        let handle: FileHandle
        let target: URL
        let name: String
        var written: Int
        let started: Date
    }

    /// Only touched on `queue`: Capacitor may call the plugin's methods on any thread. Every change to My files
    /// goes through it too, so two saves of "Take.m4a" can't both take the same free name.
    private var pending: [String: Pending] = [:]
    private let queue = DispatchQueue(label: "com.practicelabmusic.file-library")

    /// The top of My files: the app's Documents folder.
    static var root: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].standardizedFileURL
    }

    /// `raw` when it is a plain file or folder name, else nil: not empty, not hidden, no "/", "\", ":" or
    /// control characters, at most 255 bytes.
    static func checkedName(_ raw: String?) -> String? {
        plainName(raw?.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    /// The same for something already there, as it is: the Files app takes names with a space at either end.
    static func plainName(_ raw: String?) -> String? {
        guard let name = raw, !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        let banned = CharacterSet(charactersIn: "/\\:\0").union(.controlCharacters).union(.newlines)
        guard !name.hasPrefix("."), name.rangeOfCharacter(from: banned) == nil,
              name.utf8.count <= 255 else { return nil }
        return name
    }

    /// The folder for a path of names inside My files, or nil when any name isn't plain.
    static func folder(_ path: [String]) -> URL? {
        guard path.count <= maxDepth else { return nil }
        var url = root
        for part in path {
            guard let name = plainName(part) else { return nil }
            url.appendPathComponent(name, isDirectory: true)
        }
        let base = root.path
        let target = url.standardizedFileURL.path
        return target == base || target.hasPrefix(base + "/") ? url : nil
    }

    /// "name.ext", then "name (2).ext", "name (3).ext"… the first not in `taken`, ignoring case.
    static func uniqueName(_ name: String, taken: [String]) -> String {
        let used = Set(taken.map { $0.lowercased() })
        if !used.contains(name.lowercased()) { return name }
        let ext = (name as NSString).pathExtension
        let base = ext.isEmpty ? name : (name as NSString).deletingPathExtension
        let dot = ext.isEmpty ? "" : ".\(ext)"
        var n = 2
        while used.contains("\(base) (\(n))\(dot)".lowercased()) { n += 1 }
        return "\(base) (\(n))\(dot)"
    }

    private static let keys: [URLResourceKey] = [.isDirectoryKey, .fileSizeKey, .contentModificationDateKey]

    private static func names(in folder: URL) -> [String] {
        (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
    }

    private static func describe(_ url: URL, path: [String]) -> [String: Any] {
        let values = try? url.resourceValues(forKeys: Set(keys))
        return [
            "name": url.lastPathComponent,
            "path": path,
            "folder": values?.isDirectory ?? false,
            "size": values?.fileSize ?? 0,
            "modified": ((values?.contentModificationDate ?? Date()).timeIntervalSince1970 * 1000).rounded(),
        ]
    }

    /// The folders from the top of My files to `url`'s folder.
    private static func pathOf(_ url: URL) -> [String] {
        let top = root.resolvingSymlinksInPath().pathComponents
        let here = url.deletingLastPathComponent().resolvingSymlinksInPath().pathComponents
        return Array(here.dropFirst(top.count))
    }

    private func pathArg(_ call: CAPPluginCall, _ key: String = "path") -> [String]? {
        if call.getValue(key) == nil { return [] }
        return call.getArray(key, String.self)
    }

    private func badName(_ call: CAPPluginCall) {
        call.reject("That name can't be used.", "files/bad-name")
    }

    // MARK: Listing

    /// `{ path, deep? }`: the folder's files and folders, or with `deep` every file under it. Resolves
    /// `{ entries: [{ name, path, folder, size, modified }] }`; a folder that isn't there lists as empty.
    @objc func list(_ call: CAPPluginCall) {
        guard let path = pathArg(call), let dir = Self.folder(path) else { return badName(call) }
        let deep = call.getBool("deep") ?? false
        queue.async {
            let manager = FileManager.default
            var entries: [[String: Any]] = []
            if deep {
                let walker = manager.enumerator(at: dir, includingPropertiesForKeys: Self.keys,
                                                options: [.skipsHiddenFiles, .skipsPackageDescendants])
                while let url = walker?.nextObject() as? URL {
                    if (walker?.level ?? 0) > Self.maxDepth { walker?.skipDescendants(); continue }
                    let isFolder = (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory ?? false
                    if !isFolder { entries.append(Self.describe(url, path: Self.pathOf(url))) }
                }
            } else {
                let urls = (try? manager.contentsOfDirectory(at: dir, includingPropertiesForKeys: Self.keys,
                                                             options: [.skipsHiddenFiles])) ?? []
                entries = urls.map { Self.describe($0, path: path) }
            }
            call.resolve(["entries": entries])
        }
    }

    // MARK: Saving, in pieces

    /// `{ path, name }`: starts a file the page sends in pieces. Resolves `{ id }`.
    @objc func begin(_ call: CAPPluginCall) {
        guard let path = pathArg(call), let target = Self.folder(path),
              let name = Self.checkedName(call.getString("name")) else { return badName(call) }
        queue.async {
            let staging = FileManager.default.temporaryDirectory
                .appendingPathComponent("file-library", isDirectory: true)
                .appendingPathComponent(UUID().uuidString, isDirectory: true)
            let file = staging.appendingPathComponent("file")
            do {
                try FileManager.default.createDirectory(at: staging, withIntermediateDirectories: true)
                guard FileManager.default.createFile(atPath: file.path, contents: nil) else {
                    throw CocoaError(.fileWriteUnknown)
                }
                let handle = try FileHandle(forWritingTo: file)
                while self.pending.count >= Self.maxPending,
                      let oldest = self.pending.min(by: { $0.value.started < $1.value.started })?.key {
                    self.discard(oldest)
                }
                let id = UUID().uuidString
                self.pending[id] = Pending(staging: staging, file: file, handle: handle, target: target,
                                           name: name, written: 0, started: Date())
                call.resolve(["id": id])
            } catch {
                try? FileManager.default.removeItem(at: staging)
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "files/write-failed")
            }
        }
    }

    /// `{ id, data }`: the next piece, in base64, at most `maxChunkBytes`.
    @objc func append(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let base64 = call.getString("data") else {
            call.reject("No file was given.", "files/argument-error")
            return
        }
        queue.async {
            guard var entry = self.pending[id] else {
                call.reject("That file isn't being saved any more.", "files/argument-error")
                return
            }
            guard SaveFilePlugin.decodedSize(base64) <= Self.maxChunkBytes,
                  let data = Data(base64Encoded: base64) else {
                self.discard(id)
                call.reject("The file couldn't be saved: a piece of it was damaged.", "files/argument-error")
                return
            }
            guard entry.written + data.count <= Self.maxBytes else {
                self.discard(id)
                call.reject("That file is too big to save from the app.", "files/too-big")
                return
            }
            do {
                try entry.handle.write(contentsOf: data)
                entry.written += data.count
                self.pending[id] = entry
                call.resolve()
            } catch {
                self.discard(id)
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "files/write-failed")
            }
        }
    }

    /// `{ id }`: the file is complete. It moves into its folder under a free name; resolves
    /// `{ name, size, modified }`.
    @objc func finish(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.reject("No file was given.", "files/argument-error")
            return
        }
        queue.async {
            guard let entry = self.pending.removeValue(forKey: id) else {
                call.reject("That file isn't being saved any more.", "files/argument-error")
                return
            }
            defer { try? FileManager.default.removeItem(at: entry.staging) }
            do {
                try entry.handle.close()
                try FileManager.default.createDirectory(at: entry.target, withIntermediateDirectories: true)
                let name = Self.uniqueName(entry.name, taken: Self.names(in: entry.target))
                let destination = entry.target.appendingPathComponent(name)
                try FileManager.default.moveItem(at: entry.file, to: destination)
                call.resolve(Self.written(destination))
            } catch {
                call.reject("The file couldn't be saved: \(error.localizedDescription)", "files/write-failed")
            }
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
        try? FileManager.default.removeItem(at: entry.staging)
    }

    private static func written(_ url: URL) -> [String: Any] {
        let values = try? url.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey])
        return [
            "name": url.lastPathComponent,
            "size": values?.fileSize ?? 0,
            "modified": ((values?.contentModificationDate ?? Date()).timeIntervalSince1970 * 1000).rounded(),
        ]
    }

    // MARK: Changing

    /// The existing file `{ path, name }` names, or nil (after rejecting the call).
    private func existing(_ call: CAPPluginCall) -> (folder: URL, file: URL, path: [String])? {
        guard let path = pathArg(call), let folder = Self.folder(path),
              let name = Self.plainName(call.getString("name")) else {
            badName(call)
            return nil
        }
        let file = folder.appendingPathComponent(name)
        guard FileManager.default.fileExists(atPath: file.path) else {
            call.reject("That file isn't there any more.", "files/missing")
            return nil
        }
        return (folder, file, path)
    }

    /// A tool's folder left empty goes too; the top folders (and My files itself) stay. Only what the system
    /// itself leaves there goes with it: other hidden files are somebody's.
    private func prune(_ folder: URL, depth: Int) {
        guard depth >= 2, Self.names(in: folder).allSatisfy({ $0 == ".DS_Store" }) else { return }
        try? FileManager.default.removeItem(at: folder)
    }

    /// `{ path, name, to }`: a new name in the same folder. Resolves `{ name, size, modified }`.
    @objc func rename(_ call: CAPPluginCall) {
        guard let wanted = Self.checkedName(call.getString("to")) else { return badName(call) }
        queue.async {
            guard let found = self.existing(call) else { return }
            let current = found.file.lastPathComponent
            let others = Self.names(in: found.folder).filter { $0.lowercased() != current.lowercased() }
            let name = Self.uniqueName(wanted, taken: others)
            if name == current { return call.resolve(Self.written(found.file)) }
            let destination = found.folder.appendingPathComponent(name)
            do {
                if name.lowercased() == current.lowercased() {
                    // Only the case changes, on a disk that ignores case: through a spare name.
                    let spare = found.folder.appendingPathComponent(".rename-\(UUID().uuidString)")
                    try FileManager.default.moveItem(at: found.file, to: spare)
                    try FileManager.default.moveItem(at: spare, to: destination)
                } else {
                    try FileManager.default.moveItem(at: found.file, to: destination)
                }
                call.resolve(Self.written(destination))
            } catch {
                call.reject("The file couldn't be renamed: \(error.localizedDescription)", "files/write-failed")
            }
        }
    }

    /// `{ path, name, to: [folder names] }`: into another folder, under a free name. Resolves
    /// `{ name, size, modified }`.
    @objc func move(_ call: CAPPluginCall) {
        guard let toPath = pathArg(call, "to"), let target = Self.folder(toPath) else { return badName(call) }
        queue.async {
            guard let found = self.existing(call) else { return }
            do {
                try FileManager.default.createDirectory(at: target, withIntermediateDirectories: true)
                let name = Self.uniqueName(found.file.lastPathComponent, taken: Self.names(in: target))
                let destination = target.appendingPathComponent(name)
                try FileManager.default.moveItem(at: found.file, to: destination)
                self.prune(found.folder, depth: found.path.count)
                call.resolve(Self.written(destination))
            } catch {
                call.reject("The file couldn't be moved: \(error.localizedDescription)", "files/write-failed")
            }
        }
    }

    /// `{ path, name }`: deletes a file, or a folder with everything in it. Gone already is fine.
    @objc func remove(_ call: CAPPluginCall) {
        guard let path = pathArg(call), let folder = Self.folder(path),
              let name = Self.plainName(call.getString("name")) else { return badName(call) }
        queue.async {
            let item = folder.appendingPathComponent(name)
            if FileManager.default.fileExists(atPath: item.path) {
                do {
                    try FileManager.default.removeItem(at: item)
                } catch {
                    call.reject("That couldn't be deleted: \(error.localizedDescription)", "files/write-failed")
                    return
                }
            }
            self.prune(folder, depth: path.count)
            call.resolve()
        }
    }

    // MARK: Opening and sharing

    /// `{ path, name }`: the file's `file://` address, for the page's `Capacitor.convertFileSrc`.
    @objc func url(_ call: CAPPluginCall) {
        queue.async {
            guard let found = self.existing(call) else { return }
            call.resolve(["url": found.file.absoluteString])
        }
    }

    /// `{ path, name }`: the share sheet for the file itself (Save to Files, AirDrop, Mail, another app).
    /// Resolves `{ completed }`. The file stays in My files.
    @objc func share(_ call: CAPPluginCall) {
        queue.async {
            guard let found = self.existing(call) else { return }
            DispatchQueue.main.async {
                guard let presenter = self.bridge?.viewController else {
                    call.reject("The app isn't ready to share a file.", "files/no-view")
                    return
                }
                let sheet = UIActivityViewController(activityItems: [found.file], applicationActivities: nil)
                // iPad shows the sheet as a popover, which needs somewhere to point: the bottom middle.
                if let popover = sheet.popoverPresentationController, let view = presenter.view {
                    popover.sourceView = view
                    popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 1, width: 1, height: 1)
                    popover.permittedArrowDirections = []
                }
                sheet.completionWithItemsHandler = { _, completed, _, _ in
                    call.resolve(["completed": completed])
                }
                (presenter.presentedViewController ?? presenter).present(sheet, animated: true)
            }
        }
    }
}
