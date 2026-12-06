import type { Metadata } from "next";
import { UnsubscribeReports } from "@/modules/reports/components/UnsubscribeReports";

// The token in this address identifies one recipient: the page must not be indexed and must not leak the address when a link is followed.
export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <UnsubscribeReports token={token} />;
}
