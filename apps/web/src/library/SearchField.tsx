import { isEnter } from "@practice-lab/protocol";
import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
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
  value,
  ...rest
}: SearchFieldProps) {
  // The box keeps its own text: a page that keeps it in the address hands it back a moment later, and showing that
  // would drop letters typed meanwhile, move the caret and break off a Japanese word.
  const given = String(value ?? "");
  const [text, setText] = useState(given);
  const sent = useRef<string[]>([]);
  useEffect(() => {
    const at = sent.current.lastIndexOf(given);
    sent.current = at < 0 ? [] : sent.current.slice(at + 1);
    // Not typed here: the page changed it.
    if (at < 0) setText(given);
  }, [given]);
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
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            sent.current.push(event.target.value);
            onChange(event.target.value);
          }}
          {...rest}
          onKeyDown={(event) => {
            rest.onKeyDown?.(event);
            if (isEnter(event) && !event.defaultPrevented)
              event.currentTarget.blur();
          }}
        />
      </span>
    </div>
  );
}
