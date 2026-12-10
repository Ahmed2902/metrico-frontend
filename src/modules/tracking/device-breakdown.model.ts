import type { DeviceBreakdown } from "./storefront.api";

/* The device card's numbers, as the server sent them. Pure: no rate is worked out here. */

const DEVICE_LABEL = { MOBILE: "Mobile", TABLET: "Tablet", DESKTOP: "Desktop", UNKNOWN: "Unknown device" } as const;
export type DevicesModel = {
  kind: "breakdown";
  /** Sessions with a device class. UNKNOWN is shown as its own row only when it has sessions. Not captured is never one of these. */
  rows: { key: string; label: string; sessions: number; linked: number }[];
  /** Sessions from before capture began. Its own row, never merged into Unknown and never a device. */
  notCaptured: { sessions: number; linked: number } | null;
  /** Nothing in the period has a class yet (right after capture was turned on). */
  onlyNotCaptured: boolean;
  empty: boolean;
};
/** The real breakdown as the card draws it. Every number is the server's: no rate is worked out here. */
export function deviceModel(b: DeviceBreakdown): DevicesModel {
  const rows = b.devices.filter((d) => d.deviceClass !== "UNKNOWN" || d.sessions > 0).map((d) => ({ key: d.deviceClass, label: DEVICE_LABEL[d.deviceClass] ?? d.deviceClass, sessions: d.sessions, linked: d.linkedPurchaseSessions }));
  const captured = b.devices.reduce((s, d) => s + d.sessions, 0);
  const nc = b.notCaptured.sessions > 0 ? { sessions: b.notCaptured.sessions, linked: b.notCaptured.linkedPurchaseSessions } : null;
  return { kind: "breakdown", rows, notCaptured: nc, onlyNotCaptured: captured === 0 && b.notCaptured.sessions > 0, empty: captured === 0 && b.notCaptured.sessions === 0 };
}
export const isDevicesModel = (d: unknown): d is DevicesModel => typeof d === "object" && d !== null && !Array.isArray(d) && (d as { kind?: string }).kind === "breakdown";

