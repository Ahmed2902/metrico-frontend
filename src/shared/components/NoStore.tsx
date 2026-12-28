import Link from "next/link";
import { DsPageHeader, EmptyState } from "@/shared/design-system";

/** A page before any store is connected: there is nothing to read yet, and nothing made up in its place. */
export function NoStore({ title, testId }: { title: string; testId: string }) {
  return (
    <div className="mx-page" data-testid={testId}>
      <DsPageHeader title={title} />
      <EmptyState title="No store yet" description="Connect your Shopify store to see this page." action={<Link className="mx-card-link" href="/app/integrations">Connect Shopify</Link>} />
    </div>
  );
}
