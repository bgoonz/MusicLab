import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { useLocation, useNavigate } from "react-router";
import { PageHeader } from "../../ui";
import { lostScene } from "../../art/scenes";
import { MoveButton } from "./move-to-account";
import { SignInButton } from "./SignInButton";
import { NotFoundPage, PageLoading } from "../load";
import { useServices, type Services } from "../services";

/**
 * Nothing under this address in the account. Signed in, it may be something made on this device before
 * signing in and not moved yet (signing in from its own page used to say it "may have been deleted"): then
 * say where it is and offer to move it here. Signed out, it may be in the account: say so, and offer to sign in
 * (the page reads again once the account is here). Anything else is not found.
 */
export function MissingItem({
  id,
  find,
  detail,
  back,
  onMoved,
}: {
  id: string | undefined;
  /** Looks the id up among what is kept on this device. Pass a function that stays the same. */
  find: (device: Services["device"], id: string) => Promise<unknown>;
  detail: string;
  back?: { to: string; label: string };
  /** It is in the account now, under the same address: read it again. */
  onMoved: () => void;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, device, auth } = useServices();
  const looks = Boolean(id) && !user.isGuest;
  const [here, setHere] = useState<boolean | null>(null);
  useEffect(() => {
    if (!looks || !id) return;
    let live = true;
    setHere(null);
    find(device, id).then(
      (found) => live && setHere(Boolean(found)),
      () => live && setHere(false),
    );
    return () => {
      live = false;
    };
  }, [looks, id, find, device]);

  if (id && user.isGuest && auth.canSignIn)
    return (
      <NotFoundPage
        detail={t(
          "This isn't on this device. If you saved it in your account, sign in to open it.",
        )}
        back={back}
      >
        <SignInButton />
      </NotFoundPage>
    );
  if (looks && here === null) return <PageLoading />;
  if (!looks || !here) return <NotFoundPage detail={detail} back={back} />;
  return (
    <main className="page narrow" data-testid="only-on-device">
      <PageHeader
        art={lostScene}
        title={t("Still on this device")}
        lede={t(
          "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.",
        )}
      />
      <div className="row">
        <MoveButton
          onMoved={(renamed) => {
            // The account had something else under its id (a deleted tool): it has a new address.
            const now = renamed.get(id!);
            if (now)
              navigate(
                pathname.replace(
                  encodeURIComponent(id!),
                  encodeURIComponent(now),
                ),
                {
                  replace: true,
                },
              );
            else onMoved();
          }}
        />
      </div>
    </main>
  );
}

/** The usual lookups. */
export const deviceTool = (device: Services["device"], id: string) =>
  device.tools.get(id);
export const deviceRoutine = (device: Services["device"], id: string) =>
  device.routines.get(id);
export const deviceLesson = (device: Services["device"], id: string) =>
  device.lessons.get(id);
