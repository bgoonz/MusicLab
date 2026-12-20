import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { t } from "../i18n";
import { Art, type Drawing } from "../art/Art";

export type Crumb = { label: string; to?: string };

type PageHeaderProps = {
  title: ReactNode;
  /** A small uppercase label above the title. */
  eyebrow?: ReactNode;
  /** Where this page sits: the last crumb is usually the page itself and has no link. */
  crumbs?: Crumb[];
  /** One or two sentences under the title. */
  lede?: ReactNode;
  /** Buttons on the right (under the text on a phone). */
  actions?: ReactNode;
  /** page (default), tool (a practice tool's page), small (settings, admin, forms). */
  size?: "page" | "tool" | "small";
  className?: string;
  /** Extra content under the lede (badges, a meta line). */
  children?: ReactNode;
  titleId?: string;
  /** A drawing beside the text (src/art), on wide screens only. */
  art?: Drawing;
  /** A soft glow behind the top of the page, quieter than the Library's (.page-glow in global.css). */
  glow?: Glow;
};

/** The glow's hue, from the drawings' palette. */
export type Glow = "marigold" | "peach" | "violet";

/** The top of a page, the same on every page: crumbs or an eyebrow, the title, a lede, actions. */
export function PageHeader({
  title,
  eyebrow,
  crumbs,
  lede,
  actions,
  size = "page",
  className,
  children,
  titleId,
  art,
  glow,
}: PageHeaderProps) {
  return (
    <header
      className={[
        "page-header",
        size !== "page" && `size-${size}`,
        glow && "page-glow",
        glow && glow !== "marigold" && `glow-${glow}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="page-header-text">
        {crumbs && crumbs.length > 0 && (
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            {crumbs.map((crumb, i) => (
              <Fragment key={i}>
                {i > 0 && " / "}
                {crumb.to ? (
                  <Link to={crumb.to}>{crumb.label}</Link>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
              </Fragment>
            ))}
          </nav>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 id={titleId}>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
      {art && <Art drawing={art} className="page-header-art" />}
    </header>
  );
}
