"use client";

import { useRef, useState } from "react";

const assistants = [
  {
    name: "ChatGPT", href: "https://chatgpt.com/plugins",
    steps: ["Open the link below and add a custom MCP connection named Metrico.", "Paste your Metrico connection address. If prompted, turn on Developer mode in Settings → Security and login.", "Follow the sign-in prompt, review your store in Metrico, and approve read-only access."],
    help: "https://developers.openai.com/plugins/deploy/connect-chatgpt",
  },
  {
    name: "Claude", href: "https://claude.ai/settings/connectors",
    steps: ["Choose Add custom connector and name it Metrico.", "Paste your Metrico connection address and continue with sign-in.", "Follow the sign-in prompt, review your store in Metrico, and approve read-only access."],
    help: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
  },
] as const;

export function McpConnections({ endpoint }: { endpoint: string }) {
  const [message, setMessage] = useState("");
  const address = useRef<HTMLInputElement>(null);
  let publicHttps = false;
  try {
    const url = new URL(endpoint);
    publicHttps = url.protocol === "https:" && !/(^|\.)(localhost|example\.(com|net|org))$|\.(test|invalid|localhost)$/i.test(url.hostname)
      && !/^[\d.]+$/.test(url.hostname) && !url.hostname.includes(":");
  } catch { /* Deployment configuration can be unavailable in a local preview. */ }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(endpoint);
      setMessage("Connection address copied. Paste it when your assistant asks for a server URL.");
    } catch {
      address.current?.focus();
      address.current?.select();
      setMessage("Select and copy the address above, then paste it into your assistant.");
    }
  }

  return (
    <section className="mcp-connections" aria-label="Connect ChatGPT or Claude">
      <div className="developer-card mcp-address">
        <h2>Your Metrico connection address</h2>
        <p>Copy this once. Your assistant uses it to request access to your store.</p>
        <div className="mcp-address-controls">
          <label>Connection address<input ref={address} value={endpoint} readOnly onFocus={event => event.currentTarget.select()} /></label>
          <button className="secondary-button" type="button" onClick={() => void copyAddress()}>Copy connection address</button>
        </div>
        <p role="status" aria-live="polite">{message}</p>
        {!publicHttps ? <p className="mcp-setup-note">This is a local or preview address. A live assistant connection needs Metrico’s public HTTPS address.</p> : null}
      </div>
      <div className="developer-grid">
        {assistants.map(assistant => (
          <article className="developer-card mcp-assistant" key={assistant.name}>
            <h2>Connect {assistant.name}</h2>
            <p>Set up once, then ask questions using your store’s connected data.</p>
            <ol>{assistant.steps.map(step => <li key={step}>{step}</li>)}</ol>
            <a className="primary-button" href={assistant.href} target="_blank" rel="noopener noreferrer">Connect {assistant.name} <span aria-hidden="true">↗</span></a>
            <a className="mcp-help-link" href={assistant.help} target="_blank" rel="noopener noreferrer">{assistant.name} setup help</a>
          </article>
        ))}
      </div>
      <p className="mcp-setup-note">The buttons open your assistant’s connection settings in a new tab. Finish setup there; opening the page does not grant access. Available setup options depend on your assistant account and team permissions.</p>
      <p className="mcp-setup-note">If your assistant asks you to sign in again, reconnect Metrico in that assistant and approve a new request here. New connections support automatic renewal; a connection created without renewal support needs this one-time reconnection. Temporary service errors can be retried.</p>
    </section>
  );
}
