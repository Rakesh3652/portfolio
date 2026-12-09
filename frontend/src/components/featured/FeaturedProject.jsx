import CountUp from "../CountUp";
import Reveal from "../Reveal";
import Pipeline from "./Pipeline";

// Measured results from the SecureDocs AI evaluation harness.
const SECUREDOCS_STATS = [
  { value: 100, suffix: "%", label: "Prompt-injection blocking", note: "up from 33% with an output guard" },
  { value: 10, suffix: "/10", label: "OWASP Top 10 recall", note: "up from 4/10 with query rewriting" },
  { value: 19, label: "Evaluation test cases", note: "code checks + LLM judge" },
  { value: 5, label: "Guardrail layers", note: "red-teamed with poisoned docs" },
];

export default function FeaturedProject({ project, profile }) {
  if (!project) {
    return <div className="h-96 animate-pulse rounded-3xl border border-line bg-card/60" aria-hidden="true" />;
  }

  const stats = project.slug === "securedocs-ai" ? SECUREDOCS_STATS : [];
  const repoUrl = project.repo_url ?? profile?.github_url;

  return (
    <Reveal>
      <article className="relative overflow-hidden rounded-3xl border border-line bg-card p-6 md:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-80 w-80 rounded-full bg-cyan/10 blur-3xl"
        />

        <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-violet">Flagship · RAG · Security</p>
            <h3 className="mt-3 font-display text-3xl font-semibold md:text-4xl">{project.name}</h3>
            <p className="mt-4 text-muted">{project.summary}</p>

            <ul className="mt-6 space-y-3">
              {project.highlights.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-relaxed text-ink/90">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
                  {item}
                </li>
              ))}
            </ul>

            <ul aria-label="Tech stack" className="mt-6 flex flex-wrap gap-2">
              {project.tech.map((tech) => (
                <li key={tech} className="rounded-full border border-line px-3 py-1 font-mono text-xs text-muted">
                  {tech}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-4">
              {repoUrl && (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-cyan px-6 py-3 font-medium text-bg transition-colors hover:bg-cyan/85"
                >
                  View on GitHub
                </a>
              )}
              {project.live_url && (
                <a
                  href={project.live_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-line px-6 py-3 font-medium transition-colors hover:border-cyan hover:text-cyan"
                >
                  Live demo
                </a>
              )}
            </div>
          </div>

          {stats.length > 0 && (
            <dl className="grid grid-cols-2 content-start gap-4">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-line bg-bg/60 p-5">
                  <dt className="text-xs text-muted">{stat.label}</dt>
                  <dd className="mt-2 font-display text-3xl font-semibold text-cyan md:text-4xl">
                    <CountUp value={stat.value} suffix={stat.suffix ?? ""} />
                  </dd>
                  <dd className="mt-1 font-mono text-[11px] leading-snug text-muted">{stat.note}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="mt-10 rounded-2xl border border-line bg-bg/60 p-5 md:p-8">
          <p className="mb-6 font-mono text-xs uppercase tracking-widest text-muted">How a question flows</p>
          <Pipeline />
        </div>
      </article>
    </Reveal>
  );
}