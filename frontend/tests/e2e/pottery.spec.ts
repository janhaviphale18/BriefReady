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

const potteryReply =
  "We don't need the shop. Classes should let people book a place and pay online. Launch on 15 March. We already own the domain potterybarn.co.uk.";

test("pottery studio reconciles exclusion, re-approval, repeat reply, baselines and export", async ({
  page,
}) => {
  await test.step("label the extracted pottery claims", async () => {
    await pasteSample(page, "Pottery studio");
    await expect(labelCards(page)).toHaveCount(6);
    await expect(
      page.getByRole("heading", { name: "Hosting and domain", exact: true }),
    ).toHaveCount(2);
    await expect(card(page, "Booking flow").getByText("Stated", { exact: true })).toBeVisible();
    await expect(card(page, "Online shop").getByText("Open", { exact: true })).toBeVisible();
    await expect(
      card(page, "Launch date").getByText("Normalised: 15 March", { exact: true }),
    ).toBeVisible();
    await expect(labelCards(page).getByText("Quote found", { exact: true })).toHaveCount(6);
    await expect(labelCards(page).getByText("Not checked", { exact: true })).toHaveCount(6);
    const suggestions = page.locator("details[aria-label='Template suggestions']");
    await expect(suggestions).toHaveJSProperty("open", false);
    await expect(suggestions.locator("summary")).toContainText(/Template suggestions \(\d+\)/);
    await expectNoSeriousAxe(page, "pottery label");
  });

  await test.step("confirm booking and inspect the graph and simulation", async () => {
    await confirmItem(page, "Booking flow");
    await expect(
      card(page, "Booking flow").getByText("Confirmed by you", { exact: true }),
    ).toBeVisible();
    await goStage(page, "Graph");
    await expect(page.locator(".react-flow__node")).toHaveCount(6);
    await expect(page.locator(".react-flow__edge")).toHaveCount(0);
    await page.waitForTimeout(400);
    await expectNoSeriousAxe(page, "pottery graph");
    await goStage(page, "Simulate");
    await expect(page.getByRole("heading", { name: "Online shop", exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Online shop: keep the current direction", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Online shop: choose the alternative outcome", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "AI is off, so the template plans are shown. Counts and the diff are still computed by code.",
        { exact: true },
      ),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "pottery simulate");
    await page.getByRole("button", { name: "Propose plan A", exact: true }).click();
    await expect(
      page.getByText("Plan A added as a pending proposal. Nothing changed until you accept it.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Plan A is waiting as a pending proposal\./)).toBeVisible();
  });

  await test.step("exclude the shop and re-approve booking explicitly", async () => {
    await goStage(page, "Reply");
    await readReply(page, potteryReply);
    await expect(
      page.getByRole("alert").filter({ hasText: "Decide the pending changes first." }),
    ).toContainText("Decide the pending changes first.");
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.getByText("Change rejected.", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "0 pending proposals", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "2 pending proposals", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("2 changes waiting for your decision.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Online shop — Excluded", exact: true }),
    ).toBeVisible();
    const bookingCard = card(page, "Booking flow — Confirmed by you");
    await expect(
      bookingCard.getByRole("button", { name: "Accept and re-approve", exact: true }),
    ).toBeVisible();
    await expect(bookingCard).toContainText("Confirmed item");
    await expect(bookingCard).toContainText(
      "This item is already confirmed by you. Accept and re-approve keeps the prior approval in its history; it never silently downgrades the item.",
    );
    await expect(page.getByRole("heading", { name: "Launch date", exact: true })).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Hosting and domain", exact: true }),
    ).toHaveCount(0);
    await expectNoSeriousAxe(page, "pottery reply");
    await card(page, "Online shop — Excluded")
      .getByRole("button", { name: "Accept exclusion", exact: true })
      .click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "1 pending proposal", exact: true }),
    ).toBeVisible();
    await card(page, "Booking flow — Confirmed by you")
      .getByRole("button", { name: "Accept and re-approve", exact: true })
      .click();
    await expect(
      page.getByText("Change accepted and re-approved. Prior approval history kept.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "0 pending proposals", exact: true }),
    ).toBeVisible();
    await goStage(page, "Label");
    await expect(
      card(page, "Booking flow").getByText("Confirmed by you", { exact: true }),
    ).toBeVisible();
    await expect(card(page, "Online shop").getByText("Excluded", { exact: true })).toBeVisible();
  });

  await test.step("ignore a repeated identical reply", async () => {
    await goStage(page, "Reply");
    await readReply(page, potteryReply);
    await expect(
      page.getByText("This client message was already read. No duplicate proposal was created.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "0 pending proposals", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept change", exact: true })).toHaveCount(0);
  });

  await test.step("freeze v1, add drift, freeze v2 and re-import the export", async () => {
    await goStage(page, "Baseline");
    await freezeVersion(page, 1, "Shop excluded and booking confirmed");
    await expect(page.getByText(/^Baseline v1 frozen by Asha Rao\./)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
    const receipt = page.locator("pre");
    await expect(receipt).toContainText("## Agreed scope (confirmed by you)");
    await expect(receipt).toContainText("Booking flow");
    await expect(receipt).toContainText("## Excluded");
    await expect(receipt).toContainText("Online shop");
    await expect(receipt).not.toContainText(/\b(node|edge|msg|claim|proposal|admission)_[a-z0-9]/);
    await expectNoSeriousAxe(page, "pottery baseline v1");

    await goStage(page, "Drift");
    await expect(
      page.getByRole("heading", { name: "Drift since baseline v1", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("The live graph matches this baseline exactly.", { exact: true }),
    ).toBeVisible();
    await readChange(page, "We need online payment.");
    await expect(
      page.getByRole("heading", { name: "Online payment — Stated", exact: true }),
    ).toBeVisible();
    await card(page, "Online payment — Stated")
      .getByRole("button", { name: "Accept change", exact: true })
      .click();
    await expect(page.getByText("Change accepted.", { exact: true })).toBeVisible();
    await expect(page.locator("section[aria-label='Drift summary']")).toContainText(
      "Online payment (none → stated)",
    );
    await expectNoSeriousAxe(page, "pottery drift");

    await goStage(page, "Baseline");
    await freezeVersion(page, 2, "Online payment added after the shop was excluded");
    await expect(page.getByText(/^Baseline v2 frozen by Asha Rao\./)).toBeVisible();
    await expect(page.getByText("Latest v2", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Export", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Project file" })).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download project file", exact: true }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).not.toBeNull();
    const exported = JSON.parse(await readFile(path as string, "utf8")) as { format?: string };
    expect(exported.format).toBe("briefready.project");
    await page.locator('input[type="file"]').setInputFiles(path as string);
    await expect(page.getByText(/^Imported .+\.$/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Graph stage" })).toBeVisible();
    await page.waitForTimeout(400);
    await expectNoSeriousAxe(page, "pottery graph after import");
  });
});
