import Link from "next/link";

type Props = {
  connected: boolean;
  synced: boolean;
  paidStatus: "loading" | "ready" | "blocked" | "optional";
  insightStatus: "loading" | "ready" | "blocked";
  findings: number;
};

/** Derived from the current dashboard requests; onboarding adds no API traffic. */
export function MerchantSetup({ connected, synced, paidStatus, insightStatus, findings }: Props) {
  const states = [
    connected ? "ready" : "waiting",
    !synced ? "waiting" : paidStatus === "blocked" ? "blocked" : paidStatus === "loading" ? "loading" : "ready",
    !synced ? "waiting" : insightStatus === "blocked" ? "blocked" : insightStatus === "loading" ? "loading" : "ready",
  ];
  const readyCount = states.filter((state) => state === "ready").length;
  if (readyCount === states.length) return null;

  const steps = [
    { title: "Connect your store", status: connected ? "Connected" : "Action needed", copy: connected ? "Shopify is your commerce source of truth. Add the ad channels you use." : "Open the installed app through Shopify, then check your connections.", href: "/app/integrations", action: "Review connections" },
    { title: "Check your data", status: !synced ? "Awaiting Shopify data" : paidStatus === "loading" ? "Checking ad data" : paidStatus === "blocked" ? "Ad data needs attention" : "Shopify data available", copy: !synced ? "The first Shopify update has not completed. Check progress and any setup issue." : paidStatus === "blocked" ? "Shopify data is available. Review the ad connection or account selection to add paid-media evidence." : paidStatus === "optional" ? "You can start with Shopify. Connect an ad account when you want paid-media context." : "Review freshness and coverage before acting on a finding.", href: "/app/settings/data-quality", action: "Review data status" },
    { title: "Find your next move", status: !synced ? "Waiting for data" : insightStatus === "blocked" ? "Insights need attention" : insightStatus === "loading" ? "Checking insights" : findings ? `${findings} findings to review` : "Ready to explore", copy: !synced ? "Useful insights need synchronized data. This step opens after your first update." : insightStatus === "blocked" ? "The insights request failed. Open Decisions to retry; a failure does not mean there are no findings." : findings ? "Open a finding, inspect its evidence, and decide what to do." : "Explore your store performance. No finding is a promise of improved results.", href: "/app/intelligence", action: "Open Decisions" },
  ];
  return (
    <section className="merchant-setup" aria-label="Get started with Metrico">
      <div className="merchant-setup-heading"><div><h2>Your first useful insight</h2><p>Connections, data status, then a decision backed by evidence.</p></div><span className="merchant-setup-progress" aria-label={`${readyCount} of 3 setup checks ready`}>{readyCount} of 3 ready</span></div>
      <ol>{steps.map((step, index) => <li key={step.title} data-state={states[index]}><span className="merchant-setup-number" aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p className="merchant-setup-status" role="status">{step.status}</p><p>{step.copy}</p>{index === 2 && !synced ? <span className="merchant-setup-waiting">Available after the first update</span> : <Link href={step.href}>{step.action}</Link>}</div></li>)}</ol>
    </section>
  );
}
