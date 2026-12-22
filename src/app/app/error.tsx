"use client";

import { captureException } from "@sentry/nextjs";
import { useEffect } from "react";
import Link from "next/link";
import { Button, DsPageHeader, EmptyState } from "@/shared/design-system";

/** A page that could not be drawn. The error itself goes to monitoring; a merchant gets a way back and a reference to quote. */
export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { captureException(error); }, [error]);

  return (
    <div className="mx-page" role="alert">
      <DsPageHeader title="This page could not be shown" description="Nothing was changed in your store or your ad accounts." actions={<Link className="mx-card-link" href="/app/overview">Back to Home</Link>} />
      <EmptyState
        title="Something went wrong on this page"
        description={`Try again. If it keeps happening, contact support${error.digest ? ` and quote reference ${error.digest}` : ""}.`}
        action={<Button variant="primary" onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
