import { forgetPublishedIds } from "../library/published-ids";
import { focusIfLost, scrollBehavior } from "../app/interaction/motion";
import { useEffect, useRef, useState, type Ref } from "react";
import { useWarmAppCheck } from "../app/account/useWarmAppCheck";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings/settings";
import { checkBeforePublish } from "../services/community/publish-check";
import { drawTool } from "../services/tools/drawings";
import { FREE_API } from "../services/ai/builds/generation";
import {
  myModeration,
  type ModerationRecord,
} from "../services/community/moderation";
import { CATEGORIES, type Category } from "@practice-lab/protocol";
import {
  INSTRUMENTS,
  LEVELS,
  communityKey,
  publicName,
  InvalidPublishError,
  publishVersion,
  publishedId,
  tagLabel,
  type PublishedTool,
  type RatingSummary,
} from "../services/community/community";
import type { ToolRecord, ToolVersionRecord } from "../services/tools/tools";
import { RatingBadge } from "./Ratings";
import { classes } from "../app/interaction/classes";
import { Button, ButtonLink, Field, FieldRow, TryAgain } from "../ui";
import styles from "./PublishPanel.module.css";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { ActionError, useSignIn } from "../app/interaction/action";
import { explainActionError } from "../app/load-state";
import { t } from "../i18n";
import { Sentence } from "../app/text/RichText";

const c = classes(styles);

/**
 * On a tool you built: publish the version you're looking at to the community, update it, or take
 * it down. Shows its rating once published. `inline` is the workshop's button under Build a new tool.
 */
export function PublishPanel({
  record,
  version,
  onChange,
  inline = false,
  openRequest = 0,
}: {
  record: ToolRecord;
  version: ToolVersionRecord;
  onChange?: () => void;
  inline?: boolean;
  /**
   * Bumped to open the form and bring it into view: the tool page's ⋯ › Publish, and a card's menu, which
   * opens the tool page at #publish (U2: one Publish form everywhere).
   */
  openRequest?: number;
}) {
  const { confirm, dialog } = useConfirm();
  const { community, tools, user, auth, db } = useServices();
  const aiOff = useAiOff();
  const [moderation, setModeration] = useState<ModerationRecord | null>(null);
  const { signIn, error: signInError } = useSignIn();
  const id = publishedId(user.id, record.id);
  const [published, setPublished] = useState<PublishedTool | null | undefined>(
    undefined,
  );
  // Whether it's published couldn't be read: Publish waits, as it may be published already.
  const [unread, setUnread] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [open, setOpen] = useState(openRequest > 0);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (openRequest > 0) setOpen(true);
  }, [openRequest]);
  // Once it has drawn (it reads whether the tool is published first), scroll it into view.
  const drawn = published !== undefined || unread;
  useEffect(() => {
    if (openRequest > 0 && drawn)
      box.current?.scrollIntoView({
        block: "center",
        behavior: scrollBehavior(),
      });
  }, [openRequest, drawn]);
  // Publishing runs a check on the Worker, which needs an App Check token.
  useWarmAppCheck(open && !user.isGuest);
  // Until one is typed or published under, the account's own: it changes when someone signs in here.
  const [chosenName, setName] = useState<string | null>(null);
  const name = chosenName ?? publicName(user);
  // The AI picked the category when it built the tool; the publisher confirms it (and can tag who it's for).
  const [category, setCategory] = useState<Category>(
    version.tool.manifest.category,
  );
  const [instrument, setInstrument] = useState("");
  const [level, setLevel] = useState("");
  const [state, setState] = useState<
    { kind: "idle" | "busy" } | { kind: "error"; message: string }
  >({ kind: "idle" });

  useEffect(() => {
    let live = true;
    void community
      .get(id)
      .then((entry) => {
        if (!live) return;
        setPublished(entry);
        setUnread(false);
        setName(entry?.ownerName ?? null);
        // "Publish version N instead" sends these too: what was chosen last time stays.
        if (entry) {
          setCategory(entry.category);
          setInstrument(entry.instrument ?? "");
          setLevel(entry.level ?? "");
          void community
            .summary(communityKey(entry.id))
            .then((s) => live && setSummary(s));
        }
      })
      .catch(() => {
        if (!live) return;
        setPublished(undefined);
        setUnread(true);
      });
    return () => {
      live = false;
    };
  }, [community, id, attempt]);

  // A warning or ban from the admins, so the publisher knows why (the rules enforce a ban).
  useEffect(() => {
    if (!db || user.isGuest) return;
    let live = true;
    void myModeration(db, user.id)
      .then((record) => live && setModeration(record))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [db, user]);

  /** The button pressed has gone: the one in its place, or the form itself (a field would open a phone's keyboard). */
  const keepPlace = () =>
    focusIfLost(
      () =>
        box.current?.querySelector<HTMLElement>(
          'form, [data-testid="publish"], [data-testid="view-published"]',
        ),
      { preventScroll: true },
    );
  const show = (form: boolean) => {
    setOpen(form);
    keepPlace();
  };

  if (!drawn) return null;

  // On a tool's page the panel is a small card; in the workshop it sits on its own line.
  const frame = inline ? "publish-inline" : "ui-card pad-sm";

  if (moderation?.status === "banned") {
    return (
      <p
        ref={box as Ref<HTMLParagraphElement>}
        className={c(frame, "small")}
        role="status"
        data-testid="publish-banned"
      >
        {t("Your account can't publish to the community.")} {moderation.note}
      </p>
    );
  }

  if (!community.canWrite(user)) {
    return (
      <>
        <p
          ref={box as Ref<HTMLParagraphElement>}
          className={c(frame, "muted small")}
          data-testid="publish-sign-in"
        >
          <Sentence
            text={t("{signIn} to share this tool with the community.")}
            signIn={
              <Button variant="link" onClick={() => void signIn()}>
                {t("Sign in")}
              </Button>
            }
          />
        </p>
        <ActionError error={signInError} />
      </>
    );
  }

  if (published === undefined)
    return (
      <div
        ref={box as Ref<HTMLDivElement>}
        className={c(frame)}
        data-testid="publish-panel"
      >
        <div className={c("row publish-closed")}>
          <span className={c("muted small")}>
            {t("Couldn't check whether this tool is published.")}
          </span>
          <TryAgain onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      </div>
    );

  const warning =
    moderation?.status === "warned"
      ? moderation.note ||
        t("The admins have warned your account about something you published.")
      : "";

  async function publish() {
    setState({ kind: "busy" });
    try {
      // The automatic check (skipped with No AI on): "block" stops here, "flag" asks an admin to look.
      const check = aiOff
        ? null
        : await checkBeforePublish(
            FREE_API,
            await auth.idToken().catch(() => null),
            version.tool,
            version.tool.manifest.title,
          );
      if (check?.verdict === "block") {
        setState({
          kind: "error",
          message: t(
            "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.",
            {
              reason: check.reason || t("the automatic check found a problem."),
            },
          ),
        });
        keepPlace();
        return;
      }
      const entry = await publishVersion(
        community,
        user,
        record,
        version,
        name,
        { category, instrument, level },
      );
      if (check?.verdict === "flag") {
        await community
          .report({
            publishedId: entry.id,
            reporterId: user.id,
            reason: `Automatic check: ${check.reason || "worth a look"}`.slice(
              0,
              500,
            ),
          })
          .catch(() => {});
      }
      setPublished(entry);
      forgetPublishedIds(community, user.id);
      setOpen(false);
      setState({ kind: "idle" });
      onChange?.();
      // A tool published without a drawing (made signed out, or before there were any) gets one now.
      if (!aiOff && entry.drawing === undefined)
        void drawTool(
          {
            api: FREE_API,
            idToken: () => auth.idToken(),
            tools,
            community,
            user,
          },
          record,
        ).catch(() => {});
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof InvalidPublishError
            ? error.message
            : explainActionError(t("Couldn't publish it."), error),
      });
    }
    keepPlace();
  }

  async function unpublish() {
    if (
      !(await confirm({
        title: t("Take this tool out of the community?"),
        body: <p>{t("Ratings stay attached in case you publish it again.")}</p>,
        action: t("Unpublish"),
      }))
    )
      return;
    setState({ kind: "busy" });
    // A failure is said and Unpublish works again; it used to stay busy (pass 3, E-14).
    try {
      await community.unpublish(id);
      forgetPublishedIds(community, user.id);
    } catch (error) {
      setState({
        kind: "error",
        message: explainActionError(t("Couldn't unpublish it."), error),
      });
      keepPlace();
      return;
    }
    setPublished(null);
    setState({ kind: "idle" });
    keepPlace();
    onChange?.();
  }

  const warningNote = warning && (
    <p className={c("small error")} role="status" data-testid="publish-warning">
      {t("Note from the admins: {warning}", { warning })}
    </p>
  );

  return (
    <div
      ref={box as Ref<HTMLDivElement>}
      className={c(frame)}
      data-testid="publish-panel"
    >
      {dialog}
      {published ? (
        <div className={c("row")}>
          <span className={c("small")}>
            <Sentence
              text={t("{published} (version {version}) as {name}", {
                version: published.version,
              })}
              published={<strong>{t("Published")}</strong>}
              name={published.ownerName}
            />
            {summary?.count ? (
              <>
                {" · "}
                <RatingBadge summary={summary} />
              </>
            ) : null}
          </span>
          <ButtonLink
            to={`/community/${published.id}`}
            data-testid="view-published"
          >
            {t("View in community")}
          </ButtonLink>
          {published.version !== version.number && warningNote}
          {published.version !== version.number && (
            <Button
              disabled={state.kind === "busy"}
              onClick={() => void publish()}
            >
              {t("Publish version {version} instead", {
                version: version.number,
              })}
            </Button>
          )}
          <Button
            variant="danger"
            disabled={state.kind === "busy"}
            onClick={() => void unpublish()}
          >
            {t("Unpublish")}
          </Button>
        </div>
      ) : open ? (
        <form
          className={c("publish-form")}
          tabIndex={-1}
          onSubmit={(event) => {
            event.preventDefault();
            void publish();
          }}
        >
          <p className={c("small")}>
            <Sentence
              text={t(
                "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.",
                { version: version.number },
              )}
              title={<strong>{version.tool.manifest.title}</strong>}
            />
          </p>
          {warningNote}
          <Field label={t("Show my name as")} className={c("name-field")}>
            <input
              type="text"
              maxLength={40}
              value={name}
              data-testid="publish-name"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <FieldRow>
            <Field label={t("Category")}>
              <select
                value={category}
                data-testid="publish-category"
                onChange={(event) =>
                  setCategory(event.target.value as Category)
                }
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(cat)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("For (optional)")}>
              <select
                value={instrument}
                data-testid="publish-instrument"
                onChange={(event) => setInstrument(event.target.value)}
              >
                <option value="">{t("Any instrument")}</option>
                {INSTRUMENTS.map((i) => (
                  <option key={i} value={i}>
                    {tagLabel(i)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Level (optional)")}>
              <select
                value={level}
                data-testid="publish-level"
                onChange={(event) => setLevel(event.target.value)}
              >
                <option value="">{t("Any level")}</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {tagLabel(l)}
                  </option>
                ))}
              </select>
            </Field>
          </FieldRow>
          <div className={c("row")}>
            <Button
              type="submit"
              variant="primary"
              data-testid="confirm-publish"
              disabled={state.kind === "busy"}
            >
              {t("Publish")}
            </Button>
            <Button onClick={() => show(false)}>{t("Cancel")}</Button>
          </div>
        </form>
      ) : inline ? (
        <Button data-testid="publish" onClick={() => show(true)}>
          {t("Publish to community")}
        </Button>
      ) : (
        <div className={c("row publish-closed")}>
          <span className={c("muted small")}>
            {t(
              "Not published. Share it in the Community so other musicians can use it.",
            )}
          </span>
          <Button data-testid="publish" onClick={() => show(true)}>
            {t("Publish to community")}
          </Button>
        </div>
      )}
      {state.kind === "error" && (
        <p className={c("error small")} role="alert">
          {state.message}
        </p>
      )}
    </div>
  );
}
