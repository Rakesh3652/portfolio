import Reveal from "./Reveal";

/** Shared section wrapper: anchor id, small mono label, heading revealed on scroll. */
export default function Section({ id, eyebrow, title, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mx-auto max-w-6xl px-5 py-24">
      <Reveal>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan">{eyebrow}</p>
        <h2 id={`${id}-title`} className="mt-3 font-display text-3xl font-semibold md:text-4xl">
          {title}
        </h2>
      </Reveal>
      <div className="mt-10">{children}</div>
    </section>
  );
}