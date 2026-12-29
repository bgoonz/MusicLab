/** The paths git tracks in the checkout the Worker was built from (apps/worker/repo-files-plugin.ts). */
declare module "virtual:practice-lab-repo-files" {
  const files: string[];
  export default files;
  /** The date of the commit it was built from (ISO), or "". */
  export const builtFrom: string;
}
