import { test, expect } from "@playwright/test";

// NOTE: These tests require a fixture PDF file at e2e-fixtures/sample.pdf
// because DocumentUpload validates the %PDF- signature via validatePdfSignature.
// Create a minimal valid PDF at e2e-fixtures/sample.pdf before running.

test.describe("document upload and review", () => {
  test("counselor uploads a document and verifies it", async ({ page }) => {
    // Sign in as counselor
    await page.goto("/");
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();
    await page.locator("#login-email").fill("counselor@tkmce.ac.in");
    await page.locator("#login-password").fill("Counselor@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();

    // Navigate to document upload
    await page.goto("/counselor/documents/upload");

    // Upload a PDF file
    await page.setInputFiles("#file-upload-input", "e2e-fixtures/sample.pdf");

    // Fill in details
    await page.locator("#doc-student-ref").fill("STU-001");
    await page.locator("#doc-type").fill("Medical Certificate");

    // Save document
    await page.getByRole("button", { name: /Save Document/ }).click();

    // Verify success toast
    await expect(page.getByText(/Document saved/i)).toBeVisible();

    // Navigate to document review
    await page.goto("/counselor/documents/review");

    // Verify document appears in review list
    await expect(page.getByText("sample.pdf")).toBeVisible();
    await expect(page.getByText("STU-001")).toBeVisible();
    await expect(page.getByText("Medical Certificate")).toBeVisible();
    await expect(page.getByText("uploaded")).toBeVisible();

    // Verify the document
    await page.getByRole("button", { name: /^Verify$/ }).first().click();

    // Verify status changes to verified
    await expect(page.getByText("verified")).toBeVisible();
  });

  test("counselor rejects a document with reason", async ({ page }) => {
    // Sign in as counselor
    await page.goto("/");
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();
    await page.locator("#login-email").fill("counselor@tkmce.ac.in");
    await page.locator("#login-password").fill("Counselor@1234");
    await page.getByRole("button", { name: /^Sign In$/ }).click();

    // Upload a document first
    await page.goto("/counselor/documents/upload");
    await page.setInputFiles("#file-upload-input", "e2e-fixtures/sample.pdf");
    await page.locator("#doc-student-ref").fill("STU-002");
    await page.locator("#doc-type").fill("Medical Certificate");
    await page.getByRole("button", { name: /Save Document/ }).click();

    // Navigate to review
    await page.goto("/counselor/documents/review");

    // Enter rejection reason and reject
    await page.getByRole("textbox", { name: /rejection reason/i }).fill("Incomplete information");
    await page.getByRole("button", { name: /^Reject$/ }).first().click();

    // Verify status changes to rejected
    await expect(page.getByText("rejected")).toBeVisible();
    await expect(page.getByText("Incomplete information")).toBeVisible();
  });
});
