/** Keep unfinished built-in tools out of public releases and generator examples. */
export const ENABLE_TAB_RIFF_TRAINER: boolean = true;

export const isTemplateAvailable = (file: string) =>
  ENABLE_TAB_RIFF_TRAINER || file !== "tab-riff-trainer";

/** The existing Community copy of the unfinished built-in template. */
export const TAB_RIFF_TRAINER_COMMUNITY_ID =
  "exaxuqhknt-tab-riff-trainer-42a82d";

export const isPublishedToolAvailable = (id: string) =>
  ENABLE_TAB_RIFF_TRAINER || id !== TAB_RIFF_TRAINER_COMMUNITY_ID;
