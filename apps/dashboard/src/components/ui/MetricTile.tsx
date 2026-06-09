export function MetricTile(props: { label: string; value: string; detail: string }) {
  return (
    <article className="metric-tile">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <em>{props.detail}</em>
    </article>
  );
}
