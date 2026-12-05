/* Validation and wording for the Settings forms (demo saves stay in the browser tab). */

export type Category = "COGS" | "Shipping" | "Payment fees" | "Marketing" | "Operations" | "Other";
export type Basis = "per unit" | "per order" | "% of revenue" | "monthly" | "one-off";
export type Scope = "all products" | "collection" | "product" | "variant";
export const CATEGORIES: Category[] = ["COGS", "Shipping", "Payment fees", "Marketing", "Operations", "Other"];
export const BASES: Basis[] = ["per unit", "per order", "% of revenue", "monthly", "one-off"];
export const SCOPES: Scope[] = ["all products", "collection", "product", "variant"];
export const ROLES = ["Owner", "Admin", "Analyst", "Viewer"] as const;
export type Role = (typeof ROLES)[number];

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const money = (text: string) => text.trim() !== "" && Number.isFinite(Number(text)) && Number(text) >= 0;

/** The sentence shown under every form that has an effective date. */
export function effectiveDateNote(date: string, today: string): string {
  if (!isDate(date)) return "Choose the date this applies from. Past reports keep their old values.";
  return date > today ? `Applies from ${date}. Today's numbers and past reports keep their old values until then.` : `Applies from ${date}. Past reports before that date keep their old values.`;
}

function dateErrors(date: string, today: string): string[] {
  if (!isDate(date)) return ["Choose a valid effective date."];
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + 366 * 86_400_000).toISOString().slice(0, 10);
  return date > limit ? ["The effective date cannot be more than a year ahead."] : [];
}

export function validateCostItem(i: { name: string; category: string; basis: string; amount: string; scope: string; scopeValue: string; effective: string }, today: string): string[] {
  const errors: string[] = [];
  if (!i.name.trim()) errors.push("Give the cost a name.");
  if (!CATEGORIES.includes(i.category as Category)) errors.push("Choose a category.");
  if (!BASES.includes(i.basis as Basis)) errors.push("Choose how it is charged.");
  if (!money(i.amount)) errors.push("Enter an amount of 0 or more.");
  else if (i.basis === "% of revenue" && Number(i.amount) > 100) errors.push("A percentage cannot be more than 100.");
  if (!SCOPES.includes(i.scope as Scope)) errors.push("Choose what it applies to.");
  else if (i.scope !== "all products" && !i.scopeValue.trim()) errors.push(`Name the ${i.scope} it applies to.`);
  return [...errors, ...dateErrors(i.effective, today)];
}

export function validateOverride(i: { product: string; cost: string; effective: string }, today: string): string[] {
  const errors: string[] = [];
  if (!i.product) errors.push("Choose a product.");
  if (!money(i.cost)) errors.push("Enter a cost of 0 or more.");
  return [...errors, ...dateErrors(i.effective, today)];
}

export function validateFeeRule(i: { gateway: string; percent: string; fixed: string; effective: string }, today: string): string[] {
  const errors: string[] = [];
  if (!i.gateway.trim()) errors.push("Name the payment gateway.");
  if (!money(i.percent) || Number(i.percent) > 100) errors.push("Enter a percentage from 0 to 100.");
  if (!money(i.fixed)) errors.push("Enter a fixed fee of 0 or more.");
  return [...errors, ...dateErrors(i.effective, today)];
}

export type ShippingSource = "courier" | "shopify-charge" | "merchant-rule";
export function validateShipping(i: { source: ShippingSource; courierConnected: boolean; flat: string; perRegion: Record<string, string>; mode: "flat" | "region"; effective: string }, today: string): string[] {
  const errors: string[] = [];
  if (i.source === "courier" && !i.courierConnected) errors.push("Connect Bosta before choosing courier fees.");
  if (i.source === "merchant-rule") {
    if (i.mode === "flat" && !money(i.flat)) errors.push("Enter a flat shipping cost of 0 or more.");
    if (i.mode === "region") for (const [region, v] of Object.entries(i.perRegion)) if (!money(v)) errors.push(`Enter a cost of 0 or more for ${region}.`);
  }
  return [...errors, ...dateErrors(i.effective, today)];
}

export function validateInvite(i: { email: string; role: string }, existing: string[]): string[] {
  const errors: string[] = [];
  const email = i.email.trim().toLowerCase();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) errors.push("Enter a valid email address.");
  else if (existing.map((e) => e.toLowerCase()).includes(email)) errors.push("That person is already on the team.");
  if (!(ROLES as readonly string[]).includes(i.role) || i.role === "Owner") errors.push("Choose Admin, Analyst or Viewer.");
  return errors;
}

export function validateBrain(i: { targetMargin: string; targetCostPerOrder: string; targetRoas: string }): string[] {
  const errors: string[] = [];
  const m = Number(i.targetMargin);
  if (i.targetMargin.trim() === "" || !Number.isFinite(m) || m < 0 || m > 100) errors.push("Target margin must be from 0 to 100%.");
  if (!money(i.targetCostPerOrder)) errors.push("Target cost per order must be 0 or more.");
  if (!money(i.targetRoas)) errors.push("Target ROAS must be 0 or more.");
  return errors;
}
