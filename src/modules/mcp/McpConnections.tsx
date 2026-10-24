"use client";
import { useRef, useState } from "react";
import {
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
export function McpConnections({ endpoint }: { endpoint: string }) {
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(endpoint);
      setMessage("Address copied.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setMessage("Copy the selected address.");
    }
  }
  return (
    <>
      <ReportGrid>
        <ReportPanel title="Connect your assistant">
          <div className="report-body">
            <ol className="assistant-steps">
              <li>
                <strong>Copy your Metrico address</strong>
                <div className="report-toolbar">
                  <input
                    aria-label="Connection address"
                    ref={input}
                    value={endpoint}
                    readOnly
                  />
                  <button
                    className="secondary-button"
                    onClick={() => void copy()}
                  >
                    Copy address
                  </button>
                </div>
              </li>
              <li>
                <strong>Add Metrico in your assistant</strong>
                <p>Paste the address when adding a custom connector.</p>
                <div className="workspace-controls">
                  <a
                    className="primary-button"
                    href="https://chatgpt.com/plugins"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Connect ChatGPT ↗
                  </a>
                  <a
                    className="secondary-button"
                    href="https://claude.ai/settings/connectors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Connect Claude ↗
                  </a>
                </div>
              </li>
              <li>
                <strong>Authorize your store</strong>
                <p>
                  Follow the sign-in prompt, review your store and approve
                  read-only access.
                </p>
              </li>
            </ol>
            {message ? <p role="status">{message}</p> : null}
          </div>
        </ReportPanel>
        <ReportPanel title="Questions you can ask">
          <ul className="assistant-questions">
            <li>Which products sold best?</li>
            <li>How did TikTok perform?</li>
            <li>What changed this month?</li>
            <li>Which products are bought together?</li>
          </ul>
          <p className="report-note">
            Your assistant can read reports. It cannot change campaigns,
            inventory, billing or settings.
          </p>
        </ReportPanel>
      </ReportGrid>
      <ReportPanel title="Manage access">
        <div className="report-body">
          <p>
            Stays connected until you revoke access. Remove Metrico in your
            assistant’s connector settings to disconnect.
          </p>
        </div>
      </ReportPanel>
    </>
  );
}
