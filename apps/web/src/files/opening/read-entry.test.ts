import { expect, it } from "vitest";
import { cloudProblem } from "./read-entry";
import { CloudError } from "../sync/clouds/cloud-service";

it("says in words why a file in the cloud couldn't be opened, never the bare reason", () => {
  const why = (error: unknown) => cloudProblem(error, "Take.m4a");
  expect(why(new CloudError("offline"))).toBe(
    "You're offline. Connect to the internet, then try again.",
  );
  expect(why(new CloudError("missing", "Drive 404"))).toBe(
    "“Take.m4a” couldn't be opened. It may have been moved.",
  );
  expect(why(new CloudError("failed", "Drive 500"))).toBe(
    "That didn't work. Try again.",
  );
  expect(why(new CloudError("signed-out"))).toBe(
    "Cloud storage isn't connected any more. Connect it again in My files.",
  );
  expect(why(new Error("Another reason"))).toBeNull();
});
