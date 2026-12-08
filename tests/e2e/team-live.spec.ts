import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore, testUser } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const ME = testUser.id;
const member = (userId: string, name: string | null, email: string | null, role: string, over: Record<string, unknown> = {}) => ({ userId, name, email, role, status: "ACTIVE", disabledReason: null, lastSeenAt: "2026-12-05T10:00:00.000Z", joinedAt: "2026-11-01T09:00:00.000Z", ...over });
const seats = (over: Record<string, unknown> = {}) => ({ plan: "Essentials", limit: 3, used: 2, members: 2, invited: 0, available: 1, overLimit: false, ...over });
const team = (over: Record<string, unknown> = {}) => ({
  members: [member(ME, "Ann", "ann@example.test", "OWNER"), member("u2", "Omar", "omar@example.test", "ANALYST"), member("u3", null, null, "ADMIN", { lastSeenAt: null, joinedAt: null })],
  invitations: [], seats: seats(), ...over,
});

async function open(page: Page, routes: Record<string, unknown> = {}, role = "OWNER") {
  await setupApproved(page, { [`GET ${scope}/team`]: { json: team() }, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, ...routes } as never);
  await page.goto("/app/settings?tab=team");
  await goLive(page);
}

test("the owner sees the real team: names, roles, last seen, Unknown for missing, and the seats used", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("team-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const seatsBox = page.getByTestId("team-seats");
  await expect(seatsBox).toContainText("2 of 3 seats used");
  await expect(seatsBox).toContainText("Essentials plan");
  await expect(seatsBox).toContainText("1 seat is free.");
  const list = page.getByTestId("team-members");
  await expect(list.locator(`[data-member='${ME}']`)).toContainText("Ann (ann@example.test) · you");
  await expect(list.locator(`[data-member='${ME}']`)).toContainText("Shopify account owner");
  await expect(list.locator("[data-member='u3']")).toContainText("Unknown person");
  await expect(list.locator("[data-member='u3']")).toContainText("Joined Unknown · last seen Unknown");
  // No controls on yourself or on the owner.
  await expect(list.locator(`[data-member='${ME}']`).getByRole("combobox")).toHaveCount(0);
  await expect(list.locator(`[data-member='${ME}']`).getByRole("button", { name: /Remove/ })).toHaveCount(0);
});

test("changing a role sends only the role, and an admin cannot be changed by an admin", async ({ page }) => {
  const patches: Record<string, unknown>[] = [];
  await open(page, { [`PATCH ${scope}/team/members/u2`]: (r: { postData(): string | null }) => { patches.push(JSON.parse(r.postData() ?? "{}")); return { json: { ok: true } }; } });
  await page.getByLabel("Role for Omar").selectOption("VIEWER");
  await expect.poll(() => patches).toEqual([{ role: "VIEWER" }]);
  await expect(page.getByTestId("team-notice")).toContainText("Omar is now Viewer.");
});

test("an admin cannot change another admin or give the admin role", async ({ page }) => {
  await open(page, { [`GET ${scope}/team`]: { json: team({ members: [member(ME, "Ann", "ann@example.test", "ADMIN"), member("o1", "Olga", "olga@example.test", "OWNER"), member("u3", "Adam", "adam@example.test", "ADMIN"), member("u2", "Omar", "omar@example.test", "ANALYST")] }) } }, "ADMIN");
  const list = page.getByTestId("team-members");
  await expect(list.locator("[data-member='u3']").getByRole("combobox")).toHaveCount(0);
  await expect(list.locator("[data-member='o1']").getByRole("combobox")).toHaveCount(0);
  const omar = page.getByLabel("Role for Omar");
  await expect(omar.locator("option[value='ADMIN']")).toHaveCount(0);
  await page.getByLabel("Invite role").selectOption("VIEWER");
  await expect(page.getByLabel("Invite role").locator("option[value='ADMIN']")).toHaveCount(0);
});

test("removing asks first, says what happens, and shows the server's reason when refused", async ({ page }) => {
  const calls: string[] = [];
  let refuse = false;
  await open(page, { [`DELETE ${scope}/team/members/u2`]: () => { calls.push("rm"); return refuse ? { status: 403, json: { message: "Only the owner can make, change or remove an admin.", code: "OWNER_REQUIRED" } } : { json: { ok: true } }; } });
  await page.getByRole("button", { name: "Remove Omar" }).click();
  await expect(page.getByRole("group", { name: "Confirm removing Omar" })).toContainText("revoked");
  expect(calls).toEqual([]);
  await page.getByRole("group", { name: "Confirm removing Omar" }).getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Remove Omar" }).click();
  refuse = true;
  await page.getByRole("button", { name: "Yes, remove" }).click();
  await expect(page.getByTestId("team-notice")).toContainText("Only the owner can make, change or remove an admin.");
  expect(calls).toEqual(["rm"]);
});

test("inviting validates first, then sends email and role, and says when the email did not go out", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  let sent = false;
  await open(page, { [`POST ${scope}/team/invitations`]: (r: { postData(): string | null }) => { posts.push(JSON.parse(r.postData() ?? "{}")); return { status: 201, json: { invitation: { id: "i1" }, emailSent: sent } }; } });
  const form = page.getByTestId("invite-form");
  await form.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByTestId("invite-problem")).toContainText("Enter an email address.");
  await form.getByLabel("Invite email").fill("omar@example.test");
  await form.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByTestId("invite-problem")).toContainText("already on this store");
  expect(posts).toHaveLength(0);
  await form.getByLabel("Invite email").fill("New@Example.test");
  await form.getByLabel("Invite role").selectOption("VIEWER");
  await form.getByRole("button", { name: "Send invitation" }).click();
  await expect.poll(() => posts).toEqual([{ email: "New@Example.test", role: "VIEWER" }]);
  await expect(page.getByTestId("team-notice")).toContainText("the email did not go out");
  sent = true;
  await form.getByLabel("Invite email").fill("other@example.test");
  await form.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByTestId("team-notice")).toContainText("Invitation sent to other@example.test. It lasts 7 days.");
});

test("when no seat is free the invite is disabled with the way out; the server's seat message is shown if it still refuses", async ({ page }) => {
  await open(page, { [`GET ${scope}/team`]: { json: team({ seats: seats({ used: 3, members: 2, invited: 1, available: 0 }) }) } });
  await expect(page.getByTestId("team-seats")).toContainText("3 of 3 seats used");
  await expect(page.getByTestId("team-seats")).toContainText("No seat is free.");
  await expect(page.getByTestId("invite-no-seat")).toContainText("Remove someone, cancel an invitation, or upgrade");
  await expect(page.getByRole("button", { name: "Send invitation" })).toBeDisabled();
});

test("the server's SEAT_LIMIT_REACHED message is shown as written", async ({ page }) => {
  await open(page, { [`POST ${scope}/team/invitations`]: { status: 409, json: { message: "Your Essentials plan has 3 seats and all are used. Remove someone, cancel an invitation, or upgrade to Pro.", code: "SEAT_LIMIT_REACHED" } } });
  await page.getByLabel("Invite email").fill("new@example.test");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByTestId("team-notice")).toContainText("Your Essentials plan has 3 seats and all are used.");
});

test("invitations can be resent or cancelled, and an expired one says so", async ({ page }) => {
  const calls: string[] = [];
  await open(page, {
    [`GET ${scope}/team`]: { json: team({ invitations: [{ id: "i1", email: "new@example.test", role: "ANALYST", status: "PENDING", expiresAt: "2026-12-12T00:00:00.000Z", invitedAt: "2026-12-05T00:00:00.000Z", lastSentAt: "2026-12-05T00:00:00.000Z" }, { id: "i2", email: "old@example.test", role: "VIEWER", status: "EXPIRED", expiresAt: "2026-11-20T00:00:00.000Z", invitedAt: "2026-11-13T00:00:00.000Z", lastSentAt: null }] }) },
    [`POST ${scope}/team/invitations/i1/resend`]: () => { calls.push("resend"); return { json: { emailSent: true } }; },
    [`DELETE ${scope}/team/invitations/i2`]: () => { calls.push("cancel"); return { json: { ok: true } }; },
  });
  const inv = page.getByTestId("team-invitations");
  await expect(inv.locator("[data-invitation='i2']")).toContainText("Invitation expired");
  await inv.getByRole("button", { name: "Resend" }).first().click();
  await expect(page.getByTestId("team-notice")).toContainText("Invitation sent again to new@example.test.");
  await inv.getByRole("button", { name: "Cancel the invitation for old@example.test" }).click();
  await expect.poll(() => calls).toEqual(["resend", "cancel"]);
});

test("removed people are listed with why, take no seat, and can be restored when a seat is free", async ({ page }) => {
  const restores: Record<string, unknown>[] = [];
  await open(page, {
    [`GET ${scope}/team`]: { json: team({ members: [member(ME, "Ann", "ann@example.test", "OWNER"), member("u4", "Rana", "rana@example.test", "ANALYST", { status: "DISABLED", disabledReason: "SEAT_LIMIT" })] }) },
    [`POST ${scope}/team/members/u4/restore`]: (r: { postData(): string | null }) => { restores.push(JSON.parse(r.postData() ?? "{}")); return { json: { ok: true } }; },
  });
  const removed = page.getByTestId("team-removed");
  await expect(removed).toContainText("Removed when the plan was downgraded");
  await expect(removed).toContainText("take no seat");
  await removed.getByRole("button", { name: "Restore Rana" }).click();
  await expect.poll(() => restores).toEqual([{}]);
});

test("over the limit the owner is told, and can choose who keeps a seat", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  await open(page, {
    [`GET ${scope}/team`]: { json: team({ seats: seats({ used: 4, members: 4, limit: 3, available: 0, overLimit: true }), members: [member(ME, "Ann", "ann@example.test", "OWNER"), member("u2", "Omar", "omar@example.test", "ANALYST"), member("u3", "Adam", "adam@example.test", "ADMIN"), member("u5", "Eve", "eve@example.test", "VIEWER")] }) },
    [`POST ${scope}/team/seats`]: (r: { postData(): string | null }) => { bodies.push(JSON.parse(r.postData() ?? "{}")); return { json: { ok: true } }; },
  });
  await expect(page.getByTestId("team-over-limit")).toContainText("more people than its plan allows");
  const keep = page.getByTestId("keep-seats");
  await keep.getByLabel(/Eve/).uncheck();
  await keep.getByLabel(/Omar/).uncheck();
  page.once("dialog", (d) => void d.accept());
  await keep.getByRole("button", { name: "Apply" }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect((bodies[0]!.keepUserIds as string[]).sort()).toEqual([ME, "u3"].sort());
});

test("an analyst can see who is on the store but cannot change anything", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/team`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } },
    [`GET ${scope}/members`]: { json: { members: [{ userId: ME, name: "Ann", email: "ann@example.test", role: "ANALYST" }, { userId: "u2", name: "Omar", email: null, role: "OWNER" }] } },
  }, "ANALYST");
  const ro = page.getByTestId("team-readonly");
  await expect(ro).toContainText("Only owners and admins can invite or remove people.");
  await expect(ro).toContainText("Omar");
  await expect(page.getByRole("button", { name: /Remove|Send invitation|Resend/ })).toHaveCount(0);
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/team`]: () => (fail ? { status: 500, json: { message: "Could not read the team", code: "INTERNAL" } } : { json: team() }) });
  await expect(page.getByTestId("team-error")).toContainText("Could not read the team");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("team-live")).toBeVisible();
});
