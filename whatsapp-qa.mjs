import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.WHATSAPP_QA_BASE || "http://127.0.0.1:3100/";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage(
      mobile
        ? {
            userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile",
            viewport: { width: 390, height: 844 },
          }
        : {},
    );
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      window.open = (href) => (window.opened = href);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (t) => (window.copied = t) },
      });
    });
    await p.route("**/*", (r) =>
      r.request().url().startsWith(base) ? r.continue() : r.abort(),
    );
    await p.goto(base);
    await p.waitForTimeout(550);
    await p.locator(".whats-link").click();
    const draft = p.locator(".chat-draft");
    await draft.waitFor();
    assert.equal(await p.evaluate(() => window.opened), undefined);
    const field = draft.locator("textarea");
    const links = draft.locator(".chat-options a");
    const original = await field.inputValue();
    assert(original.trim());
    await field.fill("  ");
    assert.equal(await draft.locator(".chat-options a[href]").count(), 0);
    assert(await draft.locator(".btn").isDisabled());
    const edited = original + "\nPickup & return + 2 #guests ?";
    await field.fill(edited);
    const u = new URL(await links.nth(mobile ? 1 : 0).getAttribute("href"));
    assert.equal(u.searchParams.get("text"), edited);
    assert.equal(u.hostname, mobile ? "wa.me" : "web.whatsapp.com");
    assert.equal(
      mobile ? u.pathname.slice(1) : u.searchParams.get("phone"),
      "919512757485",
    );
    assert.equal(
      await draft.locator("textarea").inputValue(),
      u.searchParams.get("text"),
    );
    await draft.getByText("Copy message").click();
    assert.equal(
      await p.evaluate(() => window.copied),
      u.searchParams.get("text"),
    );
    assert(await draft.isVisible());
    const context = p.context();
    await context.route("https://{wa.me,web.whatsapp.com}/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<title>Test destination</title>",
      }),
    );
    async function openAndReturn() {
      const link = links.nth(mobile ? 1 : 0);
      const expected = await link.getAttribute("href");
      const opened = context.waitForEvent("page", { timeout: 5000 });
      await link.click();
      const tab = await opened;
      await tab.waitForLoadState();
      assert.equal(tab.url(), new URL(expected).href);
      await tab.close();
      await p.bringToFront();
      await draft.waitFor({ state: "hidden" });
    }
    await openAndReturn();
    await p.locator("header .btn").click();
    await p.locator(".stickyPanel a").first().click();
    await draft.waitFor();
    assert(
      (await draft.locator("textarea").inputValue()).includes("Ahmedabad"),
    );
    await openAndReturn();
    await p.locator("dialog[open] .fields").waitFor();
    console.log("PASS", u.hostname, "draft, number, copy and return to trip");
    await p.close();
  }
} finally {
  await b.close();
}
