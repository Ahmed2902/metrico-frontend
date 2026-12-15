/** A provider's name as a screen shows it. The server may still send a "(Beta)" suffix on a label; no screen shows it. */
export const providerLabel = (label: string) => label.replace(/\s*\(beta\)/gi, "").trim();

/** Removes a "(Beta)" suffix from the name fields of an API response, wherever they appear, so every screen shows the plain provider name. Changes the parsed JSON in place. */
export function stripBetaLabels<T>(value: T): T {
  if (Array.isArray(value)) { for (const item of value) stripBetaLabels(item); return value; }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const item = record[key];
      if (typeof item === "string") { if ((key === "displayLabel" || key === "label" || key === "name") && /\(beta\)/i.test(item)) record[key] = providerLabel(item); }
      else stripBetaLabels(item);
    }
  }
  return value;
}
