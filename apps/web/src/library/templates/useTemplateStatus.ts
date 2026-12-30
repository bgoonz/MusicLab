import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useIsAdmin } from "../../admin/access";
import { useServices } from "../../app/services";
import { afterFirstTool, afterStartup } from "../../services/after-startup";
import {
  currentTemplateStatus,
  followTemplateStatus,
  subscribeTemplateStatus,
  templateListed,
  templateState,
  templateStatusStarted,
  type TemplateState,
  type TemplateStatus,
} from "./template-status";

/**
 * The live status. `eager` skips the idle wait (a template's own page, which may have to
 * send the visitor on); otherwise it waits until the page has loaded, like the banners.
 */
export function useTemplateStatus(eager = false): TemplateStatus {
  const { loadDb, publicDocs } = useServices();
  useEffect(() => {
    if (!loadDb || templateStatusStarted()) return;
    if (eager)
      return afterFirstTool(
        () => void followTemplateStatus(loadDb, publicDocs),
      );
    return afterStartup(() => void followTemplateStatus(loadDb, publicDocs));
  }, [loadDb, publicDocs, eager]);
  return useSyncExternalStore(
    subscribeTemplateStatus,
    currentTemplateStatus,
    currentTemplateStatus,
  );
}

/**
 * Which templates this visitor sees in lists, search and suggestions: a test for a file, and whether
 * the visitor is an admin (who also sees hidden ones, marked).
 */
export function useListedTemplates(): {
  listed: (file: string) => boolean;
  state: (file: string) => TemplateState;
  isAdmin: boolean;
  status: TemplateStatus;
} {
  const status = useTemplateStatus();
  const isAdmin = useIsAdmin() === true;
  return useMemo(
    () => ({
      listed: (file: string) => templateListed(status, file, isAdmin),
      state: (file: string) => templateState(status, file),
      isAdmin,
      status,
    }),
    [status, isAdmin],
  );
}
