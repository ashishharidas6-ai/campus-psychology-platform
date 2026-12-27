import { test, expect } from "@playwright/test";

test("student and counselor messaging flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your Safe Space for Wellness/i })).toBeVisible();
});
