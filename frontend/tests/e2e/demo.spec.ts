import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

test("homepage explains the product and legacy routes redirect", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Turn unclear requests into clear, controlled projects." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Create a project" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "See how it works" })).toBeVisible();
  for (const title of [
    "Evidence-backed extraction",
    "Decision graph",
    "Parallel build simulator",
    "Reply reconciliation",
    "Immutable baselines",
    "Drift tracking",
  ]) {
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }

  await page.getByRole("link", { name: "See how it works" }).click();
  await expect(
    page.getByRole("heading", { name: "One project, seven stages, no hidden promises." }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(serious).toEqual([]);

  await page.goto("/scope");
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole("heading", { name: "Paste stage" })).toBeVisible();

  await page.goto("/briefs");
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("heading", { name: "Saved in this browser." })).toBeVisible();
});

test("projects library opens, renames and deletes a saved project", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: /^Bakery/ }).click();
  await page.getByRole("button", { name: "Check the request" }).click();
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Saved in this browser." })).toBeVisible();
  await expect(page.getByText(/We need a new website for our bakery/).first()).toBeVisible();

  await page.getByRole("button", { name: /^Rename / }).first().click();
  await expect(page.getByRole("heading", { name: "Rename this project" })).toBeVisible();
  await page.getByLabel("Project name").fill("Bakery scope");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { name: "Bakery scope" })).toBeVisible();

  await page.getByRole("button", { name: "Open" }).first().click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole("heading", { name: "Bakery scope" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await page.getByRole("button", { name: "Delete Bakery scope" }).click();
  await expect(page.getByRole("heading", { name: "Delete this project?" })).toBeVisible();
  await page.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("heading", { name: "No saved projects yet." })).toBeVisible();
});
