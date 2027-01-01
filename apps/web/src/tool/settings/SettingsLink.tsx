import { t } from "../../i18n";
import {
  resolveSettings,
  type SettingField,
  type SettingValues,
} from "@practice-lab/protocol";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";
import { classes } from "../../app/interaction/classes";
import { Popover } from "../../app/interaction/dialogs/Popover";
import { sharePage, socialLinks } from "../../app/frame/PageShare";
import { usePublicPage } from "../../app/page-meta";
import { IS_NATIVE, siteUrl } from "../../platform";
import { SettingsForm } from "../../practice/SettingsForm";
import { Button, Notice } from "../../ui";
import { TOOL_BAR_BUTTON, TOOL_BAR_LABEL } from "../../sandbox/tool-view/tool-bar";
import {
  SETTINGS_PARAM,
  decodeSettings,
  encodeSettings,
  withSettingsParam,
} from "./settings-link";
import { SETUP_PARAM } from "../../services/tools/setups";
import styles from "./SettingsLink.module.css";

const c = classes(styles);

export interface ShareOptions {
  /** The tool's declared settings: with any, the panel offers "Choose settings for the link". */
  fields: readonly SettingField[] | undefined;
  /** The settings a link opened this page with: the switch starts on with them. */
  shared: SettingValues | null;
  /** The tool's name, for the device's share sheet. */
  title: string;
  /** For field ids. */
  idPrefix: string;
  /** A line in the panel, e.g. who the link opens for. */
  note?: ReactNode;
}

/**
 * The settings a link opened a tool page with (pass them to ToolFrame as `settings`), the notice to put
 * above the tool while they are in use, and what the bar's Share panel needs. Share took over "Link with
 * settings" (U2): one panel, the link, and a "Choose settings for the link" switch where the tool has settings.
 * They start from the tool's own settings: the page can't see what is set inside the tool right now.
 */
export function useSettingsLink(
  fields: readonly SettingField[] | undefined,
  options: { idPrefix: string; title: string; note?: ReactNode },
) {
  const [params, setParams] = useSearchParams();
  const param = params.get(SETTINGS_PARAM);
  const shared = useMemo(() => decodeSettings(fields, param), [fields, param]);

  function dropShared() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(SETTINGS_PARAM);
        return next;
      },
      { replace: true },
    );
  }

  const notice = shared ? (
    <Notice
      role="status"
      className={c("tool-before", "shared-notice")}
      data-testid="shared-settings-notice"
      action={
        <Button
          variant="link"
          data-testid="use-own-settings"
          onClick={dropShared}
        >
          {t("Use my own settings")}
        </Button>
      }
    >
      {t("Opened with shared settings")}
    </Notice>
  ) : null;

  const share: ShareOptions = {
    fields: fields?.length ? fields : undefined,
    shared,
    title: options.title,
    idPrefix: options.idPrefix,
    ...(options.note ? { note: options.note } : {}),
  };
  return { settings: shared, notice, share };
}

/** Share in a tool's bar, and its panel. */
export function SharePanel({
  fields,
  shared,
  title,
  idPrefix,
  note,
}: ShareOptions) {
  const id = useId();
  const location = useLocation();
  const publicPage = usePublicPage();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Null: a plain link. Otherwise the settings the link carries.
  const [values, setValues] = useState<SettingValues | null>(null);
  const [status, setStatus] = useState<"" | "copied" | "failed">("");
  const list = fields ? [...fields] : [];

  // A setup is private (docs/features/tools/setups.md): the link never names one, only the tool.
  const search = new URLSearchParams(location.search);
  search.delete(SETUP_PARAM);
  const query = search.toString();
  const link = siteUrl(
    withSettingsParam(
      `${location.pathname}${query ? `?${query}` : ""}`,
      values === null || !list.length ? null : encodeSettings(list, values),
    ),
  );

  function toggle() {
    if (!open) {
      // Opened from a link with settings: the switch starts on, with those.
      setValues(shared && list.length ? shared : null);
      setStatus("");
    }
    setOpen(!open);
  }

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <Popover
      className={c("share")}
      open={open}
      onDismiss={() => setOpen(false)}
      closeOnEscape={false}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.stopPropagation();
        close();
      }}
    >
      <Button
        ref={trigger}
        size="sm"
        className={TOOL_BAR_BUTTON}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-testid="tool-share"
        onClick={toggle}
        icon={
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 9H5v11h14V9h-3M12 3v12M8 7l4-4 4 4" />
          </svg>
        }
      >
        <span className={TOOL_BAR_LABEL}>{t("Share")}</span>
      </Button>
      {open && (
        <section
          id={id}
          className={c("share-panel pop-surface")}
          aria-labelledby={`${idPrefix}-share-title`}
          data-testid="share-panel"
        >
          <div className={c("head")}>
            <h2 id={`${idPrefix}-share-title`}>{t("Share")}</h2>
            <Button variant="ghost" size="sm" onClick={close}>
              {t("Close")}
            </Button>
          </div>
          <input
            className={c("link-text")}
            readOnly
            value={link}
            aria-label={t("Link")}
            data-testid="share-link"
            onFocus={(event) => event.currentTarget.select()}
          />
          {list.length > 0 && (
            <label className={c("switch")}>
              <input
                type="checkbox"
                role="switch"
                checked={values !== null}
                data-testid="share-with-settings"
                onChange={(event) => {
                  setValues(
                    event.target.checked
                      ? (shared ?? resolveSettings(list))
                      : null,
                  );
                  setStatus("");
                }}
              />
              <span>{t("Choose settings for the link")}</span>
            </label>
          )}
          {values !== null && list.length > 0 && (
            <>
              <p className={c("muted small")}>
                {t(
                  "These start from the tool's usual settings, not what you have set in it now.",
                )}{" "}
                {t(
                  "Whoever opens the link starts the tool with these settings, and can switch back to their own.",
                )}
              </p>
              <SettingsForm
                idPrefix={`${idPrefix}-share`}
                fields={list}
                values={values}
                toggle={false}
                onChange={(next) => {
                  setValues(next ?? resolveSettings(list));
                  setStatus("");
                }}
              />
            </>
          )}
          {note && <p className={c("muted small")}>{note}</p>}
          <div className={c("row")}>
            <Button
              variant="primary"
              data-testid="copy-share-link"
              onClick={() => void copy()}
            >
              {t("Copy link")}
            </Button>
            {typeof navigator.share === "function" && (
              <Button
                onClick={() =>
                  void sharePage({ title, url: link }).then(
                    (done) => done && setStatus(done),
                  )
                }
              >
                {IS_NATIVE ? t("Share…") : t("More sharing options")}
              </Button>
            )}
            <span
              className={c("small")}
              role="status"
              data-testid="share-status"
            >
              {status === "copied"
                ? t("Link copied")
                : status === "failed"
                  ? t("Couldn't copy. Select the link above and copy it.")
                  : ""}
            </span>
          </div>
          {/* A public page (a template's practice page, a Community tool): post it on a social site too. */}
          {publicPage && values === null && (
            <p className={c("social small")}>
              {socialLinks(publicPage).map(({ name, label, href }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                </a>
              ))}
            </p>
          )}
        </section>
      )}
    </Popover>
  );
}
