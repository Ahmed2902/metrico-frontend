"use client";

import { useState } from "react";
import { aiClientSetups } from "@/modules/mcp/mcp-config";
import { MCP_ANSWER, MCP_PROMPT, MCP_TOOL, MCP_TOOLS, SAMPLE_LABEL } from "../landing-sample-data";
import { CopyPill } from "./CopyPill";
import { IconTile } from "./LandingIcons";
import { useLoopingStep } from "./useLoopingStep";

const TYPE = MCP_PROMPT.length;
const SPIN = 16;
const LINE = 6;
const TOTAL = TYPE + SPIN + MCP_ANSWER.length * LINE;

/* A terminal that types a question, shows the read-only tool being used, then answers. Sample numbers. The animated copy is hidden from assistive technology and
   a full transcript is provided instead. With reduced motion, or off screen, it shows the finished conversation. */
function Terminal() {
  const { ref, step } = useLoopingStep<HTMLElement>(TOTAL, 42, 5200);
  const typed = MCP_PROMPT.slice(0, Math.min(step, TYPE));
  const reading = step >= TYPE && step < TYPE + SPIN;
  const answered = step >= TYPE + SPIN;
  return (
    <figure ref={ref} className="lp-window lp-terminal" aria-label="Your assistant, shown with sample data">
      <div className="lp-window-bar lp-window-chrome">
        <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
        <span>Your assistant</span>
        <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
      </div>
      <div className="lp-terminal-body" aria-hidden="true">
        <p><span className="lp-prompt">$</span> {typed}{step < TYPE ? <span className="lp-caret" /> : null}</p>
        {step >= TYPE ? (
          <p className="lp-tool" data-state={reading ? "reading" : "done"}>
            {reading ? <span className="lp-spinner" /> : <span className="lp-check">✓</span>}
            <span>{MCP_TOOL}</span><em>{reading ? "reading…" : "read-only"}</em>
          </p>
        ) : null}
        {answered ? MCP_ANSWER.map((line, i) => (step >= TYPE + SPIN + i * LINE ? <p key={line} className="lp-answer">{line}</p> : null)) : null}
      </div>
      <p className="lp-sr">Transcript, sample data. You ask: {MCP_PROMPT} The assistant reads the {MCP_TOOL} tool, which is read-only, and answers: {MCP_ANSWER.join(" ")}</p>
    </figure>
  );
}

function ToolsPanel() {
  return (
    <figure className="lp-window" aria-label="Read-only tools, shown with sample data">
      <div className="lp-window-bar lp-window-chrome">
        <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
        <span>Read-only tools</span>
        <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
      </div>
      <ul className="lp-tools">
        {MCP_TOOLS.map((tool) => (
          <li key={tool.name}>
            <span className="lp-chip" data-tone={tool.tone}>{tool.chip}</span>
            <div><code>{tool.name}</code><small>{tool.reads}</small></div>
            <span className="lp-readonly">read-only</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* The real connection steps for each AI client, from the same setup the app shows. Read-only access; you sign in and approve it yourself. */
function McpSetup({ endpoint }: { endpoint: string }) {
  const setups = aiClientSetups(endpoint);
  const [active, setActive] = useState(setups[0].id);
  const current = setups.find((setup) => setup.id === active) ?? setups[0];
  return (
    <div className="lp-setup" data-reveal>
      <h3>Connect your agent</h3>
      <div className="lp-tabs" role="tablist" aria-label="AI client">
        {setups.map((setup) => (
          <button key={setup.id} type="button" role="tab" id={`mcp-tab-${setup.id}`} aria-selected={setup.id === active} aria-controls="mcp-setup-panel" tabIndex={setup.id === active ? 0 : -1} onClick={() => setActive(setup.id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const index = setups.findIndex((item) => item.id === active);
              const next = setups[(index + (event.key === "ArrowRight" ? 1 : setups.length - 1)) % setups.length];
              setActive(next.id);
              document.getElementById(`mcp-tab-${next.id}`)?.focus();
            }}>{setup.name}</button>
        ))}
      </div>
      <div id="mcp-setup-panel" role="tabpanel" aria-labelledby={`mcp-tab-${current.id}`} className="lp-setup-panel">
        <ol>{current.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        {current.config ? <div><p className="lp-setup-label">{current.configLabel}</p><pre className="lp-setup-code"><code>{current.config}</code></pre></div> : null}
      </div>
    </div>
  );
}

export function McpSection({ endpoint }: { endpoint: string | null }) {
  return (
    <section id="mcp" className="lp-mcp" aria-labelledby="mcp-title">
      <div className="lp-container">
        <header className="lp-section-head lp-head-center" data-reveal>
          <IconTile name="terminal" />
          <h2 id="mcp-title">Ask your store anything, through MCP</h2>
          <p className="lp-intro">Connect Claude, ChatGPT or any MCP client to Metrico. Read-only: it can look, never change.</p>
          <div className="lp-mcp-actions">
            {endpoint ? <CopyPill value={endpoint} label="MCP endpoint" /> : null}
          </div>
          <p className="lp-mcp-note">Works with any MCP client.</p>
        </header>
        <div className="lp-mcp-grid" data-reveal>
          <Terminal />
          <ToolsPanel />
        </div>
        {endpoint ? <McpSetup endpoint={endpoint} /> : null}
      </div>
    </section>
  );
}
