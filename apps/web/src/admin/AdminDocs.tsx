import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router";
import { classes } from "../app/classes";
import { useServices } from "../app/services";
import { FREE_API } from "../services/generation";
import { workerFetch } from "../services/worker-request";
import { Button, Card, Notice } from "../ui";
import { LoadingStatus } from "../ui/LoadingStatus";
import {
  DocsUnavailable,
  HOME_DOC,
  byFolder,
  filterDocs,
  folderOf,
  outline,
  readingMinutes,
  renderMarkdown,
  resolveLink,
  type DocEntry,
  type DocSection,
  type DocsSource,
} from "./docs";
import styles from "./AdminDocs.module.css";

const c = classes(styles);

/** The Worker's docs (staff only): GET /free/admin/docs and /free/admin/docs/file. */
export function useWorkerDocs(): DocsSource | null {
  const { auth } = useServices();
  return useMemo(() => {
    if (!FREE_API) return null;
    const get = async (path: string) => {
      const response = await workerFetch(path, {
        idToken: await auth.idToken(),
        appCheck: false,
      });
      if (response.status === 403) throw new DocsUnavailable("staff");
      if (!response.ok) throw new DocsUnavailable("none");
      return response;
    };
    const file = (path: string) =>
      `/free/admin/docs/file?path=${encodeURIComponent(path)}`;
    return {
      list: async () =>
        ((await (await get("/free/admin/docs")).json()) as { docs: DocEntry[] })
          .docs,
      text: async (path) =>
        ((await (await get(file(path))).json()) as { text: string }).text,
      file: async (path) => (await get(file(path))).blob(),
    };
  }, [auth]);
}

/** Admin → Docs on the real admin page. */
export function AdminDocsSection() {
  const source = useWorkerDocs();
  if (!source)
    return (
      <Card as="section" pad="lg">
        <p className={c("muted")}>
          Docs come from the Worker, which isn't set up here.
        </p>
      </Card>
    );
  return <AdminDocs source={source} />;
}

const size = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`;

/** "docs/code-architecture" → "Docs / code-architecture". */
const folderLabel = (folder: string) =>
  folder === "docs" ? "Docs" : folder.replace(/^docs\//, "");

/**
 * The whole docs/ folder, as of the last Worker deploy: a quiet file list by folder with a filter
 * (behind "Browse docs" on a phone), and the open doc (?doc=docs/…) drawn from Markdown, with its
 * place, size, reading time, a copyable link and, for long docs, its sections. Links between docs stay
 * here; links to code are marked.
 */
export function AdminDocs({ source }: { source: DocsSource }) {
  const [params, setParams] = useSearchParams();
  const [docs, setDocs] = useState<DocEntry[] | "staff" | "none" | null>(null);
  const [query, setQuery] = useState("");
  // On a phone the list folds away behind "Browse docs" (on a wide screen it's always there).
  const [browsing, setBrowsing] = useState(false);

  useEffect(() => {
    let live = true;
    source
      .list()
      .then((list) => live && setDocs(list))
      .catch(
        (error) =>
          live &&
          setDocs(error instanceof DocsUnavailable ? error.reason : "none"),
      );
    return () => {
      live = false;
    };
  }, [source]);

  const list = Array.isArray(docs) ? docs : [];
  const paths = useMemo(() => new Set(list.map((d) => d.path)), [list]);
  const known = useMemo(() => (p: string) => paths.has(p), [paths]);
  const asked = params.get("doc");
  const selected =
    asked && paths.has(asked)
      ? asked
      : paths.has(HOME_DOC)
        ? HOME_DOC
        : (list.find((d) => d.kind === "markdown")?.path ?? null);
  // Set when a doc is opened from the list or a link: the view then scrolls to it (or its section).
  const pending = useRef<{ hash: string } | null>(null);
  const open = (path: string, hash = "") => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("doc", path);
      return next;
    });
    pending.current = { hash };
    setBrowsing(false);
  };

  if (docs === null)
    return (
      <Card as="section" pad="lg">
        <LoadingStatus>Loading the docs…</LoadingStatus>
      </Card>
    );
  if (docs === "staff")
    return (
      <Notice data-testid="docs-staff">
        The docs come from the Worker, which shows them only to accounts on its
        staff list (STAFF_UIDS).
      </Notice>
    );
  if (docs === "none")
    return (
      <Notice tone="bad" data-testid="docs-error">
        Couldn't load the docs from the Worker.
      </Notice>
    );

  const shown = filterDocs(list, query);
  const searching = query.trim() !== "";
  const entry = list.find((d) => d.path === selected) ?? null;
  return (
    <section className={c("docs")} aria-label="Docs" data-testid="admin-docs">
      <aside className={c("docs-side", browsing && "browsing")}>
        <button
          type="button"
          className={c("browse")}
          aria-expanded={browsing}
          aria-controls="docs-files"
          data-testid="docs-browse"
          onClick={() => setBrowsing(!browsing)}
        >
          <span>{browsing ? "Hide the list" : "Browse docs"}</span>
          <span className={c("browse-count")}>{list.length}</span>
        </button>
        <div className={c("side-panel")} id="docs-files">
          <input
            type="search"
            className={c("docs-search")}
            placeholder={`Filter ${list.length} files`}
            aria-label="Filter docs"
            data-testid="docs-filter"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <nav className={c("docs-nav")} aria-label="Docs files">
            {shown.length === 0 && (
              <p className={c("empty muted small")}>
                No doc's title or path matches.
              </p>
            )}
            {byFolder(shown).map(({ folder, docs: inFolder }) => (
              <details
                key={folder}
                className={c("docs-folder")}
                open={
                  searching ||
                  !folder.startsWith("docs/history") ||
                  folderHas(inFolder, selected)
                }
              >
                <summary>
                  <span>{folderLabel(folder)}</span>
                  <span className={c("count")}>{inFolder.length}</span>
                </summary>
                <ul>
                  {inFolder.map((doc) => (
                    <li key={doc.path}>
                      <a
                        href={`?doc=${encodeURIComponent(doc.path)}`}
                        aria-current={doc.path === selected ? "page" : undefined}
                        title={`${doc.title}\n${doc.path}`}
                        onClick={(event) => {
                          event.preventDefault();
                          open(doc.path);
                        }}
                      >
                        <span className={c("item-title")}>{doc.title}</span>
                        {doc.kind !== "markdown" && (
                          <span className={c("item-kind")}>
                            {doc.kind === "pdf" ? "PDF" : "Picture"}
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </nav>
        </div>
      </aside>
      {entry ? (
        <DocView
          key={entry.path}
          entry={entry}
          source={source}
          known={known}
          onOpen={open}
          pending={pending}
        />
      ) : (
        <p className={c("muted")}>There are no docs.</p>
      )}
    </section>
  );
}

const folderHas = (docs: DocEntry[], path: string | null) =>
  docs.some((d) => d.path === path);

/** Long docs list their sections at the top; shorter ones don't need it. */
const MIN_SECTIONS = 4;

function DocView({
  entry,
  source,
  known,
  onOpen,
  pending,
}: {
  entry: DocEntry;
  source: DocsSource;
  known: (path: string) => boolean;
  onOpen: (path: string, hash?: string) => void;
  pending: { current: { hash: string } | null };
}) {
  const [doc, setDoc] = useState<{
    html: string;
    sections: DocSection[];
    minutes: number;
  } | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const article = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    const fail = () => live && setFailed(true);
    if (entry.kind === "markdown")
      source
        .text(entry.path)
        .then(
          (text) =>
            live &&
            setDoc({
              html: renderMarkdown(text),
              sections: outline(text),
              minutes: readingMinutes(text),
            }),
        )
        .catch(fail);
    else
      source
        .file(entry.path)
        .then((blob) => {
          url = URL.createObjectURL(blob);
          if (live) setFileUrl(url);
        })
        .catch(fail);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [entry, source]);

  // After drawing: links get real addresses (doc links stay in Docs), tables scroll, pictures load.
  const html = doc?.html ?? null;
  useEffect(() => {
    const root = article.current;
    if (!html || !root) return;
    const urls: string[] = [];
    for (const table of root.querySelectorAll("table")) {
      if (table.parentElement?.classList.contains(styles["table-wrap"]!))
        continue;
      const wrap = document.createElement("div");
      wrap.className = styles["table-wrap"]!;
      // A wide table scrolls on its own; let the keyboard reach it.
      wrap.tabIndex = 0;
      wrap.setAttribute("role", "region");
      wrap.setAttribute("aria-label", "Table");
      table.replaceWith(wrap);
      wrap.append(table);
    }
    for (const link of root.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      const target = resolveLink(entry.path, link.getAttribute("href")!, known);
      if (target.kind === "doc")
        link.href = `?doc=${encodeURIComponent(target.path)}${target.hash ? `#${target.hash}` : ""}`;
      else if (target.kind === "external") {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      } else if (target.kind === "outside") {
        link.classList.add(styles.outside!);
        link.title = `${target.path} (in the repository, not in docs/)`;
        link.removeAttribute("href");
      }
    }
    for (const image of root.querySelectorAll<HTMLImageElement>("img[src]")) {
      const target = resolveLink(entry.path, image.getAttribute("src")!, known);
      if (target.kind !== "doc") continue;
      image.removeAttribute("src");
      image.loading = "lazy";
      void source
        .file(target.path)
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          image.src = url;
        })
        .catch(() => undefined);
    }
    // Opened from the list or a link: show it (or its section). A page load keeps its place, unless
    // the address names a section.
    const asked = pending.current;
    pending.current = null;
    const hash =
      asked?.hash || decodeURIComponent(window.location.hash.slice(1));
    if (hash) document.getElementById(hash)?.scrollIntoView();
    else if (asked) root.closest("article")?.scrollIntoView({ block: "start" });
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [html, entry.path, known, source, pending]);

  function onClick(event: MouseEvent<HTMLElement>) {
    const link = (event.target as HTMLElement).closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const href = link.getAttribute("href");
    if (!href) return event.preventDefault();
    if (href.startsWith("?doc=")) {
      event.preventDefault();
      const url = new URL(href, window.location.href);
      onOpen(
        url.searchParams.get("doc")!,
        decodeURIComponent(url.hash.slice(1)),
      );
    } else if (href.startsWith("#")) {
      event.preventDefault();
      document
        .getElementById(decodeURIComponent(href.slice(1)))
        ?.scrollIntoView();
    }
  }

  async function copyLink() {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.set("doc", entry.path);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (an old browser or a denied permission): the address bar has the link anyway.
    }
  }

  const folders = folderOf(entry.path).split("/");
  const sections = doc?.sections ?? [];
  return (
    <Card as="article" pad="lg" className={c("doc")} data-testid="doc-view">
      <header className={c("doc-head")}>
        <p className={c("doc-place")} data-testid="doc-place">
          {folders.map((folder, i) => (
            <span key={i}>
              {i > 0 && <span className={c("sep")} aria-hidden="true">/</span>}
              {folder}
            </span>
          ))}
          <span className={c("sep")} aria-hidden="true">/</span>
          <span className={c("file")}>{entry.path.slice(entry.path.lastIndexOf("/") + 1)}</span>
        </p>
        <div className={c("doc-meta")}>
          <span>{size(entry.bytes)}</span>
          {doc && <span>{doc.minutes} min read</span>}
          <Button size="sm" variant="ghost" className={c("copy")} onClick={() => void copyLink()} data-testid="doc-copy-link">
            {copied ? "Link copied" : "Copy link"}
          </Button>
        </div>
      </header>
      {failed && <Notice tone="bad">Couldn't load {entry.path}.</Notice>}
      {sections.length >= MIN_SECTIONS && (
        <details className={c("toc")} data-testid="doc-sections">
          <summary>
            On this page <span className={c("count")}>{sections.length} sections</span>
          </summary>
          <ol onClick={onClick}>
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.text}</a>
              </li>
            ))}
          </ol>
        </details>
      )}
      {entry.kind === "markdown" &&
        !failed &&
        (doc === null ? (
          <LoadingStatus>Loading…</LoadingStatus>
        ) : (
          // Rendered from the repository's own docs, with raw HTML escaped (renderMarkdown).
          <div
            ref={article}
            className={c("doc-body")}
            data-testid="doc-body"
            onClick={onClick}
            dangerouslySetInnerHTML={{ __html: doc.html }}
          />
        ))}
      {entry.kind === "image" && fileUrl && (
        <img className={c("doc-picture")} src={fileUrl} alt={entry.title} />
      )}
      {entry.kind === "pdf" && fileUrl && (
        <>
          <p>
            <a href={fileUrl} download={entry.title}>
              Download {entry.title}
            </a>
          </p>
          <iframe className={c("doc-pdf")} src={fileUrl} title={entry.title} />
        </>
      )}
    </Card>
  );
}
