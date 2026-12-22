'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiRequestError } from '@/shared/lib/api-core';
import { getMcpAuthorizationResult, validatedMcpReturnUrl } from './mcp-oauth.api';

export function McpAuthorizationHandoff({ requestId }: { requestId: string }) {
  const capability = useRef<string | null>(null);
  const deadline = useRef<number | null>(null);
  const [message, setMessage] = useState('Keep this window open. After your decision in Shopify, this window will return to your AI client automatically.');
  const [error, setError] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const returnToken = capability.current ?? fragment.get('return_token');
    if (!returnToken) return; // Requests started before the backend upgrade use their direct return link.
    if (!/^[A-Za-z0-9_-]{43}$/.test(returnToken)) {
      setError(true);
      setMessage('This connection link is invalid. Start a new connection in your AI client.');
      return;
    }
    capability.current = returnToken;
    deadline.current ??= Date.now() + 10 * 60_000;
    // Keep the capability only in this window's memory; do not retain it in history.
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    async function poll() {
      if (stopped) return;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 10_000);
      try {
        const result = await getMcpAuthorizationResult(requestId, returnToken!, controller.signal);
        if (stopped) return;
        if (result.status === 'COMPLETE') {
          let callback: string;
          try {
            callback = validatedMcpReturnUrl(result.redirectUrl, result.redirectUri);
          } catch {
            setError(true);
            setMessage('The client callback could not be verified. Start a new connection in your AI client.');
            return;
          }
          setMessage('Returning to your AI client…');
          // Preserve the browser window opened by the OAuth client. Opening a new
          // tab loses client-side callback state and can produce "Missing OAuth callback data".
          window.location.replace(callback);
          return;
        }
        // Make one final poll before expiring locally: approval or denial may
        // have completed immediately before the pending-request deadline.
        if (Date.now() >= deadline.current!) {
          setError(true);
          setMessage('This connection has expired. Start a new connection in your AI client.');
          return;
        }
        setError(false);
        setMessage('Waiting for your decision in Shopify. Keep this window open.');
      } catch (err) {
        if (stopped) return;
        if (Date.now() >= deadline.current!) {
          setError(true);
          setMessage('This connection has expired. Start a new connection in your AI client.');
          return;
        }
        if (err instanceof ApiRequestError && [400, 401, 403, 404].includes(err.status)) {
          setError(true);
          setMessage('This connection is no longer available. Start a new connection in your AI client.');
          return;
        }
        setMessage('Waiting to reconnect to Metrico. Keep this window open; we will retry automatically.');
      } finally {
        window.clearTimeout(timeout);
      }
      if (!stopped) timer = setTimeout(() => void poll(), 4000);
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); controller?.abort(); };
  }, [requestId]);

  return <>
    <p className="mt-6 text-base leading-7 text-[#595d64]">Open Shopify Admin → Apps → Metrico → Connections → AI connections. Paste this request ID, review the client and store, then approve or deny access.</p>
    <label className="mt-7 block text-sm font-semibold text-[#42454a]">Authorization request ID<input className="mt-2 w-full rounded-lg border border-[#d9d9d4] bg-[#fafaf8] p-3 font-mono text-sm text-[#202124]" readOnly value={requestId} /></label>
    <p className="mt-4 text-sm leading-6 text-[#767a81]" role={error ? 'alert' : 'status'}>{message}</p>
    <a className="mt-7 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold !text-white" href="https://admin.shopify.com" target="_blank" rel="noreferrer">Open Shopify Admin</a>
  </>;
}
