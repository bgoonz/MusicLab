import Foundation
import Capacitor
import AuthenticationServices
import CryptoKit

/// Sign in with Apple and Google for the app's web Firebase Auth (apps/web/src/services/sign-in/native-sign-in.ts).
///
/// Firebase's sign-in popup can't run on `capacitor://`, and Google refuses its sign-in page inside a web
/// view (403 disallowed_useragent). So the app gets an ID token here and the web SDK signs in with it
/// (`signInWithCredential`), which keeps one signed-in user, the web one.
///
/// - Apple: the system Sign in with Apple sheet (AuthenticationServices). Needs the
///   `com.apple.developer.applesignin` entitlement (App.entitlements).
/// - Google: Google's own sign-in page in the system sign-in window (ASWebAuthenticationSession), with the
///   project's iOS OAuth client and PKCE (RFC 8252: no client secret on a phone), then the code is swapped
///   for an ID token. No Google or Firebase SDK in the app.
///
/// Errors carry Firebase-style codes so the web side words them like the website's (app/account/sign-in-error.ts):
/// `auth/user-cancelled` when the person closes the sheet, which says nothing.
@objc(NativeSignInPlugin)
public class NativeSignInPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeSignInPlugin"
    public let jsName = "NativeSignIn"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signInWithApple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "signInWithGoogle", returnType: CAPPluginReturnPromise),
    ]

    private var appleCall: CAPPluginCall?
    private var appleController: ASAuthorizationController?
    private var googleSession: ASWebAuthenticationSession?

    // MARK: Apple

    /// `nonce` is the SHA-256 (hex) of the raw nonce the web side keeps for Firebase.
    @objc func signInWithApple(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("No nonce was given.", "auth/argument-error")
            return
        }
        DispatchQueue.main.async {
            // A second tap while Apple's sheet is up (M-5 of professionalization pass 3): the first sheet
            // carries on and this call is turned away. Its code is one the web side says nothing about
            // (app/account/sign-in-error.ts), as Firebase does for a second popup. Replacing the first call
            // instead would leave its promise to be answered by the wrong sheet.
            if self.appleCall != nil {
                call.reject("Apple sign-in is already open.", "auth/cancelled-popup-request")
                return
            }
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            request.nonce = nonce
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            self.appleCall = call
            self.appleController = controller
            controller.performRequests()
        }
    }

    // MARK: Google

    @objc func signInWithGoogle(_ call: CAPPluginCall) {
        let suffix = ".apps.googleusercontent.com"
        guard let clientId = call.getString("clientId"), clientId.hasSuffix(suffix) else {
            call.reject("No Google iOS client ID was given.", "auth/argument-error")
            return
        }
        // The iOS client's redirect is its reversed client ID, which Google registers for it.
        let scheme = "com.googleusercontent.apps." + String(clientId.dropLast(suffix.count))
        let redirect = scheme + ":/oauthredirect"
        let verifier = Self.randomURLSafe(byteCount: 32)
        let challenge = Self.base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
        let state = Self.randomURLSafe(byteCount: 16)
        var components = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        components.queryItems = [
            URLQueryItem(name: "client_id", value: clientId),
            URLQueryItem(name: "redirect_uri", value: redirect),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "scope", value: "openid email profile"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "prompt", value: "select_account"),
        ]
        guard let url = components.url else {
            call.reject("Couldn't make the Google sign-in address.", "auth/internal-error")
            return
        }
        DispatchQueue.main.async {
            self.googleSession?.cancel()
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { [weak self] callback, error in
                self?.googleSession = nil
                if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("Sign-in was cancelled.", "auth/user-cancelled")
                    return
                }
                if let error = error {
                    call.reject(error.localizedDescription, "auth/internal-error")
                    return
                }
                let items = callback.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems } ?? []
                let value = { (name: String) in items.first(where: { $0.name == name })?.value }
                if value("error") == "access_denied" {
                    call.reject("Sign-in was cancelled.", "auth/user-cancelled")
                    return
                }
                guard value("state") == state, let code = value("code") else {
                    call.reject("Google didn't return a sign-in code.", "auth/internal-error")
                    return
                }
                Self.exchange(code: code, clientId: clientId, redirect: redirect, verifier: verifier, call: call)
            }
            session.presentationContextProvider = self
            // Shares Safari's Google sign-in, so someone already signed in to Google just picks an account.
            session.prefersEphemeralWebBrowserSession = false
            self.googleSession = session
            if !session.start() {
                self.googleSession = nil
                call.reject("Couldn't open Google sign-in.", "auth/internal-error")
            }
        }
    }

    /// Swaps the one-time code for Google's tokens (an installed app's client has no secret; PKCE proves it).
    private static func exchange(code: String, clientId: String, redirect: String, verifier: String, call: CAPPluginCall) {
        var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        var form = URLComponents()
        form.queryItems = [
            URLQueryItem(name: "code", value: code),
            URLQueryItem(name: "client_id", value: clientId),
            URLQueryItem(name: "redirect_uri", value: redirect),
            URLQueryItem(name: "code_verifier", value: verifier),
            URLQueryItem(name: "grant_type", value: "authorization_code"),
        ]
        // URLComponents leaves "+" alone, which a form body reads as a space.
        request.httpBody = form.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B").data(using: .utf8)
        URLSession.shared.dataTask(with: request) { data, _, error in
            if error != nil {
                call.reject("Couldn't reach Google to sign in.", "auth/network-request-failed")
                return
            }
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let idToken = json["id_token"] as? String else {
                call.reject("Google didn't return a sign-in token.", "auth/internal-error")
                return
            }
            var result: [String: Any] = ["idToken": idToken]
            if let accessToken = json["access_token"] as? String { result["accessToken"] = accessToken }
            call.resolve(result)
        }.resume()
    }

    // MARK: Helpers

    private static func randomURLSafe(byteCount: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: byteCount)
        _ = SecRandomCopyBytes(kSecRandomDefault, byteCount, &bytes)
        return base64URL(Data(bytes))
    }

    private static func base64URL(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    private func anchor() -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }
}

extension NativeSignInPlugin: ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        anchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard controller === appleController, let call = appleCall else { return }
        appleCall = nil
        appleController = nil
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let idToken = String(data: tokenData, encoding: .utf8) else {
            call.reject("Apple didn't return a sign-in token.", "auth/internal-error")
            return
        }
        var result: [String: Any] = ["idToken": idToken]
        if let codeData = credential.authorizationCode, let code = String(data: codeData, encoding: .utf8) {
            result["authorizationCode"] = code
        }
        // Apple sends the name only the first time someone signs in to the app.
        if let given = credential.fullName?.givenName { result["givenName"] = given }
        if let family = credential.fullName?.familyName { result["familyName"] = family }
        call.resolve(result)
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard controller === appleController, let call = appleCall else { return }
        appleCall = nil
        appleController = nil
        if let error = error as? ASAuthorizationError, error.code == .canceled {
            call.reject("Sign-in was cancelled.", "auth/user-cancelled")
            return
        }
        call.reject(error.localizedDescription, "auth/internal-error")
    }
}

extension NativeSignInPlugin: ASWebAuthenticationPresentationContextProviding {
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        anchor()
    }
}
