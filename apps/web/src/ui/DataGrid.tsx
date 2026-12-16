import { LoadingStatus } from "./LoadingStatus";
import { Suspense, type ComponentType, type ReactNode } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import type { GridColumn } from "./data-grid";
import { t } from "../i18n";

export type { GridColumn } from "./data-grid";

export interface DataGridProps<T> {
  /** The rows; null while loading. */
  rows: T[] | null;
  columns: GridColumn<T>[];
  /** A stable id per row (keeps scroll and open rows when the data reloads). */
  rowId: (row: T) => string;
  /** What the grid is, for screen readers ("Accounts"). */
  label: string;
  testId?: string;
  /** Show a search box with this placeholder; it filters every column (AG Grid's quick filter). */
  search?: string;
  /** Rows kept at the bottom, outside sorting (totals). */
  pinnedBottom?: T[];
  /** Split into pages of this many rows when there are more. */
  pageSize?: number;
  /** Shown instead of the grid when there are no rows. */
  empty?: ReactNode;
  rowClass?: (row: T) => string | undefined;
}

// AG Grid is its own chunk, loaded only when a grid is on screen.
const Impl = lazyChunk(
  () => import("./DataGridImpl"),
  (m) => m.default,
) as unknown as ComponentType<DataGridProps<unknown>>;

/**
 * A sortable data table: AG Grid Community, themed with the design system's tokens. Use it for any
 * list of records with columns (docs/plans/ag-grid-tables.md); keep cards and lists for prose.
 */
export function DataGrid<T>(props: DataGridProps<T>) {
  if (props.rows === null)
    return <LoadingStatus>{t("Loading…")}</LoadingStatus>;
  if (props.rows.length === 0 && props.empty !== undefined)
    return <p className="muted small">{props.empty}</p>;
  return (
    <Suspense fallback={<LoadingStatus>{t("Loading table…")}</LoadingStatus>}>
      <Impl {...(props as DataGridProps<unknown>)} />
    </Suspense>
  );
}
