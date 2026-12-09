import { formatRange } from "../../lib/format";
import Reveal from "../Reveal";

export default function JourneySection({ experience, certifications }) {
  if (!experience || !certifications) {
    return <div className="h-96 animate-pulse rounded-2xl border border-line bg-card/60" aria-hidden="true" />;
  }

  const certs = certifications.filter((item) => item.kind === "certification");
  const achievements = certifications.filter((item) => item.kind === "achievement");

  return (
    <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
      {/* Experience timeline */}
      <div className="relative pl-8">
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-[7px] top-2 w-0.5 rounded-full bg-linear-to-b from-cyan to-violet"
        />
        <ol className="space-y-10">
          {experience.map((job, index) => (
            <li key={`${job.organization}-${job.role}`} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-8 top-1.5 h-4 w-4 rounded-full border-2 border-cyan bg-bg shadow-[0_0_12px_rgba(34,211,238,0.6)]"
              />
              <Reveal delay={index * 0.08}>
                <p className="font-mono text-xs text-muted">
                  {formatRange(job.start_month, job.end_month)}
                  {job.location ? ` · ${job.location}` : ""}
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold">{job.role}</h3>
                <p className="text-sm text-violet">{job.organization}</p>
                <ul className="mt-3 space-y-2">
                  {job.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2 text-sm leading-relaxed text-muted">
                      <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-cyan" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>

      {/* Certifications and achievements */}
      <div className="space-y-8">
        <div>
          <h3 className="font-mono text-xs uppercase tracking-widest text-cyan">Certifications</h3>
          <ul className="mt-4 grid gap-3">
            {certs.map((cert, index) => (
              <li key={cert.name}>
                <Reveal delay={index * 0.05}>
                  <div className="rounded-xl border border-line bg-card px-4 py-3">
                    <p className="text-sm font-medium">{cert.name}</p>
                    <p className="font-mono text-xs text-muted">{cert.issuer}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>

        {achievements.length > 0 && (
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-violet">Achievements</h3>
            <ul className="mt-4 grid gap-3">
              {achievements.map((item) => (
                <li key={item.name} className="rounded-xl border border-line bg-card px-4 py-3 text-sm">
                  {item.name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}