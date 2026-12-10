/* Where a merchant goes for help. The address is set per deployment (NEXT_PUBLIC_SUPPORT_EMAIL). Without one, the Contact page is the way, and it says so itself. */
const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;

export const supportEmail = email;

/** A link to ask for help: a mail to the support address with the subject and lines filled in, or the Contact page when the deployment has no address. */
export function supportHref(subject: string, lines: string[] = [], address: string | null = email): string {
  if (!address) return "/contact";
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
