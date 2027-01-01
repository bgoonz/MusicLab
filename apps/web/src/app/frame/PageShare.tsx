import { useEffect, useId, useRef, useState } from "react";
import { Popover } from "../interaction/dialogs/Popover";
import { showNotice } from "../interaction/undo-and-retry/undo";
import { usePublicPage } from "../page-meta";
import { IS_NATIVE } from "../../platform";
import { t } from "../../i18n";

/** What to share: a title, the link, and optionally a sentence to send with it (messages and email). */
export type SharedLink = { title: string; url: string; text?: string };
type ShareTarget = { name: string; label: string; href: string };

/** What became of a press on Share or Copy: "" when the share sheet took it, or was closed. */
type Shared = "" | "copied" | "failed";

async function copyPageLink(url: string, browser = navigator): Promise<Shared> {
  try {
    await browser.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

const sharedWords = (shared: Shared) =>
  shared === "copied"
    ? t("Link copied")
    : shared === "failed"
      ? t("Couldn’t copy automatically")
      : "";

/** The device's own share sheet (Messages, AirDrop, Mail… on phones and Macs), else copy the link. */
export async function sharePage(
  page: SharedLink,
  browser = navigator,
): Promise<Shared> {
  if (browser.share) {
    try {
      await browser.share(page);
      return "";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "";
    }
  }
  return copyPageLink(page.url, browser);
}

/** Public pages: post the link to a social site. */
export function socialLinks({ title, url }: SharedLink): ShareTarget[] {
  return [
    {
      name: "X",
      href: `https://x.com/intent/tweet?${new URLSearchParams({ text: title, url })}`,
    },
    {
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: url })}`,
    },
    {
      name: "Reddit",
      href: `https://www.reddit.com/submit?${new URLSearchParams({ title, url })}`,
    },
    {
      name: "Bluesky",
      href: `https://bsky.app/intent/compose?${new URLSearchParams({ text: `${title} ${url}` })}`,
    },
    {
      name: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`,
    },
  ].map((target) => ({
    ...target,
    label: t("Share on {site}", { site: target.name }),
  }));
}

/**
 * Private links (a live lesson invite): send it to one person. Text message and email open the device's
 * own app, so the page stays where it is; WhatsApp and Telegram open in a new tab. sms: and mailto: bodies
 * use %20, not "+", which those apps would show as a plus sign.
 */
export function messageLinks({ title, url, text }: SharedLink): ShareTarget[] {
  const body = `${text ?? title} ${url}`;
  return [
    {
      name: "Text message",
      label: t("Text message"),
      href: `sms:?&body=${encodeURIComponent(body)}`,
    },
    {
      name: "Email",
      label: t("Email"),
      href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`,
    },
    {
      name: "WhatsApp",
      label: "WhatsApp",
      href: `https://wa.me/?${new URLSearchParams({ text: body })}`,
    },
    {
      name: "Telegram",
      label: "Telegram",
      href: `https://t.me/share/url?${new URLSearchParams({ url, text: text ?? title })}`,
    },
  ];
}

/**
 * A Share button with a menu: the given targets, Copy link, and the device's share sheet where there is one.
 * Used for every public page (social targets) and for a live lesson's invite (message targets).
 */
export function ShareMenu({
  page,
  targets,
  label = t("Share"),
  panelLabel = t("Share this page"),
  toggleClassName = "page-share-toggle",
}: {
  page: SharedLink;
  targets: ShareTarget[];
  label?: string;
  panelLabel?: string;
  toggleClassName?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [shared, setShared] = useState<Shared>("");
  // Opens toward the side with room: leftward from a button near the right edge (the page header), rightward
  // from one near the left (the invite link on a phone, where it wraps under the link).
  const [align, setAlign] = useState<"end" | "start">("end");

  // Escape closes it even when focus isn't inside: Safari doesn't focus a button you click, so after
  // "Copy link" the key would otherwise go to the page. (Inside, the handler below stops it first.)
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    // Escape is handled here rather than by Popover, so focus goes back to Share.
    <Popover
      className="page-share"
      open={open}
      onDismiss={() => setOpen(false)}
      closeOnEscape={false}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        className={toggleClassName}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          // The app goes straight to the phone's own share sheet, as other apps do (Android's web view has
          // none, so it keeps the menu).
          if (IS_NATIVE && typeof navigator.share === "function") {
            void sharePage(page).then(
              (done) => done && showNotice(sharedWords(done)),
            );
            return;
          }
          setShared("");
          setAlign(
            (trigger.current?.getBoundingClientRect().right ?? Infinity) < 240
              ? "start"
              : "end",
          );
          setOpen(!open);
        }}
      >
        {label}
      </button>
      {open && (
        <div
          className="page-share-panel pop-surface"
          id={id}
          role="group"
          aria-label={panelLabel}
          data-align={align}
        >
          {targets.map(({ name, label: targetLabel, href }) => {
            // App links (sms:, mailto:) open the device's app; web ones a new tab. Either way this page stays.
            const web = href.startsWith("https:");
            return (
              <a
                key={name}
                href={href}
                {...(web
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {targetLabel}
              </a>
            );
          })}
          <div className="page-share-actions">
            <button
              type="button"
              onClick={async () => setShared(await copyPageLink(page.url))}
            >
              {t("Copy link")}
            </button>
            {typeof navigator.share === "function" && (
              <button
                type="button"
                onClick={async () => setShared(await sharePage(page))}
              >
                {t("More sharing options")}
              </button>
            )}
          </div>
          <span role="status">{sharedWords(shared)}</span>
          {shared === "failed" && (
            <input
              readOnly
              aria-label={t("Page link")}
              value={page.url}
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </div>
      )}
    </Popover>
  );
}

export function PageShare() {
  const page = usePublicPage();
  return (
    page && <ShareMenu key={page.url} page={page} targets={socialLinks(page)} />
  );
}
