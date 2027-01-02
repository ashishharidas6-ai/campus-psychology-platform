import { test, expect } from "@playwright/test";

test.describe("counselor approving/declining bookings", () => {
  test("counselor approves a student booking request", async ({ page }) => {
    // Sign in as counselor (previously invited by admin)
    await page.goto("/");
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();
    await page.locator("#login-email").fill("counselor@tkmce.ac.in");
    await page.locator("#login-password").fill("Counselor@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();
    await expect(page).toHaveURL("/counselor/dashboard");

    // View pending requests
    await expect(page.getByText(/Pending Session Requests/)).toBeVisible();

    // Approve the first pending request
    await page.getByRole("button", { name: /^Approve$/ }).first().click();

    // Verify status changes to Approved
    await expect(page.getByText("Approved")).toBeVisible();

    // Verify success toast
    await expect(
      page.getByText(/Slot booked and competing requests declined/)
    ).toBeVisible();
  });

  test("counselor declines a booking request", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();
    await page.locator("#login-email").fill("counselor@tkmce.ac.in");
    await page.locator("#login-password").fill("Counselor@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();

    // Decline a booking
    await page.getByRole("button", { name: /^Decline$/ }).first().click();

    // Verify success toast
    await expect(page.getByText(/Booking request declined/)).toBeVisible();

    // Verify the request is removed from pending list
    await expect(page.getByText(/No pending requests/)).toBeVisible();
  });

  test("student sees booking status update after counselor approves", async ({ page }) => {
    // Sign in as student
    await page.goto("/");
    await page.getByRole("button", { name: /Student Sign In/ }).click();
    await page.locator("#login-email").fill("student@tkmce.ac.in");
    await page.locator("#login-password").fill("Student@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();

    // Navigate to bookings and verify approved status
    await page.getByRole("link", { name: /My Bookings/ }).click();
    await expect(page.getByText("Approved")).toBeVisible();
  });
});
