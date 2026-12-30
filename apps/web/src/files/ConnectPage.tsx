import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { classes } from "../app/classes";
import { usePageMeta } from "../app/page-meta";
import { showNotice } from "../app/undo";
import { t } from "../i18n";
import { Notice, PageHeader } from "../ui";
import { LoadingStatus } from "../ui/LoadingStatus";
import { claimDriveReturn, takeAside, type DriveReturn } from "./drive-return";
import { filesState } from "./location";
import { driveFiles } from "./sync/drive-files";
import styles from "./MyFilesPage.module.css";

const c = classes(styles);

/** Where Google comes back to: hands the code to the Worker, then goes back to where Connect was pressed. */
export function ConnectPage() {
  usePageMeta(t("Google Drive | Practice Lab"), "", { index: false });
  const navigate = useNavigate();
  const [problem, setProblem] = useState("");
  /** In a tab of its own, which closes by itself where the browser lets it: what it came to. */
  const [ended, setEnded] = useState("");
  const aside = useRef(false);
  const signedIn = useSyncExternalStore(
    (listener) => driveFiles.subscribe(listener),
    () => driveFiles.signedIn,
  );
  /** The code works once, and an effect may run twice. */
  const returned = useRef<DriveReturn | null | undefined>(undefined);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    if (returned.current === undefined) {
      returned.current = claimDriveReturn();
      aside.current = Boolean(
        returned.current && takeAside(returned.current.state),
      );
    }
    const back = (message?: string) => {
      if (aside.current) {
        done.current = true;
        setEnded(message ?? "");
        return window.close();
      }
      const to = driveFiles.takeReturn();
      done.current = true;
      if (message) showNotice(message);
      void navigate(to, { replace: true });
    };
    if (!returned.current) return back();
    const { state, code } = returned.current;
    if (!code)
      return back(t("Google Drive wasn't connected. Nothing changed."));
    if (signedIn === "waiting") return;
    if (!signedIn) {
      setProblem(
        t(
          "You're signed out here. Sign in to Practice Lab, then connect Google Drive in My files.",
        ),
      );
      return;
    }
    setProblem("");
    done.current = true;
    driveFiles.finish(state, code).then(
      (result) => {
        // A picked folder with files waits for a yes, and so do files of another account. My files asks for both.
        const now = filesState();
        if (
          result === "connected" &&
          !aside.current &&
          (now.status === "ready" || now.earlier)
        ) {
          driveFiles.takeReturn();
          return void navigate("/files", { replace: true });
        }
        if (result === "connected")
          return back(
            t(
              "Google Drive is connected. What you save now goes there too, on every device you sign in on.",
            ),
          );
        setProblem(
          result === "not_allowed"
            ? t(
                "Google didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue at Google.",
              )
            : result === "invalid"
              ? t(
                  "That took too long, or it was started with another account. Try again.",
                )
              : t("Google Drive couldn't be connected. Try again."),
        );
      },
      () => setProblem(t("Google Drive couldn't be connected. Try again.")),
    );
  }, [signedIn, navigate]);
  return (
    <main className={c("page files-page")} data-testid="connect-page">
      <PageHeader glow="peach" title="Google Drive" />
      {problem ? (
        <Notice
          tone="bad"
          role="alert"
          action={<Link to="/files">{t("Open My files")}</Link>}
        >
          {problem}
        </Notice>
      ) : ended ? (
        <Notice tone="info" role="status">
          {ended} {t("You can close this tab and go on in the other one.")}
        </Notice>
      ) : (
        <LoadingStatus>{t("Connecting Google Drive…")}</LoadingStatus>
      )}
    </main>
  );
}
