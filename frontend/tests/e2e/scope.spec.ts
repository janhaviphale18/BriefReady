import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import {
  card,
  confirmItem,
  expectNoSeriousAxe,
  freezeVersion,
  goStage,
  labelCards,
  pasteSample,
  readChange,
  readReply,
} from "./helpers";

test.describe.configure({ timeout: 180_000 });

const bakeryReply =
  "We don't need the gallery. Please launch on 20 March. We will send the cake photos ourselves.";

test("bakery request runs through every stage with labelled rules results", async ({ page }) => {
  await test.step("label the extracted claims and template suggestions", async () => {
    await pasteSample(page, "Bakery");
    await expect(
      page.getByText(
        "Sample request checked with the limited rules fallback, not an AI call on your text.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(labelCards(page)).toHaveCount(3);
    await expect(card(page, "Ordering flow").getByText("Stated", { exact: true })).toBeVisible();
    await expect(card(page, "Ordering flow").getByText("Quote found", { exact: true })).toBeVisible();
    await expect(card(page, "Ordering flow").getByText("Not checked", { exact: true })).toBeVisible();
    await expect(card(page, "Pages").getByText("Stated", { exact: true })).toBeVisible();
    await expect(
      card(page, "Launch date").getByText("Normalised: March", { exact: true }),
    ).toBeVisible();
    const suggestions = page.locator("details[aria-label='Template suggestions']");
    await expect(suggestions).toHaveJSProperty("open", false);
    await expect(suggestions.locator("summary")).toContainText("Template suggestions (23)");
    await expectNoSeriousAxe(page, "label");
  });

  await test.step("confirm, undo and redo an item", async () => {
    await confirmItem(page, "Ordering flow");
    await expect(
      card(page, "Ordering flow").getByText("Confirmed by you", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByText("Last change undone.", { exact: true })).toBeVisible();
    await expect(card(page, "Ordering flow").getByText("Stated", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(page.getByText("Last change restored.", { exact: true })).toBeVisible();
    await expect(
      card(page, "Ordering flow").getByText("Confirmed by you", { exact: true }),
    ).toBeVisible();
  });

  await test.step("inspect the graph, search, filters and evidence mode", async () => {
    await page.getByRole("button", { name: "Open the graph" }).click();
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Graph health" })).toBeVisible();
    await expect(page.locator(".react-flow__node")).toHaveCount(3);
    await expect(page.locator(".react-flow__edge")).toHaveCount(0);
    const search = page.getByLabel("Find a node");
    await search.fill("Ordering");
    await expect(page.locator(".react-flow__node")).toHaveCount(1);
    await expect(page.getByText("1 shown", { exact: true })).toBeVisible();
    await search.fill("");
    await page.getByRole("button", { name: "Confirmed", exact: true }).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(1);
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(3);
    const evidenceMode = page.getByRole("button", { name: "Evidence mode" });
    await evidenceMode.click();
    await expect(evidenceMode).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("Evidence mode shows only nodes with a quote found in a stored message.", {
        exact: false,
      }),
    ).toBeVisible();
    await evidenceMode.click();
    await page.locator(".react-flow__node").filter({ hasText: "Ordering flow" }).click();
    const inspector = page.locator("section[aria-label='Selected node']");
    await expect(inspector.locator("input").first()).toHaveValue("Ordering flow");
    await expect(inspector.getByText("Confirmed by you", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Focus Ordering flow" }).click();
    await page.waitForTimeout(400);
    await expectNoSeriousAxe(page, "graph");
  });

  await test.step("gate simulation when every claim is already stated", async () => {
    await page
      .getByRole("navigation", { name: "Scope stages" })
      .getByRole("button", { name: /Simulate/ })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "There is no open claim to compare." }),
    ).toContainText("There is no open claim to compare.");
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
  });

  await test.step("reconcile a client reply into three pending proposals", async () => {
    await goStage(page, "Reply");
    await readReply(page, bakeryReply);
    await expect(
      page.getByRole("heading", { name: "3 pending proposals", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("3 changes waiting for your decision.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pages — Excluded", exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Launch date — Stated", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Content supplier — Stated", exact: true }),
    ).toBeVisible();
    const launchCard = card(page, "Launch date — Stated");
    await expect(launchCard).toContainText("Refines stated wording");
    await expect(launchCard).toContainText("20 March");
    await expectNoSeriousAxe(page, "reply");
    await card(page, "Pages — Excluded")
      .getByRole("button", { name: "Accept exclusion", exact: true })
      .click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "2 pending proposals", exact: true }),
    ).toBeVisible();
    await card(page, "Launch date — Stated")
      .getByRole("button", { name: "Accept change", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "1 pending proposal", exact: true }),
    ).toBeVisible();
    await card(page, "Content supplier — Stated")
      .getByRole("button", { name: "Accept change", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "0 pending proposals", exact: true }),
    ).toBeVisible();
    await goStage(page, "Label");
    await expect(card(page, "Pages").getByText("Excluded", { exact: true })).toBeVisible();
    await expect(card(page, "Launch date")).toContainText("20 March");
    await expect(card(page, "Content supplier").getByText("Stated", { exact: true })).toBeVisible();
  });

  await test.step("freeze a baseline and read the tabs", async () => {
    await goStage(page, "Baseline");
    await freezeVersion(page, 1, "Agreed scope after the reply");
    await expect(page.getByText(/^Baseline v1 frozen by Asha Rao\./)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
    const receipt = page.locator("pre");
    await expect(receipt).toContainText("## Agreed scope (confirmed by you)");
    await expect(receipt).toContainText("Ordering flow");
    await expect(receipt).toContainText("Content supplier");
    await expect(receipt).not.toContainText(/\b(node|edge|msg|claim|proposal|admission)_[a-z0-9]/);
    await page.getByRole("tab", { name: "Evidence", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Evidence ledger" })).toBeVisible();
    await page.getByRole("tab", { name: "History", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Audit history" })).toBeVisible();
    await page.getByRole("tab", { name: "Export", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Project file" })).toBeVisible();
    await page.getByRole("tab", { name: "Receipt", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
    await expectNoSeriousAxe(page, "baseline");
  });

  await test.step("watch drift, accept a change and download the change order", async () => {
    await page.getByRole("button", { name: "Watch for drift", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Drift stage" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Drift since baseline v1", exact: true })).toBeVisible();
    await expect(page.getByText("The live graph matches this baseline exactly.", { exact: true })).toBeVisible();
    const stored = page.locator("section[aria-label='Stored client messages']");
    await expect(stored).toContainText("Original request");
    await expect(stored).toContainText("Client reply");
    await expect(stored).toContainText(/\d{1,2} [A-Z][a-z]{2} \d{4}/);
    await expectNoSeriousAxe(page, "drift");
    await readChange(page, "We need online payment.");
    await expect(page.getByText("1 change waiting for your decision.", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Online payment — Stated", exact: true })).toBeVisible();
    await expect(
      page.getByText(
        "No existing node is reached by these proposals; anything new would be created only after acceptance.",
        { exact: true },
      ),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "drift pending");
    await card(page, "Online payment — Stated")
      .getByRole("button", { name: "Accept change", exact: true })
      .click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Online payment — Stated", exact: true })).toHaveCount(0);
    const summary = page.locator("section[aria-label='Drift summary']");
    await expect(summary).toContainText("1 new item added since the baseline.");
    await expect(summary).toContainText("Online payment (none → stated)");
    const timeline = page.locator("section[aria-label='Version timeline and comparison']");
    await expect(timeline).toContainText("Added: Online payment (none → stated)");
    await expect(page.locator("section[aria-label='Client-ready change request'] pre")).toContainText(
      "Online payment",
    );
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download change order", exact: true }).click();
    const download = await downloadPromise;
    await expect(page.getByText("Change order downloaded as Markdown.", { exact: true })).toBeVisible();
    const path = await download.path();
    expect(path).not.toBeNull();
    const markdown = await readFile(path as string, "utf8");
    expect(markdown).toContain("# Scope change order:");
    expect(markdown).toContain("Online payment");
    expect(markdown).toMatch(/baseline v1/i);
    await expectNoSeriousAxe(page, "drift after change");
  });
});
