/** The logo: a round vault door with an equals sign, for equal shares. It takes the colour of the text around it. */
export function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M12.5 13.5h15v4.5h-15zM12.5 22h15v4.5h-15z" fill="currentColor" />
    </svg>
  )
}
