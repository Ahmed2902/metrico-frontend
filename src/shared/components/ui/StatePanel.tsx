import type { ReactNode } from "react";

export function StatePanel({
  eyebrow,
  title,
  description,
  action,
  tone = "default",
  className = "",
  role,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "warning" | "error" | "success";
  className?: string;
  role?: "status" | "alert";
}) {
  const resolvedRole = role ?? (tone === "error" ? "alert" : undefined);

  return (
    <div
      className={`state-panel state-panel-${tone} ${className}`.trim()}
      role={resolvedRole}
    >
      {eyebrow ? <span className="state-panel-eyebrow">{eyebrow}</span> : null}
      <strong className="state-panel-title">{title}</strong>
      {description ? <p className="state-panel-description">{description}</p> : null}
      {action ? <div className="state-panel-action">{action}</div> : null}
    </div>
  );
}
