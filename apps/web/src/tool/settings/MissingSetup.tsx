import { MoveButton } from "../../app/account/move-to-account";
import { SignInButton } from "../../app/account/SignInButton";
import { classes } from "../../app/interaction/classes";
import { useLoad } from "../../app/load";
import { useServices } from "../../app/services";
import { t } from "../../i18n";
import { setupFits, type SetupTool } from "../../services/tools/setups";
import { Notice } from "../../ui";
import shared from "./SettingsLink.module.css";
import styles from "./SaveSetup.module.css";

const c = classes(styles, shared);

/**
 * The address names a setup that isn't in the account (or on this device, signed out). Like MissingItem for a page of
 * its own: one saved here before signing in can be moved, and signed out it may be in the account.
 */
export function MissingSetup({
  id,
  tool,
  onMoved,
}: {
  id: string;
  tool: SetupTool | null;
  /** It is in the account now: read it again. */
  onMoved: () => void;
}) {
  const { user, device, auth } = useServices();
  const here = useLoad(async () => {
    if (user.isGuest || !tool) return false;
    const found = await device.setups.get(id);
    return Boolean(found && setupFits(found, tool));
  }, [id, user.isGuest, device]);
  // Not a word that may turn out wrong while this device is asked.
  if (!user.isGuest && here.status === "loading") return null;
  const onDevice = here.status === "loaded" && here.value;
  const signIn = user.isGuest && auth.canSignIn;
  return (
    <Notice
      role="status"
      className={c("tool-before", "shared-notice")}
      data-testid="setup-missing"
      action={
        onDevice ? (
          <MoveButton onMoved={onMoved} />
        ) : signIn ? (
          <SignInButton />
        ) : undefined
      }
    >
      {onDevice
        ? t(
            "You saved that setup before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.",
          )
        : signIn
          ? t(
              "That setup isn't on this device, so the tool opened as you last left it. If you saved it in your account, sign in to open it.",
            )
          : t(
              "That setup isn't in your Library any more, so the tool opened as you last left it.",
            )}
    </Notice>
  );
}
