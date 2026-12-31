import { type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useServices } from "../../app/services";
import {
  FLAG_NAME,
  setFlags,
  watchFlags,
  type Flags,
} from "../../services/community/moderation";
import { FEATURE_FLAGS, UNFINISHED } from "../../app/features";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import { logAdminAction } from "../audit-log";
import styles from "../AdminPage.module.css";

const c = classes(styles);

// ---------- feature flags ----------

export function FlagsSection({ db }: { db: Firestore }) {
  const { user } = useServices();
  const [flags, setLocal] = useState<Flags>({});
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [unread, setUnread] = useState(false);
  useEffect(
    () =>
      watchFlags(
        db,
        (next) => {
          setLocal(next);
          setReady(true);
        },
        // Saving writes every flag, so without knowing them nothing here can be changed.
        () => {
          setReady(false);
          setUnread(true);
        },
      ),
    [db],
  );

  async function save(next: Flags, done: string) {
    try {
      await setFlags(db, next);
      setMessage(done);
      void logAdminAction(db, user.email, {
        action: "Changed a flag",
        target: done,
      });
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  const extra = Object.keys(flags)
    .filter((flag) => !(flag in UNFINISHED))
    .sort((a, b) => a.localeCompare(b));
  const known = (flag: string) => flag in UNFINISHED;

  return (
    <Card
      as="section"
      pad="lg"
      id="flags"
      className={c("admin-card")}
      aria-labelledby="flags-title"
    >
      <h2 id="flags-title">Feature flags</h2>
      <p className={c("muted small")}>
        These are the switches the app already reads. Check a box to turn that
        feature on for everyone, and uncheck it to hide it again. Everyone sees
        the change within a few minutes, with no deploy. A feature stays hidden
        until its box is checked.
      </p>
      {unread && (
        <p className={c("error small")} role="alert">
          The flags couldn't be read, so they can't be changed. Reload the page
          to try again.
        </p>
      )}
      <ul
        className={c("admin-list flag-list")}
        data-testid="flags"
        aria-busy={!ready}
      >
        {FEATURE_FLAGS.map((flag) => {
          const on = flags[flag.name] === true;
          const paths = UNFINISHED[flag.name];
          return (
            <li key={flag.name}>
              <label className={c("flag-label")}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!ready}
                  aria-label={`${flag.name}, ${on ? "on" : "off"}`}
                  onChange={(event) =>
                    void save(
                      { ...flags, [flag.name]: event.target.checked },
                      `${flag.name} is ${event.target.checked ? "on" : "off"} for everyone.`,
                    )
                  }
                />
                <span className={c("flag-copy")}>
                  <span>
                    <code>{flag.name}</code>{" "}
                    <span className={c("muted")}>
                      {ready ? (on ? "On for everyone" : "Off") : "…"}
                    </span>
                  </span>
                  <span className={c("muted small")}>
                    {flag.summary}
                    {paths.length > 0 ? ` (${paths.join(", ")})` : ""}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {extra.map((flag) => (
          <li key={flag}>
            <label className={c("flag-label")}>
              <input
                type="checkbox"
                checked={flags[flag] === true}
                disabled={!ready}
                aria-label={`${flag}, ${flags[flag] ? "on" : "off"}`}
                onChange={(event) =>
                  void save(
                    { ...flags, [flag]: event.target.checked },
                    `${flag} is ${event.target.checked ? "on" : "off"} for everyone.`,
                  )
                }
              />
              <span className={c("flag-copy")}>
                <span>
                  <code>{flag}</code>{" "}
                  <span className={c("muted")}>
                    {flags[flag] ? "On for everyone" : "Off"}
                  </span>
                </span>
                <span className={c("muted small")}>
                  Added by name. The app only notices it when some code reads
                  this exact name.
                </span>
              </span>
            </label>
            <button
              type="button"
              className={c("danger button-sm")}
              disabled={!ready}
              onClick={() => {
                const { [flag]: _gone, ...rest } = flags;
                void save(rest, `Removed ${flag}.`);
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className={c("muted small")}>
        To try a flag on this browser only, without turning it on for everyone,
        open the browser console, run{" "}
        <code>localStorage.setItem("practice-lab:features", "profiles")</code>,
        and reload. Put a comma between names (<code>profiles,help</code>).
        Clear that preview with{" "}
        <code>localStorage.removeItem("practice-lab:features")</code>.
      </p>
      <form
        className={c("row")}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && FLAG_NAME.test(name) && !known(name)) {
            void save({ ...flags, [name]: false }, `Added ${name} (off).`);
            setName("");
          }
        }}
      >
        <input
          type="text"
          value={name}
          placeholder="other-flag-name"
          aria-label="Flag name the app already reads"
          onChange={(event) => setName(event.target.value.toLowerCase())}
        />
        <button
          type="submit"
          disabled={
            !ready || !FLAG_NAME.test(name) || name in flags || known(name)
          }
        >
          Add flag
        </button>
      </form>
      <p className={c("muted small")}>
        Add a name only when the app already reads it. A name that isn't in the
        list above does nothing until the code looks for it.
      </p>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
    </Card>
  );
}
