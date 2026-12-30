import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../../app/frame/icons";
import { LoadFailed, pageRead } from "../../app/load";
import { classes } from "../../app/interaction/classes";
import { useServices } from "../../app/services";
import { MyFilesRow } from "../../files/MyFilesRow";
import { t, tn } from "../../i18n";
import { savedByTool } from "../../services/tools/memory";
import { lastOpened } from "../../services/tools/recent";
import {
  listLibrary,
  remainingDeleted,
  type ToolRecord,
} from "../../services/tools/tools";
import { onToolRestored } from "../../tool/tool-events";
import { ButtonLink, Section } from "../../ui";
import { LoadingStatus } from "../../ui/LoadingStatus";
import { byNewest, toolSource } from "../shelf";
import { TEMPLATE_IDS } from "../templates/templates";
import { ToolCard, ToolList } from "../ToolCard";
import { useLastPracticed } from "../useLastPracticed";
import { DailyFive, HomeContinue, HomeRoutines } from "./HomeSections";
import { useContinueItems } from "./useContinueItems";
import { YourSetups } from "./YourSetups";
import styles from "../LibraryPage.module.css";

const c = classes(styles);

const PREVIEW_COUNT = 5;

/**
 * The iOS and Android app's home. The app has no builder and its tab bar has no Your tools, so home lists
 * what you've used and made: Continue, Start practicing, My files, routines, setups and your newest tools.
 * The website keeps these on /tools (YourToolsPage). `attempt` goes up to read the tools again.
 */
export function AppHome({ attempt }: { attempt: number }) {
  const services = useServices();
  const { tools, user } = services;
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  // Your tools' read failing says why with Retry; it used to stay "Loading your tools…" (pass 3, E-4).
  const [mineError, setMineError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  // How many tools wait in Recently deleted (on Your tools), after purging the ones past 30 days.
  const [deletedCount, setDeletedCount] = useState(0);
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const practiced = useLastPracticed();
  const continueItems = useContinueItems(mine);

  // Undo on a deleted tool's message puts it back: list it again.
  useEffect(() => onToolRestored(() => setRetry((n) => n + 1)), []);

  useEffect(() => {
    setMine(null);
    setMineError(null);
    setDeletedCount(0);
    let active = true;
    pageRead(() => listLibrary(tools)).then(
      (library) => {
        if (!active) return;
        setMine(library.active);
        if (library.deleted.length)
          void remainingDeleted(
            tools,
            savedByTool(
              services.progress,
              services.memory,
              services.memoryFiles,
            ),
            library.deleted,
          ).then(
            (list) => {
              if (active) setDeletedCount((count) => count + list.length);
            },
            () => {},
          );
      },
      (e: unknown) => {
        if (active) setMineError(e ?? new Error("No answer"));
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the other services are rebuilt together with the ones listed
  }, [tools, attempt, retry]);

  const preview = [...(mine ?? [])].sort(byNewest).slice(0, PREVIEW_COUNT);

  return (
    <>
      <HomeContinue items={continueItems} />
      <DailyFive bright={continueItems.length === 0} />
      {/* My files has no tab (Bryan, 16 December): its row sits here, in the app's first screen. */}
      <MyFilesRow />
      {/* D2: routines for everyone, in the app too (Bryan, 17 December: "Show to everyone"). */}
      <HomeRoutines myTools={mine ?? []} />
      {/* Named setups (docs/features/setups.md): only once there is one. */}
      <YourSetups myTools={mine} />

      <Section
        title={t("Your tools")}
        headingId="mine-title"
        className={c("home-block")}
        action={
          mine !== null && mine.length > 0 ? (
            <span className={c("count")}>
              {tn(mine.length, "{count} tool", "{count} tools")}
            </span>
          ) : undefined
        }
      >
        {mineError ? (
          <LoadFailed
            error={mineError}
            onRetry={() => setRetry((n) => n + 1)}
            what={t("Your tools didn't load.")}
          />
        ) : mine === null ? (
          <LoadingStatus>{t("Loading your tools…")}</LoadingStatus>
        ) : mine.length === 0 ? (
          <p className={c("mine-empty")} data-testid="mine-empty">
            {t("Tools you save are kept here.")}
          </p>
        ) : (
          <ToolList data-testid="my-tools" id="my-tools">
            {preview.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                source={toolSource(tool.basedOn, TEMPLATE_IDS)}
                lastPracticed={practiced.get(`tool:${tool.id}`)}
                lastOpened={opened.get(`/t/${tool.id}`)}
                onDeleted={() => {
                  setMine(
                    (list) => list?.filter((t) => t.id !== tool.id) ?? null,
                  );
                  setDeletedCount((n) => n + 1);
                }}
              />
            ))}
          </ToolList>
        )}
        {(mine?.length ?? 0) > 0 || deletedCount > 0 ? (
          <div className={c("mine-links")}>
            {mine !== null && mine.length > 0 && (
              <ButtonLink to="/tools" data-testid="show-more-tools">
                {t("Go to the rest of your tools")}{" "}
                <Icon name="arrow" size={16} />
              </ButtonLink>
            )}
            {deletedCount > 0 && (
              <Link
                to="/tools#recently-deleted"
                className={c("deleted-link")}
                data-testid="recently-deleted-link"
              >
                {t("Recently deleted ({count}): restore a tool", {
                  count: deletedCount,
                })}
              </Link>
            )}
          </div>
        ) : null}
      </Section>
    </>
  );
}
