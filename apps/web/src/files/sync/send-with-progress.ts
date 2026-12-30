/**
 * fetch for an upload, with word of how far it is, which fetch can't give yet. `onProgress` hears the share of the
 * body sent, from 0 to 1. As with fetch, no answer rejects with a TypeError, and a stopped one with the signal's reason.
 */
export const sendWithProgress =
  (onProgress: (share: number) => void): typeof fetch =>
  (input, init = {}) =>
    new Promise((resolve, reject) => {
      const { signal } = init;
      if (signal?.aborted) return reject(signal.reason as Error);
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
      request.onabort = () => reject(signal?.reason as Error);
      request.onload = () => {
        const headers = new Headers();
        for (const line of request.getAllResponseHeaders().split("\r\n")) {
          const at = line.indexOf(":");
          if (at > 0)
            headers.append(line.slice(0, at), line.slice(at + 1).trim());
        }
        resolve(
          new Response(request.status === 204 ? null : request.responseText, {
            status: request.status,
            headers,
          }),
        );
      };
      request.send(init.body as XMLHttpRequestBodyInit);
    });
