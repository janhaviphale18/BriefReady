import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("scope request becomes a labelled graph, a baseline and drift", async ({ page }) => {
  await page.goto("/scope");
  await expect(page.getByRole("heading", { name: "Paste stage" })).toBeVisible();

  await test.step("paste a sample and check it", async () => {
    await page.getByRole("button", { name: /Restaurant/ }).click();
    await page.getByLabel("Approval name").fill("Asha Rao");
    await page.getByRole("button", { name: "Check the request" }).click();
    await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();
  });

  await test.step("approve a decision with a stated value", async () => {
    const content = page.locator("li.panel").filter({ hasText: "Content supplier" }).first();
    await expect(content).toBeVisible();
    await content.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("Recorded for Asha Rao", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByText("Last change undone.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(page.getByText("Last change restored.", { exact: true })).toBeVisible();
  });

  await test.step("inspect the graph and simulate a decision", async () => {
    await page.getByRole("button", { name: "Open the graph" }).click();
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Graph health" })).toBeVisible();
    await page.getByLabel("Find a node").fill("Content");
    await expect(page.getByText(/shown$/).first()).toBeVisible();
    await page.getByRole("button", { name: "Evidence mode" }).click();
    await expect(page.getByText("Evidence mode shows only nodes with a verified quote.", { exact: false })).toBeVisible();
    await page.getByLabel("Find a node").fill("");

    await page.getByRole("navigation", { name: "Scope stages" }).getByRole("button", { name: /Simulate/ }).click();
    await expect(page.getByText("One decision, two parallel builds", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Choose plan A", exact: true }).click();
    await expect(page.getByText("Its deliverables are proposed, not approved", { exact: false })).toBeVisible();
  });

  await test.step("read a reply and accept one change", async () => {
    await page.getByRole("navigation", { name: "Scope stages" }).getByRole("button", { name: /Reply/ }).click();
    await page
      .getByLabel("Paste the client reply")
      .fill("We have decided customers can book tables with live time slots. The site should go live in March.");
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(page.getByText(/pending change/).first()).toBeVisible();
    await expect(page.getByText("Accept change", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Accept change", exact: true }).first().click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    for (let index = 0; index < 4; index += 1) {
      const reject = page.getByRole("button", { name: "Reject", exact: true });
      if ((await reject.count()) === 0) break;
      await reject.first().click();
      await expect(page.getByText("Change rejected.", { exact: true })).toBeVisible();
    }
  });

  await test.step("freeze a baseline and read the receipt", async () => {
    await page.getByRole("navigation", { name: "Scope stages" }).getByRole("button", { name: /Baseline/ }).click();
    await expect(page.getByRole("heading", { name: "Baseline stage" })).toBeVisible();
    await page.getByLabel("Why this version").fill("Agreed after the second call");
    await page.getByRole("button", { name: "Freeze v1", exact: true }).click();
    await expect(page.getByText("Baseline v1 frozen", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
  });

  await test.step("watch for drift after the baseline", async () => {
    await page.getByRole("button", { name: "Watch for drift", exact: true }).click();
    await expect(page.getByText("Drift since baseline v1", { exact: false })).toBeVisible();
    await expect(page.getByText("The live graph matches the frozen baseline exactly", { exact: false })).toBeVisible();
  });

  await test.step("paste a new client message directly in drift", async () => {
    await page.getByLabel("Paste the new client message").fill("The site should go live in April.");
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(page.getByText(/pending change/).first()).toBeVisible();
    await expect(
      page.locator("blockquote").filter({ hasText: "The site should go live in April." }).first(),
    ).toBeVisible();
    await expect(page.locator(".chip").filter({ hasText: "Still open:" }).first()).toBeVisible();
  });

  await test.step("pass the serious accessibility checks", async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious).toEqual([]);
  });
});

test("judge tour loads a demo project without pasting", async ({ page }) => {
  await page.goto("/scope");
  await page.getByRole("button", { name: "Start the judge tour" }).click();
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();
  await expect(page.getByText("Judge tour ready", { exact: false })).toBeVisible();
});
