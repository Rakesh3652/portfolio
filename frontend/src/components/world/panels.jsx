import { useState } from "react";
import { formatRange, RESUME_URL } from "../../lib/format";
import { arrangeProjects } from "../../world/content";
import GitHubCard from "../stats/GitHubCard";
import LeetCodeCard from "../stats/LeetCodeCard";

const linkButton =
  "rounded-full border border-line px-4 py-2 text-sm font-medium transition-colors hover:border-cyan hover:text-cyan";
const mainButton = "rounded-full bg-cyan px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-cyan/85";

function External({ href, className = linkButton, children }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function Chips({ items }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className="rounded-full border border-line bg-bg/50 px-3 py-1 text-sm">{item}</li>
      ))}
    </ul>
  );
}

function Bullets({ items }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink/85 marker:text-cyan">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

function ProjectDetail({ project }) {
  return (
    <article>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-display text-2xl font-semibold">{project.name}</h3>
        {project.status && <span className="rounded-full bg-[#ffb454] px-3 py-1 text-sm font-semibold text-[#1c1206]">{project.status}</span>}
      </div>
      <p className="mt-2 leading-relaxed text-muted">{project.summary}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <External href={project.live_url} className={mainButton}>Open live demo</External>
        <External href={project.repo_url}>View code on GitHub</External>
      </div>
      {project.highlights.length > 0 && <div className="mt-5"><Bullets items={project.highlights} /></div>}
      <div className="mt-5"><Chips items={project.tech} /></div>
    </article>
  );
}

export function ProjectsPanel({ site, slug, onSelect }) {
  const [showRest, setShowRest] = useState(false);
  const { wall, rest } = arrangeProjects(site.projects);
  const selected = wall.find((project) => project.slug === slug) ?? wall[0];

  return (
    <div>
      <div role="group" aria-label="Choose a project" className="mb-6 flex flex-wrap gap-2">
        {wall.map((project) => (
          <button
            key={project.slug}
            type="button"
            aria-pressed={project === selected}
            onClick={() => onSelect(`projects/${project.slug}`)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              project === selected ? "border-cyan bg-cyan/15 text-ink" : "border-line text-muted hover:border-cyan hover:text-ink"
            }`}
          >
            {project.name}
          </button>
        ))}
      </div>
      {selected && <ProjectDetail project={selected} />}
      {rest.length > 0 && (
        <div className="mt-8 border-t border-line pt-5">
          <button type="button" aria-expanded={showRest} onClick={() => setShowRest((v) => !v)} className="text-sm text-cyan hover:underline">
            {showRest ? "Hide other repositories" : `Show ${rest.length} more repositories`}
          </button>
          {showRest && (
            <ul className="mt-3 divide-y divide-line">
              {rest.map((project) => (
                <li key={project.slug} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <span>
                    {project.name}
                    <span className="block text-muted">{project.tech.join(", ")}</span>
                  </span>
                  <External href={project.repo_url} className="shrink-0 text-cyan hover:underline">Code</External>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function SkillsPanel({ site }) {
  return (
    <div className="space-y-6">
      {Object.entries(site.skills).map(([category, names]) => (
        <section key={category}>
          <h3 className="mb-2.5 font-display text-lg font-semibold">{category}</h3>
          <Chips items={names} />
        </section>
      ))}
    </div>
  );
}

export function StatsPanel({ site, stats }) {
  const { profile } = site;
  if (stats.loading) return <p className="text-muted">Loading live stats…</p>;
  if (stats.error) return <p className="text-violet">Live stats are unavailable right now.</p>;
  return (
    <div className="space-y-5">
      <LeetCodeCard stats={stats.data?.leetcode} profileUrl={profile?.leetcode_url} />
      <GitHubCard
        stats={stats.data?.github}
        profileUrl={profile?.github_url}
        username={profile?.github_url?.split("/").filter(Boolean).pop()}
      />
    </div>
  );
}

export function JourneyPanel({ site }) {
  const certs = site.certifications.filter((item) => item.kind === "certification");
  const achievements = site.certifications.filter((item) => item.kind === "achievement");
  return (
    <div className="space-y-8">
      <section>
        <h3 className="font-display text-lg font-semibold">Education</h3>
        <p className="mt-2 leading-relaxed text-ink/85">{site.profile?.education}</p>
      </section>
      <section>
        <h3 className="font-display text-lg font-semibold">Experience</h3>
        <ol className="mt-3 space-y-6 border-l-2 border-line pl-5">
          {site.experience.map((job) => (
            <li key={`${job.organization}-${job.role}`}>
              <p className="text-sm text-muted">
                {formatRange(job.start_month, job.end_month)}{job.location ? `, ${job.location}` : ""}
              </p>
              <h4 className="mt-0.5 font-semibold">{job.role}</h4>
              <p className="mb-2 text-sm text-violet">{job.organization}</p>
              <Bullets items={job.bullets} />
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3 className="font-display text-lg font-semibold">Certifications</h3>
        <ul className="mt-3 divide-y divide-line">
          {certs.map((cert) => (
            <li key={cert.name} className="flex justify-between gap-4 py-2.5">
              <span>{cert.name}</span>
              <span className="text-muted">{cert.issuer}</span>
            </li>
          ))}
        </ul>
      </section>
      {achievements.length > 0 && (
        <section>
          <h3 className="mb-3 font-display text-lg font-semibold">Achievements</h3>
          <Bullets items={achievements.map((item) => item.name)} />
        </section>
      )}
    </div>
  );
}

export function ContactPanel({ site }) {
  const [copied, setCopied] = useState(false);
  const { profile } = site;

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // clipboard blocked; the email link still works
    }
  }

  return (
    <div>
      <p className="leading-relaxed text-ink/85">
        I'm open to AI Engineer and Full-Stack Developer roles. The fastest way to reach me is email.
      </p>
      <p className="mt-5 font-display text-xl font-semibold">{profile.email}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={`mailto:${profile.email}`} className={mainButton}>Email me</a>
        <button type="button" onClick={copyEmail} className={linkButton}>{copied ? "Copied" : "Copy email"}</button>
        <a href={RESUME_URL} download className={linkButton}>Download resume</a>
      </div>
      <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
        <External href={profile.linkedin_url}>LinkedIn</External>
        <External href={profile.github_url}>GitHub</External>
        <External href={profile.leetcode_url}>LeetCode</External>
      </div>
    </div>
  );
}
