import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router";
import { classes } from "../../app/interaction/classes";
import { useServices } from "../../app/services";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { Button, Card, Notice } from "../../ui";
import { LoadingStatus } from "../../ui/LoadingStatus";
import {
  DocsUnavailable,
  HOME_DOC,
  asOfLabel,
  contentsTree,
  filterDocs,
  folderName,
  folderOf,
  findMentions,
  foldersAbove,
  knownPaths,
  mentionResolver,
  outline,
  readingMinutes,
  readingOrder,
  relatedDocs,
  repoPaths,
  renderMarkdown,
  resolveLink,
  safeDecode,
  type DocEntry,
  type DocLink,
  type DocFolder,
  type DocSection,
  type DocsSource,
} from "./docs";
import styles from "./AdminDocs.module.css";

const c = classes(styles);

interface Listing {
  docs: DocEntry[];
  /** The repository's file names and the docs' date: an older Worker sends neither. */
  repo?: string[];
  asOf?: string;
}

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
    // One request gives all three.
    let listing: Promise<Listing> | null = null;
    const load = () =>
      (listing ??= get("/free/admin/docs")
        .then((r) => r.json() as Promise<Listing>)
        .catch((error: unknown) => {
          listing = null;
          throw error;
        }));
    return {
      list: async () => (await load()).docs,
      repoFiles: async () => (await load()).repo ?? [],
      asOf: async () => (await load()).asOf ?? "",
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

/** Phones and narrow windows: the contents and the doc are separate screens. */
const NARROW = "(max-width: 960px)";
function useNarrow(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** "Docs › Code architecture" for a path's folder. */
const placeOf = (path: string) => foldersAbove(path).map(folderName);

const docHref = (path: string, hash = "") =>
  `?doc=${encodeURIComponent(path)}${hash ? `#${encodeURIComponent(hash)}` : ""}`;

/**
 * The whole docs/ folder, as of the last Worker deploy. Contents (nested folders, with a search) beside
 * the open doc (?doc=docs/…); on a phone they are two screens, with "Contents" to go back. Each doc has
 * its place, size, reading time, a copyable link, an outline when it is long, its related docs, and
 * Previous / Next in contents order. Links between docs stay here; broken ones are marked.
 */
export function AdminDocs({ source }: { source: DocsSource }) {
  const [params, setParams] = useSearchParams();
  const narrow = useNarrow();
  const [docs, setDocs] = useState<DocEntry[] | "staff" | "none" | null>(null);
  const [repoFiles, setRepoFiles] = useState<string[]>([]);
  const [asOf, setAsOf] = useState("");
  const [query, setQuery] = useState("");
  const [openFolders, setOpenFolders] = useState<Set<string>>(() => new Set());
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    // The file names arrive with the docs, before any doc draws (its links are worked out once). Without
    // them (an older Worker), code mentions just stay text.
    Promise.all([
      source.list(),
      source.repoFiles?.().catch(() => []) ?? Promise.resolve([]),
      source.asOf?.().catch(() => "") ?? Promise.resolve(""),
    ])
      .then(([list, files, date]) => {
        if (!live) return;
        setAsOf(date);
        setRepoFiles(files);
        setDocs(list);
      })
      .catch(
        (error) =>
          live &&
          setDocs(error instanceof DocsUnavailable ? error.reason : "none"),
      );
    return () => {
      live = false;
    };
  }, [source]);

  const list = useMemo(() => (Array.isArray(docs) ? docs : []), [docs]);
  const paths = useMemo(() => new Set(list.map((d) => d.path)), [list]);
  const known = useMemo(() => knownPaths(list), [list]);
  const repo = useMemo(() => repoPaths(repoFiles), [repoFiles]);
  const mention = useMemo(
    () => mentionResolver(list, repoFiles),
    [list, repoFiles],
  );
  const tree = useMemo(() => contentsTree(list), [list]);
  const order = useMemo(
    () => readingOrder(tree).filter((d) => d.kind === "markdown"),
    [tree],
  );
  const asked = params.get("doc");
  const fallback = paths.has(HOME_DOC) ? HOME_DOC : (order[0]?.path ?? null);
  // On a phone with no doc asked for, the contents are the screen.
  const selected = asked && paths.has(asked) ? asked : narrow ? null : fallback;
  // The doc last opened, marked in the contents after going back to them.
  const [lastOpened, setLastOpened] = useState<string | null>(null);
  const current = selected ?? lastOpened;

  // The open doc's folders unfold in the contents.
  useEffect(() => {
    if (!current) return;
    setOpenFolders((open) => {
      const above = foldersAbove(current).filter((f) => !open.has(f));
      return above.length ? new Set([...open, ...above]) : open;
    });
  }, [current]);

  // Set when a doc is opened from the contents or a link: the view then shows it (or its section).
  const pending = useRef<{ hash: string } | null>(null);
  const open = (path: string, hash = "") => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("doc", path);
      return next;
    });
    pending.current = { hash };
    setLastOpened(path);
  };
  const backToContents = () => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete("doc");
      return next;
    });
  };

  // A link to a folder (with no README) opens that folder in the contents and points at it.
  const [shownFolder, setShownFolder] = useState<string | null>(null);
  const showFolder = (folder: string) => {
    setOpenFolders(
      (open) => new Set([...open, ...foldersAbove(`${folder}/x`)]),
    );
    setShownFolder(folder);
    if (narrow) backToContents();
  };
  useEffect(() => {
    if (!shownFolder) return;
    const button = section.current?.querySelector<HTMLElement>(
      `[data-folder="${CSS.escape(shownFolder)}"]`,
    );
    button?.scrollIntoView({ block: "center" });
    button?.focus({ preventScroll: true });
    setShownFolder(null);
  }, [shownFolder]);

  // Back on the contents screen (phone): show it from the top, with the last doc in view.
  const showingContents = narrow && !selected;
  useEffect(() => {
    if (!showingContents || !docs || !Array.isArray(docs)) return;
    const top = section.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) section.current?.scrollIntoView({ block: "start" });
    section.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [showingContents, docs]);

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

  const entry = list.find((d) => d.path === selected) ?? null;
  const at = entry ? order.findIndex((d) => d.path === entry.path) : -1;
  const toggle = (folder: string) =>
    setOpenFolders((open) => {
      const next = new Set(open);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });

  return (
    <section
      ref={section}
      className={c("docs", narrow && (entry ? "phone-doc" : "phone-contents"))}
      aria-label="Docs"
      data-testid="admin-docs"
    >
      {(!narrow || !entry) && (
        <Contents
          tree={tree}
          total={list.length}
          asOf={asOfLabel(asOf)}
          query={query}
          onQuery={setQuery}
          docs={list}
          openFolders={openFolders}
          onToggle={toggle}
          current={current}
          onOpen={(path) => open(path)}
        />
      )}
      {entry ? (
        <DocView
          key={entry.path}
          entry={entry}
          docs={list}
          source={source}
          known={known}
          repo={repo}
          mention={mention}
          onOpen={open}
          onFolder={showFolder}
          onContents={narrow ? backToContents : null}
          previous={at > 0 ? order[at - 1]! : null}
          next={at >= 0 && at < order.length - 1 ? order[at + 1]! : null}
          pending={pending}
        />
      ) : (
        !narrow && <p className={c("muted")}>There are no docs.</p>
      )}
    </section>
  );
}

function DocLink({
  doc,
  current,
  onOpen,
  children,
}: {
  doc: DocEntry;
  current: string | null;
  onOpen: (path: string) => void;
  children?: ReactNode;
}) {
  return (
    <a
      href={docHref(doc.path)}
      className={c("item")}
      aria-current={doc.path === current ? "page" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        onOpen(doc.path);
      }}
    >
      <span className={c("item-title")}>{doc.title}</span>
      {doc.kind !== "markdown" && (
        <span className={c("item-kind")}>
          {doc.kind === "pdf" ? "PDF" : "Picture"}
          {doc.bundled === false && ", not bundled"}
        </span>
      )}
      {children}
    </a>
  );
}

/** The contents: a search, then the docs/ files and its folders, each folder opening in place. */
function Contents({
  tree,
  total,
  asOf,
  query,
  onQuery,
  docs,
  openFolders,
  onToggle,
  current,
  onOpen,
}: {
  tree: DocFolder;
  total: number;
  asOf: string | null;
  query: string;
  onQuery: (query: string) => void;
  docs: DocEntry[];
  openFolders: Set<string>;
  onToggle: (folder: string) => void;
  current: string | null;
  onOpen: (path: string) => void;
}) {
  const searching = query.trim() !== "";
  const found = searching
    ? readingOrder(contentsTree(filterDocs(docs, query)))
    : [];

  const folderItem = (node: DocFolder): ReactNode => {
    const expanded = openFolders.has(node.folder);
    return (
      <li key={node.folder} className={c("folder")}>
        <button
          type="button"
          className={c("folder-toggle")}
          aria-expanded={expanded}
          data-folder={node.folder}
          onClick={() => onToggle(node.folder)}
        >
          <span className={c("chevron")} aria-hidden="true" />
          <span className={c("folder-name")}>{node.name}</span>
          <span className={c("count")}>{node.count}</span>
        </button>
        {expanded && (
          <ul className={c("tree")} role="list">
            {node.docs.map((doc) => (
              <li key={doc.path}>
                <DocLink doc={doc} current={current} onOpen={onOpen} />
              </li>
            ))}
            {node.folders.map(folderItem)}
          </ul>
        )}
      </li>
    );
  };

  return (
    <aside className={c("contents")} aria-label="Docs contents">
      <div className={c("contents-head")}>
        <h2 className={c("contents-title")}>Contents</h2>
        <span className={c("count")}>{total} files</span>
        {asOf && (
          <p
            className={c("as-of")}
            title="The Worker's copy. It updates when the Worker is deployed."
            data-testid="docs-as-of"
          >
            {asOf}
          </p>
        )}
      </div>
      <div className={c("search")}>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className={c("search-icon")}
        >
          <circle
            cx="8.5"
            cy="8.5"
            r="5.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="m13 13 4.5 4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
        <input
          type="search"
          placeholder="Search titles and folders"
          aria-label="Search the docs"
          data-testid="docs-filter"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
        />
      </div>
      <nav className={c("contents-nav")} aria-label="Docs files">
        {searching ? (
          found.length === 0 ? (
            <p className={c("empty muted small")}>
              No doc's title or folder matches.
            </p>
          ) : (
            <ul className={c("results")} role="list">
              {found.map((doc) => (
                <li key={doc.path}>
                  <DocLink doc={doc} current={current} onOpen={onOpen}>
                    <span className={c("item-place")}>
                      {placeOf(doc.path).join(" › ")}
                    </span>
                  </DocLink>
                </li>
              ))}
            </ul>
          )
        ) : (
          <ul className={c("tree", "top")} role="list">
            {tree.docs.map((doc) => (
              <li key={doc.path}>
                <DocLink doc={doc} current={current} onOpen={onOpen} />
              </li>
            ))}
            {tree.folders.map(folderItem)}
          </ul>
        )}
      </nav>
    </aside>
  );
}

/** Long docs list their sections at the top; shorter ones don't need it. */
const MIN_SECTIONS = 4;
/** How many docs each Related list shows before "Show all". */
const SHOWN = 6;

function DocView({
  entry,
  docs,
  source,
  known,
  repo,
  mention,
  onOpen,
  onFolder,
  onContents,
  previous,
  next,
  pending,
}: {
  entry: DocEntry;
  docs: DocEntry[];
  source: DocsSource;
  known: (path: string) => boolean;
  /** Which repository files exist (their names, from the Worker). */
  repo: (path: string) => boolean;
  /** Resolves a file named in text (`apps/worker/src/app.ts`), or null. */
  mention: (from: string, text: string) => DocLink | null;
  onOpen: (path: string, hash?: string) => void;
  /** Shows a folder in the contents. */
  onFolder: (folder: string) => void;
  /** Phones: back to the contents screen. */
  onContents: (() => void) | null;
  previous: DocEntry | null;
  next: DocEntry | null;
  pending: { current: { hash: string } | null };
}) {
  const [doc, setDoc] = useState<{
    text: string;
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
              text,
              html: renderMarkdown(text),
              sections: outline(text),
              minutes: readingMinutes(text),
            }),
        )
        .catch(fail);
    else if (entry.bundled !== false)
      source
        .file(entry.path)
        .then((blob) => {
          // In-memory only (revoked on leaving): a picture or PDF never gets a public or cached address.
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
    let live = true;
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
    const markBroken = (link: HTMLElement, why: string) => {
      link.classList.add(styles.broken!);
      link.title = why;
      link.removeAttribute("href");
      link.setAttribute("data-broken", "");
    };
    const toGitHub = (link: HTMLAnchorElement, path: string, url: string) => {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.title = `${path} on GitHub`;
      link.setAttribute("data-repo", path);
    };
    for (const link of root.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      const href = link.getAttribute("href")!;
      const target = resolveLink(entry.path, href, known, repo);
      if (target.kind === "doc") link.href = docHref(target.path, target.hash);
      else if (target.kind === "repo") toGitHub(link, target.path, target.url);
      else if (target.kind === "anchor") {
        if (target.hash && !document.getElementById(target.hash))
          markBroken(
            link,
            `Broken link: there's no "#${target.hash}" section in this doc.`,
          );
      } else if (target.kind === "external") {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      } else if (target.kind === "folder") {
        link.setAttribute("href", `?folder=${encodeURIComponent(target.path)}`);
        link.title = `${folderName(target.path)}: open the folder in the contents`;
      } else if (target.kind === "broken")
        markBroken(link, `Broken link: ${target.path} isn't in docs/.`);
      else {
        link.classList.add(styles.outside!);
        link.title = `${target.path} (in the repository, not in docs/)`;
        link.removeAttribute("href");
      }
    }
    // Files named in the text, backticked or plain ("see `apps/worker/src/app.ts`", "firestore.rules"),
    // become links when the file exists. Code blocks, existing links and placeholders stay as they are.
    const linkTo = (target: DocLink): HTMLAnchorElement | null => {
      const link = document.createElement("a");
      link.setAttribute("data-mention", "");
      if (target.kind === "doc") link.href = docHref(target.path, target.hash);
      else if (target.kind === "repo") toGitHub(link, target.path, target.url);
      else if (target.kind === "folder") {
        link.setAttribute("href", `?folder=${encodeURIComponent(target.path)}`);
        link.title = `${folderName(target.path)}: open the folder in the contents`;
      } else return null;
      return link;
    };
    const skip = "pre, a, .placeholder";
    for (const code of root.querySelectorAll<HTMLElement>("code")) {
      if (code.closest(skip)) continue;
      const target = mention(entry.path, code.textContent ?? "");
      const link = target && linkTo(target);
      if (!link) continue;
      code.replaceWith(link);
      link.append(code);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.parentElement?.closest(`${skip}, code`)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    const textNodes: Text[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
    for (const node of textNodes) {
      const text = node.data;
      const parts: (string | Node)[] = [];
      let last = 0;
      for (const spot of findMentions(text)) {
        const target = mention(entry.path, spot.text);
        const link = target && linkTo(target);
        if (!link) continue;
        link.textContent = spot.text;
        parts.push(text.slice(last, spot.start), link);
        last = spot.end;
      }
      if (parts.length === 0) continue;
      parts.push(text.slice(last));
      node.replaceWith(...parts);
    }
    // Pictures come through the staff-only file route, as in-memory blob: addresses.
    for (const image of root.querySelectorAll<HTMLImageElement>(
      "img[data-doc-src]",
    )) {
      const target = resolveLink(entry.path, image.dataset.docSrc!, known);
      image.removeAttribute("data-doc-src");
      image.loading = "lazy";
      if (target.kind !== "doc") {
        image.replaceWith(
          Object.assign(document.createElement("span"), {
            className: styles.broken!,
            textContent: image.alt || "Missing picture",
            title: "Broken picture: it isn't in docs/.",
          }),
        );
        continue;
      }
      void source
        .file(target.path)
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          if (live) image.src = url;
          else URL.revokeObjectURL(url);
        })
        .catch(() => undefined);
    }
    // Opened from the contents or a link: show it (or its section). A page load keeps its place,
    // unless the address names a section.
    const asked = pending.current;
    pending.current = null;
    const hash = asked?.hash || safeDecode(window.location.hash.slice(1));
    if (hash) document.getElementById(hash)?.scrollIntoView();
    else if (asked) {
      const top = root.closest("article")?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight / 2)
        root.closest("article")?.scrollIntoView({ block: "start" });
    }
    return () => {
      live = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [html, entry.path, known, repo, mention, source, pending]);

  function onClick(event: MouseEvent<HTMLElement>) {
    const link = (event.target as HTMLElement).closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const href = link.getAttribute("href");
    if (!href) return event.preventDefault();
    if (href.startsWith("?folder=")) {
      event.preventDefault();
      onFolder(new URLSearchParams(href.slice(1)).get("folder")!);
    } else if (href.startsWith("?doc=")) {
      event.preventDefault();
      const url = new URL(href, window.location.href);
      onOpen(url.searchParams.get("doc")!, safeDecode(url.hash.slice(1)));
    } else if (href.startsWith("#")) {
      event.preventDefault();
      document.getElementById(safeDecode(href.slice(1)))?.scrollIntoView();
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

  const related = useMemo(
    () => (doc ? relatedDocs(entry, doc.text, docs) : null),
    [doc, entry, docs],
  );
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const sections = doc?.sections ?? [];
  // Repository files outside docs/ show their whole path ("packages/sdk/REFERENCE.md").
  const fileName = entry.path.startsWith("docs/")
    ? entry.path.slice(entry.path.lastIndexOf("/") + 1)
    : entry.path;

  const pager = (where: "top" | "bottom") =>
    (previous || next) && (
      <nav
        className={c("pager", where)}
        aria-label={where === "top" ? "Previous and next doc" : "More docs"}
        data-testid={`doc-pager-${where}`}
      >
        {previous ? (
          <a
            className={c("pager-link", "prev")}
            href={docHref(previous.path)}
            rel="prev"
            onClick={(event) => {
              event.preventDefault();
              onOpen(previous.path);
            }}
          >
            <span className={c("pager-label")}>Previous</span>
            <span className={c("pager-title")}>{previous.title}</span>
          </a>
        ) : (
          <span />
        )}
        {next && (
          <a
            className={c("pager-link", "next")}
            href={docHref(next.path)}
            rel="next"
            onClick={(event) => {
              event.preventDefault();
              onOpen(next.path);
            }}
          >
            <span className={c("pager-label")}>Next</span>
            <span className={c("pager-title")}>{next.title}</span>
          </a>
        )}
      </nav>
    );

  const relatedList = (title: string, list: DocEntry[], testId: string) =>
    list.length > 0 && (
      <div className={c("related-group")} data-testid={testId}>
        <h3>
          {title} <span className={c("count")}>{list.length}</span>
        </h3>
        <ul role="list">
          {(expanded.has(testId) ? list : list.slice(0, SHOWN)).map((d) => (
            <li key={d.path}>
              <a
                href={docHref(d.path)}
                onClick={(event) => {
                  event.preventDefault();
                  onOpen(d.path);
                }}
              >
                {d.title}
              </a>
              <span className={c("related-place")}>
                {placeOf(d.path).slice(1).join(" › ")}
              </span>
            </li>
          ))}
        </ul>
        {!expanded.has(testId) && list.length > SHOWN && (
          <button
            type="button"
            className={c("more")}
            onClick={() => setExpanded((open) => new Set([...open, testId]))}
          >
            Show all {list.length}
          </button>
        )}
      </div>
    );

  return (
    <Card as="article" pad="lg" className={c("doc")} data-testid="doc-view">
      {onContents && (
        <button
          type="button"
          className={c("back")}
          onClick={onContents}
          data-testid="docs-back"
        >
          <span className={c("back-arrow")} aria-hidden="true" />
          Contents
        </button>
      )}
      <header className={c("doc-head")}>
        <p className={c("doc-place")} data-testid="doc-place">
          {placeOf(entry.path).map((name, i) => (
            <span key={i}>
              {name}
              <span className={c("sep")} aria-hidden="true">
                ›
              </span>
            </span>
          ))}
          <span className={c("file")}>{fileName}</span>
        </p>
        <div className={c("doc-meta")}>
          {entry.bundled !== false && <span>{size(entry.bytes)}</span>}
          {doc && <span>{doc.minutes} min read</span>}
          <Button
            size="sm"
            variant="ghost"
            className={c("copy")}
            onClick={() => void copyLink()}
            data-testid="doc-copy-link"
          >
            {copied ? "Link copied" : "Copy link"}
          </Button>
        </div>
      </header>
      {pager("top")}
      {failed && <Notice tone="bad">Couldn't load {entry.path}.</Notice>}
      {sections.length >= MIN_SECTIONS && (
        <details className={c("toc")} data-testid="doc-sections">
          <summary>
            On this page{" "}
            <span className={c("count")}>{sections.length} sections</span>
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
          // Rendered from the repository's own docs, with any HTML in them sanitized (renderMarkdown).
          <div
            ref={article}
            className={c("doc-body")}
            data-testid="doc-body"
            onClick={onClick}
            dangerouslySetInnerHTML={{ __html: doc.html }}
          />
        ))}
      {entry.bundled === false && (
        <p className={c("muted")} data-testid="doc-not-bundled">
          {entry.title}: not bundled. The file is in the repository.
        </p>
      )}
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
      {related &&
        (related.linksHere.length > 0 ||
          related.linkedFromHere.length > 0 ||
          related.sameFolder.length > 0 ||
          related.broken.length > 0) && (
          <section
            className={c("related")}
            aria-label="Related docs"
            data-testid="doc-related"
          >
            <h2>Related</h2>
            <div className={c("related-groups")}>
              {relatedList(
                "Links here",
                related.linksHere,
                "related-links-here",
              )}
              {relatedList(
                "Linked from this doc",
                related.linkedFromHere,
                "related-linked",
              )}
              {relatedList(
                `Also in ${folderName(folderOf(entry.path))}`,
                related.sameFolder,
                "related-folder",
              )}
              {related.broken.length > 0 && (
                <div
                  className={c("related-group", "broken-group")}
                  data-testid="related-broken"
                >
                  <h3>Broken links</h3>
                  <ul role="list">
                    {related.broken.map((path) => (
                      <li key={path}>
                        <code>{path}</code> isn't in docs/
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
      {pager("bottom")}
    </Card>
  );
}
