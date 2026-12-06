import type { Metadata } from "next";
import { PublicReportView } from "@/modules/reports/components/PublicReportView";

// A shared report is private to whoever has the link: it must not be indexed, and following a link out of it must not reveal the address.
export const metadata: Metadata = {
  title: "Shared report",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicReportView token={token} />;
}
