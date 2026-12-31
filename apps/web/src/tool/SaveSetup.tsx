import { RetryNotice } from "../app/interaction/RetryNotice";
import { composing, isEnter, type SettingValues } from "@practice-lab/protocol";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { classes } from "../app/interaction/classes";
import { useLoad } from "../app/load";
import { MoveButton } from "../app/account/move-to-account";
import { SignInButton } from "../app/account/SignInButton";
import { useServices } from "../app/services";
import { showNotice, showUndo } from "../app/interaction/undo";
import { t } from "../i18n";
import { explainError } from "../app/load-state";
import {
  SETUP_NAME_MAX,
  SETUP_PARAM,
  cleanSetupName,
  createSetup,
  isSetupId,
  nextSetupName,
  removeSetup,
  setupFits,
  setupKey,
  setupProgress,
  setupToolPath,
  type SetupRecord,
  type SetupTool,
} from "../services/tools/setups";
import { sentOrQueued } from "../services/queued-write";
import { Notice } from "../ui";
import type { ToolCommand } from "./commands";
import { bringPendingSetup } from "./keep-score";
import shared from "./SettingsLink.module.css";
import styles from "./SaveSetup.module.css";

const c = classes(styles, shared);

/**
 * A named setup on a tool page (docs/features/setups.md): `?setup=<id>` opens the tool in that setup's own
 * saved state; ⋯ › Save setup saves what is on screen as a new one at once (rule 9: one press), named
 * "<tool> 1", "<tool> 2"…, with Undo; the name is changed in the notice above the tool.
 *
 * `tool` is null until the page knows which tool it shows.
 */
export function useToolSetup(
  tool: { ref: SetupTool; title: string } | null,
  linkSettings: SettingValues | null,
) {
  const services = useServices();
  const { setups, progress } = services;
  const [params] = useSearchParams();
  const param = params.get(SETUP_PARAM);
  const wanted = param && isSetupId(param) ? param : null;
  const refKey = tool ? JSON.stringify(tool.ref) : "";

  const read = useLoad<SetupRecord | null>(async () => {
    if (!wanted || !tool) return null;
    await bringPendingSetup(services, wanted);
    const found = await setups.get(wanted);
    return found && setupFits(found, tool.ref) ? found : null;
  }, [wanted, refKey, setups]);
  // A link to a setup that isn't (or is no longer) here opens the tool by itself, and says so.
  const missing =
    wanted !== null && read.status === "loaded" && read.value === null;
  const setup = wanted && read.status === "loaded" ? read.value : null;
  // A setup that couldn't be read holds the tool back too: started without it, the tool would show and save
  // its own state instead of the setup's.
  const waiting = wanted !== null && tool !== null && read.status !== "loaded";

  const store = useMemo(
    () => (setup ? setupProgress(progress, setup, setups) : progress),
    // The record's name changes as it is renamed; its state's key and pending settings don't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress, setups, setup?.id],
  );

  async function save() {
    if (!tool) return;
    try {
      const all = await setups.list();
      const mine = all.filter((s) => setupFits(s, tool.ref));
      // Read again: the setup's link settings are cleared once the tool saves in it.
      const current = setup ? all.find((s) => s.id === setup.id) : undefined;
      const saved = await createSetup(
        { setups, progress },
        {
          name: nextSetupName(tool.title, mine),
          tool: tool.ref,
          toolTitle: tool.title,
          fromKey: setup ? setupKey(setup.id) : toolKey(tool.ref),
          settings: setup ? (current?.settings ?? null) : linkSettings,
        },
      );
      showUndo({
        message: t('Saved "{name}" in your Library.', { name: saved.name }),
        onUndo: () => removeSetup({ setups, progress }, saved),
      });
    } catch (error) {
      showNotice(
        t("Couldn't save the setup: {why}", { why: explainError(error) }),
      );
    }
  }

  const command: ToolCommand | false = tool !== null && {
    slot: "add",
    label: t("Save setup"),
    onSelect: () => void save(),
    testId: "save-setup",
  };

  const notice = setup ? (
    <SetupNotice
      key={setup.id}
      setup={setup}
      onRenamed={(name) => read.set({ ...setup, name })}
    />
  ) : waiting && read.status === "failed" ? (
    <RetryNotice
      testId="setup-failed"
      message={t("The tool didn't load.")}
      detail={explainError(read.error)}
      onRetry={read.retry}
      extra={
        <Link to={setupToolPath(tool.ref)}>
          {t("Open the tool without it")}
        </Link>
      }
    />
  ) : missing ? (
    <MissingSetup
      key={wanted}
      id={wanted}
      tool={tool?.ref ?? null}
      onMoved={read.retry}
    />
  ) : null;

  return {
    setup,
    /** True until a setup named in the address has been read (a failed read says so): don't start the tool yet. */
    waiting,
    /** ToolFrame's storageKey and progress for the setup, if one is open. */
    storageKey: setup ? setupKey(setup.id) : undefined,
    progress: store,
    /** Settings to start from: a link's, else those a setup still carries from a link. */
    settings: linkSettings ?? setup?.settings ?? null,
    command,
    notice,
  };
}

/** The tool's own key, where it saves when no setup is open. */
function toolKey(ref: SetupTool): string {
  return ref.kind === "template" ? ref.file : ref.id;
}

/**
 * The address names a setup that isn't in the account (or on this device, signed out). Like MissingItem for a page of
 * its own: one saved here before signing in can be moved, and signed out it may be in the account.
 */
function MissingSetup({
  id,
  tool,
  onMoved,
}: {
  id: string;
  tool: SetupTool | null;
  /** It is in the account now: read it again. */
  onMoved: () => void;
}) {
  const { user, device, auth } = useServices();
  const here = useLoad(async () => {
    if (user.isGuest || !tool) return false;
    const found = await device.setups.get(id);
    return Boolean(found && setupFits(found, tool));
  }, [id, user.isGuest, device]);
  // Not a word that may turn out wrong while this device is asked.
  if (!user.isGuest && here.status === "loading") return null;
  const onDevice = here.status === "loaded" && here.value;
  const signIn = user.isGuest && auth.canSignIn;
  return (
    <Notice
      role="status"
      className={c("tool-before", "shared-notice")}
      data-testid="setup-missing"
      action={
        onDevice ? (
          <MoveButton onMoved={onMoved} />
        ) : signIn ? (
          <SignInButton />
        ) : undefined
      }
    >
      {onDevice
        ? t(
            "You saved that setup before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.",
          )
        : signIn
          ? t(
              "That setup isn't on this device, so the tool opened as you last left it. If you saved it in your account, sign in to open it.",
            )
          : t(
              "That setup isn't in your Library any more, so the tool opened as you last left it.",
            )}
    </Notice>
  );
}

/** "Setup: [name]" above the tool, the name editable in place (kept on Enter or leaving the field). */
function SetupNotice({
  setup,
  onRenamed,
}: {
  setup: SetupRecord;
  onRenamed: (name: string) => void;
}) {
  const { setups } = useServices();
  const [name, setName] = useState(setup.name);
  useEffect(() => setName(setup.name), [setup.name]);
  const base = setupToolPath(setup.tool);
  /** Escape was pressed: leaving the field, which comes before the old name is drawn, keeps nothing. */
  const cancelled = useRef(false);

  async function keep() {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    const clean = cleanSetupName(name);
    if (!clean || clean === setup.name) {
      setName(setup.name);
      return;
    }
    try {
      await sentOrQueued(setups.patch(setup.id, { name: clean }));
      setName(clean);
      onRenamed(clean);
    } catch (error) {
      setName(setup.name);
      showNotice(
        t("Couldn't rename the setup: {why}", { why: explainError(error) }),
      );
    }
  }

  return (
    <Notice
      role="status"
      className={c("tool-before", "shared-notice")}
      data-testid="setup-notice"
      action={
        <Link to={base} data-testid="setup-leave">
          {t("Open the tool without it")}
        </Link>
      }
    >
      <label className={c("setup-name")}>
        <span>{t("Setup")}</span>
        <input
          value={name}
          maxLength={SETUP_NAME_MAX}
          aria-label={t("Setup name")}
          data-testid="setup-name"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => void keep()}
          onKeyDown={(event) => {
            if (isEnter(event)) event.currentTarget.blur();
            if (event.key === "Escape" && !composing(event)) {
              cancelled.current = true;
              setName(setup.name);
              event.currentTarget.blur();
            }
          }}
        />
      </label>
    </Notice>
  );
}
