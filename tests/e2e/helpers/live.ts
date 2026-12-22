import type { Page } from "@playwright/test";
import { testStore } from "./mock-api";

/** The app shows real data by default; the e2e mock starts every test on demo data (see installApiMock). This turns real data on for the store, like a real user. */
export async function goLive(page: Page) {
  await page.evaluate((id) => { window.sessionStorage.setItem(`metrico:data-source:${id}`, "live"); window.dispatchEvent(new Event("metrico-demo-scenario")); }, testStore.id);
  await page.reload();
}

/** Back to the demo data, as a person would from Settings > Demo data. */
export async function goDemo(page: Page) {
  await page.evaluate((id) => { window.sessionStorage.setItem(`metrico:data-source:${id}`, "demo"); window.dispatchEvent(new Event("metrico-demo-scenario")); }, testStore.id);
  await page.reload();
}

/** Starts the page on real data from its first load, for a spec that drives the connect and settings flows. Call it before the API mock is installed. */
export async function startLive(page: Page, storeIds: string[] = [testStore.id, "store_test_2"]) {
  await page.addInitScript((ids) => { try { for (const id of ids) if (!window.sessionStorage.getItem(`metrico:data-source:${id}`)) window.sessionStorage.setItem(`metrico:data-source:${id}`, "live"); } catch { /* storage blocked */ } }, storeIds);
}
