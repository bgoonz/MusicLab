import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { classes } from "../app/classes";
import { usePageMeta } from "../app/page-meta";
import { showNotice } from "../app/undo";
import { t } from "../i18n";
import { Notice, PageHeader } from "../ui";
import { LoadingStatus } from "../ui/LoadingStatus";
import { cloudName } from "./cloud-name";
import {
  claimDriveReturn,
  returnToApp,
  type DriveReturn,
} from "./drive-return";
import { filesState } from "./location";
import { answerText, driveFiles } from "./sync/drive-files";
import styles from "./MyFilesPage.module.css";

const c = classes(styles);

/** Where Google and Dropbox come back to: hands the code to the Worker, then goes back to where Connect was pressed. */
export function ConnectPage() {
  const app = returnToApp();
  return app ? <BackToApp address={app} /> : <Finish />;
}

/** In the phone app's sign-in window, which closes by itself. The link is for when it doesn't. */
function BackToApp({ address }: { address: string }) {
  usePageMeta(t("My files | Practice Lab"), "", { index: false });
  return (
    <main className={c("page files-page")} data-testid="connect-page">
      <PageHeader glow="peach" title={t("My files")} />
      <Notice
        tone="info"
        role="status"
        action={<a href={address}>{t("Open the app")}</a>}
      >
        {t("Going back to the Practice Lab app…")}
      </Notice>
    </main>
  );
}

function Finish() {
  usePageMeta(t("My files | Practice Lab"), "", { index: false });
  const navigate = useNavigate();
  const [problem, setProblem] = useState("");
  const [service] = useState(() => driveFiles.wentTo);
  const cloud = cloudName(service);
  const signedIn = useSyncExternalStore(
    (listener) => driveFiles.subscribe(listener),
    () => driveFiles.signedIn,
  );
  /** The code works once, and an effect may run twice. */
  const returned = useRef<DriveReturn | null | undefined>(undefined);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    if (returned.current === undefined) returned.current = claimDriveReturn();
    const back = (message?: string) => {
      const to = driveFiles.takeReturn();
      done.current = true;
      if (message) showNotice(message);
      void navigate(to, { replace: true });
    };
    if (!returned.current) return back();
    const { state, code } = returned.current;
    if (!code) return back(answerText(service, "cancelled"));
    if (signedIn === "waiting") return;
    if (!signedIn) {
      setProblem(
        t(
          "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.",
          { cloud },
        ),
      );
      return;
    }
    setProblem("");
    done.current = true;
    driveFiles.finish(state, code).then(
      async (result) => {
        // A picked folder with files waits for a yes, and so do files of another account. My files asks for both.
        if (
          result === "connected" &&
          (filesState().earlier || (await driveFiles.asks()))
        ) {
          driveFiles.takeReturn();
          return void navigate("/files", { replace: true });
        }
        const said = answerText(service, result);
        if (result === "connected") back(said);
        else setProblem(said);
      },
      () => setProblem(answerText(service, "failed")),
    );
  }, [signedIn, navigate, service, cloud]);
  return (
    <main className={c("page files-page")} data-testid="connect-page">
      <PageHeader glow="peach" title={cloud} />
      {problem ? (
        <Notice
          tone="bad"
          role="alert"
          action={<Link to="/files">{t("Open My files")}</Link>}
        >
          {problem}
        </Notice>
      ) : (
        <LoadingStatus>{t("Connecting {cloud}…", { cloud })}</LoadingStatus>
      )}
    </main>
  );
}
