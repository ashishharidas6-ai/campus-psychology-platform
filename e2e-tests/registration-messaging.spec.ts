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

  // Navigate to landing page to sign in as permanent admin
  await page.goto("/");

  // Sign in as admin with permanent credentials
  await page.getByRole("button", { name: /Admin Sign In/ }).click();
  await page.locator("#login-email").fill("admin");
  await page.locator("#login-password").fill("admin@1234");
  await page.getByRole("button", { name: /^Sign In$/ }).click();

  // Should redirect to admin portal
  await expect(page).toHaveURL("/admin");

  // Verify the newly registered student appears in the Registered Users list
  await expect(page.getByText("Registered Users")).toBeVisible();
  await expect(page.getByText("New Student").first()).toBeVisible();
  await expect(page.getByText("newstudent@tkmce.ac.in").first()).toBeVisible();
});

test("admin can invite a counselor and clean database starts with only admin", async ({ page }) => {
  await page.goto("/");

  // Verify sample credentials box is gone
  await page.getByRole("button", { name: /Admin Sign In/ }).click();
  await expect(page.getByText("Sample Credentials")).not.toBeVisible();

  // Sign in with permanent admin ID and password
  await page.locator("#login-email").fill("admin");
  await page.locator("#login-password").fill("admin@1234");
  await page.getByRole("button", { name: /^Sign In$/ }).click();

  await expect(page).toHaveURL("/admin");
  await expect(page.getByText("Registered Users (1)")).toBeVisible();
  await expect(page.getByText("No resources added yet.")).toBeVisible();

  // Invite a counselor from the Admin Console
  await page.locator("#counselor-name").fill("Dr. Test Counselor");
  await page.locator("#counselor-email").fill("counselor@tkmce.ac.in");
  await page.locator("#counselor-phone").fill("+91 98765 43210");
  await page.locator("#counselor-password").fill("Counselor@1234");
  await page.getByRole("button", { name: /Invite Counselor/ }).click();

  // Verify counselor now appears in Registered Users
  await expect(page.getByText("Registered Users (2)")).toBeVisible();
  await expect(page.getByText("Dr. Test Counselor").first()).toBeVisible();

  // Edit the counselor's phone number inline in the On-Duty Roster
  await page.getByRole("button", { name: "Edit phone number for Dr. Test Counselor" }).click();
  await page.getByRole("textbox", { name: "Phone number for Dr. Test Counselor" }).fill("+91 91234 56789");
  await page.getByRole("button", { name: "Save phone number for Dr. Test Counselor" }).click();
  await expect(page.getByText("+91 91234 56789")).toBeVisible();

  // Verify the counselor's updated phone and details appear on the Emergency Help page
  await page.goto("/emergency");
  await expect(page.getByText("Campus Counselors (1)")).toBeVisible();
  await expect(page.getByText("Dr. Test Counselor")).toBeVisible();
  await expect(page.getByText("counselor@tkmce.ac.in")).toBeVisible();
  await expect(page.getByText("+91 91234 56789")).toBeVisible();
  await expect(page.getByText("Emergency helpline numbers placeholder")).toBeVisible();

  // Remove the counselor from the roster in the Admin Console
  await page.goto("/admin");
  await page.getByRole("button", { name: "Remove Dr. Test Counselor from roster" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("No counselors added yet.")).toBeVisible();

  // Verify the counselor no longer appears on the Emergency Help page
  await page.goto("/emergency");
  await expect(page.getByText("Campus Counselors (0)")).toBeVisible();
  await expect(page.getByText("Dr. Test Counselor")).not.toBeVisible();

  // Re-add the removed counselor to the roster from the Admin Console
  await page.goto("/admin");
  await expect(page.getByText("Not on Roster (1)")).toBeVisible();
  await page.getByRole("button", { name: "Re-add Dr. Test Counselor to roster" }).click();
  await page.getByRole("textbox", { name: "Phone number to re-add Dr. Test Counselor" }).fill("+91 90000 11111");
  await page.getByRole("button", { name: "Confirm re-adding Dr. Test Counselor to roster" }).click();
  await expect(page.getByText("+91 90000 11111")).toBeVisible();

  // Verify the counselor reappears on Emergency Help with the new phone number
  await page.goto("/emergency");
  await expect(page.getByText("Campus Counselors (1)")).toBeVisible();
  await expect(page.getByText("Dr. Test Counselor")).toBeVisible();
  await expect(page.getByText("+91 90000 11111")).toBeVisible();

  // Verify audit log history records the roster actions in the Admin Console
  await page.goto("/admin");
  await expect(page.getByText(/Audit Log History/)).toBeVisible();
  await expect(page.getByText("roster added")).toBeVisible();
  await expect(page.getByText("roster removed")).toBeVisible();
  await expect(page.getByText("roster phone updated")).toBeVisible();
  await expect(page.getByText("counselor invited")).toBeVisible();
});
