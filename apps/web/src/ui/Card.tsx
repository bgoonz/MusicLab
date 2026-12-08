import type { ElementType, HTMLAttributes, ReactNode } from "react";

export type CardTone = "plain" | "sunken" | "muted" | "accent" | "panel";
export type CardPad = "sm" | "md" | "lg";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** The element to render: div (default), section, article, li, a, Link… */
  as?: ElementType;
  /** plain (default) · sunken (a card inside a card) · muted (no border, grey) · accent (a tinted note) · panel (dark). */
  tone?: CardTone;
  pad?: CardPad;
  /** Lifts on hover: for a card that is itself a link or a button. */
  interactive?: boolean;
  /** Raised off the page with a shadow: the one card a page is about (the Library prompt, the Community finder). */
  lifted?: boolean;
  [prop: string]: unknown;
};

/** The app's card: a surface with a hairline border, the same corners and padding everywhere. */
export function Card({
  as: As = "div",
  tone = "plain",
  pad = "md",
  interactive,
  lifted,
  className,
  ...rest
}: CardProps) {
  const cls = [
    "ui-card",
    tone !== "plain" && `tone-${tone}`,
    pad !== "md" && `pad-${pad}`,
    interactive && "interactive",
    lifted && "lifted",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <As className={cls} {...rest} />;
}

type SectionProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  title: ReactNode;
  /** A line under the title. */
  sub?: ReactNode;
  /** A link or button on the right of the title ("See all"). */
  action?: ReactNode;
  /** The heading's id, for aria-labelledby and links. */
  headingId?: string;
};

/** A section of a page: an h2 with an optional line and action, then its content. */
export function Section({
  title,
  sub,
  action,
  headingId,
  className,
  children,
  ...rest
}: SectionProps) {
  return (
    <section
      className={["ui-section", className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
      {...rest}
    >
      <div className="ui-section-head">
        <div>
          <h2 id={headingId}>{title}</h2>
          {sub && <p className="ui-section-sub">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
