// Shared test fixtures.
// SAFETY: a real POST to tunes.jamesjoy.ie sends a WhatsApp message to a real person.
// Every test goes through `rig`, which fulfils that host with a fake response, so nothing
// ever reaches it. Any other off-site host is stubbed too.
const base = require("playwright/test");

const ENDPOINT = /^https:\/\/tunes\.jamesjoy\.ie\//;
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const test = base.test.extend({
  rig: async ({ context }, use) => {
    const rig = {
      posts: [], // every POST that "reached" the enquiry endpoint (parsed JSON bodies)
      offsite: [], // other off-site URLs the page asked for (all stubbed)
      igRequests: [], // ig.me / instagram.com navigations (all stubbed)
      status: 200,
      body: { status: "sent" },
      delayMs: 0,
      // optional function (n) => ({status, body}) for the n-th POST (1-based)
      respond: null,
    };

    // Catch-all first (lowest priority): same-origin passes, anything else is stubbed.
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "127.0.0.1") return route.continue();
      if (/^(ig\.me|(www\.)?instagram\.com)$/.test(url.hostname)) {
        rig.igRequests.push(route.request().url());
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<!doctype html><title>Instagram placeholder</title><h1>Instagram placeholder</h1>",
        });
      }
      if (url.hostname === "fonts.googleapis.com") {
        return route.fulfill({ status: 200, contentType: "text/css", body: "/* stub */" });
      }
      if (url.hostname === "fonts.gstatic.com") {
        return route.fulfill({ status: 200, contentType: "font/woff2", body: "" });
      }
      rig.offsite.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "text/plain", body: "" });
    });

    await context.route(ENDPOINT, async (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      let body = null;
      try { body = req.postDataJSON(); } catch (e) { body = req.postData(); }
      rig.posts.push(body);
      if (rig.delayMs) await new Promise((r) => setTimeout(r, rig.delayMs));
      const out = rig.respond ? rig.respond(rig.posts.length) : { status: rig.status, body: rig.body };
      return route.fulfill({
        status: out.status,
        headers: CORS,
        contentType: "application/json",
        body: JSON.stringify(out.body),
      });
    });

    await use(rig);
  },
});

module.exports = { test, expect: base.expect };
