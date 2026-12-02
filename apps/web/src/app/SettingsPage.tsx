import { DEFAULT_PLANNER_MODEL, EFFORTS, PREFERRED_SOUNDS, THEME_MODES, type UserSettings } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { usePageMeta } from "./page-meta";
import { countAll, deleteAllLessons, deleteAllRoutines, deleteAllTools, deleteEverything, downloadExport, exportAll, importAll, parseExport } from "../services/data";
import { useAi } from "./ai";
import { AiUsage } from "./free-ai";
import { BillingPanel, requestCreditRefund } from "./Credits";
import { KeySettings } from "./KeySettings";
import { LatencySettings } from "./LatencySettings";
import { useConfirm } from "./ConfirmDialog";
import { useServices } from "./services";
import { deletePublicProfile } from "../services/public-profiles";
import { useUserSettings } from "./settings";
import { ModelGuide, ModelSelect } from "../workshop/ModelGuide";
import { guideFor } from "../workshop/model-guide";
import { classes } from "./classes";
import styles from "./SettingsPage.module.css";

const c = classes(styles);

const SECTIONS = [["account", "Account"], ["practice", "Practice"], ["ai", "AI"], ["appearance", "Appearance"], ["data", "Your data"], ["danger", "Delete"]] as const;
const SOUND_NAMES: Record<(typeof PREFERRED_SOUNDS)[number], string> = {
  piano: "Piano", "electric-piano": "Electric piano", organ: "Organ", "nylon-guitar": "Nylon guitar", strings: "Strings", violin: "Violin", flute: "Flute", "alto-sax": "Alto sax",
};
const THEME_NAMES: Record<(typeof THEME_MODES)[number], string> = { light: "Light", dark: "Dark", system: "Same as my device" };

type Status = { kind: "idle" } | { kind: "busy"; message: string } | { kind: "done"; message: string } | { kind: "error"; message: string };

/** The musician's preferences and data: account, practice defaults, AI, appearance, export and delete. */
export function SettingsPage() {
  const services = useServices();
  const { user, auth } = services;
  const { settings, update } = useUserSettings();
  const ai = useAi();
  const navigate = useNavigate();
  // Plan & billing is its own view (/settings#billing): the rest of Settings is hidden while it's open.
  const billing = useLocation().hash === "#billing";
  useEffect(() => { if (billing) window.scrollTo(0, 0); }, [billing]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const importInput = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useConfirm();
  usePageMeta("Settings | Practice Lab", "Your Practice Lab preferences.", { index: false });

  const stores = { tools: services.tools, progress: services.progress, lessons: services.lessons, routines: services.routines, sessions: services.sessions, settings: services.settings, calendar: services.calendar, excerpts: services.excerpts };
  const set = <K extends keyof UserSettings>(key: K) => (value: UserSettings[K]) => update({ [key]: value } as Partial<UserSettings>);

  async function run(message: string, task: () => Promise<string>) {
    setStatus({ kind: "busy", message });
    try {
      setStatus({ kind: "done", message: await task() });
    } catch (error) {
      setStatus({ kind: "error", message: (error as Error).message });
    }
  }

  async function confirmDelete(what: string, action: string, task: () => Promise<void>) {
    const ok = await confirm({
      title: `${action}?`,
      body: <p>This deletes {what}{user.isGuest ? " from this browser" : " from your account on every device"}. It can't be undone. Export first if you might want it back.</p>,
      action,
    });
    if (!ok) return;
    await run("Deleting…", async () => { await task(); return `Deleted ${what}.`; });
  }

  async function deleteAccount() {
    const counts = await countAll(stores);
    const ok = await confirm({
      title: "Delete your account?",
      body: (
        <>
          <p>This deletes your account and everything in it:</p>
          <ul>
            <li>{counts.tools} tools with all their versions and saved progress</li>
            <li>{counts.lessons} lessons, {counts.routines} routines and {counts.sessions} practice sessions</li>
            <li>Your settings, and anything you published or reviewed in the community</li>
          </ul>
          <p>It can't be undone. Your OpenRouter key stays in this browser until you remove it.</p>
          <p>Any unused credits you bought are refunded to the card you paid with.</p>
        </>
      ),
      action: "Delete my account",
      typeToConfirm: "DELETE",
    });
    if (!ok) return;
    await run("Deleting your account…", async () => {
      // Decision 13: unused credit is refunded when an account is deleted (set aside here, refunded in Stripe).
      await requestCreditRefund(await auth.idToken().catch(() => null), "account_deleted").catch(() => null);
      await deleteEverything(stores, { repository: services.community, uid: user.id });
      await services.profiles.remove(user.id);
      if (services.db) await deletePublicProfile(services.db, user.id).catch(() => {});
      await auth.deleteAccount();
      navigate("/");
      return "Your account was deleted.";
    });
  }

  async function clearDevice() {
    const { device } = services;
    const counts = await countAll({ ...device, settings: device.settings });
    const ok = await confirm({
      title: "Clear this device's guest data?",
      body: <p>This removes what this browser kept from before you signed in: {counts.tools} tools, {counts.lessons} lessons and {counts.routines} routines. Your account isn't affected, and your OpenRouter key stays.</p>,
      action: "Clear device data",
    });
    if (!ok) return;
    await run("Clearing…", async () => {
      await deleteAllTools(device);
      await deleteAllLessons(device);
      await deleteAllRoutines(device);
      return "Cleared this device's guest data.";
    });
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    if (importInput.current) importInput.current.value = "";
    await run("Reading the file…", async () => {
      const data = parseExport(await file.text());
      const counts = await importAll(stores, data, (message) => setStatus({ kind: "busy", message }));
      return `Imported ${counts.tools} tools, ${counts.lessons} lessons, ${counts.routines} routines, ${counts.sessions} sessions and ${counts.weeks} planned weeks${counts.skipped ? ` (${counts.skipped} already here, skipped)` : ""}.`;
    });
  }

  return (
    <main className={c("page settings-page")}>
      {billing ? (
        <>
          <div>
            <Link to="/settings" className={c("muted small")} data-testid="billing-back">← All settings</Link>
          </div>
          <BillingPanel />
        </>
      ) : (
      <>
      <div>
        <h1>Settings</h1>
        <p className={c("muted")}>
          {user.isGuest ? "Saved in this browser." : "Saved to your account, so they follow you to any device."}{" "}
          Changes save as you make them.
        </p>
      </div>
      <div className={c("settings-layout")}>
        <nav className={c("settings-nav")} aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          {!user.isGuest && <Link to={{ hash: "billing" }} className={c("settings-nav-billing")} data-testid="nav-billing">Plan &amp; billing</Link>}
        </nav>

        <div className={c("settings-sections")}>
          <section id="account" className={c("settings-section")} aria-labelledby="account-title">
            <h2 id="account-title">Account</h2>
            {user.isGuest ? (
              auth.canSignIn ? (
                <p>
                  You're using Practice Lab without an account. <button type="button" className={c("link")} onClick={() => void auth.signIn().catch(() => {})}>Sign in with Google</button>{" "}
                  to keep your tools, lessons, routines and settings in your account and publish to the community.
                </p>
              ) : (
                <p className={c("muted")}>Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.</p>
              )
            ) : (
              <>
                <div className={c("profile")}>
                  {user.photoUrl && <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" />}
                  <div>
                    <strong>{user.name}</strong>
                    {user.email && <div className={c("muted small")}>{user.email}</div>}
                    <div className={c("muted small")}>Your name and photo come from Google. Practice Lab doesn't keep a separate profile.</div>
                  </div>
                </div>
                <div className={c("row")}>
                  <button type="button" onClick={() => void auth.signOut()}>Sign out</button>
                  <a href="#danger" className={c("muted small")}>Delete your account…</a>
                </div>
              </>
            )}
          </section>

          <section id="practice" className={c("settings-section")} aria-labelledby="practice-title">
            <h2 id="practice-title">Practice</h2>
            <p className={c("muted small applies")}>
              Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.
              Microphone timing applies right away to tools that listen.
            </p>
            <p className={c("muted small")}>Starting points for tools that have these settings. A tool you've already set up keeps its own, and a routine's settings come first.</p>
            <div className={c("settings-grid")}>
              <label>
                <span>Usual tempo</span>
                <div className={c("row")}>
                  <select aria-label="Usual tempo" value={settings.defaultTempo === null ? "" : "custom"} data-testid="pref-tempo-mode"
                    onChange={(event) => set("defaultTempo")(event.target.value ? settings.defaultTempo ?? 80 : null)}>
                    <option value="">Each tool's own</option>
                    <option value="custom">Start at…</option>
                  </select>
                  {settings.defaultTempo !== null && (
                    <input type="number" min={40} max={300} value={settings.defaultTempo} aria-label="Tempo in BPM" data-testid="pref-tempo"
                      onChange={(event) => event.target.value && set("defaultTempo")(Math.min(300, Math.max(40, Math.round(Number(event.target.value)))))} />
                  )}
                </div>
              </label>
              <label>
                <span>Clef</span>
                <select value={settings.clef ?? ""} data-testid="pref-clef" onChange={(event) => set("clef")((event.target.value || null) as UserSettings["clef"])}>
                  <option value="">Each tool's own</option>
                  <option value="treble">Treble</option>
                  <option value="bass">Bass</option>
                </select>
              </label>
              <label>
                <span>Sound</span>
                <select value={settings.sound ?? ""} data-testid="pref-sound" onChange={(event) => set("sound")((event.target.value || null) as UserSettings["sound"])}>
                  <option value="">Each tool's own</option>
                  {PREFERRED_SOUNDS.map((sound) => <option key={sound} value={sound}>{SOUND_NAMES[sound]}</option>)}
                </select>
              </label>
              <label>
                <span>Routine timer</span>
                <select value={settings.timerMode} onChange={(event) => set("timerMode")(event.target.value as UserSettings["timerMode"])}>
                  <option value="count-down">Counts down to zero</option>
                  <option value="count-up">Counts up</option>
                </select>
              </label>
            </div>
            <LatencySettings />
          </section>

          <section id="ai" className={c("settings-section")} aria-labelledby="ai-title">
            <h2 id="ai-title">AI</h2>
            <label className={c("inline")} data-testid="pref-ai-off-row">
              <input type="checkbox" checked={settings.aiOff} data-testid="pref-ai-off" onChange={(event) => set("aiOff")(event.target.checked)} />
              <span>
                <strong>No AI.</strong> Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner.
                Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a
                tool's code by hand. Nothing is sent to an AI provider while this is on.
              </span>
            </label>
            {!settings.aiOff && (
              <>
                <p className={c("muted small applies")}>Applies to your next build, change or AI request. Nothing already built changes.</p>
            {ai.keySource === "none" && (ai.free || ai.freeOffer) && (
              <p className={c("muted small")} data-testid="settings-free-ai">
                Free AI always uses its own models, so the model, planner model and effort below apply only once you add your own key.
              </p>
            )}
            <AiUsage kind="build" explain={false} />
            <AiUsage kind="assist" />
            <div className={c("settings-grid")}>
              <label>
                <span>Your instrument</span>
                <input type="text" maxLength={40} value={settings.instrument} placeholder="e.g. guitar, alto sax, voice" data-testid="pref-instrument"
                  onChange={(event) => set("instrument")(event.target.value)} />
              </label>
              <div className={c("settings-model")}>
                <div className={c("settings-field")}>
                  <span>Model</span>
                  <ModelSelect models={ai.models} value={ai.model} onChange={ai.setModel} label="Model" testId="pref-model" />
                </div>
                <ModelGuide models={ai.models} current={ai.model} onPick={ai.setModel} />
              </div>
              <div className={c("settings-field")}>
                <span>Planner model</span>
                <ModelSelect models={ai.models} value={settings.plannerModel ?? ""} onChange={(id) => set("plannerModel")(id || null)} label="Planner model"
                  testId="pref-planner-model" defaultLabel={`Default (${guideFor(DEFAULT_PLANNER_MODEL)?.name ?? DEFAULT_PLANNER_MODEL})`} />
              </div>
              <label>
                <span>Effort</span>
                <select value={ai.effort} onChange={(event) => ai.setEffort(event.target.value as (typeof EFFORTS)[number])}>
                  {EFFORTS.map((effort) => <option key={effort} value={effort}>{effort[0]!.toUpperCase() + effort.slice(1)}</option>)}
                </select>
              </label>
            </div>
            <label className={c("settings-wide")}>
              <span>Tell the AI about yourself</span>
              <textarea rows={3} maxLength={500} value={settings.generationInstructions} data-testid="pref-instructions"
                placeholder="e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts."
                onChange={(event) => set("generationInstructions")(event.target.value)} />
              <span className={c("muted small")}>Added to every tool you build and every lesson you clean up. {500 - settings.generationInstructions.length} characters left.</span>
            </label>
            <h3>OpenRouter key</h3>
            <KeySettings inline savedKey={ai.key.saved} server={ai.key.server} onSave={ai.key.save} onRemove={ai.key.remove} />
              </>
            )}
          </section>

          <section id="appearance" className={c("settings-section")} aria-labelledby="appearance-title">
            <h2 id="appearance-title">Appearance</h2>
            <p className={c("muted small applies")}>Applies right away.</p>
            <div className={c("settings-grid")}>
              <fieldset className={c("choice-group")}>
                <legend>Theme</legend>
                {THEME_MODES.map((mode) => (
                  <label key={mode} className={c("inline")}>
                    <input type="radio" name="theme" checked={settings.theme === mode} onChange={() => set("theme")(mode)} />
                    {THEME_NAMES[mode]}
                  </label>
                ))}
              </fieldset>
              <label className={c("inline")}>
                <input type="checkbox" checked={settings.compactLibrary} data-testid="pref-compact" onChange={(event) => set("compactLibrary")(event.target.checked)} />
                Compact library (a list instead of cards)
              </label>
              <label className={c("inline")}>
                <input type="checkbox" checked={settings.pageTips} data-testid="pref-page-tips" onChange={(event) => set("pageTips")(event.target.checked)} />
                <span>
                  Page tips (a short note at the top of each page: what it's for and what it works with)
                  {settings.pageTips && settings.hiddenTips.length > 0 && (
                    <>
                      {" · "}
                      <button type="button" className="link" data-testid="pref-tips-reset" onClick={() => update({ hiddenTips: [] })}>
                        Show the {settings.hiddenTips.length} you hid again
                      </button>
                    </>
                  )}
                </span>
              </label>
              <p className={c("muted small")}><Link to="/guides">How Practice Lab fits together</Link></p>
            </div>
          </section>

          <section id="data" className={c("settings-section")} aria-labelledby="data-title">
            <h2 id="data-title">Your data</h2>
            <div className={c("data-actions")}>
              <div>
                <strong>Export everything</strong>
                <p className={c("muted small")}>One JSON file with every tool and version, saved progress, lessons, routines, practice history and settings.</p>
                <button type="button" data-testid="export-all" onClick={() => void run("Exporting…", async () => { downloadExport(await exportAll(stores)); return "Your export is downloading."; })}>Export</button>
              </div>
              <div>
                <strong>Import an export</strong>
                <p className={c("muted small")}>Adds what's in the file. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.</p>
                <button type="button" onClick={() => importInput.current?.click()}>Import file</button>
                <input ref={importInput} type="file" accept=".json,application/json" hidden data-testid="import-all" onChange={(event) => void onImport(event.target.files?.[0])} />
              </div>
              {!user.isGuest && (
                <div>
                  <strong>Clear this device</strong>
                  <p className={c("muted small")}>Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).</p>
                  <button type="button" onClick={() => void clearDevice()}>Clear device data</button>
                </div>
              )}
            </div>
          </section>

          <section id="danger" className={c("settings-section danger-zone")} aria-labelledby="danger-title">
            <h2 id="danger-title">Delete</h2>
            <p className={c("muted small")}>These can't be undone. Each one asks first and says exactly what goes.</p>
            <div className={c("data-actions")}>
              <div>
                <strong>Delete in bulk</strong>
                <p className={c("muted small")}>Clear one area and keep the rest.</p>
                <div className={c("row")}>
                  <button type="button" className={c("danger")} data-testid="delete-tools" onClick={() => void confirmDelete("all your tools and their saved progress", "Delete all tools", () => deleteAllTools(stores))}>Delete all tools</button>
                  <button type="button" className={c("danger")} data-testid="delete-lessons" onClick={() => void confirmDelete("all your lessons", "Delete all lessons", () => deleteAllLessons(stores))}>Delete all lessons</button>
                  <button type="button" className={c("danger")} data-testid="delete-routines" onClick={() => void confirmDelete("all your routines, practice history and calendar", "Delete all routines", () => deleteAllRoutines(stores))}>Delete all routines</button>
                </div>
              </div>
              {!user.isGuest && (
                <div>
                  <strong>Delete your account</strong>
                  <p className={c("muted small")}>Removes the account and everything in it, including what you published.</p>
                  <button type="button" className={c("danger")} data-testid="delete-account" onClick={() => void deleteAccount()}>Delete account…</button>
                </div>
              )}
            </div>
          </section>

          {!user.isGuest && (
            <Link to={{ hash: "billing" }} className={c("settings-section billing-link")} data-testid="open-billing">
              <span>
                <strong>Plan &amp; billing</strong>
                <span className={c("muted small")}>Your plan, credits, purchases and refunds</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          )}

          {dialog}
          {status.kind !== "idle" && (
            <p className={c(`settings-status ${status.kind}`)} role={status.kind === "error" ? "alert" : "status"} data-testid="settings-status">
              {status.kind === "error" ? `Something went wrong: ${status.message}` : status.message}
            </p>
          )}
          <p className={c("muted small")}>Want something else here? <Link to="/feedback">Send feedback</Link>.</p>
        </div>
      </div>
      </>
      )}
    </main>
  );
}

