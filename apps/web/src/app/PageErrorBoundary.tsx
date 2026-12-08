import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Button, PageHeader } from "../ui";
import { classes } from "./classes";
import {
  isChunkLoadError,
  isReloading,
  onRecoveryChange,
  recoverFromStaleChunk,
} from "./chunk-recovery";
import styles from "./App.module.css";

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
  { error: Error | null; key: string; reloading: boolean }
> {
  state = {
    error: null as Error | null,
    key: this.props.resetKey,
    reloading: isReloading(),
  };
  private stopListening = () => {};

  componentDidMount() {
    this.stopListening = onRecoveryChange(() =>
      this.setState({ reloading: isReloading() }),
    );
  }

  componentWillUnmount() {
    this.stopListening();
  }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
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
      return <UpdatedNotice reloading={this.state.reloading} />;
    return (
      <main className={c("page narrow")} role="alert" data-testid="page-error">
        <PageHeader
          title="Something went wrong"
          lede={
            <>
              This page couldn't be shown.{" "}
              <Button variant="link" onClick={() => window.location.reload()}>
                Reload
              </Button>{" "}
              or go <Link to="/">back to the library</Link>.
            </>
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
        title="Practice Lab was just updated"
        lede={
          reloading ? (
            <>Loading the new version…</>
          ) : (
            <>
              This page needs the new version.{" "}
              <Button
                variant="link"
                onClick={() => window.location.reload()}
                data-testid="page-updated-reload"
              >
                Reload
              </Button>{" "}
              to get it; anything you were building carries on.
            </>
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
 * the whole app down. Any other error goes on to the boundary above.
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
    if (isChunkLoadError(error)) recoverFromStaleChunk();
  }

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (!isChunkLoadError(error)) throw error;
    return null;
  }
}
