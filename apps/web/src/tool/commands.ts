/**
 * The commands around a tool, in one fixed order on every page that shows one (U2 of the intuitive app plan,
 * interaction standard rule 3): the ⋯ menu lists them in this order, leaving out what doesn't apply, with
 * Delete last and apart. The address decides only which commands there are, never where they go.
 */
export const COMMAND_ORDER = [
  "customize",
  "add",
  "publish",
  "export",
  "tuner",
  "about",
  "report",
  "block",
  "delete",
] as const;

export type CommandSlot = (typeof COMMAND_ORDER)[number];

export interface ToolCommand {
  /** Where it goes in the menu; several commands may share a slot (Open your copy, Add another copy). */
  slot: CommandSlot;
  label: string;
  /** Run it; or `to`, a page in the app; or `href`, the website from the iOS and Android app. */
  onSelect?: () => void;
  to?: string;
  href?: string;
  danger?: boolean;
  /** Shown in the menu on phones only: wider screens have it as a button in the bar (Customize). */
  phoneOnly?: boolean;
  disabled?: boolean;
  testId?: string;
}

/** The commands that apply, in the menu's order (a stable sort: commands in one slot keep theirs). */
export function orderCommands(
  list: readonly (ToolCommand | false | null | undefined)[],
): ToolCommand[] {
  const present = list.filter((item): item is ToolCommand => Boolean(item));
  return present
    .map((command, index) => ({ command, index }))
    .sort(
      (a, b) =>
        COMMAND_ORDER.indexOf(a.command.slot) -
          COMMAND_ORDER.indexOf(b.command.slot) || a.index - b.index,
    )
    .map(({ command }) => command);
}

/** Where a key moves the focus in an open menu of `count` commands, from `at` (-1: none yet); null for any other key. */
export function menuStep(
  key: string,
  at: number,
  count: number,
): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowDown":
      return (at + 1) % count;
    case "ArrowUp":
      return at <= 0 ? count - 1 : at - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
