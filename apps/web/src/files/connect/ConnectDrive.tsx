import { useState } from "react";
import { useLocation } from "react-router";
import { Icon } from "../../app/frame/icons";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { t } from "../../i18n";
import { Button, type ButtonSize } from "../../ui";
import { cloudName } from "./cloud-name";
import type { Connect } from "../storage/location";
import { TabBlocked } from "../saving/offer";

/** Opens the service's Allow screen, and comes back to this page. */
export function ConnectDrive({
  connect,
  size,
  again,
}: {
  connect: Connect;
  size: ButtonSize;
  /** The service ended the connection. */
  again?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const { pathname, search } = useLocation();
  const cloud = cloudName(connect.service);
  return (
    <Button
      variant="primary"
      size={size}
      icon={<Icon name="folder" size={size === "lg" ? 20 : 16} />}
      data-testid={
        connect.service === "dropbox" ? "connect-dropbox" : "connect-drive"
      }
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        connect
          .start(pathname + search)
          .catch((error: unknown) =>
            showNotice(
              error instanceof TabBlocked
                ? t(
                    "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.",
                    { cloud },
                  )
                : t("{cloud} couldn't be opened. Try again.", { cloud }),
            ),
          )
          // Also when they come back with the browser's Back button.
          .finally(() => setBusy(false));
      }}
    >
      {again ? t("Connect again") : t("Connect {cloud}", { cloud })}
    </Button>
  );
}
