# www redirect

A tiny Cloudflare Worker that answers `www.practicelabmusic.com` with a 301 to the same path on
`https://practicelabmusic.com`. It exists because `www` had no DNS record (3 December 2026), and the
Wrangler login can deploy Workers but can't edit DNS: attaching the Worker as a custom domain makes
Cloudflare create the `www` record (proxied) and its certificate.

Deploy (rarely needed; it has no settings):

    cd infra/www-redirect && ../../node_modules/.bin/wrangler deploy

Because `www` only redirects, the app never runs there, so `www` is not in any allowlist (`deploy.json`
`appOrigins`, the Worker's `APP_ORIGINS`, the CSP, Firebase Auth or reCAPTCHA domains).
