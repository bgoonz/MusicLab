import { scrollBehavior } from "../app/interaction/motion";
import { listenForToolSwipe, type ToolDirection } from "@practice-lab/protocol";
import {
  useContext,
  useEffect,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ToolNeighbors } from "./ToolRoute";
import { Link, useNavigate } from "react-router";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { IS_NATIVE } from "../platform";
import { Button, ButtonLink } from "../ui";
import { t } from "../i18n";
import { orderCommands, type ToolCommand } from "./commands";
import { SharePanel, type ShareOptions } from "./settings/SettingsLink";
import { ToolAbout } from "./ToolAbout";
import { ToolMenu } from "./ToolMenu";
import {
  TOOL_BAR_BUTTON,
  TOOL_BAR_LABEL,
  type ToolBarParts,
} from "../sandbox/tool-view/tool-bar";

export type { ToolBarParts };
import styles from "./ToolPageLayout.module.css";

const c = classes(styles);

/**
 * The one page around a tool, at all four of its addresses: your tool (/t/:id), a template
 * (/templates/:file), a template's public page (/practice/:slug) and a Community tool (/community/:id).
 * U2 of the intuitive app plan: the address decides only which commands apply.
 *
 * Top to bottom: notices the moment needs (shared settings, a passage to choose), the tool with its one bar
 * (back, name, Settings, Reset, Full screen, Share, ⋯), then what the tool is: description, badges and How to
 * practice, still on the page for search engines. In the iOS and Android app that part opens as a sheet
 * from "About this tool", so the tool keeps the screen.
 */
export function ToolPageLayout({
  title,
  titleTestId,
  back,
  commands,
  share,
  before,
  stage,
  after,
  about,
  aboutSummary,
  dialogs,
  className,
  testId,
}: {
  title: string;
  /** The h1's test id, as each page had it (tool-title, practice-title, community-title). */
  titleTestId: string;
  /** Where the bar's ← goes: the list this tool came from. */
  back: { to: string; label: string };
  /** The commands that apply here, in any order: the menu puts them in its own (commands.ts). */
  commands: readonly (ToolCommand | false | null | undefined)[];
  share: ShareOptions;
  /** Above the tool: only what the moment needs (a link's settings, a passage, an update). */
  before?: ReactNode;
  /** The tool: a ToolFrame (or its waiting sketch) given these bar parts. */
  stage: (bar: ToolBarParts) => ReactNode;
  /** Right under the tool, before the words about it (a "keep your score" prompt). */
  after?: ReactNode;
  /** What the tool is: its description, badges, How to practice, ratings. */
  about: ReactNode;
  /** The app's "About this tool" row: one short line under it. */
  aboutSummary?: ReactNode;
  /** Dialogs the commands open. */
  dialogs?: ReactNode;
  className?: string;
  testId?: string;
}) {
  const page = useRef<HTMLElement>(null);
  const neighbors = useContext(ToolNeighbors);
  const navigate = useNavigate();
  const swipe = useCallback(
    (direction: ToolDirection) => {
      if (
        !neighbors ||
        !matchMedia(
          "(max-width: 720px), (max-width: 1020px) and (max-height: 500px)",
        ).matches
      )
        return;
      if (
        document.querySelector("dialog[open]") ||
        page.current?.querySelector("[data-swipe-blocked]")
      )
        return;
      void navigate(neighbors[direction].to);
    },
    [navigate, neighbors],
  );
  useEffect(() => {
    if (page.current && neighbors)
      return listenForToolSwipe(page.current, swipe);
  }, [neighbors, swipe]);

  const aboutRef = useRef<HTMLElement>(null);
  const [sheet, setSheet] = useState(false);

  const showAbout = () => {
    if (IS_NATIVE) {
      setSheet(true);
      return;
    }
    const section = aboutRef.current;
    if (!section) return;
    section.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    section.focus({ preventScroll: true });
  };

  // On the website, Customize is its own button in the bar, not hidden in ⋯ (Bryan, 19 December). The apps
  // have no builder: their "Customize on the website" stays in the menu.
  const customize = IS_NATIVE
    ? undefined
    : orderCommands(commands).find(
        (command) => command.slot === "customize" && command.to,
      );
  const menuCommands = (openTuner: (() => void) | null) =>
    orderCommands([
      ...commands.map((command) =>
        command && command === customize
          ? {
              ...command,
              label: t("Customize with AI"),
              phoneOnly: true,
              testId: "menu-customize",
            }
          : command,
      ),
      openTuner && {
        slot: "tuner",
        label: t("Open tuner"),
        onSelect: openTuner,
        testId: "open-tuner",
      },
      {
        slot: "about",
        label: t("About this tool"),
        onSelect: showAbout,
        testId: "menu-about",
      },
    ]);

  const bar: ToolBarParts = {
    swipe,
    lead: (
      <>
        <Link to={back.to} className={c("tool-back")} data-testid="tool-back">
          <Icon name="arrow" size={16} />
          <span>{back.label}</span>
        </Link>
        <h1 className={c("tool-name")} data-testid={titleTestId}>
          {title}
        </h1>
      </>
    ),
    tail: ({ openTuner }) => (
      <>
        {customize?.to && (
          <ButtonLink
            to={customize.to}
            size="sm"
            className={`${TOOL_BAR_BUTTON} ${c("customize bar-customize")}`}
            title={t("Customize with AI")}
            data-testid={customize.testId}
            icon={<Icon name="sparkle" size={16} />}
          >
            <span className={TOOL_BAR_LABEL}>{t("Customize with AI")}</span>
          </ButtonLink>
        )}
        <SharePanel {...share} />
        <ToolMenu commands={menuCommands(openTuner)} />
      </>
    ),
  };

  return (
    <main
      ref={page}
      className={c(
        "page tool-page tool-layout layout",
        IS_NATIVE && "tool-screen",
        className,
      )}
      data-tool-layout=""
      data-testid={testId}
    >
      {dialogs}
      {before}
      <div className="tool-stage">{stage(bar)}</div>
      {/* Alone in its list, a tool has no neighbours: no nav. While the list loads its room is kept. */}
      {neighbors !== null && (
        <nav className={c("neighbors")} aria-label={back.label}>
          {(["previous", "next"] as const).map((direction) => {
            const destination = neighbors?.[direction];
            const previous = direction === "previous";
            const label = previous ? t("Previous tool") : t("Next tool");
            const arrow = <Icon name="arrow" />;
            return destination ? (
              <ButtonLink
                key={direction}
                to={destination.to}
                rel={previous ? "prev" : "next"}
                data-testid={direction + "-tool"}
              >
                {previous && arrow}
                <span>
                  <small>{label}</small>
                  <strong>{destination.title}</strong>
                </span>
                {!previous && arrow}
              </ButtonLink>
            ) : (
              <Button key={direction} disabled>
                {label}
              </Button>
            );
          })}
        </nav>
      )}
      {after}
      {IS_NATIVE ? (
        <ToolAbout
          title={title}
          summary={aboutSummary}
          open={sheet}
          onOpenChange={setSheet}
        >
          {about}
          {/* The sheet has the same commands as the ⋯ menu, as buttons, in the same order. */}
          <AboutCommands
            commands={orderCommands(commands)}
            onPress={() => setSheet(false)}
          />
        </ToolAbout>
      ) : (
        <section
          ref={aboutRef}
          className={c("about")}
          id="about"
          tabIndex={-1}
          aria-labelledby="about-title"
          data-testid="tool-about-section"
        >
          <h2 id="about-title" className={c("about-title")}>
            {t("About this tool")}
          </h2>
          {about}
          {/* Phones: the bar's one row has no room for it beside the name. It comes right after How to practice
                  (CSS order), which stays just under Previous and Next. */}
          {customize?.to && (
            <ButtonLink
              to={customize.to}
              block
              className={c("customize below-customize")}
              data-testid="customize-below"
              icon={<Icon name="sparkle" size={18} />}
            >
              {t("Customize with AI")}
            </ButtonLink>
          )}
        </section>
      )}
    </main>
  );
}

function AboutCommands({
  commands,
  onPress,
}: {
  commands: readonly ToolCommand[];
  /** Closes the sheet: what a command shows (a form, a note, what went wrong) is on the page under it. */
  onPress: () => void;
}) {
  if (commands.length === 0) return null;
  return (
    <div className={c("row about-commands")}>
      {commands.map((command) =>
        command.to || command.href ? (
          <ButtonLink
            key={`${command.slot}:${command.label}`}
            {...(command.to ? { to: command.to } : { href: command.href })}
            data-testid={command.testId}
          >
            {command.label}
          </ButtonLink>
        ) : (
          <Button
            key={`${command.slot}:${command.label}`}
            variant={command.danger ? "danger" : undefined}
            disabled={command.disabled}
            data-testid={command.testId}
            onClick={() => {
              onPress();
              command.onSelect?.();
            }}
          >
            {command.label}
          </Button>
        ),
      )}
    </div>
  );
}
