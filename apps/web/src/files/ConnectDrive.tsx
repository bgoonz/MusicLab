import { useState } from "react";
import { useLocation } from "react-router";
import { Icon } from "../app/icons";
import { showNotice } from "../app/undo";
import { t } from "../i18n";
import { Button, type ButtonSize } from "../ui";
import type { Connect } from "./location";
import { TabBlocked } from "./offer";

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
          .catch((error: unknown) =>
            showNotice(
              error instanceof TabBlocked
                ? t(
                    "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect Google Drive in My files.",
                  )
                : t("Google Drive couldn't be opened. Try again."),
            ),
          )
          // Also when they come back with the browser's Back button.
          .finally(() => setBusy(false));
      }}
    >
      {again ? t("Connect again") : t("Connect Google Drive")}
    </Button>
  );
}
