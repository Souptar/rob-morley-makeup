// Regression checks that run against every design folder (a/, b/, c/ ...).
const fs = require("fs");
const path = require("path");
const { test, expect } = require("./fixtures");

const SITE = path.resolve(__dirname, "..");
const designs = fs
  .readdirSync(SITE, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(SITE, e.name, "index.html")))
  .map((e) => e.name)
  .sort();

// Known failures in designs we were told not to touch. Keyed "design:check".
// test.fail() makes the case pass while it fails and go red once it is fixed.
const EXPECTED_FAILURES = {};

const SIZES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "1280x800", width: 1280, height: 800 },
];

async function open(page, url, rig) {
  const errors = [];
  const failed = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("requestfailed", (r) => {
    const u = new URL(r.url());
    // Browsers cancel offscreen or paused media range requests; that is not a failure.
    if (u.hostname === "127.0.0.1" && !/ERR_ABORTED/.test(r.failure() ? r.failure().errorText : "")) {
      failed.push(r.url() + " " + (r.failure() && r.failure().errorText));
    }
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.hostname === "127.0.0.1" && r.status() >= 400) failed.push(r.url() + " " + r.status());
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(600);
  return { errors, failed };
}

function expectFailure(design, check) {
  const reason = EXPECTED_FAILURES[design + ":" + check];
  if (reason) test.fail(true, reason);
}

for (const design of designs) {
  for (const size of SIZES) {
    test.describe(`${design}/ at ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("loads with no console errors and no failed same-origin requests", async ({ page, rig }) => {
        expectFailure(design, "load@" + size.name);
        const { errors, failed } = await open(page, `/${design}/`, rig);
        expect(errors, "console errors").toEqual([]);
        expect(failed, "failed same-origin requests").toEqual([]);
      });

      if (size.width === 390) {
        test("has no sideways page overflow", async ({ page, rig }) => {
          expectFailure(design, "overflow");
          await open(page, `/${design}/`, rig);
          const m = await page.evaluate(() => ({
            sw: document.scrollingElement.scrollWidth, iw: window.innerWidth,
          }));
          expect(m.sw).toBeLessThanOrEqual(m.iw + 1);
        });
      }
    });
  }

  test.describe(`${design}/ content`, () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("every input, select and textarea has a label", async ({ page, rig }) => {
      expectFailure(design, "labels");
      await open(page, `/${design}/`, rig);
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll("input, select, textarea")]
          .filter((el) => !["hidden", "submit", "button", "reset", "image"].includes(el.type))
          .filter((el) => {
            const hasLabel = el.labels && el.labels.length > 0 && [...el.labels].some((l) => l.textContent.trim());
            const aria = (el.getAttribute("aria-label") || "").trim();
            const by = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean)
              .some((id) => { const t = document.getElementById(id); return t && t.textContent.trim(); });
            return !(hasLabel || aria || by);
          })
          .map((el) => el.outerHTML.slice(0, 120))
      );
      expect(bad, "controls without a label").toEqual([]);
    });

    // 5 Dec 2026: Rob changed his handle to ONE underscore. The two-underscore profile is gone
    // ("Profile isn't available", checked 6 Dec 2026), so any link to it is a dead end for a client.
    test("Instagram links use makeupartist_robmorley (one underscore), never the old two-underscore handle", async ({ page, rig }) => {
      expectFailure(design, "instagram");
      await open(page, `/${design}/`, rig);
      const links = await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"))
          .filter((h) => /instagram\.com|ig\.me/i.test(h))
      );
      for (const href of links) expect(href, href).toMatch(/makeupartist_robmorley(?![a-z0-9_])/);
      const rendered = await page.evaluate(() => document.documentElement.outerHTML + "\n" + document.body.innerText);
      expect(rendered).not.toMatch(/makeupartist__robmorley/);
      const source = fs.readFileSync(path.join(SITE, design, "index.html"), "utf8");
      expect(source).not.toMatch(/makeupartist__robmorley/);
    });

    test("visible text has no email addresses", async ({ page, rig }) => {
      expectFailure(design, "email");
      await open(page, `/${design}/`, rig);
      const text = await page.evaluate(() => document.body.innerText);
      expect(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).toEqual([]);
    });
  });
}

test("front page loads", async ({ page, rig }) => {
  const { errors, failed } = await open(page, "/", rig);
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test("at least the six drafts are found", () => {
  expect(designs).toEqual(expect.arrayContaining(["a", "b", "c", "d", "e", "f"]));
});
