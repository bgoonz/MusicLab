import type { ColDef } from "ag-grid-community";

/**
 * Plain helpers for `DataGrid` (no AG Grid code here, so pages and tests can import them without
 * pulling the grid into their chunk).
 */

/** A column, plus `hideBelow`: hide it when the grid is narrower than this many pixels. */
export type GridColumn<T> = ColDef<T> & {
  hideBelow?: number;
  /** For a fixed (flex 0) column: its width on phones (below PHONE_PIN), where its buttons can wrap. */
  phoneWidth?: number;
};

/** Below this width the first column is pinned left, so a row keeps its name while the rest scrolls. */
export const PHONE_PIN = 600;
/** The widest a column pinned on a phone gets. */
export const PINNED_WIDTH = 120;

/** The columns AG Grid gets at a width: `hideBelow` applied, and the first visible one pinned on phones. */
export function layoutColumns<T>(
  columns: GridColumn<T>[],
  width: number,
): ColDef<T>[] {
  let pinnedOne = false;
  return columns.map(({ hideBelow, phoneWidth, ...column }) => {
    const hide =
      column.hide === true ||
      (width > 0 && hideBelow !== undefined && width < hideBelow);
    const pin =
      !hide &&
      !pinnedOne &&
      width > 0 &&
      width < PHONE_PIN &&
      columns.length > 2 &&
      column.pinned === undefined;
    if (!hide && !pinnedOne) pinnedOne = true;
    // pinned is set either way: AG Grid keeps a column's last pin when the key is missing.
    // flex 0 means a fixed column (buttons): as wide as its minimum unless it says otherwise.
    const phone = width > 0 && width < PHONE_PIN && phoneWidth !== undefined;
    const fixed =
      column.flex === 0 && column.width === undefined
        ? phone
          ? { width: phoneWidth, minWidth: phoneWidth }
          : { width: column.minWidth }
        : {};
    if (!pin)
      return { ...column, ...fixed, hide, pinned: column.pinned ?? null };
    // A pinned column on a phone is a fixed, narrow name column; the rest scroll beside it.
    const narrow = Math.min(column.minWidth ?? PINNED_WIDTH, PINNED_WIDTH);
    return {
      ...column,
      hide,
      pinned: "left" as const,
      flex: 0,
      width: narrow,
      minWidth: narrow,
    };
  });
}

/**
 * Theme params for AG Grid's Quartz theme, every value a design-system token (global.css), so the
 * grid follows light and dark (`:root[data-theme="dark"]`) without a second theme.
 */
export const GRID_THEME_PARAMS = {
  backgroundColor: "var(--surface)",
  foregroundColor: "var(--ink)",
  textColor: "var(--ink)",
  subtleTextColor: "var(--muted)",
  borderColor: "var(--line)",
  accentColor: "var(--accent)",
  chromeBackgroundColor: "var(--surface-2)",
  headerBackgroundColor: "var(--surface-2)",
  headerTextColor: "var(--ink)",
  oddRowBackgroundColor: "var(--sunken)",
  rowHoverColor: "var(--side-hover)",
  selectedRowBackgroundColor: "var(--side-hover)",
  inputBackgroundColor: "var(--field-bg)",
  inputBorder: { color: "var(--field-line)" },
  fontFamily: "inherit",
  headerFontFamily: "inherit",
  fontSize: "var(--text-md)",
  headerFontSize: "var(--text-sm)",
  headerFontWeight: 600,
  borderRadius: "var(--radius-sm)",
  wrapperBorderRadius: "var(--radius-sm)",
  spacing: "var(--space-1h)",
  browserColorScheme: "inherit",
} as const;
