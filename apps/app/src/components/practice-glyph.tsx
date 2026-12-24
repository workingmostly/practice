/** Practice's mark on its own, without the square, in the text's colour. Set its height with a class. */
export function PracticeGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 26 20" className={className} aria-hidden>
      <path fill="currentColor" d="M13 10V5a5 5 0 0 1 5-5h6.5A1.5 1.5 0 0 1 26 1.5V5a5 5 0 0 1-5 5zM13 10v5a5 5 0 0 1-5 5H1.5A1.5 1.5 0 0 1 0 18.5V15a5 5 0 0 1 5-5z" />
    </svg>
  )
}
