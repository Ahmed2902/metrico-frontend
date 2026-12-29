import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWidth } from "./useWidth";

/** Layout is read before the first paint in the browser; the server has none. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type FlowPart = { key: string; label: string; /** Size of the band. Zero or less is not drawn. */ value: number; /** The figure in words, for example "EGP 1,200" or "At least EGP 90". */ display: string; /** For example "27%". */ share?: string; color: string; /** Something not known yet: drawn as a hatched band. */ open?: boolean };

/* Money flowing from where it comes in (left) to everything it goes out to (right). Each band is as thick as its amount. A thin band still gets room for its own label, so no two labels touch.
   The amounts are given; nothing is worked out here beyond the thickness of a band. The same lines are in a list for assistive technology. */
export function FlowChart({ inflows, outflows, ariaLabel }: { inflows: FlowPart[]; outflows: FlowPart[]; ariaLabel: string }) {
  const [wrap, W] = useWidth<HTMLDivElement>(900);
  const [active, setActive] = useState<string | null>(null);
  // On a phone the words are measured, because their width depends on the font of the device. Until then it is a guess from their length.
  const svg = useRef<SVGSVGElement>(null), [measured, setMeasured] = useState<number[]>([]);
  const text = outflows.map((p) => `${p.label}|${p.display}|${p.share ?? ""}`).join("\n");
  useBrowserLayoutEffect(() => {
    let gone = false;
    const measure = () => {
      if (gone || !svg.current) return;
      setMeasured([...svg.current.querySelectorAll<SVGTextElement>(".mx-flow-end > text")].map((t) => {
        const drawn = t.getAttribute("textLength");
        t.removeAttribute("textLength");
        const own = t.getComputedTextLength();
        if (drawn) t.setAttribute("textLength", drawn);
        return own;
      }));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => { gone = true; };
  }, [text, W]);
  const ins = inflows.filter((p) => p.value > 0), outs = outflows.filter((p) => p.value > 0);
  const total = Math.max(ins.reduce((s, p) => s + p.value, 0), outs.reduce((s, p) => s + p.value, 0));
  if (total <= 0) return null;
  const narrow = W < 620;
  const scale = (narrow ? 210 : 240) / total, bar = narrow ? 8 : 10, minStep = narrow ? 36 : 25;
  // The longest line on the right decides how much room the words get, so the end of an amount or of a name is never cut off.
  const words = Math.max(...outs.map((p) => p.label.length + p.display.length + (p.share ? p.share.length + 3 : 0) + 2));
  // Two lines for each part: its name and its figure.
  const known = narrow && measured.length === outs.length * 2 ? measured : null;
  const widest = known ? Math.max(...known) : Math.max(...outs.map((p) => Math.max(p.label.length * 7.1, (p.display.length + (p.share ? p.share.length + 3 : 0)) * 6.6)));
  const left = narrow ? 0 : 132, right = W - (narrow ? Math.min(W * 0.72, Math.max(150, widest + bar + 12)) : Math.min(W * 0.45, Math.max(292, words * 6.8 + 26)));
  // A name wider than all the room there is gets drawn a little tighter, never cut off.
  const room = W - right - bar - 8;
  const fit = (line: number) => (known && known[line]! > room ? { textLength: room, lengthAdjust: "spacingAndGlyphs" as const } : {});
  const thick = (v: number) => Math.max(3, v * scale);
  // Right side, top to bottom: a band never sits closer to the one above than its label needs.
  let y = 6, lastMiddle = -Infinity;
  const nodes = outs.map((p) => {
    const h = thick(p.value);
    const top = Math.max(y, lastMiddle + minStep - h / 2, minStep / 2 - h / 2);
    y = top + h + 6; lastMiddle = top + h / 2;
    return { ...p, top, h };
  });
  const last = nodes[nodes.length - 1]!;
  const height = Math.ceil(Math.max(last.top + last.h + 6, last.top + last.h / 2 + minStep / 2));
  const inHeight = total * scale;
  let from = Math.max(6, (height - inHeight) / 2);
  const start = from;
  const mid = (left + bar + right) / 2;
  const bands = nodes.map((n) => { const a = from; from += n.value * scale; return { ...n, a, b: from }; });
  let at = start;
  const sources = ins.map((p) => { const a = at; at += p.value * scale; return { ...p, a, h: p.value * scale }; });
  return (
    <div className="mx-flow" ref={wrap}>
      {narrow ? <ul className="mx-flow-in" aria-hidden="true">{sources.map((s) => <li key={s.key}><span className="mx-swatch" style={{ background: s.color }} />{s.label} <strong>{s.display}</strong></li>)}</ul> : null}
      <svg ref={svg} viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={ariaLabel} className="mx-flow-svg" onMouseLeave={() => setActive(null)}>
        <defs><pattern id="mx-flow-open" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--mx-surface-muted)" /><line x1="0" y1="0" x2="0" y2="6" stroke="var(--mx-border-strong)" strokeWidth="2" /></pattern></defs>
        <g className="mx-reveal">
          {bands.map((b) => (
            <path key={b.key} data-band={b.key} data-dim={active !== null && active !== b.key ? "true" : undefined} onMouseEnter={() => setActive(b.key)} className="mx-flow-band"
              d={`M${left + bar},${b.a.toFixed(1)}C${mid},${b.a.toFixed(1)} ${mid},${b.top.toFixed(1)} ${right},${b.top.toFixed(1)}V${(b.top + b.h).toFixed(1)}C${mid},${(b.top + b.h).toFixed(1)} ${mid},${b.b.toFixed(1)} ${left + bar},${b.b.toFixed(1)}Z`}
              fill={b.open ? "url(#mx-flow-open)" : b.color} fillOpacity={b.open ? 0.8 : 0.28}><title>{`${b.label}: ${b.display}${b.share ? `, ${b.share}` : ""}`}</title></path>
          ))}
        </g>
        {sources.map((s) => (
          <g key={s.key} data-source={s.key}>
            <rect x={left} y={s.a} width={bar} height={Math.max(2, s.h - (sources.length > 1 ? 1 : 0))} rx="3" fill={s.color} />
          </g>
        ))}
        {narrow ? null : sources.map((s, i) => {
          // The first source is named in the middle of its band; a thin one under it is named at its own place, clear of the first.
          const middle = Math.max(s.a + s.h / 2, i > 0 ? sources[i - 1]!.a + sources[i - 1]!.h / 2 + 42 : 16);
          return <g key={s.key}><text x={left - 12} y={Math.min(middle, height - 18) - 2} textAnchor="end" className="mx-flow-name">{s.label}</text><text x={left - 12} y={Math.min(middle, height - 18) + 15} textAnchor="end" className="mx-flow-figure">{s.display}</text></g>;
        })}
        {bands.map((b, i) => (
          <g key={b.key} data-dim={active !== null && active !== b.key ? "true" : undefined} className="mx-flow-end" onMouseEnter={() => setActive(b.key)}>
            <rect x={right} y={b.top} width={bar} height={b.h} rx="3" fill={b.open ? "var(--mx-border-strong)" : b.color} />
            {narrow ? (
              <><text x={right + bar + 8} y={b.top + b.h / 2 - 3} className="mx-flow-name" {...fit(i * 2)}>{b.label}</text><text x={right + bar + 8} y={b.top + b.h / 2 + 12} className="mx-flow-figure" {...fit(i * 2 + 1)}>{b.display}{b.share ? ` · ${b.share}` : ""}</text></>
            ) : (
              <text x={right + bar + 12} y={b.top + b.h / 2 + 4}><tspan className="mx-flow-name">{b.label}</tspan><tspan className="mx-flow-figure">{`  ${b.display}${b.share ? ` · ${b.share}` : ""}`}</tspan></text>
            )}
          </g>
        ))}
      </svg>
      <ul className="mx-visually-hidden">{[...ins, ...outs].map((p) => <li key={p.key}>{`${p.label}: ${p.display}${p.share ? `, ${p.share}` : ""}`}</li>)}</ul>
    </div>
  );
}
