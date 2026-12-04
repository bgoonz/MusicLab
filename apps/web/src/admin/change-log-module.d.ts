/** The commits this build was made from (apps/web/changelog-plugin.ts). */
declare module "virtual:practice-lab-changelog" {
  const entries: import("./change-log").ChangeEntry[];
  export default entries;
}
