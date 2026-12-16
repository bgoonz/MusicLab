import {
  ClientSideRowModelModule,
  CellStyleModule,
  ModuleRegistry,
  PaginationModule,
  PinnedRowModule,
  QuickFilterModule,
  RenderApiModule,
  RowAutoHeightModule,
  RowStyleModule,
  TooltipModule,
  themeQuartz,
  type ColDef,
  type GridApi,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { GRID_THEME_PARAMS, layoutColumns } from "./data-grid";
import type { DataGridProps } from "./DataGrid";
import { t } from "../i18n";

// Only the Community modules we use (not AllCommunityModule), to keep this chunk small.
ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  CellStyleModule,
  PaginationModule,
  PinnedRowModule,
  QuickFilterModule,
  RenderApiModule,
  RowAutoHeightModule,
  RowStyleModule,
  TooltipModule,
]);

const theme = themeQuartz.withParams(GRID_THEME_PARAMS);

// flex 1 by default: without it a column is 200px wide and grids outgrow their card.
const DEFAULT_COLUMN: ColDef = {
  sortable: true,
  resizable: true,
  minWidth: 80,
  flex: 1,
  suppressMovable: true,
};

export default function DataGridImpl<T>({
  rows,
  columns,
  rowId,
  label,
  testId,
  search,
  pinnedBottom,
  pageSize,
  rowClass,
}: DataGridProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<GridApi<T> | null>(null);
  const [width, setWidth] = useState(0);
  const [quick, setQuick] = useState("");
  const searchId = useId();

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry!.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Columns hide and the first one pins by the grid's own width (not the window's).
  const columnDefs = useMemo(
    () => layoutColumns(columns, width),
    [columns, width],
  );

  // Cells render buttons and links from the page's state: redraw them when that changes.
  useEffect(() => {
    api.current?.refreshCells({ force: true });
  }, [columns, rows]);

  const data = rows ?? [];
  const paged = pageSize !== undefined && data.length > pageSize;

  return (
    <div
      className="data-grid"
      data-testid={testId}
      ref={box}
      role="region"
      aria-label={label}
    >
      {search && (
        <input
          id={searchId}
          type="search"
          className="data-grid-search"
          placeholder={search}
          aria-label={t("Search {what}", { what: label.toLowerCase() })}
          value={quick}
          onChange={(event) => setQuick(event.target.value)}
        />
      )}
      <AgGridReact<T>
        theme={theme}
        rowData={data}
        columnDefs={columnDefs}
        defaultColDef={DEFAULT_COLUMN as ColDef<T>}
        getRowId={(params) => rowId(params.data)}
        getRowClass={
          rowClass
            ? (params) =>
                params.data && !params.node.rowPinned
                  ? rowClass(params.data)
                  : undefined
            : undefined
        }
        domLayout="autoHeight"
        quickFilterText={quick}
        pinnedBottomRowData={pinnedBottom}
        pagination={paged}
        paginationPageSize={pageSize}
        paginationPageSizeSelector={false}
        suppressCellFocus
        suppressColumnVirtualisation
        enableCellTextSelection
        ensureDomOrder
        tooltipShowDelay={300}
        onGridReady={(event) => {
          api.current = event.api;
        }}
      />
    </div>
  );
}
