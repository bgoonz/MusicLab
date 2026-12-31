import { RetryNotice } from "../app/interaction/RetryNotice";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { IS_NATIVE } from "../platform";
import { currentPlatform } from "../sandbox/offline-sandbox";
import { Link, useSearchParams } from "react-router";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { useSignIn } from "../app/interaction/action";
import { usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { showNotice } from "../app/interaction/undo";
import { focusIfLost } from "../app/interaction/motion";
import { composing } from "@practice-lab/protocol";
import { t, tn } from "../i18n";
import { timeAgo } from "../library/export/files";
import { SearchField } from "../library/SearchField";
import { Button, Card, EmptyState, Notice, PageHeader, Segmented } from "../ui";
import { LoadingStatus } from "../ui/LoadingStatus";
import { filesHref } from "./saving/announce";
import { hasParts, browserRoot, keepsFiles } from "./storage/browser-storage";
import { cloudName, FOR_EVERY_ACCOUNT, type ServiceId } from "./connect/cloud-name";
import { ConnectDrive } from "./connect/ConnectDrive";
import { DriveBar, EarlierFilesNotice } from "./connect/DriveBar";
import { FileList } from "./FileList";
import { sizeText } from "./size-text";
import {
  FOLDERS,
  TOP_FOLDERS,
  folderName,
  isKnownFolder,
  placeAdded,
} from "./layout";
import {
  allowAccess,
  driveKnown,
  forgetFolder,
  type Connect,
  type FilesState,
  type FolderName,
} from "./storage/location";
import { NameError, samePath, type FileEntry, type FileStore } from "./store";
import { driveHere, noteTriesNew } from "./flags";
import { useAllFiles, useAtMost, useFilesState } from "./useFiles";
import { useUserSettings } from "../app/settings/settings";
import { useFolderButton, useOfferedFolder } from "./storage/ChooseFolder";
import { usePick } from "./storage/usePick";
import {
  folderText,
  folderToOffer,
  folderToPick,
  folderToRemember,
  type RememberedFolder,
} from "./storage/remembered";
import styles from "./MyFilesPage.module.css";
import { filesScene } from "../art/pages";

const c = classes(styles);

type Sort = "newest" | "name";

/** A folder's name as the page shows it (the known ones translated). */
const folderKey = (path: readonly string[]) => path.join("/").toLowerCase();
const shownName = (name: string) => (isKnownFolder(name) ? t(name) : name);

const startsWith = (path: readonly string[], prefix: readonly string[]) =>
  prefix.length <= path.length &&
  samePath(path.slice(0, prefix.length), prefix);

/**
 * My files (docs/plans/my-files.md#the-page-files): everything Practice Lab saved, by folder, with the newest
 * first, search, and each file's own actions. In the app it is the app's folder; on the website, the folder
 * the musician picked, or the card that picks one.
 */
export function MyFilesPage() {
  usePageMeta(
    t("My files | Practice Lab"),
    t("Everything you save from Practice Lab, sorted into folders."),
    { index: false },
  );
  useState(() => noteTriesNew(window.location.search));
  const state = useFilesState();
  const soon = useDriveSoon(state);
  useRememberFolder(state);
  return (
    <main className={c("page files-page")} data-testid="my-files">
      <Header state={state} />
      {state.earlier && (
        <EarlierFilesNotice earlier={state.earlier} cloud={goesTo(state)} />
      )}
      {state.unsure && driveHere() && (
        <RetryNotice
          message={t("Couldn't check whether you have files in cloud storage.")}
          onRetry={state.unsure}
        />
      )}
      {soon ? <Opening /> : <Body state={state} />}
      {state.refused && <StorageRefused />}
    </main>
  );
}

const StorageRefused = () => (
  <p className={c("muted")} data-testid="storage-refused">
    {t(
      "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.",
    )}
  </p>
);

/** Where files go once they are added: the service connected now, or the only one that can be. */
function goesTo({ sync, connect = [] }: FilesState): string {
  const service =
    sync?.service ?? (connect.length === 1 ? connect[0]!.service : null);
  return service ? cloudName(service) : t("your cloud storage");
}

const Opening = () => <LoadingStatus>{t("Opening your files…")}</LoadingStatus>;

/** Longest wait for the Drive code and our server's answer, and for Drive's first list. */
const DRIVE_SOON_MS = 8_000;
const FIRST_LIST_MS = 30_000;

/** Signed in, and it isn't known yet whether their cloud holds the files: no card to pick a folder flashes by. */
function useDriveSoon(state: FilesState): boolean {
  const { user } = useServices();
  return useAtMost(
    driveHere() && !user.isGuest && !driveKnown(state),
    DRIVE_SOON_MS,
  );
}

function Header({ state }: { state: FilesState }) {
  const lede =
    state.status === "app" && currentPlatform() !== "android"
      ? t(
          "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.",
        )
      : t("Everything you save from Practice Lab, sorted into folders.");
  return (
    <PageHeader
      glow="peach"
      art={filesScene}
      title={t("My files")}
      lede={lede}
    />
  );
}

function Body({ state }: { state: FilesState }) {
  switch (state.status) {
    case "loading":
      return <Opening />;
    case "unavailable":
    case "none":
      return state.connect?.length ? (
        <ConnectCard state={state} connect={state.connect} />
      ) : (
        <NotConnected state={state} />
      );
    case "locked":
      return <Locked folder={state.folder} />;
    case "app":
      return (
        <>
          <DriveBar state={state} />
          <Browser store={state.store} />
        </>
      );
    case "ready":
      return (
        <>
          <FolderBar folder={state.folder} sync={state.sync ?? null} />
          <DriveBar state={state} />
          <Browser store={state.store} folder={state.folder} />
        </>
      );
    case "cloud":
      return (
        <>
          <DriveBar state={state} />
          <Browser store={state.store} />
        </>
      );
  }
}

type NoFiles = Extract<FilesState, { status: "none" | "unavailable" }>;

/** Nowhere to keep files yet, and nothing that can be connected as things are. */
function NotConnected({ state }: { state: NoFiles }) {
  const { auth, user } = useServices();
  // The phone app's sign-in doesn't bring cloud storage with it: that is still switched off there.
  const visitor = !IS_NATIVE && user.isGuest && auth.canSignIn;
  return visitor ? <Visitor state={state} /> : <WithoutCloud state={state} />;
}

const WithoutCloud = ({ state }: { state: NoFiles }) =>
  state.status === "none" ? <ChooseFolder /> : <Unavailable why={state.why} />;

/** Not signed in: offers it for cloud storage, but only once this browser has shown that it can keep the files. */
function Visitor({ state }: { state: NoFiles }) {
  const [keeps, setKeeps] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void browserRoot()
      .then(keepsFiles)
      .then((able) => live && setKeeps(able));
    return () => {
      live = false;
    };
  }, []);
  if (keeps === null) return <Opening />;
  if (keeps) return <SignInCard state={state} />;
  return (
    <>
      <WithoutCloud state={state} />
      {hasParts() && <StorageRefused />}
    </>
  );
}

/** A preview of the folders, for the cards that explain My files before there are any files. */
function LayoutPreview() {
  return (
    <ul
      className={c("layout-preview")}
      aria-label={t("The folders Practice Lab makes")}
    >
      {TOP_FOLDERS.filter((id) => id !== "other").map((id) => (
        <li key={id}>
          <Icon name={FOLDERS[id].icon} size={18} />
          {t(FOLDERS[id].name)}
        </li>
      ))}
    </ul>
  );
}

function ConnectCard({
  state,
  connect,
}: {
  state: FilesState;
  connect: readonly Connect[];
}) {
  return (
    <CloudCard
      state={state}
      services={connect.map(({ service }) => service)}
      testId="connect-drive-card"
    >
      {connect.map((each) => (
        <ConnectDrive key={each.service} connect={each} size="lg" />
      ))}
    </CloudCard>
  );
}

/** Connecting needs an account; once signed in, the same place has Connect. */
function SignInCard({ state }: { state: FilesState }) {
  const { auth } = useServices();
  const { signIn, error } = useSignIn();
  // Phones open the sign-in window only straight from the press, so it is got ready before.
  useEffect(() => auth.preparePopup(), [auth]);
  const [first, ...others] = FOR_EVERY_ACCOUNT;
  return (
    <CloudCard
      state={state}
      services={FOR_EVERY_ACCOUNT}
      testId="sign-in-for-cloud"
      note={t("Until then, each file you save is a download.")}
      error={error}
    >
      <Button
        variant="primary"
        size="lg"
        data-testid="files-sign-in"
        onClick={() => void signIn()}
      >
        {first && !others.length
          ? t("Sign in to connect {cloud}", { cloud: cloudName(first) })
          : t("Sign in")}
      </Button>
    </CloudCard>
  );
}

/** The cloud first: there is nothing to pick, and the files are on every device. `children`: the way to it. */
function CloudCard({
  state,
  services,
  testId,
  note,
  error,
  children,
}: {
  state: FilesState;
  services: readonly ServiceId[];
  testId: string;
  note?: string;
  error?: string;
  children: ReactNode;
}) {
  const offer = useOfferedFolder(state);
  const { button, problem } = useFolderButton(state, "lg");
  return (
    <Card pad="lg" className={c("intro")} data-testid={testId}>
      <div className={c("intro-text")}>
        <h2>
          {services.length > 1
            ? t("Keep everything you save in Google Drive or Dropbox")
            : t("Keep everything you save in {cloud}", {
                cloud: cloudName(services[0]!),
              })}
        </h2>
        <p>
          {t(
            "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.",
          )}
        </p>
        <p className={c("muted")}>
          {t(
            "You're asked to allow it once. Practice Lab can't see anything else you keep there.",
          )}
        </p>
        {offer && (
          <p className={c("muted")} data-testid="folder-before">
            {t("You saved to {folder} before", { folder: folderText(offer) })}
          </p>
        )}
        {note && <p className={c("muted")}>{note}</p>}
        <div className={c("intro-actions")}>
          {children}
          {button}
        </div>
        {error && (
          <Notice tone="bad" role="alert">
            {error}
          </Notice>
        )}
        {problem}
      </div>
      <LayoutPreview />
    </Card>
  );
}

/** Keeps the account's note of the picked folder (remembered.ts) in step with this browser's. */
function useRememberFolder(state: FilesState) {
  const { settings, loaded, update } = useUserSettings();
  const change = loaded ? folderToRemember(state, settings.filesFolder) : null;
  useEffect(() => {
    if (change) update(change);
    // The change is worked out from these; comparing its folder is enough.
  }, [change?.filesFolder?.name, change?.filesFolder?.parent]); // eslint-disable-line react-hooks/exhaustive-deps
}

function ChooseFolder() {
  const { settings, loaded } = useUserSettings();
  // Wait for the account's settings, so the card doesn't change under the musician's finger.
  if (!loaded) return <LoadingStatus>{t("Opening your files…")}</LoadingStatus>;
  const offer = folderToOffer({ status: "none" }, settings.filesFolder);
  return offer ? <ChooseAgain folder={offer} /> : <ChooseNew />;
}

/**
 * A signed-in musician on a browser that lost the folder (cleared browsing data, another computer): the
 * account remembers its name, but only the musician can hand the browser the folder again.
 */
function ChooseAgain({ folder }: { folder: RememberedFolder }) {
  const { pick, problem } = usePick();
  const { update } = useUserSettings();
  const where = folderToPick(folder);
  return (
    <Card pad="lg" className={c("intro")} data-testid="choose-again-card">
      <div className={c("intro-text")}>
        <h2>
          {t("You saved to {folder} before", {
            folder: folderText(folder),
          })}
        </h2>
        <p>
          {t(
            "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.",
            { folder: where },
          )}
        </p>
        <p className={c("muted")}>
          {t("Until you choose it, saves go to your Downloads folder.")}
        </p>
        <div className={c("intro-actions")}>
          <Button
            variant="primary"
            size="lg"
            icon={<Icon name="folder" size={20} />}
            data-testid="choose-folder"
            onClick={pick}
          >
            {t("Choose {folder} again", { folder: where })}
          </Button>
          <Button
            variant="ghost"
            data-testid="choose-fresh"
            onClick={() => update({ filesFolder: null })}
          >
            {t("Use a different folder")}
          </Button>
        </div>
        {problem && (
          <Notice tone="bad" role="alert">
            {problem}
          </Notice>
        )}
      </div>
      <LayoutPreview />
    </Card>
  );
}

function ChooseNew() {
  const { pick, problem } = usePick();
  return (
    <Card pad="lg" className={c("intro")} data-testid="choose-folder-card">
      <div className={c("intro-text")}>
        <h2>{t("Keep everything you save in a folder on this computer")}</h2>
        <p>
          {t(
            "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.",
          )}
        </p>
        <p className={c("muted")}>
          {t(
            "Until you pick one, saves go to your Downloads folder as before.",
          )}
        </p>
        <div className={c("intro-actions")}>
          <Button
            variant="primary"
            size="lg"
            icon={<Icon name="folder" size={20} />}
            data-testid="choose-folder"
            onClick={pick}
          >
            {t("Choose a folder")}
          </Button>
        </div>
        {problem && (
          <Notice tone="bad" role="alert">
            {problem}
          </Notice>
        )}
      </div>
      <LayoutPreview />
    </Card>
  );
}

function Locked({ folder }: { folder: FolderName }) {
  const [refused, setRefused] = useState(false);
  const { pick, problem } = usePick();
  return (
    <Card pad="lg" className={c("intro")} data-testid="allow-folder-card">
      <div className={c("intro-text")}>
        <h2>{t("Allow access to {folder}", { folder: folder.name })}</h2>
        <p>
          {t(
            "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.",
            { folder: folderText(folder) },
          )}
        </p>
        <div className={c("intro-actions")}>
          <Button
            variant="primary"
            size="lg"
            data-testid="allow-folder"
            onClick={() => void allowAccess().then((ok) => setRefused(!ok))}
          >
            {t("Allow access")}
          </Button>
          <Button variant="ghost" onClick={pick}>
            {t("Choose another folder")}
          </Button>
        </div>
        {problem && (
          <Notice tone="bad" role="alert">
            {problem}
          </Notice>
        )}
        {refused && (
          <Notice tone="warn" role="status">
            {t(
              "The browser didn't allow it. Try again, or choose another folder.",
            )}
          </Notice>
        )}
      </div>
      <LayoutPreview />
    </Card>
  );
}

function Unavailable({ why }: { why: "browser" | "app" }) {
  return (
    <Card pad="lg" className={c("intro")} data-testid="files-unavailable">
      <div className={c("intro-text")}>
        {why === "browser" ? (
          <>
            <h2>{t("This browser saves each file to Downloads")}</h2>
            {!hasParts() && (
              <p data-testid="browser-too-old">
                {t(
                  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.",
                  { cloud: cloudName(FOR_EVERY_ACCOUNT[0]!) },
                )}
              </p>
            )}
            <p>
              {t(
                "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.",
              )}
            </p>
          </>
        ) : (
          <>
            <h2>{t("My files is coming to this app")}</h2>
            <p>
              {t("For now, files you save open in the share sheet, as before.")}
            </p>
          </>
        )}
      </div>
      <LayoutPreview />
    </Card>
  );
}

/** The website's folder, with Change and Stop using. */
function FolderBar({
  folder,
  sync,
}: {
  folder: FolderName;
  sync: FilesState["sync"] | null;
}) {
  const { update } = useUserSettings();
  const { pick, problem } = usePick();
  useEffect(() => {
    if (problem) showNotice(problem);
  }, [problem]);
  return (
    <Card
      tone="sunken"
      pad="sm"
      className={c("folder-bar")}
      data-testid="folder-bar"
    >
      <span className={c("folder-bar-name")}>
        <Icon name="folder" size={18} />
        <span>
          <span className="sr-only">{t("Folder:")} </span>
          {folderText(folder)}
        </span>
      </span>
      <span className={c("folder-bar-actions")}>
        <Button
          size="sm"
          variant="ghost"
          data-testid="change-folder"
          onClick={pick}
        >
          {t("Change folder")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          data-testid="forget-folder"
          // One press does it: nothing is lost (the files stay, Change folder picks it again), so it
          // stops at once and says what happens next.
          onClick={() => {
            const text = folderText(folder);
            // After the folder is gone, or the page would note the still-picked folder again.
            void forgetFolder().then(() => {
              update({ filesFolder: null });
              showNotice(
                sync
                  ? t(
                      "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.",
                      { folder: text, cloud: cloudName(sync.service) },
                    )
                  : t(
                      "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.",
                      { folder: text },
                    ),
              );
            });
          }}
        >
          {t("Stop using")}
        </Button>
      </span>
    </Card>
  );
}

interface FolderSummary {
  name: string;
  path: string[];
  icon: "folder" | (typeof FOLDERS)[keyof typeof FOLDERS]["icon"];
  count: number;
  latest: number;
  bytes: number;
}

/** The folders directly inside `path` that hold files, with how many and the newest. */
function foldersIn(
  files: readonly FileEntry[],
  path: readonly string[],
  empty: readonly string[] = [],
): FolderSummary[] {
  const byName = new Map<string, FolderSummary>();
  // Folders the musician made that hold nothing yet.
  for (const name of empty) {
    const known =
      path.length === 0
        ? TOP_FOLDERS.find(
            (id) => FOLDERS[id].name.toLowerCase() === name.toLowerCase(),
          )
        : undefined;
    byName.set(name.toLowerCase(), {
      name,
      path: [...path, name],
      icon: known ? FOLDERS[known].icon : ("folder" as const),
      count: 0,
      latest: 0,
      bytes: 0,
    });
  }
  for (const file of files) {
    if (file.path.length <= path.length || !startsWith(file.path, path))
      continue;
    const name = file.path[path.length]!;
    const key = name.toLowerCase();
    const known =
      path.length === 0
        ? TOP_FOLDERS.find((id) => FOLDERS[id].name.toLowerCase() === key)
        : undefined;
    const summary = byName.get(key) ?? {
      name,
      path: [...path, name],
      icon: known ? FOLDERS[known].icon : ("folder" as const),
      count: 0,
      latest: 0,
      bytes: 0,
    };
    summary.count += 1;
    summary.bytes += file.size;
    summary.latest = Math.max(summary.latest, file.modified);
    byName.set(key, summary);
  }
  const order = (name: string) => {
    const index = TOP_FOLDERS.findIndex(
      (id) => FOLDERS[id].name.toLowerCase() === name.toLowerCase(),
    );
    return path.length === 0 && index >= 0 ? index : TOP_FOLDERS.length;
  };
  return [...byName.values()].sort(
    (a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name),
  );
}

function Browser({ store, folder }: { store: FileStore; folder?: FolderName }) {
  const [params, setParams] = useSearchParams();
  const path = useMemo(
    () => (params.get("in") ?? "").split("/").filter(Boolean),
    [params],
  );
  const picked = params.get("file");
  const [query, setQuery] = useState("");
  const { settings, update } = useUserSettings();
  const remembered = settings.filesFolder;
  const [sort, setSortHere] = useState<Sort>(remembered?.sort ?? "newest");
  const setSort = (next: Sort) => {
    setSortHere(next);
    // The website's folder keeps its sort order with the account; the app's own folder just here.
    if (folder && remembered)
      update({ filesFolder: { ...remembered, sort: next } });
  };
  // The account's sort order arrives after the page opens.
  useEffect(() => {
    if (folder && remembered) setSortHere(remembered.sort);
  }, [folder, remembered?.sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const { files, error, waiting, refresh } = useAllFiles(store);
  const firstList = useAtMost(waiting, FIRST_LIST_MS);
  /** Folders made here just now, by path: shown whatever they're called. */
  const [made, setMade] = useState<ReadonlySet<string>>(new Set());
  const empty = useEmptyFolders(store, path, files, made);
  const { add, busy } = useAddFiles(store, refresh);
  const { pick, problem } = usePick();
  const [naming, setNaming] = useState(false);
  const newFolderButton = useRef<HTMLButtonElement>(null);
  /** The form goes, and the button it came from is back: the keyboard goes there. */
  const doneNaming = () => {
    setNaming(false);
    focusIfLost(() => newFolderButton.current);
  };
  const input = useRef<HTMLInputElement>(null);
  /** Where a drag is over: the page ("page"), a folder's path, or nothing. */
  const [dropOn, setDropOn] = useState<string | null>(null);

  // A new folder clears the search: it was about the folder left behind.
  useEffect(() => setQuery(""), [path]);

  if (error)
    return folder ? (
      <Notice
        tone="bad"
        role="alert"
        action={
          <Button size="sm" onClick={pick}>
            {t("Choose a folder")}
          </Button>
        }
      >
        {t(
          "Practice Lab can't open {folder} any more. It may have been moved or deleted.",
          { folder: folderText(folder) },
        )}
        {problem && ` ${problem}`}
      </Notice>
    ) : (
      <RetryNotice
        message={t("Your files couldn't be listed.")}
        onRetry={refresh}
      />
    );
  if (!files) return <Opening />;

  const sorted = (list: FileEntry[]) =>
    sort === "name"
      ? [...list].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true }),
        )
      : list;
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const searching = query.trim().length > 0;
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = searching
    ? files.filter((file) => {
        const text = [...file.path.map(shownName), file.name]
          .join(" ")
          .toLowerCase();
        return words.every((word) => text.includes(word));
      })
    : [];
  const here = files.filter((file) => samePath(file.path, path));
  const folders = foldersIn(files, path, empty);
  const atTop = path.length === 0;
  // Nothing here yet, and Drive hasn't said what it has.
  const opening = firstList && files.length === 0 && folders.length === 0;
  const props = { store, files, onChange: refresh, picked };

  async function newFolder(name: string) {
    try {
      const folder = folderName(name);
      await store.makeFolder?.([...path, folder]);
      setMade((all) => new Set(all).add(folderKey([...path, folder])));
      doneNaming();
      refresh();
    } catch (error) {
      showNotice(
        error instanceof NameError
          ? error.message
          : (error as Error).name === "TypeMismatchError"
            ? t("There's a file here with that name already.")
            : t("That folder couldn't be made. Try again."),
      );
    }
  }

  /** Drag and drop: the page takes files into the folder shown (by kind at the top), a folder card into it. */
  const dropHandlers = (into: readonly string[] | null) => {
    const key = into ? into.join("/") : "page";
    return {
      onDragOver: (event: DragEvent) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "copy";
        if (dropOn !== key) setDropOn(key);
      },
      onDragLeave: (event: DragEvent) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null))
          return;
        setDropOn((now) => (now === key ? null : now));
      },
      onDrop: (event: DragEvent) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        setDropOn(null);
        void add([...event.dataTransfer.files], into ?? path);
      },
    };
  };

  return (
    <div
      className={c("browser", dropOn === "page" && "dropping")}
      data-testid="files-drop"
      {...dropHandlers(null)}
    >
      <div className={c("add-row")}>
        <Button
          variant="primary"
          size="sm"
          icon={<Icon name="plus" size={16} />}
          data-testid="add-files"
          aria-busy={busy || undefined}
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? t("Adding…") : t("Add files")}
        </Button>
        {store.makeFolder && !naming && (
          <Button
            ref={newFolderButton}
            size="sm"
            variant="ghost"
            icon={<Icon name="folder" size={16} />}
            data-testid="new-folder"
            onClick={() => setNaming(true)}
          >
            {t("New folder")}
          </Button>
        )}
        {naming && (
          <form
            className={c("new-folder")}
            data-testid="new-folder-form"
            onSubmit={(event) => {
              event.preventDefault();
              const name = new FormData(event.currentTarget).get("name");
              if (typeof name === "string" && name.trim()) void newFolder(name);
            }}
          >
            <input
              name="name"
              data-help-name={t("Folder name")}
              aria-label={
                atTop
                  ? t("Folder name")
                  : t("Folder name, inside {folder}", {
                      folder: placeText(path),
                    })
              }
              placeholder={t("Folder name")}
              maxLength={60}
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Escape" && !composing(event)) doneNaming();
              }}
            />
            <Button size="sm" type="submit">
              {t("Make folder")}
            </Button>
            <Button size="sm" variant="ghost" onClick={doneNaming}>
              {t("Cancel")}
            </Button>
          </form>
        )}
        <span
          className={c("muted", "add-hint")}
          data-help-private={!atTop || undefined}
        >
          {atTop
            ? t("or drop files here: each goes in the folder for its kind.")
            : t("or drop files here, into {folder}.", {
                folder: shownName(path[path.length - 1]!),
              })}
        </span>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          data-testid="add-files-input"
          onChange={(event) => {
            const list = [...(event.target.files ?? [])];
            event.target.value = "";
            void add(list, path);
          }}
        />
      </div>
      {files.length > 0 && (
        <div className={c("tools")}>
          <SearchField
            id="files-search"
            label={t("Search your files")}
            hideLabel
            placeholder={t("Search your files")}
            value={query}
            onChange={setQuery}
            className={c("search")}
          />
          <Segmented
            label={t("Sort")}
            value={sort}
            onChange={setSort}
            options={[
              { value: "newest", label: t("Newest") },
              { value: "name", label: t("Name") },
            ]}
          />
        </div>
      )}

      {!atTop && !searching && <Crumbs path={path} />}

      {/* Here before the first letter is typed, so a screen reader says what a search finds. */}
      <div aria-live="polite" className={searching ? c("found") : "sr-only"}>
        {searching && (
          <h2 id="files-results" className={c("section-title")}>
            {tn(matches.length, "{count} file found", "{count} files found")}
          </h2>
        )}
        {searching && !matches.length && (
          <p className={c("muted")}>{t("No file matches that.")}</p>
        )}
      </div>

      {searching ? (
        matches.length > 0 && (
          <section aria-labelledby="files-results">
            <FileList {...props} list={sorted(matches)} showPlace />
          </section>
        )
      ) : opening ? (
        <div className={c("opening")} data-testid="files-opening">
          <Opening />
        </div>
      ) : atTop && files.length === 0 && folders.length === 0 ? (
        <EmptyState title={t("Nothing saved yet")}>
          {store.backing === "app" || !folder
            ? t(
                "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.",
              )
            : t(
                "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.",
              )}
        </EmptyState>
      ) : (
        <>
          {folders.length > 0 && (
            <section aria-labelledby="files-folders">
              <h2
                id="files-folders"
                className={atTop ? c("section-title") : "sr-only"}
              >
                {t("Folders")}
              </h2>
              <ul
                className={c(atTop ? "folder-grid" : "folder-rows")}
                data-testid="folder-list"
              >
                {folders.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={filesHref(item.path)}
                      className={c(
                        "folder",
                        dropOn === item.path.join("/") && "drop-target",
                      )}
                      data-testid="folder"
                      {...dropHandlers(item.path)}
                    >
                      <span className={c("folder-icon")}>
                        <Icon name={item.icon} size={atTop ? 22 : 18} />
                      </span>
                      <span className={c("folder-text")}>
                        <strong
                          data-help-private={
                            !isKnownFolder(item.name) || undefined
                          }
                        >
                          {shownName(item.name)}
                        </strong>
                        <span className={c("muted")}>
                          {item.count === 0
                            ? t("Empty")
                            : `${tn(item.count, "{count} file", "{count} files")} · ${timeAgo(item.latest)}`}
                        </span>
                      </span>
                      <Icon name="arrow" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {atTop ? (
            files.length > 0 && (
              <section aria-labelledby="files-recent">
                <h2 id="files-recent" className={c("section-title")}>
                  {t("Recent")}
                </h2>
                <FileList
                  {...props}
                  list={sorted(files.slice(0, 8))}
                  showPlace
                />
                <p className={c("muted", "summary")}>
                  {tn(files.length, "{count} file", "{count} files")}
                  {" · "}
                  {sizeText(total)}
                </p>
              </section>
            )
          ) : here.length ? (
            <section aria-label={t("Files")}>
              <FileList {...props} list={sorted(here)} />
            </section>
          ) : folders.length === 0 ? (
            <p className={c("muted")}>{t("This folder is empty.")}</p>
          ) : null}
        </>
      )}
      {/* The search param `file` picks a file out (the toast's Show); clearing it on a new folder. */}
      {picked &&
        !opening &&
        !files.some(
          (file) => file.name === picked && samePath(file.path, path),
        ) && (
          <ClearPicked
            onClear={() => {
              params.delete("file");
              setParams(params, { replace: true });
            }}
          />
        )}
    </div>
  );
}

/** Clears a picked file that isn't there (deleted, or a stale link), once. */
function ClearPicked({ onClear }: { onClear: () => void }) {
  useEffect(onClear, [onClear]);
  return null;
}

function Crumbs({ path }: { path: string[] }) {
  return (
    <nav
      className={c("files-crumbs")}
      aria-label={t("Folder")}
      data-testid="files-crumbs"
    >
      <Link to="/files">{t("My files")}</Link>
      {path.map((part, i) => (
        <span
          key={i}
          className={c("crumb")}
          data-help-private={!isKnownFolder(part) || undefined}
        >
          <span aria-hidden="true">›</span>
          {i === path.length - 1 ? (
            <span aria-current="page">{shownName(part)}</span>
          ) : (
            <Link to={filesHref(path.slice(0, i + 1))}>{shownName(part)}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}

/** "Recordings › Looper", the known folders translated. */
function placeText(path: readonly string[]) {
  return path.map(shownName).join(" › ");
}

/** The folders directly in `path` that hold no file (made with New folder), read again when the files change. */
function useEmptyFolders(
  store: FileStore,
  path: readonly string[],
  files: readonly FileEntry[] | null,
  made: ReadonlySet<string>,
): string[] {
  const [names, setNames] = useState<string[]>([]);
  const key = path.join("/");
  useEffect(() => {
    if (!files) return;
    let live = true;
    const inside = key ? key.split("/") : [];
    store.list(inside).then(
      (entries) => {
        if (!live) return;
        const full = new Set(
          files
            .filter(
              (file) =>
                file.path.length > inside.length &&
                startsWith(file.path, inside),
            )
            .map((file) => file.path[inside.length]!.toLowerCase()),
        );
        setNames(
          entries
            // The app's own folders (Recordings, Backups…) show only while they hold something; one of the
            // musician's own can be called the same.
            .filter(
              (entry) =>
                entry.kind === "folder" &&
                (!isKnownFolder(entry.name) ||
                  (inside.length > 0 && !isKnownFolder(inside[0]!)) ||
                  made.has(folderKey([...inside, entry.name]))) &&
                !full.has(entry.name.toLowerCase()),
            )
            .map((entry) => entry.name),
        );
      },
      () => {
        if (live) setNames([]);
      },
    );
    return () => {
      live = false;
    };
  }, [store, key, files, made]);
  return names;
}

/**
 * Adding files on My files: each into `into` (the folder dropped on or shown), or by its kind from the
 * top; never over a file already there (" (2)"). Says what happened when done.
 */
function useAddFiles(store: FileStore, refresh: () => void) {
  const [busy, setBusy] = useState(false);
  async function add(list: readonly File[], into: readonly string[]) {
    if (!list.length) return;
    setBusy(true);
    const added: FileEntry[] = [];
    const failed: string[] = [];
    for (const file of list) {
      try {
        const { folder, name } = placeAdded(file.name, file.type, into);
        added.push(await store.save(folder, name, file));
      } catch {
        failed.push(file.name);
      }
    }
    setBusy(false);
    refresh();
    const first = added[0];
    const done =
      added.length === 1 && first
        ? t("Added {name} to {folder}.", {
            name: first.name,
            folder: placeText(first.path),
          })
        : added.length > 1
          ? tn(added.length, "Added {count} file.", "Added {count} files.")
          : "";
    const problem = failed.length
      ? t("{names} couldn't be added.", { names: failed.join(", ") })
      : "";
    if (done || problem) showNotice([done, problem].filter(Boolean).join(" "));
  }
  return { add, busy };
}
