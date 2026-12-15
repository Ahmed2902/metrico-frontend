"use client";

import { MCP_PROMPT, MCP_REPLY, MCP_TOOL, MCP_TOOLS, MCP_ANSWER, SAMPLE_LABEL } from "../landing-sample-data";
import { IconTile } from "./LandingIcons";
import { useLoopingStep } from "./useLoopingStep";

/* The assistant, drawn as a chat: a user bubble, the assistant's reply with a collapsed read-only tool-call card, then streaming text with a typing cursor
   and a disabled input bar. Sample numbers. The animated copy is hidden from assistive technology and a full transcript is provided instead.
   With reduced motion, or off screen, it shows the finished conversation. The sparkle is a generic mark, not any company's logo. */

const CPS = 3; // characters typed per step
const steps = (text: string) => Math.ceil(text.length / CPS);
const ROW_STEPS = 3;
const SHOW_USER = 4;
const THINK_END = SHOW_USER + 12;
const TOOL_END = THINK_END + 14;
const INTRO_END = TOOL_END + steps(MCP_REPLY.intro);
const ROWS_END = INTRO_END + MCP_REPLY.rows.length * ROW_STEPS;
const TOTAL = ROWS_END + steps(MCP_REPLY.outro);

function Sparkle({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M12 2.5l1.9 5.6a3 3 0 0 0 1.9 1.9l5.7 2-5.7 2a3 3 0 0 0-1.9 1.9L12 21.5l-1.9-5.6a3 3 0 0 0-1.9-1.9l-5.7-2 5.7-2a3 3 0 0 0 1.9-1.9z" />
    </svg>
  );
}

function Chat() {
  const { ref, step } = useLoopingStep<HTMLElement>(TOTAL, 45, 5200);
  const thinking = step >= SHOW_USER && step < THINK_END;
  const toolShown = step >= THINK_END;
  const toolDone = step >= TOOL_END;
  const typed = (text: string, from: number) => text.slice(0, Math.max(0, Math.min(text.length, (step - from) * CPS)));
  const intro = typed(MCP_REPLY.intro, TOOL_END);
  const rowsShown = Math.max(0, Math.min(MCP_REPLY.rows.length, Math.floor((step - INTRO_END) / ROW_STEPS) + (step >= INTRO_END ? 1 : 0)));
  const outro = typed(MCP_REPLY.outro, ROWS_END);
  const finished = step >= TOTAL;
  const caretAfterIntro = step >= TOOL_END && step < INTRO_END;
  const caretAfterRows = step >= INTRO_END && step < ROWS_END;
  const caretAfterOutro = step >= ROWS_END && !finished;
  return (
    <figure ref={ref} className="lp-window lp-chat" aria-label="Your assistant, shown with sample data">
      <div className="lp-window-bar lp-window-chrome">
        <span className="lp-chat-title"><span className="lp-avatar"><Sparkle /></span>Assistant</span>
        <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
      </div>
      <div className="lp-chat-body" aria-hidden="true">
        {step >= SHOW_USER ? <div className="lp-bubble lp-bubble-user">{MCP_PROMPT}</div> : null}
        {step >= SHOW_USER ? (
          <div className="lp-chat-reply">
            <span className="lp-avatar lp-avatar-sm"><Sparkle size={12} /></span>
            <div className="lp-chat-content">
              {thinking ? <span className="lp-dots-typing"><i /><i /><i /></span> : null}
              {toolShown ? (
                <div className="lp-toolcard" data-state={toolDone ? "done" : "running"}>
                  {toolDone ? <span className="lp-check">✓</span> : <span className="lp-spinner" />}
                  <span>{toolDone ? "Used" : "Using"} <code>{MCP_TOOL}</code></span>
                  <em>read-only</em>
                  <span className="lp-chevron">›</span>
                </div>
              ) : null}
              {step >= TOOL_END ? (
                <div className="lp-answer-text">
                  <p>{intro}{caretAfterIntro ? <span className="lp-caret" /> : null}</p>
                  {rowsShown > 0 ? (
                    <dl className="lp-answer-rows">
                      {MCP_REPLY.rows.slice(0, rowsShown).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    </dl>
                  ) : null}
                  {caretAfterRows ? <span className="lp-caret" /> : null}
                  {step >= ROWS_END ? <p className="lp-answer-outro">{outro}{caretAfterOutro ? <span className="lp-caret" /> : null}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      <div className="lp-chat-input" aria-hidden="true">
        <span>Ask anything about your store</span>
        <span className="lp-send"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg></span>
      </div>
      <p className="lp-sr">Transcript, sample data. You ask: {MCP_PROMPT} The assistant uses the {MCP_TOOL} tool, which is read-only, and answers: {MCP_ANSWER.join(". ")}</p>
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

export function McpSection() {
  return (
    <section id="mcp" className="lp-mcp" aria-labelledby="mcp-title">
      <div className="lp-container">
        <header className="lp-section-head lp-head-center" data-reveal>
          <IconTile name="terminal" />
          <h2 id="mcp-title">Ask your store anything, through MCP</h2>
          <p className="lp-intro">Connect Claude, ChatGPT or any MCP client to Metrico. Read-only: it can look, never change.</p>
          <p className="lp-mcp-note">Works with any MCP client.</p>
        </header>
        <div className="lp-mcp-grid" data-reveal>
          <Chat />
          <ToolsPanel />
        </div>
      </div>
    </section>
  );
}
