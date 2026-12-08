/** Origin serving the sandbox (apps/sandbox). Must be a different site from the app in production. */
export const SANDBOX_ORIGIN: string =
  import.meta.env.VITE_SANDBOX_ORIGIN ?? "http://127.0.0.1:5174";
