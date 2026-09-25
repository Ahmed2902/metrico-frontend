import type { ReactNode } from "react";

export function StatePanel({
  eyebrow,
  title,
  description,
  action,
  tone = "default",
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "warning" | "error" | "success";
}) {
  return (
    <div className={`state-panel state-panel-${tone}`}>
      {eyebrow ? <span>{eyebrow}</span> : null}
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action ? <div className="state-panel-action">{action}</div> : null}
    </div>
  );
}
