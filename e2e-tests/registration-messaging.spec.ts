import { test, expect } from "@playwright/test";

test("register a new student and verify they appear in the admin portal", async ({ page }) => {
  // Go to registration page
  await page.goto("/register");

  // Step 1: Fill in student details using IDs
  await page.locator("#reg-firstname").fill("New");
  await page.locator("#reg-lastname").fill("Student");
  await page.locator("#reg-email").fill("newstudent@tkmce.ac.in");
  await page.locator("#reg-batch").fill("CSE-A");

  // Select Year = 2nd Year (first combobox on the page)
  await page.getByRole("combobox").nth(0).click();
  await page.getByRole("option", { name: "2nd Year" }).click();

  // Select Semester = S3 (second combobox on the page)
  await page.getByRole("combobox").nth(1).click();
  await page.getByRole("option", { name: "S3" }).click();

  // Click Send Verification OTP
  await page.getByRole("button", { name: /Send Verification OTP/ }).click();

  // Step 2: Get demo OTP from the hint and enter it
  await expect(page.getByText(/Demo Mode OTP:/)).toBeVisible();
  const otpCode = await page.locator("span.font-mono.font-bold.tracking-wider").textContent();
  expect(otpCode).toBeTruthy();
  expect(otpCode!.trim().length).toBe(6);

  // Enter the OTP code into the hidden input
  await page.getByRole("textbox").fill(otpCode!.trim());

  // Click Verify & Complete Registration
  await page.getByRole("button", { name: /Verify & Complete Registration/ }).click();

  // Should redirect to student dashboard after successful registration
  await expect(page).toHaveURL("/student/dashboard");

  // Navigate to landing page to sign in as admin
  await page.goto("/");

  // Sign in as admin
  await page.getByRole("button", { name: /Admin Sign In/ }).click();
  await page.getByRole("button", { name: /Sign In/ }).click();

  // Should redirect to admin portal
  await expect(page).toHaveURL("/admin");

  // Verify the newly registered student appears in the Registered Users list
  await expect(page.getByText("Registered Users")).toBeVisible();
  await expect(page.getByText("New Student").first()).toBeVisible();
  await expect(page.getByText("newstudent@tkmce.ac.in").first()).toBeVisible();
});

test("student can message a counselor without an active booking", async ({ page }) => {
  // Sign in as existing student
  await page.goto("/");
  await page.getByRole("button", { name: /Demo \/ Email Sign In/ }).click();
  await page.getByRole("button", { name: /Sign In/ }).click();

  // Should be on student dashboard
  await expect(page).toHaveURL("/student/dashboard");

  // Cancel the approved booking to remove the active booking
  await page.getByRole("button", { name: /Cancel/ }).click();

  // Navigate directly to messages
  await page.goto("/student/messages");
  await expect(page).toHaveURL("/student/messages");

  // Click on the conversation with the counselor
  await page.getByRole("button", { name: /Dr. Sarah Johnson/ }).click();

  // Verify the message input is enabled (canSend: true)
  const messageInput = page.getByPlaceholder("Type a message...");
  await expect(messageInput).toBeEnabled();

  // Type and send a message (press Enter to submit the form)
  await messageInput.fill("Hello, I'd like to talk without a booking.");
  await messageInput.press("Enter");

  // Verify the message appears in the chat (last match is the message bubble)
  await expect(page.getByText("Hello, I'd like to talk without a booking.").last()).toBeVisible();
});
