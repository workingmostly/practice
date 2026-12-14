/** The Practice mark: two offset rounded blocks. 26 × 20 at its natural size. */
export function PracticeLogo({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 26 20" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      <path
        fill="currentColor"
        d="M13 10V5a5 5 0 0 1 5-5h6.5A1.5 1.5 0 0 1 26 1.5V5a5 5 0 0 1-5 5zM13 10v5a5 5 0 0 1-5 5H1.5A1.5 1.5 0 0 1 0 18.5V15a5 5 0 0 1 5-5z"
      />
    </svg>
  )
}
