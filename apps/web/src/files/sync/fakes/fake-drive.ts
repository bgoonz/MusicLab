/**
 * Google Drive's web addresses, in memory: what GoogleDrive (google-drive.ts) and the browser tests talk to instead
 * of the real one. It follows the documented answers, and where the documentation is silent it does the harder thing:
 * a renamed or trashed folder says nothing about the files in it. The methods at the end are the musician in Drive.
 */

const FOLDER = "application/vnd.google-apps.folder";
/** The musician's My Drive itself, which `drive.file` can't see. */
const HOME = "my-drive";

interface Node {
  id: string;
  name: string;
  mimeType: string;
  parent: string;
  trashed: boolean;
  modifiedTime: string;
  revision: string;
  bytes: Uint8Array<ArrayBuffer>;
  /** Its older versions, oldest first. */
  older?: Pick<Node, "revision" | "bytes" | "modifiedTime">[];
  appProperties?: Record<string, string>;
}

interface Session {
  method: string;
  meta: Partial<Node> & { parents?: string[] };
  id: string;
  type: string;
  size: number;
  got: Uint8Array<ArrayBuffer>;
  done: boolean;
}

/** Something that goes wrong once. `after`: Drive did it, but the answer never arrived. */
export interface DriveFault {
  method?: string;
  /** Part of the address. */
  at?: string;
  /** An answer to give; without one the connection drops. */
  status?: number;
  reason?: string;
  after?: boolean;
  /** For an upload: how many of its bytes arrived before it was cut off. */
  bytes?: number;
}

const reply = (body: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(status === 308 ? null : JSON.stringify(body), {
    status,
    headers,
  });
const refuse = (status: number, reason: string) =>
  reply({ error: { code: status, errors: [{ reason }] } }, status);

const join = (a: Uint8Array, b: Uint8Array) => {
  const both = new Uint8Array(a.length + b.length);
  both.set(a);
  both.set(b, a.length);
  return both;
};

export class FakeDrive {
  readonly nodes = new Map<string, Node>();
  readonly #sessions = new Map<string, Session>();
  readonly #ids = new Set<string>();
  /** Ids in the order they changed. */
  #log: string[] = [];
  #next = 0;
  /** Every request, as "GET /drive/v3/files". */
  readonly calls: string[] = [];
  faults: DriveFault[] = [];
  offline = false;
  tokens = new Set(["token"]);
  capacity = Infinity;
  /** Newly made files stay out of `files.list` while this is on. */
  slowList = false;
  /** Runs before each request is answered: something happening meanwhile. */
  meanwhile: ((call: string) => Promise<void> | void) | null = null;

  #id() {
    // Not in the order they were made, as Drive's aren't.
    const n = ++this.#next;
    return `${((n * 7919) % 1000).toString().padStart(3, "0")}-${n}`;
  }

  /** In the trash, by itself or with a folder it is in. */
  #trashed(node: Node): boolean {
    if (node.trashed) return true;
    const parent = this.nodes.get(node.parent);
    return parent ? this.#trashed(parent) : false;
  }

  async #json(node: Node) {
    const file = node.mimeType !== FOLDER;
    const digest = file && (await crypto.subtle.digest("SHA-256", node.bytes));
    return {
      id: node.id,
      name: node.name,
      mimeType: node.mimeType,
      parents: [node.parent],
      trashed: this.#trashed(node),
      explicitlyTrashed: node.trashed,
      modifiedTime: node.modifiedTime,
      ...(node.appProperties ? { appProperties: node.appProperties } : {}),
      ...(digest
        ? {
            size: String(node.bytes.length),
            headRevisionId: node.revision,
            sha256Checksum: [...new Uint8Array(digest)]
              .map((byte) => byte.toString(16).padStart(2, "0"))
              .join(""),
          }
        : {}),
    };
  }

  #save(node: Node) {
    this.nodes.set(node.id, node);
    this.#log.push(node.id);
    return node;
  }

  /** `fetch`, for everything under www.googleapis.com. */
  readonly fetch = async (
    input: RequestInfo | URL,
    init: RequestInit = {},
  ): Promise<Response> => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    const call = `${method} ${url.pathname}`;
    this.calls.push(call);
    await this.meanwhile?.(call);
    init.signal?.throwIfAborted();
    if (this.offline) throw new TypeError("Failed to fetch");
    const at = this.faults.findIndex(
      (fault) =>
        (!fault.method || fault.method === method) &&
        (!fault.at || url.href.includes(fault.at)),
    );
    const fault = at < 0 ? undefined : this.faults.splice(at, 1)[0];
    const fail = () => {
      if (!fault!.status) throw new TypeError("Failed to fetch");
      return refuse(fault!.status, fault!.reason ?? "backendError");
    };
    const body = new Uint8Array(
      await new Response((init.body as BodyInit | null) ?? null).arrayBuffer(),
    );
    if (fault && !fault.after) {
      if (fault.bytes !== undefined) {
        const session = this.#sessions.get(url.searchParams.get("upload_id")!)!;
        session.got = join(session.got, body.slice(0, fault.bytes));
      }
      return fail();
    }
    const headers = new Headers(init.headers);
    const token = headers.get("authorization")?.replace("Bearer ", "") ?? "";
    if (!this.tokens.has(token)) return refuse(401, "authError");
    const answer = await this.#answer(method, url, headers, body);
    return fault ? fail() : answer;
  };

  async #answer(
    method: string,
    url: URL,
    headers: Headers,
    body: Uint8Array<ArrayBuffer>,
  ): Promise<Response> {
    const ask = url.searchParams;
    const path = url.pathname.replace(/^\/(upload\/)?drive\/v3/, "");
    const id = decodeURIComponent(/^\/files\/([^/]+)$/.exec(path)?.[1] ?? "");
    if (url.pathname.startsWith("/upload/"))
      return this.#upload(method, id, ask, headers, body);
    if (path === "/files/generateIds") {
      const made = this.#id();
      this.#ids.add(made);
      return reply({ ids: [made] });
    }
    if (path === "/changes/startPageToken")
      return reply({ startPageToken: String(this.#log.length) });
    if (path === "/changes") {
      const from = Number(ask.get("pageToken"));
      if (Number.isNaN(from)) return refuse(400, "invalid");
      // Pages of three, and each file once, as it is now.
      const to = Math.min(this.#log.length, from + 3);
      const ids = [...new Set(this.#log.slice(from, to))];
      const changes = await Promise.all(
        ids.map(async (fileId) => {
          const node = this.nodes.get(fileId);
          return {
            changeType: "file",
            fileId,
            removed: !node,
            ...(node ? { file: await this.#json(node) } : {}),
          };
        }),
      );
      return reply({
        changes,
        [to < this.#log.length ? "nextPageToken" : "newStartPageToken"]:
          String(to),
      });
    }
    if (path === "/files" && method === "GET") {
      const q = ask.get("q")!;
      const folders = q.startsWith("mimeType =");
      const nodes = [...this.nodes.values()].filter(
        (node) =>
          (node.mimeType === FOLDER) === folders &&
          !(q.includes("trashed = false") && this.#trashed(node)) &&
          !(
            this.slowList &&
            this.#log.lastIndexOf(node.id) >= this.#log.length - 3
          ),
      );
      const from = Number(ask.get("pageToken") ?? 0);
      const files = nodes.slice(from, from + 4);
      return reply({
        files: await Promise.all(files.map((node) => this.#json(node))),
        ...(from + 4 < nodes.length ? { nextPageToken: String(from + 4) } : {}),
      });
    }
    const meta = body.length
      ? (JSON.parse(new TextDecoder().decode(body)) as Session["meta"])
      : {};
    if (path === "/files" && method === "POST")
      return this.#make(meta.id ?? this.#id(), meta, new Uint8Array());
    const [, of, revision] =
      /^\/files\/([^/]+)\/revisions(?:\/([^/]+))?$/.exec(path) ?? [];
    if (of) {
      const file = this.nodes.get(of);
      if (!file) return refuse(404, "notFound");
      const all = [...(file.older ?? []), file];
      if (!revision)
        return reply({
          revisions: all.map((item) => ({
            id: item.revision,
            modifiedTime: item.modifiedTime,
          })),
        });
      return new Response(
        all.find((item) => item.revision === revision)!.bytes,
      );
    }
    const node = this.nodes.get(id);
    if (!node) return refuse(404, "notFound");
    if (method === "PATCH") {
      const parent = ask.get("addParents");
      if (parent && !this.nodes.has(parent)) return refuse(404, "notFound");
      this.#save({
        ...node,
        ...(meta.name ? { name: meta.name } : {}),
        ...(meta.trashed !== undefined ? { trashed: meta.trashed } : {}),
        ...(parent ? { parent } : {}),
      });
      return reply(await this.#json(this.nodes.get(id)!));
    }
    if (ask.get("alt") === "media") return new Response(node.bytes);
    return reply(await this.#json(node));
  }

  async #make(
    id: string,
    meta: Session["meta"],
    bytes: Uint8Array<ArrayBuffer>,
  ) {
    if (this.nodes.has(id)) return refuse(409, "fileIdInUse");
    const parent = meta.parents?.[0] ?? HOME;
    if (parent !== HOME && !this.nodes.has(parent))
      return refuse(404, "notFound");
    if (this.#full(bytes.length)) return refuse(403, "storageQuotaExceeded");
    const node = this.#save({
      id,
      name: meta.name ?? "Untitled",
      mimeType: meta.mimeType ?? "application/octet-stream",
      parent,
      trashed: false,
      modifiedTime: meta.modifiedTime ?? new Date(9_000_000).toISOString(),
      revision: this.#id(),
      bytes,
      ...(meta.appProperties ? { appProperties: meta.appProperties } : {}),
    });
    return reply(await this.#json(node));
  }

  #full(more: number) {
    let used = more;
    for (const node of this.nodes.values()) used += node.bytes.length;
    return used > this.capacity;
  }

  async #replace(
    id: string,
    meta: Session["meta"],
    bytes: Uint8Array<ArrayBuffer>,
  ) {
    const node = this.nodes.get(id);
    if (!node) return refuse(404, "notFound");
    if (this.#full(bytes.length - node.bytes.length))
      return refuse(403, "storageQuotaExceeded");
    const { modifiedTime = node.modifiedTime } = meta;
    const older = [...(node.older ?? []), node];
    this.#save({ ...node, bytes, modifiedTime, revision: this.#id(), older });
    return reply(await this.#json(this.nodes.get(id)!));
  }

  async #upload(
    method: string,
    id: string,
    ask: URLSearchParams,
    headers: Headers,
    body: Uint8Array<ArrayBuffer>,
  ): Promise<Response> {
    const finish = (
      to: string,
      how: string,
      meta: Session["meta"],
      bytes: Uint8Array<ArrayBuffer>,
    ) =>
      how === "PATCH"
        ? this.#replace(to, meta, bytes)
        : this.#make(to, meta, bytes);
    if (ask.get("uploadType") === "multipart") {
      if (body.length > 5 * 1024 * 1024 + 2_000) return refuse(400, "tooBig");
      const edge = headers.get("content-type")!.split("boundary=")[1]!;
      const { meta, bytes } = parts(body, edge);
      return finish(id || (meta.id ?? this.#id()), method, meta, bytes);
    }
    const key = ask.get("upload_id");
    if (!key) {
      const meta = JSON.parse(
        new TextDecoder().decode(body),
      ) as Session["meta"];
      const to = id || (meta.id ?? this.#id());
      if (method === "POST" && this.nodes.has(to))
        return refuse(409, "fileIdInUse");
      const upload = `upload-${this.#id()}`;
      this.#sessions.set(upload, {
        method,
        meta,
        id: to,
        type: headers.get("x-upload-content-type") ?? "",
        size: Number(headers.get("x-upload-content-length")),
        got: new Uint8Array(),
        done: false,
      });
      return reply(null, 200, {
        Location: `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${upload}`,
      });
    }
    const session = this.#sessions.get(key);
    if (!session) return refuse(404, "notFound");
    if (session.done) {
      const node = this.nodes.get(session.id);
      return node ? reply(await this.#json(node)) : refuse(404, "notFound");
    }
    const range = headers.get("content-range") ?? "";
    if (range.startsWith("bytes */"))
      return reply(
        null,
        308,
        session.got.length
          ? { Range: `bytes=0-${session.got.length - 1}` }
          : {},
      );
    const start = Number(/^bytes (\d+)-/.exec(range)?.[1] ?? 0);
    if (start !== (range ? session.got.length : 0))
      return refuse(400, "badRequest");
    const whole = join(session.got.slice(0, start), body);
    if (whole.length !== session.size) return refuse(400, "badRequest");
    const answer = await finish(
      session.id,
      session.method,
      session.meta,
      whole,
    );
    session.done = answer.ok;
    return answer;
  }

  /** Upload addresses stop working, as after a week. */
  expireUploads() {
    this.#sessions.clear();
  }

  // The musician, in Drive.

  #place(node: Node): string[] | null {
    const parent = this.nodes.get(node.parent);
    if (!parent) return null;
    if (parent.appProperties?.practiceLab) return [node.name];
    const above = this.#place(parent);
    return above && [...above, node.name];
  }

  /** "Recordings/Take.m4a=bytes" for every live file in our folder. */
  tree(): string[] {
    return [...this.nodes.values()]
      .filter((node) => node.mimeType !== FOLDER && !this.#trashed(node))
      .flatMap((node) => {
        const place = this.#place(node);
        const text = new TextDecoder().decode(node.bytes);
        return place ? [`${place.join("/")}=${text}`] : [];
      })
      .sort();
  }

  named(name: string): Node {
    const node = [...this.nodes.values()].find(
      (item) => item.name === name && !this.#trashed(item),
    );
    if (!node) throw new Error(`No ${name} in Drive`);
    return node;
  }

  change(
    id: string,
    change: Partial<Pick<Node, "name" | "parent" | "trashed">>,
  ) {
    this.#save({ ...this.nodes.get(id)!, ...change });
  }

  editThere(id: string, text: string) {
    const node = this.nodes.get(id)!;
    this.#save({
      ...node,
      older: [...(node.older ?? []), node],
      bytes: new TextEncoder().encode(text),
      revision: this.#id(),
      modifiedTime: new Date(6_000_000).toISOString(),
    });
  }

  addFolder(name: string, parent: string): string {
    const id = this.#id();
    this.#save({
      id,
      name,
      mimeType: FOLDER,
      parent,
      trashed: false,
      modifiedTime: "",
      revision: "",
      bytes: new Uint8Array(),
    });
    return id;
  }

  deleteForGood(id: string) {
    this.nodes.delete(id);
    this.#log.push(id);
  }
}

/** A multipart/related upload's two parts. */
function parts(body: Uint8Array<ArrayBuffer>, edge: string) {
  // One character per byte, so places in the text are places in the bytes.
  const text = new TextDecoder("latin1").decode(body);
  const first = text.indexOf("\r\n\r\n") + 4;
  const second = text.indexOf(`\r\n--${edge}`, first);
  const bytes = text.indexOf("\r\n\r\n", second) + 4;
  const end = text.lastIndexOf(`\r\n--${edge}--`);
  return {
    meta: JSON.parse(
      new TextDecoder().decode(body.slice(first, second)),
    ) as Session["meta"],
    bytes: body.slice(bytes, end),
  };
}
