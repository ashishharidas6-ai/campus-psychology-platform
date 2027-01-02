import { test, expect } from "@playwright/test";

test.describe("messaging between student and counselor", () => {
  test("student and counselor can exchange messages", async ({ page }) => {
    // Sign in as student
    await page.goto("/");
    await page.getByRole("button", { name: /Student Sign In/ }).click();
    await page.locator("#login-email").fill("student@tkmce.ac.in");
    await page.locator("#login-password").fill("Student@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();
    await expect(page).toHaveURL("/student/dashboard");

    // Navigate to messages
    await page.getByRole("link", { name: /Messages/ }).click();
    await expect(page).toHaveURL("/student/messages");

    // Select conversation with counselor
    await page.getByText("Dr. Sarah Johnson").click();

    // Send a message
    await page
      .getByRole("textbox", { name: /message/i })
      .fill("Hello Dr. Sarah, I'd like to schedule a session.");
    await page.getByRole("button", { name: /Send/ }).click();

    // Verify message appears in the conversation
    await expect(
      page.getByText("Hello Dr. Sarah, I'd like to schedule a session.")
    ).toBeVisible();

    // Sign out and sign in as counselor
    await page.getByRole("button", { name: /Sign Out/ }).click();
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();
    await page.locator("#login-email").fill("counselor@tkmce.ac.in");
    await page.locator("#login-password").fill("Counselor@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();

    // Navigate to counselor messages
    await page.getByRole("link", { name: /Messages/ }).click();
    await expect(page).toHaveURL("/counselor/messages");

    // Select conversation with student
    await page.getByText("Student Sample A").click();

    // Verify student's message is visible
    await expect(
      page.getByText("Hello Dr. Sarah, I'd like to schedule a session.")
    ).toBeVisible();

    // Counselor replies
    await page
      .getByRole("textbox", { name: /message/i })
      .fill("Hello! I'm available next Tuesday. Let me know if that works.");
    await page.getByRole("button", { name: /Send/ }).click();

    // Verify reply appears
    await expect(
      page.getByText("Hello! I'm available next Tuesday. Let me know if that works.")
    ).toBeVisible();
  });
});
