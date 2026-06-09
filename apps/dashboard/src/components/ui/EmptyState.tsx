import { Inbox } from "lucide-react";

export function EmptyState(props: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div className="empty-state">
      <Inbox size={17} />
      <span>{props.text}</span>
      {props.hint ? <em className="muted">{props.hint}</em> : null}
      {props.actionLabel && props.onAction ? (
        <button type="button" disabled={props.disabled} onClick={props.onAction}>
          {props.actionLabel}
        </button>
      ) : null}
    </div>
  );
}
