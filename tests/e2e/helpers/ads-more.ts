import type { Page } from "@playwright/test";

/** The Ads page keeps the detail under one closed More section, on the overview and under Creatives. A merchant who opened it finds it open next time: that is how a test of what is in it starts. */
export const openAdsMore = (page: Page) => page.addInitScript(() => { try { for (const id of ["ads-more", "ads-creatives-more"]) window.localStorage.setItem(`metrico:section:${id}`, "open"); } catch { /* storage blocked */ } });
