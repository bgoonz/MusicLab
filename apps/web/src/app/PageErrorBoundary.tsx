import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Button, PageHeader } from "../ui";
import { classes } from "./classes";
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
class Boundary extends Component<Props, { error: Error | null; key: string }> {
  state = { error: null as Error | null, key: this.props.resetKey };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(props: Props, state: { error: Error | null; key: string }) {
    return props.resetKey === state.key ? null : { error: null, key: props.resetKey };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("A page failed to draw", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className={c("page narrow")} role="alert" data-testid="page-error">
        <PageHeader
          title="Something went wrong"
          lede={<>This page couldn't be shown. <Button variant="link" onClick={() => window.location.reload()}>Reload</Button> or go <Link to="/">back to the library</Link>.</>}
        />
      </main>
    );
  }
}

export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}
