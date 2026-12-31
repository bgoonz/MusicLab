import AVFoundation
import Capacitor
import Foundation
import UIKit
import WebKit

/// The app's AVAudioSession (apps/web/src/native/audio-session.ts, driven by
/// apps/web/src/services/sound/audio-session.ts, which counts the microphones open on the page).
///
/// Before build 3 nothing set it: the web view's own choice and the tool frame's
/// `navigator.audioSession.type = "playback"` fought over it, so calibration heard 2 of 8 clicks and
/// Gap Click Ramp played no count-in while the microphone listened. Now:
///
/// - at launch, and whenever no microphone is open: `.playback`, mixing with other apps, so the
///   metronome sounds even with the silent switch on and a podcast or Music keeps playing;
/// - while a microphone is open: `.playAndRecord` in `.measurement` mode (no voice processing, so the
///   clicks and notes aren't cancelled as echo), out of the speaker rather than the earpiece,
///   Bluetooth A2DP allowed, still mixing with others, and recording from the phone's own microphone
///   rather than Bluetooth headphones' (`preferBuiltInMicrophone`).
///
/// After an interruption (a call, Siri, an alarm), a route change (headphones in or out), a media
/// services reset, or the app coming back from the background, the wanted setting is applied again and
/// the session made active. (1.0 (4): after a trip to another app the Looper's Record didn't start;
/// iOS doesn't always send "interruption ended" for that.) `describe()` reports the session for the
/// calibration details the musician can screenshot.
///
/// The page hears about both (phone app plan M7), as the "interruption" and "routeChange" events
/// (apps/web/src/native/audio-session.ts): a call, Siri or an alarm starting stops the running tool and
/// says why; headphones going away leave the sound playing, moved to the phone's speaker. Only the app's
/// own page gets them: Capacitor's events go to the main frame, never to a tool's frame.
///
/// Sound with the screen locked (phone app plan M12). Info.plist declares the `audio` background mode, so
/// a tool that plays keeps playing when the screen locks or another app comes to the front: WebKit lets the
/// tool frame's Web Audio play on because the SDK sets its `navigator.audioSession.type` to "playback"
/// (the frame may, in the app, by its `allow="microphone *"`; sandbox/controller.ts). The lock screen and
/// Control Center are WebKit's own: it shows what plays with the name the tool frame gives
/// (`navigator.mediaSession`), and its Pause suspends the tool's audio, which the SDK takes as the tool's
/// Stop (packages/sdk/src/timing/lock-screen.ts). Nothing here draws them: measured in the Simulator, WebKit's
/// player took the lock screen from one set here (docs/plans/iphone-lock-screen-check.md).
///
/// No listening in the background: the background mode would also let WebKit keep a microphone open
/// behind the lock screen. When the app goes to the background the web view's microphone is muted, as
/// iOS did before by suspending the app, and unmuted when it comes back. The page also stops a tool that
/// plays while it listens (ToolFrame), so it never grades or records a muted microphone.
@objc(AudioSessionPlugin)
public class AudioSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AudioSessionPlugin"
    public let jsName = "AudioSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setCapturing", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "describe", returnType: CAPPluginReturnPromise),
    ]

    /// AVAudioSession calls can take a moment; keep them off the main thread, in order.
    private let queue = DispatchQueue(label: "com.practicelabmusic.audio-session")
    private var capturing = false
    private var lastError: String?
    /// The app muted the web view's microphone when it went to the background (on the main thread).
    private var mutedMicrophone = false
    /// When the session last changed by the app's own doing or the route's (a category set here, the
    /// built-in microphone preferred, headphones' profile moving): see `noteSessionChange`.
    private var lastSessionChange: Date?
    private let changeLock = NSLock()

    /// Note that the session is changing for a reason of the app's own or the route's, not a call. iOS can
    /// answer such a change with an "interruption began" of its own: TestFlight 1.0.2 (42), with AirPods in,
    /// the Looper's first recording stopped "because the phone needed the sound" with nothing on the phone,
    /// then recorded anyway. Each interruption tells the page how long ago this was (`sinceChangeMs`), and
    /// the page doesn't take one that close for a call (apps/web/src/services/sound/phone-sound.ts).
    private func noteSessionChange() {
        changeLock.lock()
        lastSessionChange = Date()
        changeLock.unlock()
    }

    /// Milliseconds since `noteSessionChange`, or nil if it never happened.
    private func msSinceSessionChange() -> Double? {
        changeLock.lock()
        defer { changeLock.unlock() }
        guard let at = lastSessionChange else { return nil }
        return (Date().timeIntervalSince(at) * 1000).rounded()
    }

    static let playbackOptions: AVAudioSession.CategoryOptions = [.mixWithOthers]
    static let captureOptions: AVAudioSession.CategoryOptions = [
        .defaultToSpeaker, .allowBluetoothA2DP, .mixWithOthers,
    ]

    public override func load() {
        let center = NotificationCenter.default
        let session = AVAudioSession.sharedInstance()
        center.addObserver(self, selector: #selector(interrupted(_:)),
                           name: AVAudioSession.interruptionNotification, object: session)
        center.addObserver(self, selector: #selector(routeChanged(_:)),
                           name: AVAudioSession.routeChangeNotification, object: session)
        center.addObserver(self, selector: #selector(servicesReset(_:)),
                           name: AVAudioSession.mediaServicesWereResetNotification, object: session)
        center.addObserver(self, selector: #selector(becameActive(_:)),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(enteredBackground(_:)),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(willEnterForeground(_:)),
                           name: UIApplication.willEnterForegroundNotification, object: nil)
        queue.async { self.apply() }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    /// Set the category this moment needs. Called on `queue` only.
    private func apply() {
        let session = AVAudioSession.sharedInstance()
        noteSessionChange()
        do {
            if capturing {
                try session.setCategory(.playAndRecord, mode: .measurement, options: Self.captureOptions)
                preferBuiltInMicrophone()
            } else {
                try session.setCategory(.playback, mode: .default, options: Self.playbackOptions)
            }
            try session.setActive(true)
            lastError = nil
        } catch {
            lastError = error.localizedDescription
        }
    }

    /// Whether the session is already what this moment needs (so a route change doesn't reset it for nothing).
    private func isApplied() -> Bool {
        let session = AVAudioSession.sharedInstance()
        return capturing
            ? session.category == .playAndRecord && session.mode == .measurement
            : session.category == .playback
    }

    /// `{ capturing }`: whether a microphone is open on the page.
    @objc func setCapturing(_ call: CAPPluginCall) {
        let on = call.getBool("capturing") ?? false
        queue.async {
            self.capturing = on
            self.apply()
            call.resolve()
        }
    }

    /// The session as it is now, for the calibration details.
    @objc func describe(_ call: CAPPluginCall) {
        queue.async {
            let session = AVAudioSession.sharedInstance()
            let route = session.currentRoute
            var result: [String: Any] = [
                "nativeWants": self.capturing ? "playAndRecord/measurement" : "playback",
                "category": session.category.rawValue.replacingOccurrences(of: "AVAudioSessionCategory", with: ""),
                "mode": session.mode.rawValue.replacingOccurrences(of: "AVAudioSessionMode", with: ""),
                "options": Self.describe(session.categoryOptions),
                "inputs": route.inputs.map { $0.portType.rawValue }.joined(separator: ", "),
                "outputs": route.outputs.map { $0.portType.rawValue }.joined(separator: ", "),
                // The device's name ("AirPods Pro"): the page keeps one timing measurement per output.
                "outputNames": route.outputs.map { $0.portName }.joined(separator: ", "),
                "sampleRate": session.sampleRate,
                "ioBufferMs": (session.ioBufferDuration * 10000).rounded() / 10,
                "inputLatencyMs": (session.inputLatency * 10000).rounded() / 10,
                "outputLatencyMs": (session.outputLatency * 10000).rounded() / 10,
                "inputAvailable": session.isInputAvailable,
                "otherAudioPlaying": session.isOtherAudioPlaying,
                "outputVolume": (Double(session.outputVolume) * 100).rounded() / 100,
            ]
            if let error = self.lastError { result["nativeError"] = error }
            call.resolve(result)
        }
    }

    static func describe(_ options: AVAudioSession.CategoryOptions) -> String {
        let names: [(AVAudioSession.CategoryOptions, String)] = [
            (.mixWithOthers, "mixWithOthers"),
            (.duckOthers, "duckOthers"),
            (.defaultToSpeaker, "defaultToSpeaker"),
            (.allowBluetoothHFP, "allowBluetoothHFP"),
            (.allowBluetoothA2DP, "allowBluetoothA2DP"),
            (.allowAirPlay, "allowAirPlay"),
        ]
        let set = names.filter { options.contains($0.0) }.map { $0.1 }
        return set.isEmpty ? "none" : set.joined(separator: ", ")
    }

    @objc private func interrupted(_ notification: Notification) {
        guard let info = notification.userInfo,
              let raw = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        var data = Self.interruptionData(type: type, info: info)
        if let since = msSinceSessionChange() { data["sinceChangeMs"] = since }
        notifyListeners("interruption", data: data)
        if type == .ended { queue.async { self.apply() } }
    }

    /// `{ type: "began" | "ended", reason, wasSuspended }` for the page. iOS doesn't say whether it was a call,
    /// Siri or an alarm. `reason` is AVAudioSession.InterruptionReason's number (1: the app was suspended, so
    /// the "interruption" is only the trip to the background, reported late), and `wasSuspended` is the older
    /// key for the same thing, read by name as its constant is deprecated.
    static func interruptionData(type: AVAudioSession.InterruptionType, info: [AnyHashable: Any]) -> [String: Any] {
        var data: [String: Any] = [
            "type": type == .began ? "began" : "ended",
            "wasSuspended": (info["AVAudioSessionInterruptionWasSuspendedKey"] as? Bool) ?? false,
        ]
        if let reason = info[AVAudioSessionInterruptionReasonKey] as? UInt { data["reason"] = reason }
        return data
    }

    /// Headphones in or out: put the wanted setting back if the change took it away. A category change
    /// (the web view's own, or ours) is left alone, so the two never take turns setting it, unless the web
    /// view chose a category the silent switch mutes (below).
    @objc private func routeChanged(_ notification: Notification) {
        guard let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: raw) else { return }
        noteSessionChange()
        if reason == .categoryChange {
            queue.async {
                self.restoreIfSilenced()
                self.preferBuiltInMicrophone()
            }
            return
        }
        // Headphones or Bluetooth gone, or new ones in: the page keeps the sound going (a player WebKit
        // paused on its own plays on, Bryan's decision of 11 December).
        if let name = Self.routeReasonName(reason) {
            let outputs = AVAudioSession.sharedInstance().currentRoute.outputs.map { $0.portType.rawValue }
            notifyListeners("routeChange", data: ["reason": name, "outputs": outputs.joined(separator: ", ")])
        }
        queue.async {
            if !self.isApplied() { self.apply() } else { self.preferBuiltInMicrophone() }
        }
    }

    // MARK: The phone's microphone with headphones in (Bryan, 18 December)

    /// Recording with AirPods in should use the phone's microphone, with the AirPods only playing. Their
    /// own microphone works through the hands-free profile, which is narrow and drops what plays in the
    /// ears to call quality while it is open. Our capture options leave hands-free out, but WebKit sets
    /// its own play-and-record category for getUserMedia, which can bring it back. So while a microphone
    /// is open and the input is Bluetooth hands-free, the built-in microphone is made the preferred
    /// input (the AirPods then play over A2DP). A wired headset's microphone is left to the page, which
    /// asks for the built-in one by its device id when nothing was chosen (services/sound/phone-mic.ts), so a
    /// musician can still choose the headset's on purpose. Called on `queue` only.
    ///
    /// This steers the app's own session only. WebKit records in its GPU process with a session of its own,
    /// so it can't correct a getUserMedia that got the AirPods (1.0.2 (43), 28 December): the page has to
    /// ask for the built-in microphone by id every time.
    private func preferBuiltInMicrophone() {
        guard capturing else { return }
        let session = AVAudioSession.sharedInstance()
        let inputs = session.currentRoute.inputs.map { $0.portType }
        guard Self.isHandsFree(inputs),
              let builtIn = session.availableInputs?.first(where: { $0.portType == .builtInMic })
        else { return }
        noteSessionChange()
        do {
            try session.setPreferredInput(builtIn)
        } catch {
            lastError = error.localizedDescription
        }
    }

    /// Whether the route records from Bluetooth hands-free (AirPods' or another headset's microphone).
    static func isHandsFree(_ inputs: [AVAudioSession.Port]) -> Bool {
        inputs.contains(.bluetoothHFP)
    }

    // MARK: Sound with the silent switch on (Bryan, 15 December)

    /// When the web view set an ambient category (a page whose `navigator.audioSession.type` is "auto"
    /// plays Web Audio as ambient sound), the silent switch muted every sound in the app until the next
    /// headphone change: "sometimes no sound", always with the switch on. Put the wanted setting back,
    /// but only from `.ambient` or `.soloAmbient`: never from `.playAndRecord` or `.playback` (the web
    /// view's choice while it listens or plays, or ours), so this can't take turns with WebKit. And at
    /// most `Self.restoreLimit` times in `Self.restoreWindow` seconds, in case WebKit keeps choosing
    /// ambient. The page also leaves "auto" at start-up now (apps/web/src/services/sound/audio-session.ts).
    static let restoreLimit = 3
    static let restoreWindow: TimeInterval = 10
    private var restores: [Date] = []

    /// Whether a category change to `category` is one to undo.
    static func mutedBySilentSwitch(_ category: AVAudioSession.Category) -> Bool {
        category == .ambient || category == .soloAmbient
    }

    /// Called on `queue` only.
    private func restoreIfSilenced() {
        guard Self.mutedBySilentSwitch(AVAudioSession.sharedInstance().category) else { return }
        let now = Date()
        restores = restores.filter { now.timeIntervalSince($0) < Self.restoreWindow }
        guard restores.count < Self.restoreLimit else { return }
        restores.append(now)
        apply()
    }

    /// The route changes the page hears about; nil for the rest.
    static func routeReasonName(_ reason: AVAudioSession.RouteChangeReason) -> String? {
        switch reason {
        case .oldDeviceUnavailable: return "oldDeviceUnavailable"
        case .newDeviceAvailable: return "newDeviceAvailable"
        default: return nil
        }
    }

    @objc private func servicesReset(_ notification: Notification) {
        queue.async { self.apply() }
    }

    @objc private func becameActive(_ notification: Notification) {
        queue.async { self.apply() }
    }

    // MARK: No listening in the background (phone app plan M12)

    /// The background mode would let the web view keep listening behind the lock screen: mute its
    /// microphone, as suspending the app used to.
    @objc private func enteredBackground(_ notification: Notification) {
        guard let webView = bridge?.webView, webView.microphoneCaptureState == .active else { return }
        mutedMicrophone = true
        webView.setMicrophoneCaptureState(.muted, completionHandler: nil)
    }

    /// Back in front: the microphone the app muted listens again (the page's own recovery, sandbox/input.ts,
    /// resumes its audio).
    @objc private func willEnterForeground(_ notification: Notification) {
        guard mutedMicrophone else { return }
        mutedMicrophone = false
        guard let webView = bridge?.webView, webView.microphoneCaptureState == .muted else { return }
        webView.setMicrophoneCaptureState(.active, completionHandler: nil)
    }
}
