import { useState } from "react";
import { useLocation } from "react-router";
import { Icon } from "../app/icons";
import { showNotice } from "../app/undo";
import { t } from "../i18n";
import { Button, type ButtonSize } from "../ui";
import type { Connect } from "./location";

/** Opens Google's Allow screen in this tab, and comes back to this page. */
export function ConnectDrive({
  connect,
  size,
  again,
}: {
  connect: Connect;
  size: ButtonSize;
  /** Google ended the connection. */
  again?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const { pathname, search } = useLocation();
  return (
    <Button
      variant="primary"
      size={size}
      icon={<Icon name="folder" size={size === "lg" ? 20 : 16} />}
      data-testid="connect-drive"
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        connect(pathname + search)
          .catch(() =>
            showNotice(t("Google Drive couldn't be opened. Try again.")),
          )
          // Also when they come back with the browser's Back button.
          .finally(() => setBusy(false));
      }}
    >
      {again ? t("Connect again") : t("Connect Google Drive")}
    </Button>
  );
}
