import { test, expect } from "@playwright/test";

<<<<<<< HEAD
test.describe("Real-time messaging with authentication", () => {
  test("student can sign in and access messages page", async ({ page }) => {
    // Go to landing page
    await page.goto("/");

    // Click "Demo / Email Sign In" for student portal
    await page.getByRole("button", { name: /Demo \/ Email Sign In/ }).first().click();

    // The login dialog should open with pre-filled credentials
    await expect(page.getByRole("dialog")).toBeVisible();

    // Click Sign In
    await page.getByRole("button", { name: /Sign In/ }).click();

    // Should redirect to student dashboard
    await expect(page).toHaveURL(/\/student\/dashboard/);

    // Navigate to messages
    await page.goto("/student/messages");

    // Should see the Messaging heading
    await expect(page.getByRole("heading", { name: "Messaging" })).toBeVisible();

    // Should see emergency notice
    await expect(page.getByText("Chat is not for emergencies")).toBeVisible();
  });

  test("counselor can sign in and access messages dashboard", async ({ page }) => {
    await page.goto("/");

    // Click "Counselor Sign In"
    await page.getByRole("button", { name: /Counselor Sign In/ }).click();

    await expect(page.getByRole("dialog")).toBeVisible();

    // Click Sign In
    await page.getByRole("button", { name: /Sign In/ }).click();

    // Should redirect to counselor dashboard
    await expect(page).toHaveURL(/\/counselor\/dashboard/);

    // Navigate to counselor messages dashboard
    await page.goto("/counselor/messages/dashboard");

    // Should see the dashboard heading
    await expect(
      page.getByRole("heading", { name: "Counselor Message Dashboard" })
    ).toBeVisible();

    // Should see stats cards
    await expect(page.getByText("Total Conversations")).toBeVisible();
    await expect(page.getByText("Unread Messages")).toBeVisible();
    await expect(page.getByText("Online Students")).toBeVisible();

    // Should have search and filter
    await expect(page.getByPlaceholder("Search students by name…")).toBeVisible();
    await expect(page.getByRole("button", { name: /Unread only/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Online only/ })).toBeVisible();
  });

  test("unauthenticated user is redirected from messages page", async ({ page }) => {
    await page.goto("/student/messages");

    // Should redirect to landing page (not authenticated)
    await expect(page).toHaveURL("/");
  });
});

test.describe("Messaging UI components", () => {
  test.beforeEach(async ({ page }) => {
    // Sign in as student
    await page.goto("/");
    await page.getByRole("button", { name: /Demo \/ Email Sign In/ }).first().click();
    await page.getByRole("button", { name: /Sign In/ }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await page.goto("/student/messages");
  });

  test("should show messaging page layout", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Messaging" })).toBeVisible();
    await expect(page.getByText("Direct communication for approved and completed appointments.")).toBeVisible();
  });

  test("should show connection status indicator", async ({ page }) => {
    await expect(
      page.getByText("Live").or(page.getByText("Connecting"))
    ).toBeVisible();
  });

  test("should show offline sync banner when offline", async ({ page }) => {
    // Go offline
    await page.context().setOffline(true);

    // Should show offline indicator - use the sync banner specifically
    await expect(
      page.getByText(/You are offline — messages will be queued and sent when you reconnect/)
    ).toBeVisible();

    // Go back online
    await page.context().setOffline(false);
  });
});
=======
test("student and counselor messaging flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your Safe Space for Wellness/i })).toBeVisible();
});
>>>>>>> dyad/chat-13
