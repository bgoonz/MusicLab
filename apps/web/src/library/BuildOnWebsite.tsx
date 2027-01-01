import { currentPlatform } from "../sandbox/offline-sandbox";
import { Text } from "../app/text/RichText";
import { t } from "../i18n";
import { siteUrl } from "../platform";
import { ButtonLink } from "../ui";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import { SignInButton } from "../app/account/SignInButton";
import styles from "./LibraryPage.module.css";

const c = classes(styles);

/**
 * The iOS and Android apps leave out the AI builder (docs/plans/phone-apps/capacitor-app.md, Bryan's scope of
 * 6 December 2026), so they point to the website for it (Bryan, 8 December 2026). Plain words only:
 * no prices or credits, since App Store rule 3.1.1 forbids pointing to outside purchases in most
 * countries. The link opens in the app's browser sheet (native/shell.ts); a tool built there shows up
 * under Your tools once the person is signed in to the same account in both.
 */
export const WEBSITE_BUILD_PATH = "/?from=app";

/** The card on the app's Library: build your own tool on the website. */
export function BuildOnWebsite() {
  // The Android preview cannot sync a tool from an account yet.
  if (currentPlatform() === "android") return null;
  return (
    <div className={c("build-on-website")} data-testid="build-on-website">
      <p>
        <Text>
          {t(
            "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.",
          )}
        </Text>
      </p>
      <SignInButton className={c("browse")} />
      <ButtonLink
        href={siteUrl(WEBSITE_BUILD_PATH, true)}
        className={c("browse")}
        icon={<Icon name="arrow" size={16} />}
      >
        {t("Build your own on the website")}
      </ButtonLink>
    </div>
  );
}
