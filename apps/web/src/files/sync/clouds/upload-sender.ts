import { triesNew } from "../../flags";
import { CloudError, type Upload } from "./cloud-service";
import { sendWithProgress } from "./send-with-progress";

/** A fetch for a file's bytes that says how far it is. */
export type Sender = (onProgress: (share: number) => void) => typeof fetch;

export interface SendOptions {
  fetch?: typeof fetch;
  sender?: Sender;
}

const canRead = (blob: Blob) =>
  blob
    .slice(0, 1)
    .arrayBuffer()
    .then(
      () => true,
      () => false,
    );

/** How a service sends a file's bytes: in the new way, which says how far it is, or with fetch, as everything else. */
export class UploadSender {
  readonly #fetch: typeof fetch | undefined;
  /** The new way; null sends with fetch. */
  readonly #sender: () => Sender | null;
  /** The new way failed where fetch worked: this page goes on with fetch. */
  #plain = false;

  constructor(options: SendOptions) {
    const { fetch: given, sender } = options;
    this.#fetch = given;
    this.#sender = () =>
      sender ?? (!given && triesNew() ? sendWithProgress : null);
  }

  /** The fetch for one request with bytes. */
  sending(onProgress: (share: number) => void): typeof fetch | undefined {
    return (this.#plain ? null : this.#sender())?.(onProgress) ?? this.#fetch;
  }

  /**
   * Sends in the new way, and when that fails once more with fetch. The second try is the one the sync engine would
   * make in its next round: the same token, and the same upload where one had started, so it can't make a second file.
   */
  async orPlainly<T>(
    upload: Upload,
    send: (upload: Upload) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.#send(upload, send);
    } catch (error) {
      // fetch says the same for a file it can't read, open in another program, as for no connection. Only that file
      // fails then: "offline" would hold back every file after it.
      if (
        error instanceof CloudError &&
        error.reason === "offline" &&
        !upload.signal.aborted &&
        !(await canRead(upload.blob))
      )
        throw new CloudError("failed", `${upload.name} can't be read`);
      throw error;
    }
  }

  async #send<T>(
    upload: Upload,
    send: (upload: Upload) => Promise<T>,
  ): Promise<T> {
    if (this.#plain || !this.#sender()) return send(upload);
    let { session } = upload;
    const noted: Upload = {
      ...upload,
      onSession: async (started) => {
        session = started;
        await upload.onSession(started);
      },
    };
    // What another way of sending could change; not full storage, a limit or a file changed elsewhere.
    const might = (error: unknown) =>
      !(error instanceof CloudError) ||
      ["offline", "failed"].includes(error.reason);
    try {
      return await send(noted);
    } catch (error) {
      if (upload.signal.aborted || !might(error)) throw error;
    }
    this.#plain = true;
    upload.onProgress?.(null);
    try {
      return await send({ ...noted, session });
    } catch (error) {
      // Not the new way's fault: there is no connection, or the service refuses the file.
      if (might(error)) this.#plain = false;
      throw error;
    }
  }
}
