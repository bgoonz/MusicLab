import { t } from "../i18n";
import {
  resolveSettings,
  type SettingField,
  type SettingValues,
} from "@practice-lab/protocol";
import { useMemo, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { siteUrl } from "../platform";
import { SettingsForm } from "../practice/SettingsForm";
import {
  Button,
  Card,
  Notice,
  type ButtonSize,
  type ButtonVariant,
} from "../ui";
import {
  SETTINGS_PARAM,
  decodeSettings,
  encodeSettings,
  withSettingsParam,
} from "./settings-link";
import styles from "./SettingsLink.module.css";

const c = classes(styles);

interface SettingsLinkOptions {
  /** Prefix for the form's field ids. */
  idPrefix: string;
  /** The button's look, to match the page's other actions. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** A line in the panel, e.g. who the link opens for. */
  note?: ReactNode;
  /** Extra classes for the panel (a page may need to place it on phones). */
  panelClassName?: string;
}

/**
 * "Link with settings" for a page that opens one tool: a button, a panel with the routine editor's
 * settings form and Copy link, the settings a link carries (pass them to ToolFrame as `settings`), and
 * a notice to put above the tool when a link's settings are in use. Tools that declare no settings get
 * nothing: every part is null.
 */
export function useSettingsLink(
  fields: readonly SettingField[] | undefined,
  options: SettingsLinkOptions,
) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const param = params.get(SETTINGS_PARAM);
  const shared = useMemo(() => decodeSettings(fields, param), [fields, param]);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<SettingValues | null>(null);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  if (!fields?.length)
    return { settings: null, button: null, panel: null, notice: null };
  const list = [...fields];

  const link = siteUrl(
    withSettingsParam(
      `${location.pathname}${location.search}`,
      values === null ? null : encodeSettings(list, values),
    ),
  );

  function toggle() {
    if (!open) {
      setValues(shared ?? resolveSettings(list));
      setCopy("idle");
    }
    setOpen(!open);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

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

  const button = (
    <Button
      variant={options.variant}
      size={options.size}
      icon={<Icon name="link" size={options.size === "lg" ? 18 : 16} />}
      aria-expanded={open}
      data-testid="settings-link-toggle"
      onClick={toggle}
    >
      {t("Link with settings")}
    </Button>
  );

  const panel = open ? (
    <Card
      pad="sm"
      className={c("settings-link", options.panelClassName)}
      data-testid="settings-link-panel"
      aria-labelledby={`${options.idPrefix}-link-title`}
      as="section"
    >
      <div className={c("head")}>
        <h2 id={`${options.idPrefix}-link-title`}>{t("Link with settings")}</h2>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("Close")}
        </Button>
      </div>
      <p className={c("muted small")}>
        {t(
          "Choose the settings, then copy a link. Whoever opens it starts the tool with them, and can switch back to their own.",
        )}
        {options.note ? <> {options.note}</> : null}
      </p>
      <SettingsForm
        idPrefix={`${options.idPrefix}-link`}
        fields={list}
        values={values}
        onChange={(next) => {
          setValues(next);
          setCopy("idle");
        }}
      />
      <div className={c("row")}>
        <Button
          variant="primary"
          icon={<Icon name="link" size={16} />}
          data-testid="copy-settings-link"
          onClick={() => void copyLink()}
        >
          {t("Copy link")}
        </Button>
        <span
          className={c("small")}
          role="status"
          data-testid="settings-link-status"
        >
          {copy === "copied"
            ? t("Link copied")
            : copy === "failed"
              ? t("Couldn't copy. Select the link below and copy it.")
              : ""}
        </span>
      </div>
      {copy === "failed" && (
        <input
          className={c("link-text")}
          readOnly
          value={link}
          aria-label={t("Link with settings")}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </Card>
  ) : null;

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

  return { settings: shared, button, panel, notice };
}
