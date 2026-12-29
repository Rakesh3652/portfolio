import { useState } from "react";
import { RESUME_URL } from "../../lib/format";
import Reveal from "../Reveal";

export default function ContactSection({ profile }) {
  const [copied, setCopied] = useState(false);
  const email = profile?.email;

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // clipboard blocked; the mailto button still works
    }
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line bg-card px-6 py-16 md:px-12">
      {/* Slowly rotating ring */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -right-24 top-1/2 h-[26rem] w-[26rem] -translate-y-1/2 animate-ring opacity-60 md:-right-10"
      >
        <defs>
          <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="90" fill="none" stroke="url(#ring-gradient)" strokeWidth="1" strokeDasharray="3 9" />
        <circle cx="100" cy="100" r="70" fill="none" stroke="url(#ring-gradient)" strokeOpacity="0.5" strokeWidth="0.6" />
        <circle cx="100" cy="10" r="3" fill="#22d3ee" />
      </svg>

      <Reveal className="relative max-w-2xl">
        <h3 className="font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          Let's build something <span className="text-cyan">together</span>.
        </h3>
        <p className="mt-5 text-lg text-muted">
          Open to AI Engineer and Full-Stack Developer roles. The fastest way to reach me is email.
        </p>

        {email && (
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href={`mailto:${email}`}
              className="rounded-full bg-cyan px-6 py-3 font-medium text-bg transition-colors hover:bg-cyan/85"
            >
              Email me
            </a>
            <button
              type="button"
              onClick={copyEmail}
              className="rounded-full border border-line px-6 py-3 font-mono text-sm transition-colors hover:border-cyan hover:text-cyan"
            >
              {email}
            </button>
            <a href={RESUME_URL} download className="rounded-full border border-line px-6 py-3 text-sm transition-colors hover:border-cyan hover:text-cyan">
              Download resume
            </a>
            <span aria-live="polite" className="font-mono text-xs text-cyan">
              {copied ? "Copied" : ""}
            </span>
          </div>
        )}

        {profile && (
          <ul className="mt-10 flex flex-wrap gap-6 font-mono text-xs uppercase tracking-widest text-muted">
            <li><a href={profile.github_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">GitHub ↗</a></li>
            <li><a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">LinkedIn ↗</a></li>
            <li><a href={profile.leetcode_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">LeetCode ↗</a></li>
          </ul>
        )}
      </Reveal>
    </div>
  );
}