import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
  Ref,
} from "react";
import { Link } from "react-router";

export type ButtonVariant =
  | "secondary"
  | "primary"
  | "highlight"
  | "danger"
  | "ghost"
  | "link";
export type ButtonSize = "sm" | "md" | "lg";

type Look = {
  /** secondary (outlined, the default), primary (filled accent), highlight (filled marigold: the page's one "make it" action), danger (red text), ghost (no border), link (underlined text). */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width (centred text), for a form's submit or a sheet's action on a phone. */
  block?: boolean;
  /** An icon before the label. */
  icon?: ReactNode;
};

/** The class names for a button look, for places that can't use <Button> (a <label>, a third-party element). */
export function buttonClass(
  { variant = "secondary", size = "md", block, icon }: Look = {},
  extra?: string,
): string {
  return [
    variant !== "secondary" && variant,
    size === "sm" && "button-sm",
    size === "lg" && "button-lg",
    block && "button-block",
    icon && "with-icon",
    extra,
  ]
    .filter(Boolean)
    .join(" ");
}

type ButtonProps = Look &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    /** To move focus back to it (a menu or panel it opened closes). */
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * The app's button. One look per job: primary for the page's main action (one per view), secondary for the
 * rest, ghost inside toolbars and menus, danger for delete, link for a quiet action inside text.
 *
 * <Button variant="primary" onClick={save}>Save</Button>
 */
export function Button({
  variant,
  size,
  block,
  icon,
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, block, icon }, className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

type ButtonLinkProps = Look &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    /** An address in the app (a router link). */
    to?: string;
    /** An address outside the app. */
    href?: string;
    /** Router state passed with `to` (where the person came from, a prefilled form). */
    state?: unknown;
  };

/** A link that looks like a button: `to` for a page in the app, `href` for anything else. */
export function ButtonLink({
  variant,
  size,
  block,
  icon,
  className,
  to,
  href,
  state,
  children,
  ...rest
}: ButtonLinkProps) {
  const cls = buttonClass(
    { variant, size, block, icon },
    ["button", className].filter(Boolean).join(" "),
  );
  if (to !== undefined)
    return (
      <Link to={to} state={state} className={cls} {...rest}>
        {icon}
        {children}
      </Link>
    );
  return (
    <a href={href} className={cls} {...rest}>
      {icon}
      {children}
    </a>
  );
}

type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label"
> & {
  /** What the button does, read by screen readers and shown as its tooltip. */
  label: string;
  size?: "sm" | "md" | "lg";
  /** No border until hovered (toolbars, a dialog's close ×). */
  ghost?: boolean;
};

/**
 * A round button holding only an icon or a single character ("?", ×). It stays round on touch screens,
 * where an invisible ring gives it a 44px finger target.
 */
export function IconButton({
  label,
  size = "md",
  ghost,
  className,
  type = "button",
  title,
  children,
  ...rest
}: IconButtonProps) {
  const cls = [
    "icon-button",
    size !== "md" && `icon-${size}`,
    ghost && "ghost",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      className={cls}
      {...rest}
    >
      {children}
    </button>
  );
}
