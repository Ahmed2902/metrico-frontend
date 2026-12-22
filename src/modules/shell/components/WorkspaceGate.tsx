"use client";

import Link from "next/link";
import { developmentAutoSessionEnabled } from "@/modules/session/dev-session";
import { useSession } from "@/modules/session/SessionProvider";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";

export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const { ready, user, error } = useSession();
  const { theme } = useWorkspaceTheme();
  const localDevelopment = developmentAutoSessionEnabled();

  if (!ready || !user) {
    const failed = ready && !user;
    const localFailure = failed && localDevelopment;
    const networkFailure = failed && !localFailure && /failed to fetch|networkerror|load failed|fetch failed|temporarily unavailable|could not be reached/i.test(error ?? "");

    return (
      <main className="workspace-session-gate" data-theme={theme}>
        <section className="workspace-session-story" aria-label="Metrico Operations">
          <div className="workspace-session-brand">
            <Brand tone={theme === "dark" ? "light" : "dark"} />
          </div>

          <div className="workspace-session-story-copy">
            <span className="workspace-session-eyebrow">
              OPERATING INTELLIGENCE
            </span>
            <h1>Know what changed before you decide what to do.</h1>
            <p>
              Shopify commerce truth, paid-media pressure, product economics,
              and first-party behavior — brought into one focused operating
              view.
            </p>
          </div>

          <div className="workspace-session-signal" aria-label="Metrico data model">
            <div>
              <small>SHOPIFY</small>
              <strong>Commerce truth</strong>
              <span>Revenue, orders, products</span>
            </div>
            <div>
              <small>PAID MEDIA</small>
              <strong>Provider evidence</strong>
              <span>Spend, campaigns, creatives</span>
            </div>
            <div>
              <small>METRICO</small>
              <strong>Decisions</strong>
              <span>What deserves attention</span>
            </div>
          </div>
        </section>

        <section className="workspace-session-status">
          <div className="workspace-session-status-card" role="status">
            <div className="workspace-session-status-line">
              <i aria-hidden="true" />
              <span>
                {localFailure
                  ? "LOCAL DEVELOPMENT"
                  : failed
                    ? "SHOPIFY ACCESS"
                    : "SECURE WORKSPACE"}
              </span>
            </div>

            <h2>
              {localFailure
                ? "Local workspace needs attention."
                : networkFailure
                  ? "Metrico could not reach its API."
                  : failed
                    ? "Open Metrico from Shopify."
                    : "Preparing your workspace."}
            </h2>

            {localFailure ? (
              <>
                <p>
                  No sign-in is required in development. Metrico is trying to
                  open a real local store through the development session
                  bridge.
                </p>
                <div className="workspace-session-error" role="alert">
                  <small>SETUP ERROR</small>
                  <strong>
                    {error ?? "The development session could not be created."}
                  </strong>
                </div>
                <button
                  className="workspace-session-primary"
                  onClick={() => window.location.reload()}
                >
                  Retry local workspace
                </button>
                <p className="workspace-session-footnote">
                  The development bridge is local-only and never replaces
                  Shopify authentication in production.
                </p>
              </>
            ) : failed ? (
              <>
                <p>
                  {error ??
                    "Open the installed Metrico app from Shopify Admin to access this store."}
                </p>
                <div className="workspace-session-actions">
                  <Link className="workspace-session-primary" href="/install">
                    Open in Shopify
                  </Link>
                  <button
                    className="workspace-session-secondary"
                    onClick={() => window.location.reload()}
                  >
                    Retry session
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Restoring the merchant session and checking the store context
                  before any workspace data is requested.
                </p>
                <div className="workspace-session-loader" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="workspace-session-steps" aria-hidden="true">
                  <div className="active">
                    <i />
                    Session
                  </div>
                  <div>
                    <i />
                    Workspace
                  </div>
                  <div>
                    <i />
                    Data health
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    );
  }

  return children;
}
