import { useBlocking } from "../../community/blocking";
import { sizeText } from "../../files/size-text";
import { t } from "../../i18n";
import { showNotice } from "../interaction/undo-and-retry/undo";
import {
  BETA_FEATURES,
  EFFORTS,
  LANGUAGES,
  PREFERRED_SOUNDS,
  THEME_MODES,
  type LanguageChoice,
  type UserSettings,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { usePageMeta } from "../page-meta";
import {
  clearGuestData,
  countAll,
  deleteAllLessons,
  deleteAllRoutines,
  deleteAllTools,
  deleteEverything,
  downloadExport,
  exportAll,
  importAll,
  parseExport,
} from "../../services/data";
import { useAi, useFreeOffer, useModels } from "../ai/ai";
import { AiUsage } from "../ai/free-ai";
import { BillingPanel, requestCreditRefund } from "../credits/Credits";
import { KeySettings } from "../ai/KeySettings";
import { OutputTimings } from "./OutputTimings";
import { InstrumentSounds } from "./InstrumentSounds";
import {
  clearStored,
  storedSongs,
  totalBytes,
} from "../../sandbox/media/stems/stored-songs";
import { StoredSongs } from "./StoredSongs";
import { ToolMemoryPanel } from "./ToolMemory";
import { deviceFiles } from "../../services/files/device-files";
import { zipBlobs } from "../../library/export/zip";
import { downloadBlob } from "../../services/files/download";
import { cloudName, FOR_EVERY_ACCOUNT } from "../../files/connect/cloud-name";
import {
  canPickFolder,
  driveHere,
  myFilesHere,
  savesToMyFiles as savesToFolder,
} from "../../files/flags";
import { endDriveKey, whyNotDelete } from "../../files/connect/account-files";
import { useConfirm } from "../interaction/dialogs/ConfirmDialog";
import { useServices } from "../services";
import {
  anonymizeComments,
  deletePublicProfile,
} from "../../services/community/public-profiles";
import { deleteAccountInOrder } from "../../services/account/delete-account";
import { unfinishedImport } from "../../services/account/unfinished-import";
import { noteAccountDeleted } from "../account/account-deleted";
import { toDateKey } from "../../services/practice/calendar/calendar";
import { explainError, plainMessage } from "../load-state";
import { useUserSettings } from "./settings";
import { ModelPicker } from "../../workshop/models/ModelPicker";
import { AUTO_MODEL, effortLevel, isAuto } from "../ai/ai-progress";
import { classes } from "../interaction/classes";
import styles from "./SettingsPage.module.css";
import { SETTINGS } from "./SettingsPage.messages";
import { Text } from "../text/RichText";
import { APP_BUILD, APP_BUILT_AT, IS_NATIVE } from "../../platform";
import { appVersionLabel } from "../banners/app-versions";
import { useAppVersion } from "../banners/use-app-version";
import { WEB_ONLY_BETA } from "../features";
import { MORE_NAV } from "../nav";
import { FEEDBACK_FORM } from "../feedback/feedback-form";
import { SignInButton } from "../account/SignInButton";
import { ActionError, useSignIn, useSignOut } from "../interaction/action";
import { Button, ButtonLink, Card, Field, Notice, PageHeader } from "../../ui";
import { BoundedNumber } from "../../ui/BoundedNumber";
import { feel } from "../../services/sound/haptics";
import {
  localize,
  browserLanguage,
  LANGUAGE_NAMES,
  LANGUAGE_TAGS,
} from "../../i18n";
import { settingsScene } from "../../art/pages";
import { FromMyFiles } from "../../files/opening/pick";

/** What Import opens: a backup made with Export everything. */
const BACKUP_ACCEPT = ".json,application/json";

const c = classes(styles);

type Status =
  | { kind: "idle" }
  | { kind: "busy"; message: string }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

let languageChosenAt = 0;
/** A new language draws the page again, with a new list in place of the one in use: the keyboard stays on it. */
const languageSelect = (select: HTMLSelectElement | null) => {
  if (!select || Date.now() - languageChosenAt > 10_000) return;
  languageChosenAt = 0;
  select.focus({ preventScroll: true });
};

/** The musician's preferences and data: account, practice defaults, AI, appearance, export and delete. */
export function SettingsPage() {
  const T = localize(SETTINGS);
  const { signIn, error: signInError } = useSignIn();
  const signingOut = useSignOut();
  const SECTIONS = Object.entries(T.nav.sections);
  const services = useServices();
  const { user, auth } = services;
  const { settings, update } = useUserSettings();
  const { unblock } = useBlocking();
  // The app only: "Practice Lab Music <version> (<build>)" in About.
  const appVersion = useAppVersion();
  // Everywhere but an app build without the file library.
  const filesHere = myFilesHere();
  /** Whether a save goes into My files (the app's folder, or a folder picked on the website), for the wording. */
  const savesToMyFiles = () => filesHere && (IS_NATIVE || savesToFolder());
  // The app's phone layout has no sidebar, so the beta pages that are on open from here. Not Live lessons,
  // which the app leaves out (it can still be on from the website).
  const betaPages = IS_NATIVE
    ? MORE_NAV.filter(
        (item) =>
          item.beta &&
          settings.betaFeatures.includes(item.beta) &&
          !(WEB_ONLY_BETA as readonly string[]).includes(item.beta),
      )
    : [];
  const ai = useAi();
  const freeOffer = useFreeOffer();
  const models = useModels();
  // The full model list is only for people paying with their own key (U6); prices likewise.
  const pickerAccess =
    ai.payer === "key" && ai.keySource !== "none"
      ? "key"
      : ai.payer === "credits"
        ? "credits"
        : "free";
  const navigate = useNavigate();
  // Plan & billing is its own view (/settings#billing): the rest of Settings is hidden while it's open.
  // The app sells nothing and shows no billing (docs/plans/phone-apps/capacitor-app.md, "Payments").
  const location = useLocation();
  const billing = !IS_NATIVE && location.hash === "#billing";
  useEffect(() => {
    if (billing) window.scrollTo(0, 0);
  }, [billing]);
  // A link to one section (the sidebar's More → /settings#beta) lands on it: the router doesn't scroll.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id || id === "billing") return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.key]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  /** Counts Clear this device, so the list of separated songs is read again. */
  const [cleared, setCleared] = useState(0);
  const importInput = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useConfirm();
  usePageMeta(T.meta.title, T.meta.description, { index: false });

  const stores = services;
  // Files kept in this browser (Download your files), counted without reading them.
  const [files, setFiles] = useState<{ count: number; bytes: number } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    deviceFiles(services)
      .then((list) => {
        if (live)
          setFiles({
            count: list.length,
            bytes: list.reduce((sum, file) => sum + file.size, 0),
          });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [services]);
  const set =
    <K extends keyof UserSettings>(key: K) =>
    (value: UserSettings[K]) =>
      update({ [key]: value } as Partial<UserSettings>);

  async function run(message: string, task: () => Promise<string>) {
    setStatus({ kind: "busy", message });
    try {
      setStatus({ kind: "done", message: await task() });
    } catch (error) {
      setStatus({ kind: "error", message: plainMessage(error) });
    }
  }

  /** What a question is asked about: when it can't be read the press says so, and nothing is asked. */
  async function orSay<T>(read: () => Promise<T>): Promise<T | null> {
    try {
      return await read();
    } catch (error) {
      setStatus({ kind: "error", message: explainError(error) });
      return null;
    }
  }

  async function confirmDelete(
    what: string,
    action: string,
    task: () => Promise<void>,
    /** What else goes with it, or isn't in an export. */
    also: string[] = [],
  ) {
    const ok = await confirm({
      title: `${action}?`,
      body: (
        <>
          <p>{T.danger.confirmBulk(what, user.isGuest)}</p>
          {also.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </>
      ),
      action,
    });
    if (!ok) return;
    await run(T.danger.deleting, async () => {
      await task();
      return T.danger.deleted(what);
    });
  }

  /** Signed in: stop every link shared with students (and their recaps) before the routines go. */
  const db = services.db;
  const unshareAllRoutines =
    db && !user.isGuest
      ? async () => {
          await (
            await import("../../services/practice/routines/shared-routines")
          ).unshareAll(db, user.id);
        }
      : undefined;

  async function deleteAccount() {
    // Deleting needs a fresh Google sign-in; set its popup up now so it opens on the confirming click.
    auth.preparePopup();
    // Files that are only in this browser, when Google Drive is or was connected.
    const files = await orSay(async () => ({ stop: await whyNotDelete() }));
    if (!files) return;
    if (files.stop) {
      showNotice(files.stop.message);
      if (files.stop.openFiles) navigate("/files");
      return;
    }
    const counts = await orSay(() => countAll(stores));
    if (!counts) return;
    const songs = await storedSongs().catch(() => []);
    const text = T.danger.accountConfirm;
    const ok = await confirm({
      title: text.title,
      body: (
        <>
          <p>{text.intro}</p>
          <ul>
            {text.items(counts).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {(IS_NATIVE ? text.afterApp : text.after).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {songs.length > 0 && <p>{text.songsStay}</p>}
        </>
      ),
      action: text.action,
      typeToConfirm: text.typeToConfirm,
    });
    if (!ok) return;
    // No await between the confirming click and deleteAccountInOrder: it asks for the fresh sign-in
    // first, and phones and Safari only open that popup within the click. Nothing is deleted before it.
    await run(T.danger.deletingAccount, async () => {
      await deleteAccountInOrder({
        confirmSignIn: () => auth.confirmRecentSignIn(),
        deleteData: [
          () =>
            deleteEverything(stores, {
              repository: services.community,
              uid: user.id,
              unshare: unshareAllRoutines,
            }),
          () => services.profiles.remove(user.id),
          // What this account left with other people: E2 (Bryan, 20 December 2026).
          ...(db
            ? [
                () => deletePublicProfile(db, user.id),
                () => anonymizeComments(db, user.id),
                async () =>
                  (
                    await import("../../services/practice/routines/shared-routines")
                  ).deleteSentRecaps(db, user.id),
                async () =>
                  (await import("../../services/lessons/live")).deleteMyRooms(
                    db,
                    user.id,
                  ),
              ]
            : []),
          // Last: once Drive is disconnected, its files count as only here if the deletion has to be tried again.
          () => endDriveKey(driveHere()),
        ],
        // Decision 13: unused credit is refunded when an account is deleted (set aside here, refunded in
        // Stripe). It needs the ID token, so it's filed while the account still exists.
        requestRefund: async () => {
          await requestCreditRefund(await auth.idToken(), "account_deleted");
        },
        deleteUser: () => auth.deleteAccount(),
      });
      noteAccountDeleted();
      navigate("/");
      return T.danger.accountDeleted;
    });
  }

  async function clearDevice() {
    const { device } = services;
    const counts = await orSay(() =>
      countAll({ ...device, settings: device.settings }),
    );
    if (!counts) return;
    const songs = await orSay(storedSongs);
    if (!songs) return;
    const going = songs.filter((song) => !song.waits);
    const ok = await confirm({
      title: T.data.clearConfirm.title,
      body: (
        <>
          <p>{T.data.clearConfirm.body(counts)}</p>
          {T.data
            .clearSongs(
              going.length,
              songs.length - going.length,
              sizeText(totalBytes(going)),
            )
            .map((line) => (
              <p key={line}>{line}</p>
            ))}
        </>
      ),
      action: T.data.clearConfirm.action,
    });
    if (!ok) return;
    await run(T.data.clearing, async () => {
      await clearGuestData(device);
      try {
        await clearStored();
      } finally {
        setCleared((times) => times + 1);
      }
      return T.data.cleared;
    });
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    if (importInput.current) importInput.current.value = "";
    await run(T.data.reading, async () => {
      const text = await file.text();
      const data = parseExport(text);
      const unfinished = unfinishedImport(user.id, text);
      const counts = await importAll(
        stores,
        data,
        (message) => setStatus({ kind: "busy", message }),
        unfinished,
      );
      unfinished.end();
      return T.data.imported(counts);
    });
  }

  return (
    <main className={c("page settings-page")}>
      {billing ? (
        <>
          <div>
            <Link
              to="/settings"
              className={c("muted small")}
              data-testid="billing-back"
            >
              {T.backToSettings}
            </Link>
          </div>
          <BillingPanel />
        </>
      ) : (
        <>
          <PageHeader
            glow="marigold"
            art={settingsScene}
            size="small"
            title={T.title}
            lede={
              <>
                {user.isGuest
                  ? IS_NATIVE
                    ? T.savedGuestApp
                    : T.savedGuest
                  : T.savedAccount}{" "}
                {T.savesAsYouGo}
              </>
            }
          />
          <div className={c("settings-layout")}>
            <nav className={c("settings-nav")} aria-label={T.nav.label}>
              {SECTIONS.filter(([id]) => !(IS_NATIVE && id === "ai")).map(
                ([id, label]) => (
                  <a key={id} href={`#${id}`}>
                    {label}
                  </a>
                ),
              )}
              {!IS_NATIVE && !user.isGuest && (
                <Link
                  to={{ hash: "billing" }}
                  className={c("settings-nav-billing")}
                  data-testid="nav-billing"
                >
                  {T.nav.billing}
                </Link>
              )}
            </nav>

            <div className={c("settings-sections")}>
              <Card
                as="section"
                id="account"
                className={c("settings-section")}
                aria-labelledby="account-title"
              >
                <h2 id="account-title">{T.account.title}</h2>
                {user.isGuest ? (
                  auth.canSignIn && IS_NATIVE ? (
                    // The app: a real button, not only a link in the sentence (Bryan couldn't find it).
                    <>
                      <p>
                        {T.account.guestBefore} {T.account.signIn}{" "}
                        {T.account.guestAfter}
                      </p>
                      <SignInButton className={c("sign-in-button")} />
                    </>
                  ) : auth.canSignIn ? (
                    <>
                      <p>
                        {T.account.guestBefore}{" "}
                        <Button variant="link" onClick={() => void signIn()}>
                          {T.account.signIn}
                        </Button>{" "}
                        {T.account.guestAfter}
                      </p>
                      <ActionError error={signInError} />
                    </>
                  ) : (
                    <p className={c("muted")}>{T.account.noAccounts}</p>
                  )
                ) : (
                  <>
                    <div className={c("profile")} data-help-private>
                      {user.photoUrl && (
                        <img
                          src={user.photoUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div>
                        <strong>{user.name}</strong>
                        {user.email && (
                          <div className={c("muted small")}>{user.email}</div>
                        )}
                        <div className={c("muted small")}>
                          {T.account.profileNote}
                        </div>
                      </div>
                    </div>
                    <div className={c("row")}>
                      <Button
                        disabled={signingOut.busy}
                        onClick={() => void signingOut.signOut()}
                      >
                        {T.account.signOut}
                      </Button>
                      <a href="#danger" className={c("muted small")}>
                        {T.account.deleteLink}
                      </a>
                    </div>
                    <ActionError error={signingOut.error} />
                  </>
                )}
                {settings.blockedPeople.length > 0 && (
                  <div data-testid="blocked-people">
                    <strong>{T.blocked.title}</strong>
                    <p className={c("muted small")}>{T.blocked.intro}</p>
                    <ul className={c("blocked-list")}>
                      {settings.blockedPeople.map((person) => (
                        <li key={person.uid}>
                          <span>{person.name || t("Someone")}</span>
                          <Button
                            variant="link"
                            onClick={() => void unblock(person.uid)}
                          >
                            {T.blocked.unblock}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>

              <Card
                as="section"
                id="practice"
                className={c("settings-section")}
                aria-labelledby="practice-title"
              >
                <h2 id="practice-title">{T.practice.title}</h2>
                <p className={c("muted small applies")}>{T.practice.applies}</p>
                <div className={c("settings-grid")}>
                  <label className="field">
                    <span className="field-label">{T.practice.tempo}</span>
                    <div className={c("row")}>
                      <select
                        aria-label={T.practice.tempo}
                        value={settings.defaultTempo === null ? "" : "custom"}
                        data-testid="pref-tempo-mode"
                        onChange={(event) =>
                          set("defaultTempo")(
                            event.target.value
                              ? (settings.defaultTempo ?? 70)
                              : null,
                          )
                        }
                      >
                        <option value="">{T.practice.toolsOwn}</option>
                        <option value="custom">{T.practice.tempoCustom}</option>
                      </select>
                      {settings.defaultTempo !== null && (
                        <BoundedNumber
                          min={40}
                          max={300}
                          value={settings.defaultTempo}
                          aria-label={T.practice.tempoBpm}
                          data-testid="pref-tempo"
                          onCommit={(tempo) => set("defaultTempo")(tempo)}
                        />
                      )}
                    </div>
                  </label>
                  <Field label={T.practice.clef}>
                    <select
                      value={settings.clef ?? ""}
                      data-testid="pref-clef"
                      onChange={(event) =>
                        set("clef")(
                          (event.target.value || null) as UserSettings["clef"],
                        )
                      }
                    >
                      <option value="">{T.practice.toolsOwn}</option>
                      <option value="treble">{T.practice.clefs.treble}</option>
                      <option value="bass">{T.practice.clefs.bass}</option>
                    </select>
                  </Field>
                  <Field label={T.practice.sound}>
                    <select
                      value={settings.sound ?? ""}
                      data-testid="pref-sound"
                      onChange={(event) =>
                        set("sound")(
                          (event.target.value || null) as UserSettings["sound"],
                        )
                      }
                    >
                      <option value="">{T.practice.toolsOwn}</option>
                      {PREFERRED_SOUNDS.map((sound) => (
                        <option key={sound} value={sound}>
                          {T.practice.sounds[sound]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={T.practice.timer}>
                    <select
                      value={settings.timerMode}
                      onChange={(event) =>
                        set("timerMode")(
                          event.target.value as UserSettings["timerMode"],
                        )
                      }
                    >
                      <option value="count-down">
                        {T.practice.timerModes["count-down"]}
                      </option>
                      <option value="count-up">
                        {T.practice.timerModes["count-up"]}
                      </option>
                    </select>
                  </Field>
                </div>
              </Card>

              <Card
                as="section"
                id="appearance"
                className={c("settings-section")}
                aria-labelledby="appearance-title"
              >
                <h2 id="appearance-title">{T.appearance.title}</h2>
                <div className={c("settings-grid")}>
                  <Field label={T.appearance.language}>
                    <select
                      value={settings.language}
                      ref={languageSelect}
                      data-testid="pref-language"
                      onChange={(event) => {
                        languageChosenAt = Date.now();
                        set("language")(event.target.value as LanguageChoice);
                      }}
                    >
                      <option value="auto">
                        {T.appearance.languageAuto(
                          LANGUAGE_NAMES[browserLanguage()],
                        )}
                      </option>
                      {LANGUAGES.map((language) => (
                        <option
                          key={language}
                          value={language}
                          lang={LANGUAGE_TAGS[language]}
                        >
                          {LANGUAGE_NAMES[language]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <fieldset className={c("choice-group")}>
                    <legend>{T.appearance.theme}</legend>
                    {THEME_MODES.map((mode) => (
                      <label key={mode} className={c("inline")}>
                        <input
                          type="radio"
                          name="theme"
                          checked={settings.theme === mode}
                          onChange={() => set("theme")(mode)}
                        />
                        {T.appearance.themes[mode]}
                      </label>
                    ))}
                  </fieldset>
                  <label className={c("inline")}>
                    <input
                      type="checkbox"
                      checked={settings.compactLibrary}
                      data-testid="pref-compact"
                      onChange={(event) => {
                        feel("switch");
                        set("compactLibrary")(event.target.checked);
                      }}
                    />
                    {T.appearance.compact}
                  </label>
                  <label className={c("inline")}>
                    <input
                      type="checkbox"
                      checked={settings.pageTips}
                      data-testid="pref-page-tips"
                      onChange={(event) => {
                        feel("switch");
                        set("pageTips")(event.target.checked);
                      }}
                    />
                    <span>
                      {T.appearance.pageTips}
                      {settings.pageTips && settings.hiddenTips.length > 0 && (
                        <>
                          {" · "}
                          <Button
                            variant="link"
                            data-testid="pref-tips-reset"
                            onClick={() => update({ hiddenTips: [] })}
                          >
                            {T.appearance.showHidden(
                              settings.hiddenTips.length,
                            )}
                          </Button>
                        </>
                      )}
                    </span>
                  </label>
                  <p className={c("muted small")}>
                    <Text>{T.appearance.guides}</Text>
                  </p>
                </div>
              </Card>

              {/* The app leaves AI out altogether, so it has nothing to set here. */}
              {!IS_NATIVE && (
                <Card
                  as="section"
                  id="ai"
                  className={c("settings-section")}
                  aria-labelledby="ai-title"
                >
                  <h2 id="ai-title">{T.ai.title}</h2>
                  <label className={c("ai-off")} data-testid="pref-ai-off-row">
                    <input
                      type="checkbox"
                      checked={settings.aiOff}
                      data-testid="pref-ai-off"
                      onChange={(event) => {
                        feel("switch");
                        set("aiOff")(event.target.checked);
                      }}
                    />
                    <span>
                      <Text>{T.ai.noAi}</Text>
                    </span>
                  </label>
                  {!settings.aiOff && (
                    <>
                      <p className={c("muted small applies")}>{T.ai.applies}</p>
                      {ai.keySource === "none" && (ai.free || freeOffer) && (
                        <p
                          className={c("muted small")}
                          data-testid="settings-free-ai"
                        >
                          {T.ai.freeModels}
                        </p>
                      )}
                      <AiUsage kind="build" explain={false} />
                      {/* With no way to pay for either, both lines would say the same thing: say it once. */}
                      {!(
                        ai.toolSource === "none" &&
                        ai.assistSource === "none" &&
                        ai.freeMessage === ai.assistMessage
                      ) && <AiUsage kind="assist" />}
                      <div className={c("settings-grid")}>
                        <Field label={T.ai.instrument}>
                          <input
                            type="text"
                            maxLength={40}
                            value={settings.instrument}
                            placeholder={T.ai.instrumentPlaceholder}
                            data-testid="pref-instrument"
                            onChange={(event) =>
                              set("instrument")(event.target.value)
                            }
                          />
                        </Field>
                        <div className="field">
                          <span className="field-label">{T.ai.model}</span>
                          <ModelPicker
                            models={models}
                            value={ai.model}
                            onChange={ai.setModel}
                            label={T.ai.model}
                            testId="pref-model"
                            access={pickerAccess}
                          />
                        </div>
                      </div>
                      <Field
                        label={T.ai.aboutYou}
                        hint={T.ai.aboutYouNote(
                          500 - settings.generationInstructions.length,
                        )}
                      >
                        <textarea
                          rows={3}
                          maxLength={500}
                          value={settings.generationInstructions}
                          data-testid="pref-instructions"
                          placeholder={T.ai.aboutYouPlaceholder}
                          onChange={(event) =>
                            set("generationInstructions")(event.target.value)
                          }
                        />
                      </Field>
                      <details
                        className={c("own-key")}
                        data-testid="pref-own-key"
                      >
                        <summary>{T.ai.ownKey}</summary>
                        <div className={c("own-key-body")}>
                          <h3>{T.ai.key}</h3>
                          <KeySettings
                            inline
                            savedKey={ai.key.saved}
                            server={ai.key.server}
                            onSave={ai.key.save}
                            payer={settings.aiPayer ?? null}
                            onRemove={ai.key.remove}
                          />
                          <div className="field">
                            <span className="field-label">
                              {T.ai.plannerModel}
                            </span>
                            <ModelPicker
                              models={models}
                              value={settings.plannerModel ?? AUTO_MODEL}
                              onChange={(id) =>
                                set("plannerModel")(
                                  isAuto(id) ? null : id || null,
                                )
                              }
                              label={T.ai.plannerModel}
                              testId="pref-planner-model"
                              access={pickerAccess}
                            />
                          </div>
                          <Field label={T.ai.effort}>
                            <select
                              value={ai.effort}
                              data-testid="pref-effort"
                              onChange={(event) =>
                                ai.setEffort(
                                  event.target
                                    .value as (typeof EFFORTS)[number],
                                )
                              }
                            >
                              {EFFORTS.map((effort) => (
                                <option key={effort} value={effort}>
                                  {effortLevel(effort)}
                                </option>
                              ))}
                            </select>
                          </Field>
                        </div>
                      </details>
                    </>
                  )}
                </Card>
              )}

              <Card
                as="section"
                id="sounds"
                className={c("settings-section")}
                aria-labelledby="sounds-title"
              >
                <h2 id="sounds-title">{T.sounds.title}</h2>
                <InstrumentSounds />
              </Card>

              <Card
                as="section"
                id="timing"
                className={c("settings-section")}
                aria-labelledby="timing-title"
                data-testid="settings-timing"
              >
                <h2 id="timing-title">{T.timing.title}</h2>
                <OutputTimings />
              </Card>

              <Card
                as="section"
                id="data"
                className={c("settings-section")}
                aria-labelledby="data-title"
              >
                <h2 id="data-title">{T.data.title}</h2>
                <div className={c("data-actions")}>
                  {filesHere && (
                    <div>
                      <strong>{T.data.myFilesTitle}</strong>
                      <p className={c("muted small")}>
                        {IS_NATIVE
                          ? T.data.myFilesBodyApp
                          : canPickFolder()
                            ? T.data.myFilesBody
                            : t(
                                "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.",
                                { cloud: cloudName(FOR_EVERY_ACCOUNT[0]!) },
                              )}
                      </p>
                      <ButtonLink to="/files" data-testid="settings-my-files">
                        {T.data.myFilesButton}
                      </ButtonLink>
                    </div>
                  )}
                  <div>
                    <strong>{T.data.exportTitle}</strong>
                    <p className={c("muted small")}>{T.data.exportBody}</p>
                    <Button
                      data-testid="export-all"
                      onClick={() =>
                        void run(T.data.exporting, async () => {
                          const why = downloadExport(await exportAll(stores));
                          if (why) throw new Error(T.data.exportedTooBig(why));
                          return savesToMyFiles()
                            ? T.data.exportedToFiles
                            : T.data.exported;
                        })
                      }
                    >
                      {T.data.exportButton}
                    </Button>
                  </div>
                  {files && files.count > 0 && (
                    <div>
                      <strong>{T.data.filesTitle}</strong>
                      <p className={c("muted small")}>
                        {T.data.filesBody(files.count, sizeText(files.bytes))}
                      </p>
                      <Button
                        data-testid="download-files"
                        onClick={() =>
                          void run(T.data.zipping, async () => {
                            const zip = await zipBlobs(
                              await deviceFiles(services),
                            );
                            downloadBlob(
                              `Practice Lab files ${toDateKey(new Date())}.zip`,
                              zip,
                            );
                            return savesToMyFiles()
                              ? T.data.zippedToFiles
                              : T.data.zipped;
                          })
                        }
                      >
                        {T.data.filesButton}
                      </Button>
                    </div>
                  )}
                  <div>
                    <strong>{T.data.importTitle}</strong>
                    <p className={c("muted small")}>{T.data.importBody}</p>
                    <Button onClick={() => importInput.current?.click()}>
                      {T.data.importButton}
                    </Button>
                    <input
                      ref={importInput}
                      type="file"
                      accept={BACKUP_ACCEPT}
                      hidden
                      data-testid="import-all"
                      onChange={(event) =>
                        void onImport(event.target.files?.[0])
                      }
                    />{" "}
                    <FromMyFiles
                      accept={BACKUP_ACCEPT}
                      size="md"
                      testId="import-from-my-files"
                      onFile={(file) => void onImport(file)}
                    />
                  </div>
                  <ToolMemoryPanel />
                  <StoredSongs key={cleared} />
                  {!user.isGuest && (
                    <div>
                      <strong>{T.data.clearTitle}</strong>
                      <p className={c("muted small")}>{T.data.clearBody}</p>
                      <Button onClick={() => void clearDevice()}>
                        {T.data.clearButton}
                      </Button>
                    </div>
                  )}
                </div>
              </Card>

              <Card
                as="section"
                id="beta"
                className={c("settings-section")}
                aria-labelledby="beta-title"
                data-testid="beta-features"
              >
                <h2 id="beta-title">{T.beta.title}</h2>
                <p className={c("muted small")}>
                  {IS_NATIVE ? T.beta.introApp : T.beta.intro}
                </p>
                <div className={c("settings-grid")}>
                  {BETA_FEATURES.filter(
                    (name) =>
                      !IS_NATIVE ||
                      !(WEB_ONLY_BETA as readonly string[]).includes(name),
                  ).map((name) => (
                    <label key={name} className={c("inline")}>
                      <input
                        type="checkbox"
                        checked={settings.betaFeatures.includes(name)}
                        data-testid={`beta-${name}`}
                        onChange={(event) => {
                          // A switch: a tick you can feel in the app (services/sound/haptics.ts).
                          feel("switch");
                          set("betaFeatures")(
                            event.target.checked
                              ? BETA_FEATURES.filter(
                                  (n) =>
                                    n === name ||
                                    settings.betaFeatures.includes(n),
                                )
                              : settings.betaFeatures.filter((n) => n !== name),
                          );
                        }}
                      />
                      <span>
                        <strong>{T.beta.features[name].label}</strong>
                        <span className={c("muted small")}>
                          {" "}
                          — {T.beta.features[name].body}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                {betaPages.length > 0 && (
                  <div className="row" data-testid="beta-open">
                    {betaPages.map((item) => (
                      <ButtonLink key={item.to} to={item.to}>
                        {T.beta.open(t(item.label))}
                      </ButtonLink>
                    ))}
                  </div>
                )}
              </Card>

              <Card
                as="section"
                id="danger"
                className={c("settings-section danger-zone")}
                aria-labelledby="danger-title"
              >
                <h2 id="danger-title">{T.danger.title}</h2>
                <p className={c("muted small")}>{T.danger.intro}</p>
                <div className={c("data-actions")}>
                  <div>
                    <strong>{T.danger.bulkTitle}</strong>
                    <p className={c("muted small")}>{T.danger.bulkBody}</p>
                    <div className={c("row")}>
                      <Button
                        variant="danger"
                        data-testid="delete-tools"
                        onClick={() =>
                          void confirmDelete(
                            T.danger.bulk.tools.what,
                            T.danger.bulk.tools.action,
                            () =>
                              deleteAllTools(stores, {
                                repository: services.community,
                                uid: user.id,
                              }),
                            [
                              ...(user.isGuest
                                ? []
                                : [T.danger.bulk.tools.published]),
                              // As long as that button is there.
                              ...(files?.count
                                ? [T.danger.bulk.tools.files]
                                : []),
                            ],
                          )
                        }
                      >
                        {T.danger.bulk.tools.action}
                      </Button>
                      <Button
                        variant="danger"
                        data-testid="delete-lessons"
                        onClick={() =>
                          void confirmDelete(
                            T.danger.bulk.lessons.what,
                            T.danger.bulk.lessons.action,
                            () =>
                              deleteAllLessons(stores, {
                                account: !user.isGuest,
                              }),
                          )
                        }
                      >
                        {T.danger.bulk.lessons.action}
                      </Button>
                      <Button
                        variant="danger"
                        data-testid="delete-routines"
                        onClick={() =>
                          void confirmDelete(
                            T.danger.bulk.routines.what,
                            T.danger.bulk.routines.action,
                            () => deleteAllRoutines(stores, unshareAllRoutines),
                            unshareAllRoutines
                              ? [T.danger.bulk.routines.shared]
                              : [],
                          )
                        }
                      >
                        {T.danger.bulk.routines.action}
                      </Button>
                    </div>
                  </div>
                  {!user.isGuest && (
                    <div>
                      <strong>{T.danger.accountTitle}</strong>
                      <p className={c("muted small")}>{T.danger.accountBody}</p>
                      <Button
                        variant="danger"
                        data-testid="delete-account"
                        onClick={() => void deleteAccount()}
                      >
                        {T.danger.accountButton}
                      </Button>
                    </div>
                  )}
                </div>
              </Card>

              {!IS_NATIVE && !user.isGuest && (
                <Card
                  as={Link}
                  interactive
                  to={{ hash: "billing" }}
                  className={c("billing-link")}
                  data-testid="open-billing"
                >
                  <span>
                    <strong>{T.billingLink.title}</strong>
                    <span className={c("muted small")}>
                      {T.billingLink.body}
                    </span>
                  </span>
                  <span aria-hidden="true">→</span>
                </Card>
              )}

              {/* The app has no site footer, so its About, Guides, terms and privacy links live here. */}
              {IS_NATIVE && (
                <Card
                  as="section"
                  id="about"
                  className={c("settings-section")}
                  aria-labelledby="about-title"
                  data-testid="app-about"
                >
                  <h2 id="about-title">{t("About")}</h2>
                  <nav
                    className={c("app-links")}
                    aria-label={t("About Practice Lab")}
                  >
                    <Link to="/about">{t("About Practice Lab")}</Link>
                    <Link to="/guides">{t("Guides")}</Link>
                    {FEEDBACK_FORM && (
                      <Link to="/feedback" state={{ from: "/settings" }}>
                        {t("Send feedback")}
                      </Link>
                    )}
                    <Link to="/terms">{t("Terms of use")}</Link>
                    <Link to="/privacy">{t("Privacy policy")}</Link>
                  </nav>
                  {appVersion && (
                    <p className={c("muted small")} data-testid="app-version">
                      {appVersionLabel(appVersion)}
                    </p>
                  )}
                  {APP_BUILD && (
                    <p className={c("muted small")} data-testid="app-build">
                      {T.appBuild(APP_BUILD, APP_BUILT_AT)}
                    </p>
                  )}
                </Card>
              )}

              {dialog}
              {status.kind !== "idle" && (
                <Notice
                  tone={
                    status.kind === "error"
                      ? "bad"
                      : status.kind === "done"
                        ? "good"
                        : "info"
                  }
                  className={c("settings-status")}
                  role={status.kind === "error" ? "alert" : "status"}
                  data-testid="settings-status"
                >
                  {status.kind === "error"
                    ? T.failed(status.message)
                    : status.message}
                </Notice>
              )}
              <p className={c("muted small")}>
                <Text>{T.feedback}</Text>
              </p>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
