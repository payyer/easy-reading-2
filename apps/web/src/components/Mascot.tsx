export function Mascot({
  mood = 'happy',
  className = '',
}: {
  mood?: 'happy' | 'confused' | 'surprised';
  className?: string;
}) {
  return (
    <svg
      className={`render-crisp ${className}`}
      role="img"
      aria-label={`Mọt, chú sâu mọt sách, ${mood === 'happy' ? 'đang vui' : mood === 'confused' ? 'đang băn khoăn' : 'đang ngạc nhiên'}`}
      width="144"
      height="120"
      viewBox="0 -6 48 46"
      shapeRendering="crispEdges"
    >
      <path fill="var(--spark)" d="M39 -5h3v3h3v3h-3v3h-3V1h-3v-3h3z" />
      <path
        fill="var(--on-color)"
        d="M16 2h16v3h5v5h3v14h-3v6h-5v4H12v-4H7v-6H4V14h4v8h5V10h3z"
      />
      <path
        fill="var(--leaf)"
        d="M19 5h10v3h5v5h3v10h-3v5h-5v3H14v-4h-4v-5h6V11h3z"
      />
      <path fill="var(--leaf-shade)" d="M10 22h6v5h13v4H14v-4h-4z" />
      <path fill="var(--mascot-eye)" d="M19 11h6v7h-6zm10 0h6v7h-6z" />
      <path
        fill="var(--on-color)"
        d={
          mood === 'confused'
            ? 'M22 11h3v3h-3zm7 4h3v3h-3zM23 23h9v2h-9z'
            : 'M22 14h3v4h-3zm7 0h3v4h-3z'
        }
      />
      <path
        fill="var(--leaf-shade)"
        d={
          mood === 'surprised'
            ? 'M25 21h5v6h-5z'
            : mood === 'happy'
              ? 'M23 21h3v3h4v-3h3v6H23z'
              : 'M24 22h7v3h-7z'
        }
      />
      <path fill="var(--on-color)" d="M3 29h17l4 3 4-3h17v9H28l-4 2-4-2H3z" />
      <path
        fill="var(--sun)"
        d="M6 32h13l3 2v3l-3-2H6zm22 0h14v3H29l-3 2v-3z"
      />
    </svg>
  );
}
