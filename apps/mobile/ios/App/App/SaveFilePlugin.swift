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
@objc(SaveFilePlugin)
public class SaveFilePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SaveFilePlugin"
    public let jsName = "SaveFile"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
    ]

    /// At most this many bytes: a long video take is the biggest thing the app saves.
    static let maxBytes = 512 * 1024 * 1024

    /// `name` with anything that isn't allowed in a file name replaced, never empty, never a path.
    static func safeFileName(_ name: String) -> String {
        let banned = CharacterSet(charactersIn: "/\\:\0").union(.controlCharacters).union(.newlines)
        let cleaned = name.components(separatedBy: banned).joined(separator: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "."))
        let limited = String(cleaned.prefix(120))
        return limited.isEmpty ? "Practice Lab file" : limited
    }

    /// `{ name, data }`: `data` is the file's bytes in base64. Resolves `{ completed, activityType }`.
    @objc func share(_ call: CAPPluginCall) {
        guard let base64 = call.getString("data"), let data = Data(base64Encoded: base64) else {
            call.reject("No file was given.", "save/argument-error")
            return
        }
        guard data.count <= Self.maxBytes else {
            call.reject("That file is too big to save from the app.", "save/too-big")
            return
        }
        let name = Self.safeFileName(call.getString("name") ?? "")
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("saved-files", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        let file = folder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: file, options: [.atomic, .completeFileProtection])
        } catch {
            call.reject("The file couldn't be saved: \(error.localizedDescription)", "save/write-failed")
            return
        }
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
