import { expect, test } from "@playwright/test";

// Each test gets a fresh browser context, so saved preferences never leak between tests.

test("landing search takes you to a city", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Meridian", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Search cities" }).first().fill("lisb");
  await page.getByRole("option", { name: /Lisbon/ }).click();
  await expect(page).toHaveURL(/\/city\/lisbon-portugal/);
  await expect(page.getByRole("heading", { name: "Lisbon" })).toBeVisible();
});

test("city page budget reacts to the household", async ({ page }) => {
  await page.goto("/city/berlin-germany");
  const budget = page.locator("#budget");
  await expect(budget.getByText("Monthly budget")).toBeVisible();
  const total = budget.locator("p.glow-text");
  const before = await total.textContent();
  await budget.getByRole("button", { name: "Increase Kids" }).click();
  await expect(total).not.toHaveText(before!);
  await expect(budget.getByText("2 bedrooms")).toBeVisible();
});

test("shortlist persists and filters the atlas", async ({ page, isMobile }) => {
  await page.goto("/city/tokyo-japan");
  await page.getByRole("button", { name: "Save Tokyo to shortlist" }).click();
  await page.goto("/atlas");
  if (!isMobile) await page.getByRole("button", { name: "Index" }).click();
  await page.getByRole("button", { name: /Saved \(1\)/ }).click();
  await expect(page.getByRole("link", { name: /Tokyo/ })).toBeVisible();
  await expect(page.getByText("1 shown")).toBeVisible();
});

test("discover finds cities under a budget", async ({ page }) => {
  await page.goto("/discover");
  await page.getByLabel("Amount").fill("1500");
  await expect(page.getByText(/of 160 cities/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Kolkata/ })).toBeVisible();
});

test("compare shows the salary needed", async ({ page }) => {
  await page.goto("/compare?a=toronto-canada&b=lisbon-portugal");
  await expect(page.getByText(/Life in Lisbon runs/)).toBeVisible();
  await expect(page.getByText("Same lifestyle")).toBeVisible();
});

test("currency switch converts prices", async ({ page, isMobile }) => {
  test.skip(isMobile, "currency picker is checked on desktop");
  await page.goto("/city/toronto-canada");
  await expect(page.getByText(/spends about \$/)).toBeVisible();
  await page.getByRole("button", { name: "Currency: USD" }).click();
  await page.getByRole("option", { name: "EUR" }).click();
  await expect(page.getByText(/spends about €/)).toBeVisible();
});

test("guide sets the household from a description", async ({ page }) => {
  await page.goto("/city/berlin-germany");
  await expect(page.getByRole("heading", { name: "Berlin" })).toBeVisible();
  await page.getByLabel("Ask the Meridian guide").fill("We are 2 adults with three kids renting in the suburbs");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Set by the guide from your description")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("#budget").getByText("3 bedrooms")).toBeVisible();
});

test("unknown city shows a helpful page", async ({ page }) => {
  await page.goto("/city/atlantis");
  await expect(page.getByRole("heading", { name: "Off the map" })).toBeVisible();
});

test("compare can swap sides", async ({ page }) => {
  await page.goto("/compare?a=toronto-canada&b=lisbon-portugal");
  await expect(page.getByText(/Life in Lisbon runs/)).toBeVisible();
  await page.getByRole("button", { name: "Swap the two cities" }).click();
  await expect(page).toHaveURL(/a=lisbon-portugal&b=toronto-canada/);
  await expect(page.getByText(/Life in Toronto runs/)).toBeVisible();
});
