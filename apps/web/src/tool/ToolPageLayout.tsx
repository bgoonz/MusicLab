import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { IS_NATIVE } from "../platform";
import { Button, ButtonLink } from "../ui";
import { t } from "../i18n";
import { orderCommands, type ToolCommand } from "./commands";
import { SharePanel, type ShareOptions } from "./SettingsLink";
import { ToolAbout } from "./ToolAbout";
import { ToolMenu } from "./ToolMenu";
import styles from "./ToolPageLayout.module.css";

const c = classes(styles);

/** What a page puts into the bar ToolFrame draws above the tool (sandbox/tool-bar.tsx). */
export interface ToolBarParts {
  /** Back and the tool's name (the page's h1), before everything else. */
  lead: ReactNode;
  /** Share and ⋯, after Full screen. The frame says whether it offers the tuner. */
  tail: (frame: { openTuner: (() => void) | null }) => ReactNode;
}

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
  const aboutRef = useRef<HTMLElement>(null);
  const [sheet, setSheet] = useState(false);

  const showAbout = () => {
    if (IS_NATIVE) {
      setSheet(true);
      return;
    }
    const section = aboutRef.current;
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    section.focus({ preventScroll: true });
  };

  const menuCommands = (openTuner: (() => void) | null) =>
    orderCommands([
      ...commands,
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
        <SharePanel {...share} />
        <ToolMenu commands={menuCommands(openTuner)} />
      </>
    ),
  };

  return (
    <main
      className={c(
        "page tool-page tool-layout",
        IS_NATIVE && "tool-screen",
        className,
      )}
      data-tool-layout=""
      data-testid={testId}
    >
      {dialogs}
      {before}
      <div className="tool-stage">{stage(bar)}</div>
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
          <AboutCommands commands={orderCommands(commands)} />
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
        </section>
      )}
    </main>
  );
}

function AboutCommands({ commands }: { commands: readonly ToolCommand[] }) {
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
            onClick={command.onSelect}
          >
            {command.label}
          </Button>
        ),
      )}
    </div>
  );
}
