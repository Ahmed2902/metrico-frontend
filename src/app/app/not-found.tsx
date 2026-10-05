import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function WorkspaceNotFound() {
  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="404 · Workspace recovery"
        title="This workspace view isn’t available."
        description="Return to your overview to continue reviewing your store."
        actions={<Link className="primary-button" href="/app/overview">Return to overview</Link>}
      />
    </div>
  );
}
