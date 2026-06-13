import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type SecondaryStatusTone = "ready" | "pending" | "blocked" | "info";

export interface SecondaryStatusItem {
  label: string;
  value: string;
  detail?: string;
  tone?: SecondaryStatusTone;
}

export function SecondaryPageHeader(props: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  statusItems: SecondaryStatusItem[];
  actions?: ReactNode;
}) {
  const Icon = props.icon;

  return (
    <header className="secondary-page-header">
      <div className="secondary-page-copy">
        <span>{props.eyebrow}</span>
        <h2>{props.title}</h2>
        <p>{props.description}</p>
      </div>
      <div className="secondary-page-side">
        <div className="secondary-page-icon" aria-hidden="true">
          <Icon size={22} />
        </div>
        <div className="secondary-status-grid">
          {props.statusItems.map((item) => (
            <article key={`${item.label}-${item.value}`} className={`secondary-status ${item.tone ?? "info"}`}>
              <small>{item.label}</small>
              <strong>{item.value}</strong>
              {item.detail ? <span>{item.detail}</span> : null}
            </article>
          ))}
        </div>
        {props.actions ? <div className="secondary-page-actions">{props.actions}</div> : null}
      </div>
    </header>
  );
}
