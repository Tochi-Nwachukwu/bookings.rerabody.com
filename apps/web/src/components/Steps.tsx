const STEPS = ["Service", "Time", "Your details", "Payment"] as const;

/** Booking progress. `current` is the 0-based index of the active step. */
export function Steps({ current }: { current: number }) {
  return (
    <nav aria-label="Booking progress" className="mb-8">
      <ol className="flex gap-1">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1" aria-current={i === current ? "step" : undefined}>
            <div className={`h-1 rounded-full ${i <= current ? "bg-accent" : "bg-line"}`} />
            <span
              className={`mt-2 block text-xs ${i === current ? "text-ink font-medium" : "text-muted"} ${
                i === current ? "" : "max-sm:sr-only"
              }`}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
