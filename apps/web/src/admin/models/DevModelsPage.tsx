import { Link } from "react-router";
import { useServices } from "../../app/services";
import { ModelLab } from "./ModelLab";
import { PromptComparison } from "./PromptComparison";
import { SoundReview } from "../sound-review/SoundReview";
import { PageHeader } from "../../ui";

/**
 * Local development only (/dev/models): the admin dashboard's model comparison without signing in,
 * for runs from `npm run bench` on this computer. Saving and scoring need the admin dashboard.
 */
export default function DevModelsPage() {
  const { db } = useServices();
  return (
    <main className="page admin-page">
      <PageHeader
        size="small"
        title="Model and prompt comparison (local)"
        lede={
          <>
            Development only. The same section is on the{" "}
            <Link to="/admin/system#models">admin dashboard</Link>, where runs
            can be saved, scored and re-run.
          </>
        }
      />
      {!db && (
        <p className="muted">
          Firebase isn't configured here, so only this computer's run files
          show; starting, saving and scoring runs need the admin dashboard.
        </p>
      )}
      <PromptComparison db={db ?? null} />
      <ModelLab db={db ?? null} />
      <SoundReview db={db ?? null} />
    </main>
  );
}
