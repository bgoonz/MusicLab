import type { InputHTMLAttributes } from "react";
import { classes } from "../app/interaction/classes";
import styles from "./SearchField.module.css";

const c = classes(styles);

type SearchFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "id" | "onChange" | "size"
> & {
  id: string;
  /** What is searched; shown above the field, or read only by screen readers with `hideLabel`. */
  label: string;
  hideLabel?: boolean;
  onChange: (value: string) => void;
  /** role="search" goes on the wrapper unless the field sits in a search form already. */
  landmark?: boolean;
  /** large: the Community page's finder. */
  size?: "md" | "lg";
  className?: string;
};

/** A search box with a magnifier inside it: Templates, Your tools and the Community finder. */
export function SearchField({
  id,
  label,
  hideLabel,
  onChange,
  landmark = true,
  size = "md",
  className,
  ...rest
}: SearchFieldProps) {
  return (
    <div
      className={c("search", size === "lg" && "large", className)}
      role={landmark ? "search" : undefined}
    >
      <label htmlFor={id} className={hideLabel ? "sr-only" : "field-label"}>
        {label}
      </label>
      <span className={c("box")}>
        <svg
          className={c("icon")}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          id={id}
          type="search"
          // The phone keyboard's return key reads "search", and closes the keyboard: results filter as
          // you type, so there is nothing to submit.
          enterKeyHint="search"
          onChange={(event) => onChange(event.target.value)}
          {...rest}
          onKeyDown={(event) => {
            rest.onKeyDown?.(event);
            if (event.key === "Enter" && !event.defaultPrevented)
              event.currentTarget.blur();
          }}
        />
      </span>
    </div>
  );
}
