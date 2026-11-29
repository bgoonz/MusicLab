// HTTP headers that make the sandbox a sandbox. The local server uses these, and the
// production hosting config (firebase.json) must send exactly the same ones.

/**
 * Headers for the sandbox document (run.html), the page that executes tool code.
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function documentHeaders({ sandboxOrigin, appOrigins }) {
  const csp = [
    "default-src 'none'",
    // Tool code is inline by design. The SDK and its lazy chunks come from the sandbox origin.
    // blob: covers the audio engine's worker and worklets.
    `script-src 'unsafe-inline' blob: ${sandboxOrigin}`,
    `style-src 'unsafe-inline' ${sandboxOrigin}`,
    `img-src data: blob: ${sandboxOrigin}`,
    `font-src data: ${sandboxOrigin}`,
    `media-src data: blob: ${sandboxOrigin}`,
    // No network except the SDK's own sample library on the sandbox origin: fetch, XHR,
    // WebSocket, EventSource and sendBeacon to anywhere else are blocked.
    `connect-src ${sandboxOrigin}/sounds/`,
    "worker-src blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "manifest-src 'none'",
    // Only the app may embed the sandbox.
    `frame-ancestors ${appOrigins.join(" ")}`,
  ].join("; ");

  return {
    "Content-Security-Policy": csp,
    "Permissions-Policy":
      "camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), display-capture=(), publickey-credentials-get=(), clipboard-read=()",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

/**
 * Headers for SDK scripts and other static assets. The sandbox document has an opaque
 * origin ("null"), so every asset it loads is a cross-origin CORS request.
 */
export function assetHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-cache",
  };
}
