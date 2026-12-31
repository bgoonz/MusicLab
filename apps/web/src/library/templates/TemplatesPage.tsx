import { t, tn } from "../../i18n";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { shareImage, usePageMeta } from "../../app/page-meta";
import { useServices } from "../../app/services";
import { useUserSettings } from "../../app/settings/settings";
import { lastOpened } from "../../services/tools/recent";
import { lastUse } from "../../services/practice/practiced";
import { useLastPracticed } from "../your-tools/useLastPracticed";
import { timeAgo } from "../export/files";
import { templatePath } from "../practice-pages/practice-routes";
import addedAt from "virtual:practice-lab-template-added";
import {
  PAGE_ART,
  TEMPLATES_DESCRIPTION,
  TEMPLATES_TITLE,
} from "../practice-pages/site-meta";
import { newestTemplate } from "./template-added";
import { TEMPLATES, groupByCategory } from "./templates";
import { TemplateAdminControls } from "./TemplateAdminControls";
import { currentTemplateStatus, templateListed } from "./template-status";
import { useListedTemplates } from "./useTemplateStatus";
import { Art } from "../../art/Art";
import { templatesScene } from "../../art/scenes";
import { TEMPLATE_ART } from "../../art/templates";
import { Icon } from "../../app/frame/icons";
import { classes } from "../../app/interaction/classes";
import { focusIfLost } from "../../app/interaction/motion";
import {
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  PageHeader,
  Section,
} from "../../ui";
import { SearchField } from "../SearchField";
import styles from "./TemplatesPage.module.css";

const c = classes(styles);

const GROUPS = groupByCategory(TEMPLATES);
const NEW_FOR_MS = 14 * 24 * 60 * 60 * 1000;

/** Lower-case words that must all appear in one of the texts. */
export const matchesQuery = (
  query: string,
  ...texts: (string | undefined)[]
) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = texts.join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
};

export { templatePath };

/** How many templates the Recently opened strip shows. */
const RECENT_SHOWN = 6;

/**
 * The templates opened last on this device, newest first: the strip above the catalogue. Tools of your own
 * and templates no longer listed are left out.
 */
export function recentTemplates(
  opened: ReadonlyMap<string, number>,
  listed: (file: string) => boolean,
) {
  return TEMPLATES.filter((template) => listed(template.file))
    .map((template) => ({ template, at: openedAt(opened, template.file) }))
    .filter(({ at }) => at > 0)
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT_SHOWN);
}

/** When a template was last opened here, by its practice page or its plain address; 0 for never. */
const openedAt = (opened: ReadonlyMap<string, number>, file: string) =>
  Math.max(
    opened.get(templatePath(file)) ?? 0,
    opened.get(`/templates/${file}`) ?? 0,
  );

/**
 * Templates matching a search, with their category, in category order. Hidden and deleted templates
 * are left out unless `isAdmin` (who still never sees deleted ones).
 */
export function searchTemplates(query: string, isAdmin = false) {
  const status = currentTemplateStatus();
  return GROUPS.flatMap((group) =>
    group.templates.map((template) => ({ template, category: group.category })),
  ).filter(
    ({ template, category }) =>
      templateListed(status, template.file, isAdmin) &&
      matchesQuery(
        query,
        template.tool?.manifest.title ?? template.file,
        template.tool?.manifest.description,
        template.tool ? t(template.tool.manifest.description) : undefined,
        category,
        t(category),
      ),
  );
}

/** Every template, grouped by category, with a search. The Library shows only a few. */
export function TemplatesPage() {
  usePageMeta(t(TEMPLATES_TITLE), t(TEMPLATES_DESCRIPTION), {
    image: shareImage(PAGE_ART.templates),
  });
  const { user } = useServices();
  const { settings } = useUserSettings();
  const [params, setParams] = useSearchParams();
  // From the address, so a press on Templates in the menu shows them all again.
  const query = params.get("q") ?? "";
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const practiced = useLastPracticed();
  const cardsClass = settings.compactLibrary ? "cards compact" : "cards";
  // Hidden templates show only to admins (marked); deleted ones to nobody (Admin lists them).
  const { listed, state, isAdmin } = useListedTemplates();
  const groups = GROUPS.map((group) => ({
    ...group,
    templates: group.templates.filter((t) => listed(t.file)),
  })).filter((group) => group.templates.length > 0);

  const shownGroups = groups
    .map((group) => ({
      ...group,
      templates: group.templates.filter((entry) =>
        matchesQuery(
          query,
          entry.tool?.manifest.title ?? entry.file,
          entry.tool?.manifest.description,
          entry.tool ? t(entry.tool.manifest.description) : undefined,
          t(group.category),
          group.category,
        ),
      ),
    }))
    .filter((group) => group.templates.length > 0);
  // The latest template gets a small New badge on its card, for two weeks after it was added.
  const newest = newestTemplate(
    TEMPLATES.filter((t) => listed(t.file)),
    addedAt,
  );
  const newestFile =
    newest && Date.now() - (addedAt[newest.file] ?? 0) < NEW_FOR_MS
      ? newest.file
      : null;

  const recent = recentTemplates(opened, listed);

  function search(text: string) {
    setParams(text ? { q: text } : {}, { replace: true });
  }

  return (
    <main className={c("page templates-page")}>
      {/* Search first: the page is for finding a tool, so nothing decorative comes before it. */}
      <PageHeader
        glow="marigold"
        className={c("head")}
        title={t("Templates")}
        art={templatesScene}
        lede={t("Ready-made practice tools. Open one and press Start.")}
      >
        <SearchField
          id="template-search"
          label={t("Search templates")}
          hideLabel
          className={c("search")}
          data-testid="template-search"
          value={query}
          onChange={search}
          placeholder={t("Search: metronome, ear training, theory…")}
        />
        {!query && (
          <nav className={c("jump")} aria-label={t("Categories")}>
            {groups.map((group) => (
              <ButtonLink
                key={group.category}
                href={`#${slug(group.category)}`}
                size="sm"
                className={c("jump-link")}
              >
                {t(group.category)} <span>{group.templates.length}</span>
              </ButtonLink>
            ))}
          </nav>
        )}
      </PageHeader>

      {!query && recent.length > 0 && (
        <Section title={t("Recently opened")} className={c("recent")}>
          <ul className={c("recent-list")} data-testid="recent-templates">
            {recent.map(({ template, at }) => (
              <li key={template.file}>
                <Link
                  to={templatePath(template.file)}
                  className={c("recent-link")}
                >
                  <strong>
                    {template.tool?.manifest.title ?? template.file}
                  </strong>
                  <span>{timeAgo(at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className={c("groups")} data-testid="all-templates">
        {/* Always here, so a screen reader says what a search finds. */}
        <div
          aria-live="polite"
          className={shownGroups.length ? "sr-only" : undefined}
        >
          {shownGroups.length === 0 ? (
            <EmptyState>
              {t("No templates match “{query}”.", { query })}{" "}
              <Button
                variant="link"
                data-testid="clear-search"
                onClick={() => {
                  search("");
                  // The button goes with these words.
                  focusIfLost(() => document.getElementById("template-search"));
                }}
              >
                {t("Clear the search")}
              </Button>
            </EmptyState>
          ) : (
            query &&
            tn(
              shownGroups.reduce((sum, g) => sum + g.templates.length, 0),
              "{count} tool",
              "{count} tools",
            )
          )}
        </div>
        {shownGroups.map((group) => (
          <Section
            key={group.category}
            className={c("group")}
            id={slug(group.category)}
            headingId={`${slug(group.category)}-title`}
            title={t(group.category)}
          >
            <div
              className={c(
                cardsClass,
                // One or two tools: wide cards, the drawing beside the words.
                group.templates.length <= 2 && "wide",
              )}
            >
              {group.templates.map((template) => {
                const at = openedAt(opened, template.file);
                const use = lastUse(
                  practiced.get(`template:${template.file}`),
                  at,
                );
                const title = template.tool?.manifest.title ?? template.file;
                const art = TEMPLATE_ART[template.file];
                const card = (
                  <Link
                    key={template.file}
                    to={templatePath(template.file)}
                    className={c("card template")}
                  >
                    {art && <Art drawing={art} className="card-art" />}
                    <strong>
                      {title}
                      {template.file === newestFile && (
                        <Badge tone="highlight" className={c("new")}>
                          {t("New")}
                        </Badge>
                      )}
                    </strong>
                    <span className={c("card-description")}>
                      {template.tool && t(template.tool.manifest.description)}
                    </span>
                    {use ? (
                      <span className={c("card-meta")}>
                        {use.kind === "practiced"
                          ? t("Practiced {when}", { when: timeAgo(use.at) })
                          : t("Opened {when}", { when: timeAgo(use.at) })}
                      </span>
                    ) : null}
                    <span className={c("go")} aria-hidden="true">
                      <Icon name="arrow" size={18} />
                    </span>
                  </Link>
                );
                if (!isAdmin) return card;
                return (
                  <div
                    key={template.file}
                    className={c(
                      "admin-card-wrap",
                      state(template.file) === "hidden" && "hidden-card",
                    )}
                  >
                    {card}
                    <TemplateAdminControls
                      file={template.file}
                      title={title}
                      compact
                    />
                  </div>
                );
              })}
            </div>
          </Section>
        ))}
      </div>
    </main>
  );
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
