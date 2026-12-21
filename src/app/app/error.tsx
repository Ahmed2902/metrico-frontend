"use client";

import { captureException } from "@sentry/nextjs";
import { useEffect } from "react";
import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => { captureException(error); }, [error]);

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Workspace recovery"
        title="This view hit an unexpected error."
        description="Your session remains intact. Retry the current route first; if the error persists, return to Overview and inspect provider/data health before continuing."
        actions={<Link className="secondary-button" href="/app/overview">Back to overview</Link>}
      />
      <StatePanel
        tone="error"
        eyebrow="UNEXPECTED UI ERROR"
        title="Metrico could not render this workspace view."
        description={[error.message ? `What failed: ${error.message}` : null, error.digest ? `Error reference: ${error.digest}` : null, "No provider changes were made by this rendering failure."].filter(Boolean).join(" · ")}
        action={<button className="primary-button" type="button" onClick={reset}>Retry this view</button>}
      />
    </div>
  );
}
