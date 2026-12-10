import { expect, test } from "@playwright/test";

test("restaurant request becomes a receipt and a saved brief", async ({ page }) => {
  await page.goto("/workspace");

  await test.step("paste the restaurant sample and check it", async () => {
    await page.getByRole("button", { name: /Restaurant/ }).click();
    await expect(page.getByLabel("Client request")).toHaveValue(/modern website for my restaurant/);
    await page.getByRole("button", { name: "Check the request" }).click();
    await expect(page.getByRole("heading", { name: "Label every decision." })).toBeVisible();
    await expect(page.getByText("Booking flow").first()).toBeVisible();
  });

  await test.step("show the receipt immediately after analysis", async () => {
    const steps = page.getByRole("navigation", { name: "Workspace steps" });
    await steps.getByRole("button", { name: /Receipt/ }).click();
    await expect(page.getByRole("heading", { name: "Take the receipt." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Scope receipt" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Still open", exact: true })).toBeVisible();
  });

  await test.step("read the demo reply and decide each proposal", async () => {
    const steps = page.getByRole("navigation", { name: "Workspace steps" });
    await steps.getByRole("button", { name: /Reply/ }).click();
    await expect(page.getByRole("heading", { name: "Read the reply like a contract." })).toBeVisible();

    await page.getByRole("button", { name: "Demo reply", exact: true }).click();
    await page.getByRole("button", { name: "Read the reply", exact: true }).click();
    await expect(page.getByRole("heading", { name: /proposals for your verdict/ })).toBeVisible();

    const card = (title: string) => page.locator("article").filter({ hasText: title }).first();

    await card("Booking flow").getByRole("button", { name: "Approve", exact: true }).click();
    await card("Launch date").getByRole("button", { name: "Approve", exact: true }).click();
    await card("Online payment").getByRole("button", { name: "Approve", exact: true }).click();
    await card("Visual style").getByRole("button", { name: "Reject", exact: true }).click();

    await expect(page.getByText("Every proposal from this reply has a verdict.")).toBeVisible();
    await page.getByRole("button", { name: "View receipt", exact: true }).click();
  });

  await test.step("check the receipt reflects the reply", async () => {
    await expect(page.getByText("Customers choose a live time slot", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("No online payment", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Visual style", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Still open", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What the open decisions hold up" })).toBeVisible();
  });

  await test.step("save the receipt in this browser", async () => {
    await page.getByRole("button", { name: "Save in this browser", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Save this brief" })).toBeVisible();
    await page.getByLabel("Brief name").fill("Restaurant demo");
    await page.getByRole("button", { name: "Save brief", exact: true }).click();
    await expect(page.getByText(/Saved “Restaurant demo” in this browser/)).toBeVisible();

    await page.getByRole("link", { name: "My briefs" }).click();
    await expect(page.getByRole("heading", { name: "Saved in this browser." })).toBeVisible();
    await expect(page.getByText("Restaurant demo", { exact: true })).toBeVisible();
  });
});
