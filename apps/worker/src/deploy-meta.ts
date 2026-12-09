/**
 * GET /deploy-meta: the commit this Worker was deployed from, so scripts/deploy.mjs can refuse a deploy
 * that would drop live work. `node scripts/deploy.mjs worker` sets DEPLOY_COMMIT (`wrangler deploy --var`);
 * a Worker deployed any other way answers `commit: null`, and the next deploy needs --allow-unknown-live.
 */
export function deployMeta(env: {
  DEPLOY_COMMIT?: unknown;
  [name: string]: unknown;
}): Response {
  const commit =
    typeof env.DEPLOY_COMMIT === "string" &&
    /^[0-9a-f]{7,40}$/.test(env.DEPLOY_COMMIT)
      ? env.DEPLOY_COMMIT
      : null;
  return Response.json(
    { commit },
    { headers: { "cache-control": "no-store" } },
  );
}
