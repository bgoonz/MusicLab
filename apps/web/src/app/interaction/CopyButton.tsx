import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { Button } from "../../ui";

/** Copies `text` and says so for two seconds, or that the browser refused. */
export function CopyButton({
  text,
  size,
  disabled,
}: {
  text: string;
  size?: "sm";
  disabled?: boolean;
}) {
  const [said, setSaid] = useState<"" | "copied" | "refused">("");
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2000);
    return () => clearTimeout(timer);
  }, [said]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setSaid("copied");
    } catch {
      setSaid("refused");
    }
  };
  return (
    <Button size={size} disabled={disabled} onClick={() => void copy()}>
      <span aria-live="polite">
        {said === "copied"
          ? t("Copied")
          : said === "refused"
            ? t("Couldn't copy")
            : t("Copy")}
      </span>
    </Button>
  );
}
