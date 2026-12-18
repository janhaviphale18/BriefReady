import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export function stageNav(page: Page) {
  return page.getByRole("navigation", { name: "Scope stages" });
}

export async function goStage(page: Page, label: string) {
  await stageNav(page)
    .getByRole("button", { name: new RegExp(label) })
    .click();
  await expect(page.getByRole("heading", { name: `${label} stage` })).toBeVisible();
}

export async function pasteSample(page: Page, sample: string, name = "Asha Rao") {
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Paste stage" })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^${sample}`) }).click();
  await page.getByLabel("Approval name").fill(name);
  await page.getByRole("button", { name: "Check the request" }).click();
  await expect(page.getByRole("heading", { name: "Label stage" })).toBeVisible();
}

export function card(page: Page, heading: string | RegExp) {
  return page.locator("li.panel").filter({
    has: page.getByRole("heading", {
      name: heading,
      ...(typeof heading === "string" ? { exact: true } : {}),
    }),
  });
}

export function labelCards(page: Page) {
  return page.locator("main ul.space-y-2\\.5 > li.panel");
}

export async function confirmItem(page: Page, title: string, actor = "Asha Rao") {
  await card(page, title).first().getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText(`Confirmed. Recorded for ${actor}.`, { exact: true })).toBeVisible();
}

export async function readReply(page: Page, text: string) {
  await page.getByLabel("Paste the client reply").fill(text);
  await page.getByRole("button", { name: "Read the reply", exact: true }).click();
}

export async function readChange(page: Page, text: string) {
  await page.getByLabel("Paste the new client message").fill(text);
  await page.getByRole("button", { name: "Read change request", exact: true }).click();
}

export async function freezeVersion(page: Page, version: number, note: string) {
  await page.getByLabel("Why this version").fill(note);
  const acknowledge = page.getByLabel(
    "I reviewed these warnings and want to freeze this version anyway.",
  );
  if (await acknowledge.isVisible()) await acknowledge.check();
  await page.getByRole("button", { name: `Freeze v${version}`, exact: true }).click();
  await expect(
    page.getByText("Baseline frozen. The receipt now records the approval and warnings.", {
      exact: true,
    }),
  ).toBeVisible();
}

export async function expectNoSeriousAxe(page: Page, where: string) {
  await page.waitForTimeout(350);
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(
    serious.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`,
    ),
    where,
  ).toEqual([]);
}
