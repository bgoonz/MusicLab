/** Answers that can't have a body: `Response` throws when they get one, even an empty text. */
const NO_BODY = new Set([204, 205, 304]);

/**
 * fetch for an upload, with word of how far it is, which fetch can't give yet. `onProgress` hears the share of the
 * body sent, from 0 to 1. As with fetch, no answer rejects with a TypeError, and a stopped one with the signal's reason.
 */
export const sendWithProgress =
  (onProgress: (share: number) => void): typeof fetch =>
  (input, init = {}) =>
    new Promise((resolve, reject) => {
      const { signal } = init;
      const stopped = () =>
        (signal?.reason as Error | undefined) ??
        new DOMException("The upload was stopped", "AbortError");
      if (signal?.aborted) return reject(stopped());
      const request = new XMLHttpRequest();
      request.open(init.method ?? "GET", String(input));
      new Headers(init.headers).forEach((value, name) =>
        request.setRequestHeader(name, value),
      );
      const stop = () => request.abort();
      signal?.addEventListener("abort", stop, { once: true });
      request.upload.onprogress = ({ loaded, total }) => {
        if (total > 0) onProgress(loaded / total);
      };
      request.onloadend = () => signal?.removeEventListener("abort", stop);
      request.onerror = () => reject(new TypeError("Failed to fetch"));
      request.onabort = () => reject(stopped());
      request.onload = () => {
        const headers = new Headers();
        for (const line of request.getAllResponseHeaders().split("\r\n")) {
          const at = line.indexOf(":");
          if (at > 0)
            headers.append(line.slice(0, at), line.slice(at + 1).trim());
        }
        const { status, responseText } = request;
        try {
          resolve(
            new Response(NO_BODY.has(status) ? null : responseText, {
              status,
              headers,
            }),
          );
        } catch (error) {
          // Never leave the round waiting, whatever came back.
          reject(new TypeError("Unreadable answer", { cause: error }));
        }
      };
      request.send(init.body as XMLHttpRequestBodyInit);
    });
