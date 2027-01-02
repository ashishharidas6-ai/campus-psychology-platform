import { test, expect } from "@playwright/test";

test("admin can invite a counselor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Admin Sign In/ }).click();
  await page.locator("#login-email").fill("admin");
  await page.locator("#login-password").fill("admin@1234");
  await page.getByRole("button", { name: /^Sign In$/ }).click();

  await expect(page).toHaveURL("/admin");
  await expect(page.getByText("Registered Users (1)")).toBeVisible();

  // Invite a counselor
  await page.locator("#counselor-name").fill("Dr. Test Counselor");
  await page.locator("#counselor-email").fill("counselor@tkmce.ac.in");
  await page.locator("#counselor-phone").fill("+91 98765 43210");
  await page.locator("#counselor-password").fill("Counselor@1234");
  await page.getByRole("button", { name: /Invite Counselor/ }).click();

  // Verify counselor appears
  await expect(page.getByText("Registered Users (2)")).toBeVisible();
  await expect(page.getByText("Dr. Test Counselor").first()).toBeVisible();
});
