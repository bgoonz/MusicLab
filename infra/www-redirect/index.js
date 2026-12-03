// Sends every request for www.practicelabmusic.com to the same path on the bare domain.
// Deployed on its own (not part of the practice-lab-free Worker): see README.md.
const CANONICAL = "https://practicelabmusic.com";

export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(CANONICAL + url.pathname + url.search, 301);
  },
};
