import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { goDemo, goLive } from "./helpers/live";

/* Connections: what Paymob and Kashier charged, and the key Paymob's fees are read with. */
const at = "/v1/stores/store_test_1/integrations/payment-gateways", KEY = "ZXlKaGJHY2lPaUpJVXpVeE1pSXNJblI1_SECRET";
const row = (provider: string, apiKey: string, over: Record<string, unknown> = {}) => ({ provider, secretLabel: provider === "PAYMOB" ? "HMAC secret" : "Payment API Key", status: "ACTIVE", connectedAt: "2026-04-01T09:00:00.000Z", fees: { apiKey, payments: 40, withFee: 30, withVat: 20, paidOut: 10 }, ...over });
const list = (apiKey: string) => ({ gateways: [row("PAYMOB", apiKey), row("KASHIER", "NOT_NEEDED")], verification: { state: "UNVERIFIED", label: "Not tested against a live account" } });

async function open(page: Page, routes: Record<string, unknown>) {
  await installSignedInApiMock(page, routes as never);
  await page.goto("/app/integrations");
  await goLive(page);
}

test("the fee counts show, and the Paymob key is sent once, hidden, and can be removed", async ({ page }) => {
  let state = "MISSING";
  const sent: unknown[] = [];
  await open(page, {
    [`GET ${at}`]: () => ({ json: list(state) }),
    [`PUT ${at}/paymob/api-key`]: (r: { postDataJSON: () => { apiKey: string | null } }) => {
      const body = r.postDataJSON(); sent.push(body);
      if (body.apiKey === "wrong") return { status: 422, json: { error: { code: "PAYMOB_KEY_INVALID", message: "Paymob did not accept this API key. Copy it again from the Paymob dashboard." } } };
      state = body.apiKey === null ? "MISSING" : "SAVED";
      return { json: { provider: "PAYMOB", apiKey: state } };
    },
  });
  const box = page.getByTestId("gateway-fees-paymob");
  await expect(box).toContainText("Fee known for 30 of 40 payments, VAT for 20. 10 paid out.");
  await expect(box).toContainText("Paymob does not send its fees by itself.");
  await expect(box.getByTestId("paymob-key-state")).toContainText("No API key saved");
  await expect(page.getByTestId("gateway-fees-kashier").getByLabel("Paymob API key")).toHaveCount(0);
  const input = box.getByLabel("Paymob API key");
  await expect(input).toHaveAttribute("type", "password");
  await input.fill("wrong");
  await box.getByRole("button", { name: "Save key" }).click();
  await expect(box.getByRole("alert")).toContainText("Paymob did not accept this API key.");
  await input.fill(KEY);
  await box.getByRole("button", { name: "Save key" }).click();
  await expect(box.getByTestId("paymob-key-state")).toContainText("API key saved.");
  await expect(input).toHaveValue("");
  await expect(page.locator("body")).not.toContainText(KEY);
  await box.getByRole("button", { name: "Remove key" }).click();
  await expect(box.getByTestId("paymob-key-state")).toContainText("No API key saved");
  expect(sent).toEqual([{ apiKey: "wrong" }, { apiKey: KEY }, { apiKey: null }]);
});

test("an older server shows no fees, and sample data shows them read only", async ({ page }) => {
  await open(page, { [`GET ${at}`]: { json: { ...list("SAVED"), gateways: [{ ...row("PAYMOB", "SAVED"), fees: undefined }] } } });
  await expect(page.getByTestId("gateway-paymob")).toBeVisible();
  await expect(page.getByTestId("gateway-fees-paymob")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await installSignedInApiMock(page, { [`GET ${at}`]: { json: { ...list("REJECTED"), dataMode: { mode: "DEMO", simulated: true, readOnly: true } } } } as never);
  await goDemo(page);
  const box = page.getByTestId("gateway-fees-paymob");
  await expect(box.getByTestId("paymob-key-state")).toContainText("did not accept the saved API key");
  await expect(box.getByLabel("Paymob API key")).toBeDisabled();
  await expect(box.getByRole("button", { name: "Remove key" })).toBeDisabled();
});
