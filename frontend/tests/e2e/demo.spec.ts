import { expect, test } from "@playwright/test";
import { card, expectNoSeriousAxe } from "./helpers";

test.describe.configure({ timeout: 120_000 });

test("homepage explains the product, anchors work and legacy routes redirect", async ({ page }) => {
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
  await expect(page).toHaveURL(/#how-it-works$/);
  await expectNoSeriousAxe(page, "homepage");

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
  await expect(page.getByRole("heading", { name: "Ordering flow", exact: true })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Saved in this browser." })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /^We need a new website for our bakery/ }),
  ).toBeVisible();
  await expectNoSeriousAxe(page, "projects list");

  await page.getByRole("button", { name: /^Rename / }).first().click();
  await expect(page.getByRole("heading", { name: "Rename this project" })).toBeVisible();
  await page.getByLabel("Project name").fill("Bakery scope");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { name: "Bakery scope" })).toBeVisible();

  await page.getByRole("button", { name: "Open", exact: true }).first().click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole("heading", { name: "Bakery scope" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Bakery scope" })).toBeVisible();
  await page.getByRole("button", { name: "Delete Bakery scope" }).click();
  await expect(page.getByRole("heading", { name: "Delete this project?" })).toBeVisible();
  await page.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("heading", { name: "No saved projects yet." })).toBeVisible();
});

test("keyboard only flow checks, confirms and searches the graph", async ({ page }) => {
  await page.goto("/workspace?sample=bakery");
  const request = page.locator("#scope-request");
  await expect(request).not.toHaveValue("");
  await request.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Check the request" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();

  const confirm = card(page, "Ordering flow").getByRole("button", { name: "Confirm", exact: true });
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(
    card(page, "Ordering flow").getByText("Confirmed by you", { exact: true }),
  ).toBeVisible();

  const graphButton = page
    .getByRole("navigation", { name: "Scope stages" })
    .getByRole("button", { name: /Graph/ });
  await graphButton.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
  const search = page.getByLabel("Find a node");
  await search.focus();
  await page.keyboard.type("Ordering");
  await expect(page.getByText("1 shown", { exact: true })).toBeVisible();
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
});
