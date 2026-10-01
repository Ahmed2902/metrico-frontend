"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";

export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const { ready, user, error } = useSession();
  const { theme } = useWorkspaceTheme();
  if (!ready || !user) {
    const leaving = ready && !user;
    return (
      <main className="workspace-session-gate">
        <section className="workspace-session-story" aria-label="Stride Operations">
          <div className="workspace-session-brand">
            <Brand tone={theme === "dark" ? "light" : "dark"} />
          </div>
          <div className="workspace-session-story-copy">
            <span>STRIDE OPERATIONS</span>
            <h1>Commerce truth and paid demand, in one operating picture.</h1>
            <p>Shopify stays the commerce source of truth. Advertising attribution stays source-labelled by provider. Stride restores the secure merchant session before any workspace data is requested.</p>
          </div>
          <div className="workspace-session-signal" aria-hidden="true">
            <div><small>SHOPIFY</small><strong>Commerce</strong></div>
            <i />
            <div><small>PAID MEDIA</small><strong>Provider data</strong></div>
            <i />
            <div><small>STRIDE</small><strong>Operations</strong></div>
          </div>
        </section>

        <section className="workspace-session-status">
          <div className="workspace-session-status-card" role="status">
            <span>{leaving ? "SHOPIFY ACCESS" : "SECURE WORKSPACE"}</span>
            <h2>{leaving ? "Open Stride in Shopify." : "Restoring your workspace."}</h2>
            <p>{leaving ? (error ?? "Open the installed Stride app from Shopify Admin to access your store.") : "Checking your secure session and preparing Operations. Provider credentials remain server-side."}</p>
            {leaving ? <><Link className="primary-button" href="/install">Open in Shopify</Link><button className="secondary-button" onClick={() => window.location.reload()}>Retry session</button></> : null}
            <div className="workspace-session-loader" aria-hidden="true"><i /><i /><i /></div>
            <div className="workspace-session-steps" aria-hidden="true">
              <div className="active"><i />Session</div>
              <div><i />Workspace</div>
              <div><i />Data health</div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return children;
}
