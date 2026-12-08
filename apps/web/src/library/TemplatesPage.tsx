import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings";
import { lastOpened } from "../services/recent";
import { timeAgo } from "./files";
import { practiceSlug } from "./practice-routes";
import addedAt from "virtual:practice-lab-template-added";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageSrc } from "./card-art";
import { PAGE_ART, TEMPLATES_DESCRIPTION, TEMPLATES_TITLE } from "./site-meta";
import { newestTemplate } from "./template-added";
import { TEMPLATES, groupByCategory } from "./templates";
import { tagFor } from "./ToolCard";
import { classes } from "../app/classes";
import { Badge, ButtonLink, EmptyState, PageHeader, Section } from "../ui";
import { SearchField } from "./SearchField";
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

/** Where a template opens: its practice page when it has one, otherwise the template page. */
export const templatePath = (file: string) => {
  const slug = practiceSlug(file);
  return slug ? `/practice/${slug}` : `/templates/${file}`;
};

/** Templates matching a search, with their category, in category order. */
export function searchTemplates(query: string) {
  return GROUPS.flatMap((group) =>
    group.templates.map((template) => ({ template, category: group.category })),
  ).filter(({ template, category }) =>
    matchesQuery(
      query,
      template.tool?.manifest.title ?? template.file,
      template.tool?.manifest.description,
      category,
    ),
  );
}

/** Every template, grouped by category, with a search. The Library shows only a few. */
export function TemplatesPage() {
  usePageMeta(TEMPLATES_TITLE, TEMPLATES_DESCRIPTION, {
    image: shareImage(PAGE_ART.templates),
  });
  const { user } = useServices();
  const { settings } = useUserSettings();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const cardsClass = settings.compactLibrary ? "cards compact" : "cards";

  const shownGroups = GROUPS.map((group) => ({
    ...group,
    templates: group.templates.filter((t) =>
      matchesQuery(
        query,
        t.tool?.manifest.title ?? t.file,
        t.tool?.manifest.description,
        group.category,
      ),
    ),
  })).filter((group) => group.templates.length > 0);
  // The latest template gets a small New badge on its card, for two weeks after it was added.
  const newest = newestTemplate(TEMPLATES, addedAt);
  const newestFile =
    newest && Date.now() - (addedAt[newest.file] ?? 0) < NEW_FOR_MS
      ? newest.file
      : null;

  function search(text: string) {
    setQuery(text);
    setParams(text ? { q: text } : {}, { replace: true });
  }

  return (
    <main className={c("page templates-page")}>
      {/* Search first: the page is for finding a tool, so nothing decorative comes before it. */}
      <PageHeader
        className={c("head")}
        crumbs={[{ label: "Library", to: "/" }, { label: "Templates" }]}
        title="Templates"
        lede="Ready-made practice tools. Open one and press Start."
      >
        <SearchField
          id="template-search"
          label="Search templates"
          hideLabel
          className={c("search")}
          data-testid="template-search"
          value={query}
          onChange={search}
          placeholder="Search: metronome, ear training, theory…"
        />
        {!query && (
          <nav className={c("jump")} aria-label="Categories">
            {GROUPS.map((group) => (
              <ButtonLink
                key={group.category}
                href={`#${slug(group.category)}`}
                size="sm"
                className={c("jump-link")}
              >
                {group.category} <span>{group.templates.length}</span>
              </ButtonLink>
            ))}
          </nav>
        )}
      </PageHeader>

      <div className={c("groups")} data-testid="all-templates">
        {shownGroups.length === 0 && (
          <EmptyState>No templates match “{query}”.</EmptyState>
        )}
        {shownGroups.map((group) => (
          <Section
            key={group.category}
            className={c("group")}
            id={slug(group.category)}
            headingId={`${slug(group.category)}-title`}
            title={
              <>
                <span className={c("group-tag")} aria-hidden="true">
                  {tagFor(group.category)}
                </span>
                {group.category}
              </>
            }
          >
            <div className={c(cardsClass)}>
              {group.templates.map((template) => {
                const at = Math.max(
                  opened.get(templatePath(template.file)) ?? 0,
                  opened.get(`/templates/${template.file}`) ?? 0,
                );
                const title = template.tool?.manifest.title ?? template.file;
                const image = cardImageSrc(template.file);
                return (
                  <Link
                    key={template.file}
                    to={templatePath(template.file)}
                    className={c("card template")}
                  >
                    {image ? (
                      <img
                        className="card-art"
                        src={image}
                        alt=""
                        width={CARD_IMAGE_WIDTH}
                        height={CARD_IMAGE_HEIGHT}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                    <strong>
                      {title}
                      {template.file === newestFile && (
                        <Badge tone="highlight" className={c("new")}>
                          New
                        </Badge>
                      )}
                    </strong>
                    <span className={c("card-description")}>
                      {template.tool?.manifest.description}
                    </span>
                    {at ? (
                      <span className={c("card-meta")}>
                        Practiced {timeAgo(at)}
                      </span>
                    ) : null}
                  </Link>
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
