import { expect, test, type Page } from "@playwright/test";

const OURS = "Cloud9 Kia";

async function boot(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("panel-blue")).toBeVisible();
}

async function ourTurn(page: Page) {
  return (await page.locator(".suggest").first().getAttribute("class"))?.includes("is-ours") ?? false;
}

async function advanceToOurPick(page: Page) {
  for (let i = 0; i < 12; i += 1) {
    const turn = await page.locator(".turn-side").innerText();
    if (turn.includes("pick") && (await ourTurn(page))) return;
    if (await ourTurn(page)) {
      const champ = await page.locator("[data-testid=suggestion-list] li button strong").first().innerText();
      void champ;
      await page.locator("[data-testid=suggestion-list] li button").first().click();
    } else {
      await page.getByTestId("play-theirs").click();
    }
    await page.waitForTimeout(80);
  }
  throw new Error("never reached our pick");
}

test("loads the GRID draft data and shows a live probability", async ({ page }) => {
  await boot(page);
  await expect(page.locator(".data-badge")).toContainText("1,705");
  await expect(page.getByTestId("prob-value")).toContainText("%");
  await expect(page.getByTestId("panel-blue")).toContainText(OURS);
  await expect(page.getByTestId("edge-gauge")).toContainText("draft edge");
  await expect(page.getByTestId("suggestion-list").locator("li")).toHaveCount(6);
});

test("drafts with the keyboard, then undoes", async ({ page }) => {
  await boot(page);
  await page.getByTestId("champ-search").fill("Rell");
  await page.getByTestId("champ-search").press("Enter");
  await expect(page.getByTestId("step-0")).toContainText("Rell");
  await expect(page.locator(".ban-chip").first()).toContainText("Rell");

  await page.getByTestId("undo").click();
  await expect(page.getByTestId("step-0")).not.toContainText("Rell");
  await expect(page.getByTestId("undo")).toBeDisabled();
});

test("a champion cannot be played twice or into a filled role", async ({ page }) => {
  await boot(page);
  // six bans: ours through the keyboard, theirs simulated
  for (let i = 0; i < 6; i += 1) {
    if (await ourTurn(page)) {
      await page.locator("[data-testid=suggestion-list] li button").first().click();
    } else {
      await page.getByTestId("play-theirs").click();
    }
    await page.waitForTimeout(60);
  }
  // our first pick takes the support slot
  await page.getByTestId("champ-search").fill("Rell");
  await page.getByTestId("champ-search").press("Enter");
  await expect(page.getByTestId("slot-blue-support")).toContainText("Rell");

  await advanceToOurPick(page);
  await page.getByTestId("champ-search").fill("Alistar");
  await page.getByTestId("champ-search").press("Enter");
  await expect(page.getByTestId("notice")).toContainText("no open support slot");
  await expect(page.getByTestId("step-6")).toContainText("Rell");
});

test("completes a Fearless draft and carries ten champions into game 2", async ({ page }) => {
  await boot(page);
  for (let i = 0; i < 24; i += 1) {
    if (await page.locator("[data-testid=suggestions].is-done").count()) break;
    if (await ourTurn(page)) {
      await page.locator("[data-testid=suggestion-list] li button").first().click();
    } else {
      await page.getByTestId("play-theirs").click();
    }
    await page.waitForTimeout(60);
  }
  await expect(page.locator("[data-testid=suggestions]")).toContainText("Final read");
  await expect(page.locator(".step.is-done")).toHaveCount(20);
  for (const role of ["top", "jungle", "mid", "bot", "support"]) {
    await expect(page.getByTestId(`slot-blue-${role}`)).not.toContainText("open");
    await expect(page.getByTestId(`slot-red-${role}`)).not.toContainText("open");
  }

  await page.getByTestId("next-game").click();
  await expect(page.locator(".game-pill")).toContainText("Game 2");
  await expect(page.getByTestId("fearless-pool")).toContainText("Fearless pool");
  const chips = page.locator(".fp-chip");
  await expect(chips).toHaveCount(10);
});

test("replays a recorded Cloud9 draft from the feed", async ({ page }) => {
  await boot(page);
  const before = await page.getByTestId("prob-value").innerText();
  await page.getByTestId("select-replay").selectOption({ index: 1 });
  await expect(page.locator(".step.is-done")).toHaveCount(20);
  await expect(page.getByTestId("suggestions")).toContainText("Final read");
  const after = await page.getByTestId("prob-value").innerText();
  expect(after.length).toBeGreaterThan(0);
  expect(before).not.toBe(after);
});

test("switches the opponent and redraws the dossier", async ({ page }) => {
  await boot(page);
  const t1 = await page.locator('[data-testid=select-opp-team] option', { hasText: "T1" }).first().getAttribute("value");
  await page.getByTestId("select-opp-team").selectOption(t1!);
  await page.getByTestId("tab-scout").click();
  await expect(page.locator(".scout-head h1")).toHaveText("T1");
  const insights = page.getByTestId("insight");
  await expect(insights.first()).toBeVisible();
  expect(await insights.count()).toBeGreaterThanOrEqual(3);
  const rows = page.locator(".table-card tbody tr");
  expect(await rows.count()).toBeGreaterThan(6);
  await expect(page.getByTestId("print-scout")).toBeVisible();
});

test("switches the series length and keeps the budget consistent", async ({ page }) => {
  await boot(page);
  await page.getByTestId("tab-series").click();
  await expect(page.locator(".plan-table thead th")).toHaveCount(8);
  await page.getByTestId("bo-3").click();
  await expect(page.locator(".plan-table thead th")).toHaveCount(6);
  await expect(page.locator(".plan-table tbody tr")).toHaveCount(5);
  await expect(page.getByTestId("series-warnings")).toBeVisible();
});

test("shows the model card with out-of-fold metrics", async ({ page }) => {
  await boot(page);
  await page.getByTestId("tab-method").click();
  await expect(page.locator(".method-head h1")).toContainText("1,705");
  await expect(page.locator(".method-card").first()).toBeVisible();
  await expect(page.locator(".tiny-table")).toContainText("Accuracy");
  await expect(page.locator(".calib-row")).toHaveCount(10);
});

test("fits a phone screen without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByTestId("tab-draft")).toBeVisible();
  await page.getByTestId("champ-search").fill("Jinx");
  await page.getByTestId("champ-search").press("Enter");
  await expect(page.getByTestId("step-0")).toContainText("Jinx");
});
