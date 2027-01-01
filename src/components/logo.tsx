/** El símbolo de la tienda: una persona que sube. Mismo dibujo que /icon.svg. */
export function LogoMarca({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#c4ff45" />
      <circle cx="24" cy="14.5" r="6" fill="#0b0d05" />
      <path
        d="M11.5 35.5 24 25.5l12.5 10"
        fill="none"
        stroke="#0b0d05"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
