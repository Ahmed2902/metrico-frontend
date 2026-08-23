import type { CSSProperties } from "react";

type DecisionNetworkProps = {
  variant?: "hero" | "stage";
};

const inputs = [
  ["ORDERS", "Live demand"],
  ["INVENTORY", "Stock levels"],
  ["META ADS", "Paid pressure"],
  ["TRAFFIC", "Store intent"],
  ["VELOCITY", "Sell-through"],
  ["SEASONALITY", "Trend context"],
] as const;

const outputs = [
  ["DEMAND FORECAST", "What happens next"],
  ["STOCKOUT RISK", "Time to constraint"],
  ["REVENUE AT RISK", "Commercial impact"],
  ["RECOMMENDATION", "The next move"],
] as const;

const indexedStyle = (index: number) => ({ "--network-index": index } as CSSProperties);

export function DecisionNetwork({ variant = "hero" }: DecisionNetworkProps) {
  return (
    <div className={`decision-network decision-network-${variant}`} aria-label="Commerce signals flowing through the Northstar decision engine">
      <div className="decision-network-glow" aria-hidden="true" />

      <div className="network-inputs" aria-hidden="true">
        {inputs.map(([label, detail], index) => (
          <div className="network-label network-input" style={indexedStyle(index)} key={label}>
            <i />
            <span><strong>{label}</strong><small>{detail}</small></span>
          </div>
        ))}
      </div>

      <svg className="network-paths" viewBox="0 0 1000 620" role="presentation" aria-hidden="true">
        <defs>
          <radialGradient id={`sphere-fill-${variant}`} cx="46%" cy="40%" r="64%">
            <stop offset="0%" stopColor="#2f6ca6" stopOpacity="0.58" />
            <stop offset="38%" stopColor="#153d68" stopOpacity="0.42" />
            <stop offset="72%" stopColor="#0a2745" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#03101d" stopOpacity="0.06" />
          </radialGradient>
          <filter id={`soft-glow-${variant}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <g className="network-incoming-lines">
          <path d="M78 112 C268 95 315 190 447 258" />
          <path d="M60 190 C250 180 330 222 450 276" />
          <path d="M54 274 C260 274 332 268 450 294" />
          <path d="M60 356 C250 370 330 332 450 313" />
          <path d="M78 440 C275 452 330 380 450 332" />
          <path d="M106 514 C300 500 350 422 458 350" />
        </g>

        <g className="network-outgoing-lines">
          <path d="M550 270 C676 220 741 141 930 132" />
          <path d="M555 294 C700 286 758 248 944 240" />
          <path d="M551 318 C696 348 756 358 936 358" />
          <path d="M542 342 C670 416 745 469 916 488" />
        </g>

        <g className="network-travelers" filter={`url(#soft-glow-${variant})`}>
          <circle r="4"><animateMotion dur="3.6s" repeatCount="indefinite" path="M78 112 C268 95 315 190 447 258" /></circle>
          <circle r="3.5"><animateMotion dur="4.1s" begin="-.9s" repeatCount="indefinite" path="M54 274 C260 274 332 268 450 294" /></circle>
          <circle r="4"><animateMotion dur="3.9s" begin="-1.7s" repeatCount="indefinite" path="M78 440 C275 452 330 380 450 332" /></circle>
          <circle r="3.5"><animateMotion dur="4.4s" begin="-2.1s" repeatCount="indefinite" path="M106 514 C300 500 350 422 458 350" /></circle>
          <circle className="outgoing" r="4"><animateMotion dur="3.4s" begin="-.4s" repeatCount="indefinite" path="M550 270 C676 220 741 141 930 132" /></circle>
          <circle className="outgoing" r="4"><animateMotion dur="3.9s" begin="-1.5s" repeatCount="indefinite" path="M551 318 C696 348 756 358 936 358" /></circle>
          <circle className="outgoing" r="4"><animateMotion dur="4.2s" begin="-2.4s" repeatCount="indefinite" path="M542 342 C670 416 745 469 916 488" /></circle>
        </g>

        <circle cx="500" cy="310" r="188" fill={`url(#sphere-fill-${variant})`} className="network-sphere-halo" />
        <circle cx="500" cy="310" r="147" className="network-sphere-ring ring-one" />
        <ellipse cx="500" cy="310" rx="147" ry="58" className="network-sphere-ring ring-two" />
        <ellipse cx="500" cy="310" rx="72" ry="147" className="network-sphere-ring ring-three" />
        <path d="M365 276 C420 238 466 230 500 236 C548 244 596 272 635 321" className="network-sphere-arc" />
        <path d="M382 365 C434 394 494 402 550 382 C582 370 611 349 630 329" className="network-sphere-arc arc-two" />

        <g className="network-particle-field">
          {[
            [421,225],[459,200],[515,190],[570,215],[606,252],[625,306],[604,364],[565,403],[512,425],[455,410],[405,374],[382,320],[391,267],
            [443,268],[481,251],[532,257],[574,288],[573,333],[535,361],[485,369],[443,345],[427,306],
          ].map(([cx, cy], index) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={index % 4 === 0 ? 3 : 2} />)}
        </g>
      </svg>

      <div className="network-core" aria-hidden="true">
        <span className="network-core-mark"><i /><i /><i /></span>
        <strong>Decision Core</strong>
        <small>Commerce intelligence</small>
      </div>

      <div className="network-outputs" aria-hidden="true">
        {outputs.map(([label, detail], index) => (
          <div className="network-label network-output" style={indexedStyle(index)} key={label}>
            <i />
            <span><strong>{label}</strong><small>{detail}</small></span>
          </div>
        ))}
      </div>

      <div className="network-recommendation" aria-hidden="true">
        <span>RECOMMENDATION <b>HIGH CONFIDENCE</b></span>
        <strong>Reduce Meta spend by 18%</strong>
        <small>Demand is outrunning inventory on Cloud Runner / Black.</small>
      </div>
    </div>
  );
}
