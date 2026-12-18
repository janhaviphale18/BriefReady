import { expect, test, type Page } from "@playwright/test";
import { confirmItem, expectNoSeriousAxe, goStage, pasteSample } from "./helpers";

test.describe.configure({ timeout: 180_000 });

type Rgb = [number, number, number];

const white: Rgb = [255, 255, 255];

function parseColor(value: string): Rgb {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Unsupported colour: ${value}`);
  const parts = (match[1] ?? "")
    .split(/[,\s/]+/)
    .filter(Boolean)
    .map(Number);
  const red = parts[0];
  const green = parts[1];
  const blue = parts[2];
  if (
    red === undefined ||
    green === undefined ||
    blue === undefined ||
    [red, green, blue].some((part) => Number.isNaN(part))
  ) {
    throw new Error(`Unsupported colour: ${value}`);
  }
  return [red, green, blue];
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgb): number {
  return (
    0.2126 * channelLuminance(color[0]) +
    0.7152 * channelLuminance(color[1]) +
    0.0722 * channelLuminance(color[2])
  );
}

function contrast(left: Rgb, right: Rgb): number {
  const a = luminance(left);
  const b = luminance(right);
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  return (high + 0.05) / (low + 0.05);
}

async function loadGraphWithEdges(page: Page) {
  await pasteSample(page, "Restaurant");
  await confirmItem(page, "Content supplier");
  await goStage(page, "Simulate");
  await page.getByLabel("Open claim").selectOption({ label: "Booking flow" });
  await expect(
    page.getByRole("heading", { name: "Booking flow: keep the current direction", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Propose plan A", exact: true }).click();
  await goStage(page, "Reply");
  await page.getByRole("button", { name: "Accept change", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "0 pending proposals", exact: true }),
  ).toBeVisible();
  await goStage(page, "Graph");
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await expect(page.locator(".react-flow__edge")).toHaveCount(4);
  await page.waitForTimeout(500);
}

async function readGraphStyles(page: Page) {
  return page.evaluate(() => {
    const computed = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element);
    return {
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      bodyBackground: computed("body").backgroundColor,
      bodyColor: computed("body").color,
      flowBackground: computed(".react-flow").backgroundColor,
      minimapBackground: computed(".react-flow__minimap").backgroundColor,
      controlsBackground: computed(".react-flow__controls-button").backgroundColor,
      controlsIcon: computed(".react-flow__controls-button svg").fill,
      nodes: Array.from(document.querySelectorAll(".react-flow__node > div")).map((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor };
      }),
      edges: Array.from(document.querySelectorAll(".react-flow__edge-path")).map(
        (element) => getComputedStyle(element).stroke,
      ),
      legend: Array.from(
        document.querySelectorAll('section[aria-label="Relation legend"] li span[aria-hidden="true"]'),
      ).map((element) => getComputedStyle(element).backgroundColor),
    };
  });
}

async function assertLightContrast(page: Page, where: string) {
  const styles = await readGraphStyles(page);
  expect(styles.colorScheme, where).toBe("light");
  const bodyBackground = parseColor(styles.bodyBackground);
  expect(luminance(bodyBackground), where).toBeGreaterThan(0.7);
  expect(contrast(parseColor(styles.bodyColor), bodyBackground), where).toBeGreaterThanOrEqual(4.5);
  expect(luminance(parseColor(styles.flowBackground)), where).toBeGreaterThan(0.85);
  expect(luminance(parseColor(styles.minimapBackground)), where).toBeGreaterThan(0.8);
  const controlsBackground = parseColor(styles.controlsBackground);
  expect(luminance(controlsBackground), where).toBeGreaterThan(0.85);
  expect(contrast(parseColor(styles.controlsIcon), controlsBackground), where).toBeGreaterThanOrEqual(
    4.5,
  );
  expect(styles.nodes.length, where).toBe(5);
  for (const node of styles.nodes) {
    expect(contrast(parseColor(node.color), parseColor(node.background)), where).toBeGreaterThanOrEqual(
      4.5,
    );
  }
  expect(styles.edges.length, where).toBe(4);
  for (const edge of styles.edges) {
    expect(contrast(parseColor(edge), white), where).toBeGreaterThanOrEqual(3);
  }
  expect(styles.legend.length, where).toBeGreaterThanOrEqual(5);
  for (const swatch of styles.legend) {
    expect(contrast(parseColor(swatch), white), where).toBeGreaterThanOrEqual(3);
  }
}

test("graph stays light and readable under an emulated dark colour scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await loadGraphWithEdges(page);
  expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(true);
  await assertLightContrast(page, "dark scheme");
  await expectNoSeriousAxe(page, "dark scheme graph");
});

test("graph has sufficient contrast under the light colour scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await loadGraphWithEdges(page);
  expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: light)").matches)).toBe(true);
  await assertLightContrast(page, "light scheme");
  await expectNoSeriousAxe(page, "light scheme graph");
});
