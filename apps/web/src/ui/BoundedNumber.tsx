import { isEnter } from "@practice-lab/protocol";
import {
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
} from "react";
import { boundedOnCommit, boundedWhileTyping } from "./bounded-number";

type BoundedNumberProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type" | "min" | "max"
> & {
  value: number;
  min: number;
  max: number;
  /** Called with a number inside the range, once it is finished or the field is left. */
  onCommit: (value: number) => void;
  /**
   * Save an unfinished number when this box is removed. Leave this off when the
   * box is removed because a choice hid it: saving then would put the choice back.
   */
  commitWhenRemoved?: boolean;
};

/**
 * A number box that can be typed. Digits outside the range stay visible until
 * the field is left, and only then are they clamped. Clamping on each keystroke
 * makes a default tempo of 120 come out as 300.
 */
export function BoundedNumber({
  value,
  min,
  max,
  onCommit,
  onKeyDown,
  commitWhenRemoved = false,
  ...rest
}: BoundedNumberProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const draftRef = useRef(draft);
  const valueRef = useRef(value);
  const commitRef = useRef(onCommit);
  draftRef.current = draft;
  valueRef.current = value;
  commitRef.current = onCommit;

  useEffect(() => {
    const commitDraft = () => {
      const raw = draftRef.current;
      if (raw === null) return;
      const next = boundedOnCommit(raw, min, max, valueRef.current);
      if (next !== valueRef.current) commitRef.current(next);
    };
    window.addEventListener("pagehide", commitDraft);
    return () => {
      window.removeEventListener("pagehide", commitDraft);
      if (commitWhenRemoved) commitDraft();
    };
  }, [min, max, commitWhenRemoved]);

  // Changed from outside (the other person's tempo) after what was typed here was taken: the box shows that, and
  // leaving it doesn't put the old number back. One still half typed stays.
  useEffect(() => {
    const typed =
      draftRef.current === null
        ? null
        : boundedWhileTyping(draftRef.current, min, max);
    if (typed === null || typed === value) return;
    draftRef.current = null;
    setDraft(null);
  }, [value, min, max]);

  const finish = (raw: string) => {
    draftRef.current = null;
    setDraft(null);
    const next = boundedOnCommit(raw, min, max, valueRef.current);
    if (next !== valueRef.current) onCommit(next);
  };

  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(event) => {
        const raw = event.target.value;
        draftRef.current = raw;
        setDraft(raw);
        const next = boundedWhileTyping(raw, min, max);
        if (next !== null && next !== valueRef.current) onCommit(next);
      }}
      onBlur={() => finish(draftRef.current ?? String(valueRef.current))}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (isEnter(event) && !event.defaultPrevented)
          event.currentTarget.blur();
      }}
    />
  );
}
