// Origins for the sandbox. Locally the sandbox lives on 127.0.0.1 and the app on localhost:
// different hosts make them different *sites*, so browsers isolate the sandbox in its own
// process (a frozen tool can't freeze the app). In production this becomes a dedicated domain
// such as a second Firebase Hosting site.

/** @param {string | undefined} value @param {string} fallback */
function list(value, fallback) {
  return (value ?? fallback)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const SANDBOX_ORIGIN =
  process.env.SANDBOX_ORIGIN ?? "http://127.0.0.1:5174";

/** App origins allowed to embed the sandbox and exchange messages with it. */
export const APP_ORIGINS = list(
  process.env.APP_ORIGINS,
  "http://localhost:5173",
);
