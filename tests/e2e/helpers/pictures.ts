import type { Page } from "@playwright/test";

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

/** The pictures of a made-up host load, except those with "gone" in the address. A picture that does not load is replaced by the plain box. */
export const servePictures = (page: Page, host: string) => page.route(`https://${host}/**`, (r) => (r.request().url().includes("gone") ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ contentType: "image/png", body: PIXEL })));
