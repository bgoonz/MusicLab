import { Component, type ErrorInfo, type ReactNode } from "react";
import { useLocation } from "react-router";
import { Button, PageHeader } from "../ui";
import { classes } from "./interaction/classes";
import {
  isChunkLoadError,
  isLeaving,
  isOffline,
  isReloading,
  onRecoveryChange,
  partMissedOffline,
  recoverFromStaleChunk,
} from "./chunk-recovery";
import { PageNeedsConnection } from "./banners/OfflineNote";
import { PagePlaceholder } from "./frame/PagePlaceholder";
import styles from "./App.module.css";
import { t } from "../i18n";
import { Sentence } from "./text/RichText";
import { buildScene } from "../art/scenes";
import { lostScene } from "../art/scenes";

const c = classes(styles);

interface Props {
  /** Changes when the page changes, so leaving a broken page clears the error. */
  resetKey: string;
  children: ReactNode;
}

/**
 * Catches an error while drawing a page, so one bad page (for example, bad data from someone else's
 * community entry) shows a message instead of blanking the whole app. The sidebar and banners stay.
 */
class Boundary extends Component<
  Props,
  {
    error: Error | null;
    key: string;
    reloading: boolean;
    leaving: boolean;
    offline: boolean;
  }
> {
  state = {
    error: null as Error | null,
    key: this.props.resetKey,
    reloading: isReloading(),
    leaving: false,
    offline: false,
  };
  private stopListening = () => {};

  componentDidMount() {
    this.stopListening = onRecoveryChange(() =>
      this.setState({ reloading: isReloading(), leaving: isLeaving() }),
    );
  }

  componentWillUnmount() {
    this.stopListening();
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
      leaving: isLeaving(),
      offline: isOffline(),
    };
  }

  static getDerivedStateFromProps(
    props: Props,
    state: { error: Error | null; key: string },
  ) {
    return props.resetKey === state.key
      ? null
      : { error: null, key: props.resetKey };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // The app was deployed while this tab was open: load the new version (same address and state).
    if (isChunkLoadError(error)) {
      if (recoverFromStaleChunk()) this.setState({ reloading: true });
      return;
    }
    console.error("A page failed to draw", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (isChunkLoadError(this.state.error))
      // Being left, the page gave up its downloads: no deploy to speak of.
      return this.state.leaving ? (
        <PagePlaceholder />
      ) : this.state.offline ? (
        <PageNeedsConnection />
      ) : (
        <UpdatedNotice reloading={this.state.reloading} />
      );
    return (
      <main className={c("page narrow")} role="alert" data-testid="page-error">
        <PageHeader
          art={lostScene}
          title={t("Something went wrong")}
          lede={
            <Sentence
              text={t(
                "This page couldn't be shown. {reload} or go [back to the library](/).",
              )}
              reload={
                <Button variant="link" onClick={() => window.location.reload()}>
                  {t("Reload")}
                </Button>
              }
            />
          }
        />
      </main>
    );
  }
}

/** A page whose code was replaced by a deploy: never "Something went wrong", which it isn't. */
function UpdatedNotice({ reloading }: { reloading: boolean }) {
  return (
    <main
      className={c("page narrow")}
      role="status"
      data-testid="page-updated"
      aria-busy={reloading || undefined}
    >
      <PageHeader
        art={buildScene}
        title={t("Practice Lab was just updated")}
        lede={
          reloading ? (
            <>{t("Loading the new version…")}</>
          ) : (
            <Sentence
              text={t(
                "This page needs the new version. {reload} to get it. If a tool is being built, wait for it to finish first.",
              )}
              reload={
                <Button
                  variant="link"
                  onClick={() => window.location.reload()}
                  data-testid="page-updated-reload"
                >
                  {t("Reload")}
                </Button>
              }
            />
          )
        }
      />
    </main>
  );
}

export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}

/**
 * Around a part of the app outside any page (a dialog, the help panel) whose code loads on demand: a
 * missing chunk starts the reload (or the "just updated" banner) and draws nothing, rather than taking
 * the whole app down. With no network the banner says so. Any other error goes on to the boundary above.
 */
export class ChunkBoundary extends Component<
  { children: ReactNode },
  { error: unknown }
> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidCatch(error: unknown) {
    if (!isChunkLoadError(error)) return;
    if (isOffline()) partMissedOffline();
    else recoverFromStaleChunk();
  }

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (!isChunkLoadError(error)) throw error;
    return null;
  }
}
