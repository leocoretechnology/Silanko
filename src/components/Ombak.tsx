/** Hiasan ombak di dasar bidang gelap; induknya perlu `relative overflow-hidden` */
export function Ombak() {
  return (
    <svg aria-hidden viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full text-white">
      <path fill="currentColor" opacity="0.05" d="M0 80C150 130 300 20 520 60s330 90 680 0v100H0Z" />
      <path fill="currentColor" opacity="0.07" d="M0 115c200-60 380 50 620 10s400-50 580-5v40H0Z" />
    </svg>
  )
}
