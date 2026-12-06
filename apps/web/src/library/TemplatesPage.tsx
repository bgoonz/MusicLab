import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings";
import { IS_NATIVE } from "../platform";
import { lastOpened } from "../services/recent";
import { timeAgo } from "./files";
import { practiceSlug, templateImageSrc } from "./practice-routes";
import addedAt from "virtual:practice-lab-template-added";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageSrc } from "./card-art";
import { PAGE_ART, TEMPLATES_DESCRIPTION, TEMPLATES_TITLE } from "./site-meta";
import { newestTemplate } from "./template-added";
import { TEMPLATES, groupByCategory } from "./templates";
import { tagFor } from "./ToolCard";
import { classes } from "../app/classes";
import styles from "./TemplatesPage.module.css";

const c = classes(styles);

const GROUPS = groupByCategory(TEMPLATES);

/** Lower-case words that must all appear in one of the texts. */
export const matchesQuery = (query: string, ...texts: (string | undefined)[]) => {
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
  return GROUPS.flatMap((group) => group.templates.map((template) => ({ template, category: group.category })))
    .filter(({ template, category }) => matchesQuery(query, template.tool?.manifest.title ?? template.file, template.tool?.manifest.description, category));
}

/** Every template, grouped by category, with a search. The Library shows only a few. */
export function TemplatesPage() {
  usePageMeta(TEMPLATES_TITLE, TEMPLATES_DESCRIPTION, { image: shareImage(PAGE_ART.templates) });
  const { user } = useServices();
  const { settings } = useUserSettings();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const cardsClass = settings.compactLibrary ? "cards compact" : "cards";

  const shownGroups = GROUPS.map((group) => ({
    ...group,
    templates: group.templates.filter((t) => matchesQuery(query, t.tool?.manifest.title ?? t.file, t.tool?.manifest.description, group.category)),
  })).filter((group) => group.templates.length > 0);
  const newest = newestTemplate(TEMPLATES, addedAt);
  const newestManifest = newest?.tool?.manifest;
  const newestAdded = newest ? addedAt[newest.file] : undefined;
  const showNewest = Boolean(newest && newestManifest && newestAdded && matchesQuery(query, newestManifest.title, newestManifest.description, newestManifest.category));

  function search(text: string) {
    setQuery(text);
    setParams(text ? { q: text } : {}, { replace: true });
  }

  return (
    <main className={c("page templates-page")}>
      <div className={c("head")}>
        <div className={c("intro")}>
          <p className={c("crumbs")}><Link to="/">Library</Link> / Templates</p>
          <h1>Templates</h1>
          <img className="search-art" src={PAGE_ART.templates} alt="Screenshots of a drum machine, a guitar tab trainer, a timing test, and a looper" width={1200} height={630} decoding="async" />
          <p className={c("lede")}>{IS_NATIVE ? "Ready-made practice tools for what you’re working on." : "Ready-made practice tools. Use one as it is, or customize it for what you’re working on."}</p>
        </div>
        <div className={c("side")}>
          {showNewest && newest && newestManifest && newestAdded && (
            <NewestTemplate file={newest.file} title={newestManifest.title} description={newestManifest.description} category={newestManifest.category} added={newestAdded} />
          )}
          <div className={c("search")} role="search">
            <label htmlFor="template-search">Search templates</label>
            <svg className={c("search-icon")} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
            </svg>
            <input id="template-search" type="search" data-testid="template-search" value={query} onChange={(event) => search(event.target.value)}
              placeholder="Metronome, ear training, theory…" />
          </div>
        </div>
      </div>

      {!query && (
        <nav className={c("jump")} aria-label="Categories">
          {GROUPS.map((group) => (
            <a key={group.category} href={`#${slug(group.category)}`} className={c("jump-link")}>
              {group.category} <span>{group.templates.length}</span>
            </a>
          ))}
        </nav>
      )}

      <div className={c("groups")} data-testid="all-templates">
        {shownGroups.length === 0 && <p className={c("empty")}>No templates match “{query}”.</p>}
        {shownGroups.map((group) => (
          <section key={group.category} className={c("group")} id={slug(group.category)} aria-labelledby={`${slug(group.category)}-title`}>
            <h2 id={`${slug(group.category)}-title`}>
              <span className={c("group-tag")} aria-hidden="true">{tagFor(group.category)}</span>
              {group.category}
            </h2>
            <div className={c(cardsClass)}>
              {group.templates.map((template) => {
                const at = Math.max(opened.get(templatePath(template.file)) ?? 0, opened.get(`/templates/${template.file}`) ?? 0);
                const title = template.tool?.manifest.title ?? template.file;
                const image = cardImageSrc(template.file);
                return (
                  <Link key={template.file} to={templatePath(template.file)} className={c("card template")}>
                    {image ? <img className="card-art" src={image} alt="" width={CARD_IMAGE_WIDTH} height={CARD_IMAGE_HEIGHT} loading="lazy" decoding="async" /> : null}
                    <strong>{title}</strong>
                    <span className={c("card-description")}>{template.tool?.manifest.description}</span>
                    {at ? <span className={c("card-meta")}>Practiced {timeAgo(at)}</span> : null}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The template whose file was added most recently, beside the page intro. */
function NewestTemplate({ file, title, description, category, added }: { file: string; title: string; description: string; category: string; added: number }) {
  const image = templateImageSrc(file);
  return (
    <article className={c("featured")} data-testid="newest-template" aria-labelledby="newest-template-title">
      <div className={c("pills")}>
        <span className={c("pill newest")}>Newest</span>
        <span className={c("pill")}>{category}</span>
      </div>
      {image ? <img className={c("featured-art")} src={image} alt="" width={1200} height={630} decoding="async" /> : null}
      <h2 id="newest-template-title">{title}</h2>
      <p className={c("blurb")}>{description}</p>
      <p className={c("meta")}>Added {timeAgo(added)}</p>
      <Link to={templatePath(file)} className={c("use")}>Use template<span className="sr-only">: {title}</span></Link>
    </article>
  );
}
