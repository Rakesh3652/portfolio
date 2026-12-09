import Reveal from "../Reveal";

function Marquee({ items, reverse = false }) {
  const pill =
    "whitespace-nowrap rounded-full border border-line bg-card px-4 py-2 font-mono text-sm text-ink/90 transition-colors hover:border-cyan hover:text-cyan";

  return (
    <div className="group overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] motion-reduce:[mask-image:none]">
      <div
        className={`flex w-max group-hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none ${
          reverse ? "animate-marquee-reverse" : "animate-marquee"
        }`}
      >
        {/* Two identical copies make the -50% loop seamless. The copy is hidden from screen readers. */}
        <ul className="flex shrink-0 gap-3 pr-3 motion-reduce:shrink motion-reduce:flex-wrap">
          {items.map((skill) => (
            <li key={skill} className={pill}>{skill}</li>
          ))}
        </ul>
        <ul aria-hidden="true" className="flex shrink-0 gap-3 pr-3 motion-reduce:hidden">
          {items.map((skill) => (
            <li key={skill} className={pill}>{skill}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function SkillsSection({ skills }) {
  if (!skills) {
    return <div className="h-40 animate-pulse rounded-2xl border border-line bg-card/60" aria-hidden="true" />;
  }

  const categories = Object.entries(skills);
  // Split categories into two ribbons so they move in opposite directions.
  const rowOne = categories.filter((_, i) => i % 2 === 0).flatMap(([, names]) => names);
  const rowTwo = categories.filter((_, i) => i % 2 === 1).flatMap(([, names]) => names);

  return (
    <div className="space-y-12">
      <div className="space-y-4">
        <Marquee items={rowOne} />
        <Marquee items={rowTwo} reverse />
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map(([category, names], index) => (
          <li key={category}>
            <Reveal delay={index * 0.05} className="h-full">
              <div className="h-full rounded-2xl border border-line bg-card p-5">
                <h3 className="font-mono text-xs uppercase tracking-widest text-cyan">{category}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{names.join(", ")}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}