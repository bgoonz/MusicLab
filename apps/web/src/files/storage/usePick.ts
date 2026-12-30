import { useState } from "react";
import { t } from "../../i18n";
import { chooseFolder } from "./location";

/** Picks a folder from a click; says why when it couldn't be used. */
export function usePick() {
  const [problem, setProblem] = useState("");
  const pick = () => {
    setProblem("");
    chooseFolder().catch((error: unknown) =>
      setProblem(
        error instanceof Error
          ? error.message
          : t("That folder couldn't be used. Try another one."),
      ),
    );
  };
  return { pick, problem };
}
