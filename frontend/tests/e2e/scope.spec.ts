import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

function stageNav(page: Page) {
  return page.getByRole("navigation", { name: "Scope stages" });
}

async function pasteSample(page: Page, sample: string, name: string) {
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Paste stage" })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^${sample}`) }).click();
  await page.getByLabel("Approval name").fill(name);
  await page.getByRole("button", { name: "Check the request" }).click();
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();
}

async function rejectRemaining(page: Page) {
  for (let index = 0; index < 6; index += 1) {
    const reject = page.getByRole("button", { name: "Reject", exact: true });
    if ((await reject.count()) === 0) return;
    await reject.first().click();
    await expect(page.getByText("Change rejected.", { exact: true })).toBeVisible();
  }
}

test("guided bakery example moves through every stage", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Paste stage" })).toBeVisible();
  await page.getByLabel("Approval name").fill("Asha Rao");
  await page.getByRole("button", { name: "Start guided example" }).click();
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();
  await expect(page.getByText("Guided example ready.", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ordering flow", exact: true })).toBeVisible();

  await test.step("approve, undo and redo a decision", async () => {
    const ordering = page.locator("li.panel").filter({ hasText: "Ordering flow" }).first();
    await ordering.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("Approved. Recorded for Asha Rao.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByText("Last change undone.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(page.getByText("Last change restored.", { exact: true })).toBeVisible();
  });

  await test.step("inspect the graph and switch on evidence mode", async () => {
    await page.getByRole("button", { name: "Open the graph" }).click();
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Graph health" })).toBeVisible();
    await page.getByLabel("Find a node").fill("Ordering");
    await expect(page.getByText(/\d+ shown/).first()).toBeVisible();
    await page.getByRole("button", { name: "Evidence mode" }).click();
    await expect(
      page.getByText("Evidence mode shows only nodes with a verified quote.", { exact: false }),
    ).toBeVisible();
    await page.getByLabel("Find a node").fill("");
  });

  await test.step("compare two parallel builds and record one", async () => {
    await stageNav(page).getByRole("button", { name: /Simulate/ }).click();
    await expect(page.getByRole("heading", { name: "Simulate stage" })).toBeVisible();
    await expect(page.getByText("One decision, two parallel builds", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Choose plan A", exact: true }).click();
    await expect(
      page.getByText("Plan A recorded. Its deliverables are proposed, not approved.", { exact: false }),
    ).toBeVisible();
  });

  await test.step("reconcile a moved launch date", async () => {
    await stageNav(page).getByRole("button", { name: /Reply/ }).click();
    await expect(page.getByRole("heading", { name: "Reply stage" })).toBeVisible();
    await page.getByLabel("Paste the client reply").fill("The site should launch in April.");
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(page.getByRole("heading", { name: "1 pending change", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept change", exact: true }).first().click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    await rejectRemaining(page);
  });

  await test.step("freeze a baseline and read the receipt", async () => {
    await stageNav(page).getByRole("button", { name: /Baseline/ }).click();
    await expect(page.getByRole("heading", { name: "Baseline stage" })).toBeVisible();
    await page.getByLabel("Why this version").fill("Agreed after the second call");
    await page.getByRole("button", { name: "Freeze v1", exact: true }).click();
    await expect(
      page.getByText("Baseline frozen. The receipt now records the approval.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
  });

  await test.step("watch drift and freeze a second baseline", async () => {
    await page.getByRole("button", { name: "Watch for drift", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Drift stage" })).toBeVisible();
    await expect(page.getByText("Drift since baseline v1", { exact: false })).toBeVisible();
    await expect(
      page.getByText("The live graph matches the frozen baseline exactly.", { exact: false }),
    ).toBeVisible();
    await page.getByLabel("Paste the new client message").fill("The site should launch in May.");
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(page.getByRole("heading", { name: "1 pending change", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept change", exact: true }).first().click();
    await expect(page.getByText(/Baseline v2 frozen; v1 kept/)).toBeVisible();
    await expect(page.getByText("Drift since baseline v2", { exact: false })).toBeVisible();
  });

  await test.step("pass the serious accessibility checks", async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious).toEqual([]);
  });
});

test("pottery studio reconciles a shop reply and a repeated launch date", async ({ page }) => {
  await pasteSample(page, "Pottery studio", "Asha Rao");
  await expect(page.getByRole("heading", { name: "Online shop", exact: true })).toBeVisible();
  await expect(page.getByText("Date: 15 March", { exact: true }).first()).toBeVisible();

  const booking = page.locator("li.panel").filter({ hasText: "Booking flow" }).first();
  await booking.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved. Recorded for Asha Rao.", { exact: true })).toBeVisible();

  await stageNav(page).getByRole("button", { name: /Reply/ }).click();
  await page.getByLabel("Paste the client reply").fill("We do want a shop for a few small pieces.");
  await page.getByRole("button", { name: "Read the reply", exact: true }).click();
  await expect(page.getByRole("heading", { name: "1 pending change", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Online shop — Stated", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Accept change", exact: true }).first().click();
  await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();

  await stageNav(page).getByRole("button", { name: /Label/ }).click();
  const shop = page.locator("li.panel").filter({ hasText: "Online shop" }).first();
  await expect(shop.getByText("Stated", { exact: true })).toBeVisible();
  await expect(shop.getByText("Online shop", { exact: true }).first()).toBeVisible();

  await stageNav(page).getByRole("button", { name: /Reply/ }).click();
  await page.getByLabel("Paste the client reply").fill("Launch by 15 March.");
  await page.getByRole("button", { name: "Read the reply", exact: true }).click();
  await expect(page.getByRole("heading", { name: "0 pending changes", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept change", exact: true })).toHaveCount(0);

  await stageNav(page).getByRole("button", { name: /Baseline/ }).click();
  await page.getByLabel("Why this version").fill("Shop confirmed on the second call");
  await page.getByRole("button", { name: "Freeze v1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();

  await test.step("export and re-import the project file", async () => {
    await page.getByRole("tab", { name: "Export" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download project file" }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).not.toBeNull();
    await page.locator('input[type="file"]').setInputFiles(path as string);
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
    await expect(page.getByText(/^Imported /)).toBeVisible();
  });
});
