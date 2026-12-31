import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../../app/frame/icons";
import { classes } from "../../app/interaction/classes";
import { LoadFailed } from "../../app/load";
import { useServices } from "../../app/services";
import { showNotice, showUndo } from "../../app/interaction/undo-and-retry/undo";
import { t, tn } from "../../i18n";
import {
  bySetupNewest,
  removeSetup,
  restoreSetup,
  setupPath,
  type SetupRecord,
} from "../../services/tools/setups";
import type { ToolRecord } from "../../services/tools/tools";
import { Section } from "../../ui";
import { timeAgo } from "../export/files";
import home from "./Home.module.css";
import styles from "./YourSetups.module.css";

const c = classes(styles, home);

/**
 * Your setups (docs/features/tools/setups.md): each named setup, one press from its tool in that state. Shown
 * only once there is one, so the Library looks as it did until someone saves a setup. Removing one is at
 * once, with Undo. A setup of one of your tools that is gone (or in Recently deleted) isn't listed. A list
 * that couldn't be read says so.
 */
export function YourSetups({
  myTools,
}: {
  myTools: readonly ToolRecord[] | null;
}) {
  const { setups, progress } = useServices();
  const [list, setList] = useState<SetupRecord[] | null>(null);
  const [listError, setListError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    setListError(null);
    setups.list().then(
      (all) => live && setList(all.sort(bySetupNewest)),
      (e: unknown) => {
        if (!live) return;
        setList(null);
        setListError(e ?? new Error("No answer"));
      },
    );
    return () => {
      live = false;
    };
  }, [setups, version]);

  const shown = (list ?? []).filter(
    (setup) =>
      setup.tool.kind === "template" ||
      myTools === null ||
      myTools.some(
        (tool) => setup.tool.kind === "saved" && tool.id === setup.tool.id,
      ),
  );
  if (listError)
    return (
      <LoadFailed
        error={listError}
        onRetry={() => setVersion((n) => n + 1)}
        what={t("Your setups didn't load.")}
      />
    );
  if (!shown.length) return null;

  async function remove(setup: SetupRecord) {
    try {
      const removed = await removeSetup({ setups, progress }, setup);
      setList((now) => now?.filter((s) => s.id !== setup.id) ?? null);
      showUndo({
        message: t('Removed "{name}".', { name: setup.name }),
        onUndo: async () => {
          await restoreSetup({ setups, progress }, removed);
          setVersion((n) => n + 1);
        },
      });
    } catch {
      showNotice(t("Couldn't remove the setup. Try again."));
    }
  }

  return (
    <Section
      title={t("Your setups")}
      headingId="setups-title"
      className={c("home-section")}
      data-testid="your-setups"
      action={
        <span className={c("count")}>
          {tn(shown.length, "{count} setup", "{count} setups")}
        </span>
      }
    >
      <ul className={c("continue-row")}>
        {shown.map((setup) => (
          <li key={setup.id} className={c("setup-item")}>
            <Link
              to={setupPath(setup)}
              className={c("continue-card setup-card")}
              data-testid="setup-card"
            >
              <Icon name="play" size={16} />
              <span className={c("continue-text")}>
                <strong>{setup.name}</strong>
                <span className={c("continue-meta")}>
                  {t("{tool} · saved {when}", {
                    tool: setup.toolTitle,
                    when: timeAgo(setup.createdAt),
                  })}
                </span>
              </span>
            </Link>
            <button
              type="button"
              className={c("setup-remove")}
              aria-label={t('Remove "{name}"', { name: setup.name })}
              data-testid="setup-remove"
              onClick={() => void remove(setup)}
            >
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
