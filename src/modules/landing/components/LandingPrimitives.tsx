import type { ReactNode } from "react";

type Tone = "neutral" | "green" | "blue" | "violet" | "orange";

const toneStyles: Record<Tone, string> = {
  neutral: "border-white/10 bg-white/[0.045] text-zinc-200",
  green: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
  blue: "border-blue-400/20 bg-blue-400/10 text-blue-200",
  violet: "border-violet-400/20 bg-violet-400/10 text-violet-200",
  orange: "border-orange-400/20 bg-orange-400/10 text-orange-200",
};

export function Pill({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold leading-none ${toneStyles[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  copy,
  align = "left",
  className = "",
}: {
  eyebrow: string;
  title: ReactNode;
  copy?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  const alignment = align === "center" ? "mx-auto items-center text-center" : "items-start text-left";
  return (
    <header className={`flex max-w-4xl flex-col ${alignment} ${className}`}>
      <Pill className="mb-6">{eyebrow}</Pill>
      <h2 className="text-4xl font-bold tracking-[-0.045em] text-white md:text-5xl lg:text-6xl">{title}</h2>
      {copy ? <p className="mt-5 max-w-3xl text-base leading-relaxed text-zinc-400 md:text-lg">{copy}</p> : null}
    </header>
  );
}

export function FeatureCard({
  eyebrow,
  title,
  copy,
  children,
  tone = "neutral",
  className = "",
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  copy?: ReactNode;
  children?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const glow: Record<Tone, string> = {
    neutral: "from-white/[0.055] to-transparent",
    green: "from-emerald-400/[0.12] to-transparent",
    blue: "from-blue-400/[0.12] to-transparent",
    violet: "from-violet-400/[0.12] to-transparent",
    orange: "from-orange-400/[0.12] to-transparent",
  };

  return (
    <article className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/55 p-6 shadow-2xl shadow-black/20 backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-zinc-700 md:p-8 ${className}`}>
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${glow[tone]} opacity-80`} aria-hidden="true" />
      <div className="relative z-10">
        {eyebrow ? <div className="mb-5">{eyebrow}</div> : null}
        <h3 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">{title}</h3>
        {copy ? <p className="mt-3 text-base leading-relaxed text-zinc-400 md:text-lg">{copy}</p> : null}
        {children ? <div className="mt-7">{children}</div> : null}
      </div>
    </article>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  trend,
  trendTone = "green",
  className = "",
}: {
  label: string;
  value: string;
  detail?: string;
  trend?: string;
  trendTone?: Tone;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-white/10 bg-black/25 p-4 transition-all duration-200 hover:border-zinc-700 md:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">{label}</span>
        {trend ? <Pill tone={trendTone}>{trend}</Pill> : null}
      </div>
      <strong className="mt-4 block text-3xl font-extrabold tracking-[-0.04em] text-white md:text-4xl">{value}</strong>
      {detail ? <p className="mt-2 text-sm leading-relaxed text-zinc-400">{detail}</p> : null}
    </div>
  );
}
