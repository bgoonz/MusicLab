/**
 * Sign-in in the iOS app: the app's own plugin (apps/mobile/ios/App/App/NativeSignInPlugin.swift) gets an
 * ID token from Apple's sheet or Google's sign-in window, and the web Firebase SDK signs in with it.
 * Only firebase-auth.ts loads this, and only in the app's build (IS_NATIVE), so the website never ships it.
 */
import { registerPlugin } from "@capacitor/core";
import {
  GoogleAuthProvider,
  OAuthProvider,
  type OAuthCredential,
} from "firebase/auth";
import type { SignInMethod } from "./sign-in-method";

interface AppleResult {
  idToken: string;
  /** Apple's one-time code: Firebase revokes the Apple sign-in with it when the account is deleted. */
  authorizationCode?: string;
  /** Only the first time someone signs in to the app. */
  givenName?: string;
  familyName?: string;
}

interface NativeSignInPlugin {
  signInWithApple(options: { nonce: string }): Promise<AppleResult>;
  signInWithGoogle(options: {
    clientId: string;
  }): Promise<{ idToken: string; accessToken?: string }>;
}

const NativeSignIn = registerPlugin<NativeSignInPlugin>("NativeSignIn");

/** The project's iOS OAuth client (public: every iOS app carries its own), from deploy.json. */
const GOOGLE_IOS_CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID ?? "",
);

export interface NativeCredential {
  credential: OAuthCredential;
  /** Apple only: for revoking the Apple sign-in when the account is deleted. */
  authorizationCode?: string;
  /** Apple only, first sign-in: the name the person shared. */
  displayName?: string;
}

/** A random nonce, hex: Firebase checks Apple's token carries its SHA-256. */
export function randomNonce(bytes = 32): string {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** "Ada Lovelace" from Apple's name parts, or undefined when Apple sent none. */
export function appleDisplayName(
  given?: string,
  family?: string,
): string | undefined {
  const name = [given, family]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return name || undefined;
}

/** Show the sign-in sheet for `method` and return a credential for the web SDK. */
export async function nativeCredential(
  method: SignInMethod,
): Promise<NativeCredential> {
  if (method === "apple") {
    const rawNonce = randomNonce();
    const result = await NativeSignIn.signInWithApple({
      nonce: await sha256Hex(rawNonce),
    });
    return {
      credential: new OAuthProvider("apple.com").credential({
        idToken: result.idToken,
        rawNonce,
      }),
      authorizationCode: result.authorizationCode,
      displayName: appleDisplayName(result.givenName, result.familyName),
    };
  }
  if (!GOOGLE_IOS_CLIENT_ID)
    throw Object.assign(new Error("Google sign-in isn't set up in the app."), {
      code: "auth/operation-not-allowed",
    });
  const result = await NativeSignIn.signInWithGoogle({
    clientId: GOOGLE_IOS_CLIENT_ID,
  });
  return {
    credential: GoogleAuthProvider.credential(
      result.idToken,
      result.accessToken,
    ),
  };
}
