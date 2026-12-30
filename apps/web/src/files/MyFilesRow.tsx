import { useEffect, useState } from "react";
import { Link } from "react-router";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { t, tn } from "../i18n";
import styles from "./MyFilesRow.module.css";
import { useMyFilesHere } from "./useMyFilesHere";

const c = classes(styles);

/**
 * My files' row at the top of Library in the phone app (Bryan, 16 December: no fifth tab, but a row on
 * Library, one in Settings and the save toast). Drawn at once; the count comes once the folder is read, and
 * My files' code loads only then, so Library's first paint doesn't wait for it.
 */
export function MyFilesRow() {
  const [count, setCount] = useState<number | null>(null);
  // Nothing on a build without FileLibraryPlugin: saves there stay the share sheet.
  const here = useMyFilesHere();
  useEffect(() => {
    if (!here) return;
    let live = true;
    void import("./storage/location")
      .then(async ({ loadFiles, filesState }) => {
        await loadFiles();
        const state = filesState();
        if (state.status !== "app" && state.status !== "ready") return;
        const files = await state.store.all();
        if (live) setCount(files.length);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [here]);
  if (!here) return null;
  return (
    <Link to="/files" className={c("row")} data-testid="library-my-files">
      <span className={c("icon")}>
        <Icon name="folder" size={22} />
      </span>
      <span className={c("text")}>
        <strong>{t("My files")}</strong>
        <span>
          {count
            ? tn(count, "{count} file", "{count} files")
            : t("Takes, tool files and backups you save")}
        </span>
      </span>
      <Icon name="arrow" size={18} />
    </Link>
  );
}
