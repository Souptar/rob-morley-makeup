// Send to Rob enquiry flow: design D, plus every other design that has a Send to Rob button (#wa-send).
// Each of those must use D's booking markup contract (ids, names, classes, button labels, messages),
// so this one suite covers them all. Send to Rob reaches Rob on WhatsApp from Toby's number.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("./fixtures");

const SITE = path.resolve(__dirname, "..");
const SEND_TO_ROB = ["d", ...fs.readdirSync(SITE, { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name !== "d" && /^[a-z]$/.test(e.name))
  .filter((e) => /id=["']wa-send["']/.test(fs.readFileSync(path.join(SITE, e.name, "index.html"), "utf8")))
  .map((e) => e.name)].sort();

const IG_URL = "https://ig.me/m/makeupartist_robmorley"; // one underscore since 5 Dec 2026
const IG_TAB = "makeupartist_robmorley";

function isoDaysAhead(n) {
  const d = new Date(Date.now() + n * 86400000);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

const DEFAULTS = {
  service: "bridal", date: isoDaysAhead(60), window: "Morning", faces: 3,
  name: "Aoife Murphy", instagram: "@aoife.murphy", contact: "", where: "Kinsale", notes: "Soft glam",
};

for (const DESIGN of SEND_TO_ROB) {
test.describe(`design ${DESIGN}`, () => {
  // Walk the form with real clicks and typing. Stops on the step named by `upTo`.
  async function fill(page, over = {}, upTo = "send") {
    const v = { ...DEFAULTS, ...over };
    await page.goto(`/${DESIGN}/#enquire`);
    await page.locator(`label[for="svc-${v.service}"]`).click();
    await page.getByRole("button", { name: /choose a date/i }).click();
    await page.locator("#bk-date").fill(v.date);
    await page.locator(`label.chip[for="win-${v.window.toLowerCase()}"]`).click();
    if (v.service === "bridal" || v.service === "night" || v.service === "guest") {
      await page.locator("#bk-faces").fill(String(v.faces));
      await page.locator("#bk-faces").dispatchEvent("change");
    }
    await page.getByRole("button", { name: /your details/i }).click();
    if (upTo === "details") return v;
    await page.locator("#bk-name").fill(v.name);
    if (v.instagram !== undefined && (await page.locator("#bk-instagram").count())) {
      await page.locator("#bk-instagram").fill(v.instagram);
    }
    await page.locator("#bk-contact").fill(v.contact);
    await page.locator("#bk-where").fill(v.where);
    await page.locator("#bk-notes").fill(v.notes);
    await page.getByRole("button", { name: /build my enquiry/i }).click();
    return v;
  }

  test.describe("details step", () => {
    test("has an optional Instagram field above the contact field", async ({ page, rig }) => {
      await fill(page, {}, "details");
      const ig = page.locator("#bk-instagram");
      await expect(ig).toBeVisible();
      await expect(ig).toHaveAttribute("name", "instagram");
      await expect(ig).toHaveAttribute("placeholder", "@yourname");
      await expect(ig).toHaveAttribute("autocomplete", "off");
      await expect(ig).toHaveAttribute("autocapitalize", "none");
      await expect(ig).toHaveAttribute("spellcheck", "false");
      await expect(page.locator('label[for="bk-instagram"]')).toHaveText(/Your Instagram handle/);
      const igBox = await ig.boundingBox();
      const contactBox = await page.locator("#bk-contact").boundingBox();
      expect(igBox.y).toBeLessThan(contactBox.y);
    });

    test("contact field is relabelled Phone or email, with a hint that either is needed", async ({ page, rig }) => {
      await fill(page, {}, "details");
      await expect(page.locator('label[for="bk-contact"]')).toContainText("Phone or email");
      const step = page.locator('fieldset[data-step="2"]');
      await expect(step).toContainText(/Instagram or (a )?phone or email|Instagram or phone\/email|either/i);
    });

    test("name is required", async ({ page, rig }) => {
      await fill(page, { name: "", instagram: "@aoife.murphy" });
      await expect(page.locator("#err-2")).toBeVisible();
      await expect(page.locator("#err-2")).toContainText(/name/i);
      await expect(page.locator("#bk-name")).toBeFocused();
    });

    test("Instagram or phone/email is required, and focus goes to the Instagram field", async ({ page, rig }) => {
      await fill(page, { instagram: "", contact: "" });
      const err = page.locator("#err-2");
      await expect(err).toBeVisible();
      await expect(err).toContainText(/Instagram/i);
      await expect(err).toContainText(/phone|email/i);
      await expect(page.locator("#bk-instagram")).toBeFocused();
      await expect(page.locator('fieldset[data-step="3"]')).toBeHidden();
    });

    test("phone or email alone is enough", async ({ page, rig }) => {
      await fill(page, { instagram: "", contact: "0851234567" });
      await expect(page.locator('fieldset[data-step="3"]')).toBeVisible();
    });

    for (const bad of ["not a handle!", "a".repeat(31), "https://example.com/aoife", "instagram.com/p/abc", "@@"]) {
      test(`rejects invalid Instagram value ${JSON.stringify(bad.slice(0, 24))}`, async ({ page, rig }) => {
        await fill(page, { instagram: bad });
        const err = page.locator("#err-2");
        await expect(err).toBeVisible();
        await expect(err).toContainText(/Instagram/i);
        await expect(page.locator("#bk-instagram")).toBeFocused();
        await expect(page.locator('fieldset[data-step="3"]')).toBeHidden();
      });
    }

    for (const [input, handle] of [
      ["@Aoife.Murphy", "aoife.murphy"],
      ["  aoife_m  ", "aoife_m"],
      ["@ aoife.murphy", "aoife.murphy"],
      ["https://www.instagram.com/Aoife.Murphy/?hl=en", "aoife.murphy"],
      ["instagram.com/aoife.murphy", "aoife.murphy"],
    ]) {
      test(`accepts ${JSON.stringify(input)} as @${handle}`, async ({ page, rig }) => {
        await fill(page, { instagram: input });
        await expect(page.locator('fieldset[data-step="3"]')).toBeVisible();
        await expect(page.locator("#bk-summary")).toHaveValue(new RegExp(`Instagram: @${handle.replace(/\./g, "\\.")}\\b`));
      });
    }
  });

  test.describe("final step", () => {
    test("enquiry text includes the Instagram line, and the full enquiry", async ({ page, rig }) => {
      const v = await fill(page);
      const text = await page.locator("#bk-summary").inputValue();
      expect(text).toContain("Instagram: @aoife.murphy");
      expect(text).toContain("Occasion: Bridal");
      expect(text).toContain("Time of day: Morning, 9am to 12pm");
      expect(text).toContain("Faces: 3");
      expect(text).toContain("Name: Aoife Murphy");
      expect(text).toContain("Getting ready in: Kinsale");
      expect(text).toContain("Notes: Soft glam");
    });

    test("enquiry text has no Instagram line when none is given", async ({ page, rig }) => {
      await fill(page, { instagram: "", contact: "aoife@example.test" });
      const text = await page.locator("#bk-summary").inputValue();
      expect(text).not.toMatch(/Instagram:/);
      expect(text).toContain("aoife@example.test");
    });

    test("short instructions: Send to Rob delivers straight to him, Instagram is the alternative", async ({ page, rig }) => {
      await fill(page);
      const line = page.locator(".send-instructions");
      await expect(line).toContainText(/Send to Rob/);
      await expect(line).toContainText(/straight to (him|Rob)/i);
      await expect(line).toContainText(/Instagram/);
      expect((await line.innerText()).length).toBeLessThan(160);
      await expect(page.locator("#wa-send")).toHaveText(/Send to Rob/);
      await expect(page.getByText(/WhatsApp/)).toHaveCount(0);
    });

    test("Copy & open Instagram is styled as the secondary button", async ({ page, rig }) => {
      await fill(page);
      await expect(page.locator("#ig-send")).toHaveClass(/ghost/);
      await expect(page.locator("#wa-send")).not.toHaveClass(/ghost/);
    });
  });

  test.describe("Send to Rob", () => {
    test("POSTs exactly the contract JSON", async ({ page, rig }) => {
      const v = await fill(page, { instagram: "@Aoife.Murphy", contact: "085 123 4567" });
      await page.locator("#wa-send").click();
      await expect.poll(() => rig.posts.length).toBe(1);
      const body = rig.posts[0];
      expect(Object.keys(body).sort()).toEqual(
        ["contact", "date", "faces", "id", "instagram", "name", "notes", "service", "where", "window"]
      );
      expect(body).toMatchObject({
        service: "bridal", date: v.date, window: "Morning, 9am to 12pm", faces: 3,
        name: "Aoife Murphy", contact: "085 123 4567", instagram: "aoife.murphy", where: "Kinsale", notes: "Soft glam",
      });
      expect(typeof body.faces).toBe("number");
      expect(Number.isInteger(body.faces)).toBe(true);
      expect(body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });

    test("sends an empty instagram string when none given, and faces 1 for a lesson", async ({ page, rig }) => {
      await fill(page, { service: "lesson", instagram: "", contact: "0851234567" });
      await page.locator("#wa-send").click();
      await expect.poll(() => rig.posts.length).toBe(1);
      expect(rig.posts[0]).toMatchObject({ service: "lesson", instagram: "", faces: 1, contact: "0851234567" });
    });

    test("sent with an Instagram handle: tells her Rob will message on Instagram", async ({ page, rig }) => {
      await fill(page);
      await page.locator("#wa-send").click();
      const status = page.locator("#send-status");
      await expect(status).toContainText("Sent.");
      await expect(status).toContainText("@makeupartist_robmorley");
      await expect(status).toContainText(/message requests/i);
      await expect(status).toContainText(/Instagram/);
      await expect(page.locator("#wa-send")).toBeDisabled();
    });

    test("sent without Instagram: Rob replies using the details given", async ({ page, rig }) => {
      await fill(page, { instagram: "", contact: "0851234567" });
      await page.locator("#wa-send").click();
      await expect(page.locator("#send-status")).toHaveText("Sent to Rob. He'll reply using the details you gave.");
      await expect(page.locator("#wa-send")).toBeDisabled();
    });

    test("a double click sends only one POST", async ({ page, rig }) => {
      rig.delayMs = 400;
      await fill(page);
      await page.locator("#wa-send").dblclick();
      await expect(page.locator("#send-status")).toContainText("Sent.");
      await page.waitForTimeout(300);
      expect(rig.posts.length).toBe(1);
    });

    test("a retry after a 503 reuses the same id", async ({ page, rig }) => {
      rig.respond = (n) => (n === 1 ? { status: 503, body: { status: "unconfirmed" } } : { status: 200, body: { status: "sent" } });
      await fill(page);
      await page.locator("#wa-send").click();
      await expect(page.locator("#send-status")).toContainText(/couldn.t confirm/i);
      await expect(page.locator("#wa-send")).toBeEnabled();
      await page.locator("#wa-send").click();
      await expect(page.locator("#send-status")).toContainText("Sent.");
      expect(rig.posts.length).toBe(2);
      expect(rig.posts[1].id).toBe(rig.posts[0].id);
      expect(rig.posts[1]).toEqual(rig.posts[0]);
    });

    test("429 and 400 each show their own message", async ({ page, rig }) => {
      rig.respond = (n) => (n === 1 ? { status: 429, body: { status: "busy" } } : { status: 400, body: { status: "invalid" } });
      await fill(page);
      await page.locator("#wa-send").click();
      const status = page.locator("#send-status");
      await expect(status).toContainText(/too many|busy/i);
      const busy = await status.innerText();
      await expect(page.locator("#wa-send")).toBeEnabled();
      await page.locator("#wa-send").click();
      await expect(status).toContainText(/check your details/i);
      expect(await status.innerText()).not.toBe(busy);
      await expect(page.locator("#wa-send")).toBeEnabled();
    });

    test("a network failure is reported as unconfirmed and can be retried", async ({ page, rig, context }) => {
      await fill(page);
      await context.route(/^https:\/\/tunes\.jamesjoy\.ie\//, (route) => route.abort("failed"));
      await page.locator("#wa-send").click();
      await expect(page.locator("#send-status")).toContainText(/couldn.t confirm/i);
      await expect(page.locator("#wa-send")).toBeEnabled();
      expect(rig.posts.length).toBe(0);
    });
  });

  test.describe("Copy & open Instagram", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });

    test("copies the full enquiry and opens ig.me in a new tab", async ({ page, rig, context }) => {
      await fill(page);
      const expected = await page.locator("#bk-summary").inputValue();
      expect(expected).toContain("Instagram: @aoife.murphy");
      const [popup] = await Promise.all([context.waitForEvent("page"), page.locator("#ig-send").click()]);
      await popup.waitForLoadState("domcontentloaded");
      expect(popup.url()).toBe(IG_URL);
      expect(popup.url()).toContain(IG_TAB);
      expect(rig.igRequests).toContain(IG_URL);
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      expect(clip).toBe(expected);
      expect(clip.length).toBeGreaterThan(100);
      await expect(page.locator("#bk-summary")).toHaveAttribute("readonly", "");
      expect(rig.posts.length).toBe(0); // opening Instagram never sends to Rob
    });

    test("iPhone-safe copy: readonly lifted for execCommand, navigator.clipboard also called, readonly restored", async ({ page, rig, context }) => {
      await page.addInitScript(() => {
        window.__copy = { exec: [], clip: [] };
        const origExec = document.execCommand.bind(document);
        document.execCommand = function (cmd, ...rest) {
          if (cmd === "copy") {
            const ta = document.querySelector("#bk-summary");
            window.__copy.exec.push({
              readOnly: ta.readOnly, selStart: ta.selectionStart, selEnd: ta.selectionEnd, len: ta.value.length,
              selected: String(document.getSelection()) || ta.value.slice(ta.selectionStart, ta.selectionEnd),
            });
          }
          return origExec(cmd, ...rest);
        };
        const origWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = function (t) { window.__copy.clip.push({ t, sync: true }); return origWrite(t); };
      });
      await fill(page);
      await Promise.all([context.waitForEvent("page"), page.locator("#ig-send").click()]);
      const seen = await page.evaluate(() => window.__copy);
      expect(seen.exec.length).toBeGreaterThanOrEqual(1);
      expect(seen.exec[0].readOnly).toBe(false);
      expect(seen.exec[0].selStart).toBe(0);
      expect(seen.exec[0].selEnd).toBe(seen.exec[0].len);
      expect(seen.clip.length).toBe(1);
      expect(seen.clip[0].t).toBe(await page.locator("#bk-summary").inputValue());
      await expect(page.locator("#bk-summary")).toHaveAttribute("readonly", "");
      await expect(page.locator("#send-status")).toContainText(/copied/i);
    });
  });

  test.describe("saved progress", () => {
    test("restores the Instagram field after a reload", async ({ page, rig }) => {
      await fill(page, { instagram: "@aoife.murphy" }, "send");
      await page.reload();
      await page.locator('.progress button[data-go="2"]').waitFor();
      await page.evaluate(() => document.querySelector("#bk-instagram").value);
      const stored = await page.evaluate(() => {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (/booking/.test(k)) return localStorage.getItem(k);
        }
        return null;
      });
      expect(stored).not.toBeNull();
      expect(JSON.parse(stored).instagram).toBe("@aoife.murphy");
      expect(await page.locator("#bk-instagram").inputValue()).toBe("@aoife.murphy");
      expect(await page.locator("#bk-name").inputValue()).toBe("Aoife Murphy");
    });

    test("a successful send clears saved progress", async ({ page, rig }) => {
      await fill(page);
      await page.locator("#wa-send").click();
      await expect(page.locator("#send-status")).toContainText("Sent.");
      await page.reload();
      expect(await page.locator("#bk-instagram").inputValue()).toBe("");
    });
  });
});
}
