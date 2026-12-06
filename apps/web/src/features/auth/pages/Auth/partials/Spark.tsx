export function Spark({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      width="36"
      height="36"
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
    >
      <path
        fill="var(--spark)"
        d="M5 0h2v4h1v1h4v2H8v1H7v4H5V8H4V7H0V5h4V4h1z"
      />
    </svg>
  );
}
