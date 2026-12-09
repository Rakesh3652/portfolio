const STEPS = [
  { title: "Question", detail: "LLM query rewrite" },
  { title: "Hybrid search", detail: "pgvector + full-text, RRF" },
  { title: "Re-rank", detail: "cross-encoder" },
  { title: "Guardrails", detail: "five layers" },
  { title: "Cited answer", detail: "streamed via SSE" },
];
const PULSE_SECONDS = 3;

/** SecureDocs AI request pipeline with light pulses travelling along the line. */
export default function Pipeline() {
  return (
    <div className="relative">
      {/* Track: vertical on phones, horizontal from md up. */}
      <div
        aria-hidden="true"
        className="absolute bottom-6 left-6 top-6 w-px bg-line md:bottom-auto md:left-[10%] md:right-[10%] md:top-7 md:h-px md:w-auto"
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 animate-pulse-y rounded-full bg-cyan shadow-[0_0_12px_2px_rgba(34,211,238,0.8)] md:left-0 md:top-1/2 md:animate-pulse-x"
            style={{ animationDelay: `${i}s` }}
          />
        ))}
      </div>

      <ol className="relative grid gap-6 md:grid-cols-5 md:gap-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex items-center gap-4 md:flex-col md:gap-3 md:text-center">
            <span
              className="flex h-12 w-12 shrink-0 animate-node-glow items-center justify-center rounded-xl border border-line bg-bg font-mono text-sm text-cyan md:h-14 md:w-14"
              // Glow peaks when the first pulse reaches this node.
              style={{ animationDelay: `${(i / (STEPS.length - 1)) * PULSE_SECONDS - PULSE_SECONDS / 2}s` }}
              aria-hidden="true"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <p className="font-display text-sm font-semibold">{step.title}</p>
              <p className="mt-1 font-mono text-[11px] text-muted">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}