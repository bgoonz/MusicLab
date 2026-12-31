import { localize, t } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "../../ui";
import { classes } from "../interaction/classes";
import { explainActionError } from "../load-state";
import { showNotice } from "../interaction/undo-and-retry/undo";
import styles from "./SettingsPage.module.css";
import { SETTINGS } from "./SettingsPage.messages";
import { useUserSettings } from "./settings";
import {
  createSoundPreview,
  loadSoundChoices,
  type SoundChoice,
} from "./instrument-sound-choices";

const c = classes(styles);

/**
 * Settings › Instrument sounds: for each instrument with more than one recorded set, which one every
 * tool plays, with a button to hear it. The list comes from the sandbox's manifest once the musician
 * opens it, and a set's samples only when its button is pressed.
 */
export function InstrumentSounds() {
  const T = localize(SETTINGS).sounds;
  const { settings, update } = useUserSettings();
  const chosen = settings.instrumentSounds;
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<SoundChoice[] | null | "failed">(null);
  const [hearing, setHearing] = useState<string | null>(null);
  const preview = useRef<ReturnType<typeof createSoundPreview> | null>(null);

  useEffect(() => {
    if (!open || choices !== null) return;
    let live = true;
    loadSoundChoices().then(
      (list) => live && setChoices(list),
      () => live && setChoices("failed"),
    );
    return () => {
      live = false;
    };
  }, [open, choices]);

  useEffect(
    () => () => {
      preview.current?.close();
      preview.current = null;
    },
    [],
  );

  const choose = (choice: SoundChoice, set: string) => {
    const next = { ...chosen };
    if (set === choice.defaultSet) delete next[choice.id];
    else next[choice.id] = set;
    update({ instrumentSounds: next });
  };

  const hear = (choice: SoundChoice) => {
    preview.current ??= createSoundPreview();
    setHearing(choice.id);
    preview.current
      .play(choice, chosen[choice.id] ?? choice.defaultSet)
      .catch((error: unknown) => {
        // Settings was left while the sound was loading: nobody is waiting for it.
        if (preview.current)
          showNotice(explainActionError(t("Couldn't play that sound."), error));
      })
      .finally(() => setHearing((now) => (now === choice.id ? null : now)));
  };

  return (
    <>
      <p className={c("muted small")}>{T.intro}</p>
      <details
        className={c("own-key")}
        open={open}
        onToggle={(event) => {
          const opened = event.currentTarget.open;
          setOpen(opened);
          // Opened again after a failed fetch: try again.
          if (opened && choices === "failed") setChoices(null);
        }}
        data-testid="instrument-sounds"
      >
        <summary>{T.show}</summary>
        <div className={c("own-key-body")}>
          {choices === null ? (
            <p className={c("muted small")}>{T.loading}</p>
          ) : choices === "failed" ? (
            <p className={c("muted small")} role="alert">
              {T.failed}
            </p>
          ) : (
            <ul className={c("sound-list")}>
              {choices.map((choice) => {
                const value =
                  choice.sets.find((set) => set.id === chosen[choice.id])?.id ??
                  choice.defaultSet;
                return (
                  <li key={choice.id} data-testid={`sound-${choice.id}`}>
                    <label htmlFor={`sound-${choice.id}`}>{choice.name}</label>
                    <select
                      id={`sound-${choice.id}`}
                      value={value}
                      onChange={(event) => choose(choice, event.target.value)}
                    >
                      {choice.sets.map((set) => (
                        <option key={set.id} value={set.id}>
                          {set.id === choice.defaultSet
                            ? T.byDefault(set.label)
                            : set.label}
                        </option>
                      ))}
                    </select>
                    <IconButton
                      label={T.hear(choice.name)}
                      size="sm"
                      aria-busy={hearing === choice.id}
                      onClick={() => hear(choice)}
                    >
                      ▶
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </details>
    </>
  );
}
