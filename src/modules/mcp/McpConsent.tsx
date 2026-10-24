"use client";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import {
  decideMcpAuthorization,
  getMcpAuthorizationRequest,
  requestIdPattern,
  validatedMcpReturnUrl,
} from "./mcp-oauth.api";

function ConsentRequest({ requestId }: { requestId: string }) {
  const { store } = useSession();
  const request = useApiResource(
    store ? `mcp-consent:${store.id}:${requestId}` : null,
    () => getMcpAuthorizationRequest(requestId),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    approved: boolean;
    returnViaAuthorizationWindow: boolean;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const data = request.data;
  const expired = Boolean(
    data &&
    (!Number.isFinite(Date.parse(data.expiresAt)) ||
      Date.parse(data.expiresAt) <= now),
  );
  const currentStore = data?.stores.find((item) => item.id === store?.id);
  const supported =
    data?.scopes.every((scope) =>
      ["mcp:read", "offline_access"].includes(scope),
    ) && data.scopes.includes("mcp:read");
  async function decide(approve: boolean) {
    if (
      !store ||
      !data ||
      expired ||
      busy ||
      result ||
      (approve && (!currentStore || !supported))
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const response = await decideMcpAuthorization(
        requestId,
        store.id,
        approve,
      );
      setResult({
        url: validatedMcpReturnUrl(response.redirectUrl, data.redirectUri),
        approved: approve,
        returnViaAuthorizationWindow: Boolean(
          data.returnViaAuthorizationWindow,
        ),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authorization could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (result)
    return (
      <StatePanel
        tone={result.approved ? "success" : "warning"}
        title={
          result.approved ? "MCP access approved." : "MCP access declined."
        }
        description={
          result.returnViaAuthorizationWindow
            ? "Go back to the authorization window your AI client opened. It will finish the connection automatically. If you closed that window, start a new connection in your AI client."
            : "Return to your AI client to finish the connection. This request can only be used once."
        }
        action={
          result.returnViaAuthorizationWindow ? undefined : (
            <a
              className="primary-button"
              href={result.url}
              target="_blank"
              rel="noreferrer"
            >
              Return to AI client
            </a>
          )
        }
      />
    );
  if (request.loading && !data)
    return <StatePanel title="Loading authorization request…" />;
  if (request.error || !data)
    return (
      <StatePanel
        tone="error"
        title="Authorization request unavailable."
        description={
          request.error ?? "Start a new connection in your AI client."
        }
        action={
          <button
            className="secondary-button"
            onClick={() => void request.reload()}
          >
            Retry request
          </button>
        }
      />
    );
  return (
    <section className="developer-card" aria-label="MCP authorization request">
      <h2>Allow {data.client.name} to read your store?</h2>
      <p>
        Store:{" "}
        <strong>
          {currentStore?.name ?? "This request cannot access the current store"}
        </strong>{" "}
        {currentStore?.myshopifyDomain}
      </p>
      <details>
        <summary>Connection details</summary>
        <p>
          Assistant ID: <code>{data.client.id}</code>
        </p>
        <p>
          Return address: <code>{data.redirectUri}</code>
        </p>
      </details>
      <ul className="developer-list">
        <li>
          Read Shopify sales, products, inventory, refunds and commerce
          findings, plus authorized advertising reports, storefront evidence and
          recommendations.
        </li>
        <li>
          Stay connected until access is revoked, with automatic renewal.
          Removing store membership stops access.
        </li>
        <li>No advertising or commerce changes.</li>
      </ul>
      <p>This approval request is temporary. Your approved connection has no scheduled expiry.</p>
      {expired ? (
        <StatePanel
          tone="warning"
          title="This request has expired."
          description="Start authorization again in your AI client."
        />
      ) : null}
      {!currentStore || !supported ? (
        <StatePanel
          tone="error"
          title="This request cannot be approved for your Shopify session."
        />
      ) : null}
      {error ? (
        <StatePanel
          tone="error"
          title="Authorization failed."
          description={error}
        />
      ) : null}
      <div className="integration-actions">
        <button
          className="primary-button"
          disabled={busy || expired || !currentStore || !supported}
          onClick={() => void decide(true)}
        >
          {busy ? "Completing…" : "Approve read-only access"}
        </button>
        <button
          className="secondary-button"
          disabled={busy || expired}
          onClick={() => void decide(false)}
        >
          Deny access
        </button>
      </div>
    </section>
  );
}
export function McpConsent({
  initialRequestId = "",
}: {
  initialRequestId?: string;
}) {
  const [input, setInput] = useState(initialRequestId);
  const [requestId, setRequestId] = useState(
    requestIdPattern.test(initialRequestId) ? initialRequestId : "",
  );
  const [invalid, setInvalid] = useState(
    Boolean(initialRequestId && !requestIdPattern.test(initialRequestId)),
  );
  return (
    <section
      className="developer-card developer-card-wide"
      aria-label="Connect an AI client"
    >
      <h2>Approve your assistant’s access</h2>
      <p>
        When ChatGPT or Claude sends you to Metrico, copy the request ID shown
        there and paste it below. Check the assistant and store, then approve or
        decline.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const id = input.trim();
          setInvalid(!requestIdPattern.test(id));
          if (requestIdPattern.test(id)) setRequestId(id);
        }}
      >
        <label className="integration-field">
          Authorization request ID
          <input
            required
            value={input}
            onChange={(event) => setInput(event.target.value)}
            autoComplete="off"
          />
        </label>
        <button className="secondary-button" type="submit">
          Review request
        </button>
      </form>
      {invalid ? (
        <p role="alert">Enter the complete authorization request ID.</p>
      ) : null}
      {requestId ? (
        <ConsentRequest key={requestId} requestId={requestId} />
      ) : null}
    </section>
  );
}
