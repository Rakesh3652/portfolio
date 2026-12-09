import { useInView } from "../../hooks/useInView";
import { timeAgo } from "../../lib/format";
import CountUp from "../CountUp";

const RADIUS = 50;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SEGMENTS = [
  { key: "easy", label: "Easy", color: "#22d3ee" },
  { key: "medium", label: "Medium", color: "#a78bfa" },
  { key: "hard", label: "Hard", color: "#e6ecf7" },
];

export default function LeetCodeCard({ stats, profileUrl }) {
  const [ref, inView] = useInView();

  if (!stats) {
    return (
      <div className="rounded-2xl border border-line bg-card p-6 text-sm text-muted">
        LeetCode stats will appear after the first sync.
      </div>
    );
  }

  const solved = stats.solved ?? {};
  const totalSolved = solved.all ?? 0;
  let offset = 0;

  return (
    <article ref={ref} className="flex h-full flex-col rounded-2xl border border-line bg-card p-6">
      <header className="flex items-baseline justify-between">
        <h3 className="font-display text-lg font-semibold">LeetCode</h3>
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-muted hover:text-cyan"
        >
          @{stats.username} ↗
        </a>
      </header>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
        <svg viewBox="0 0 120 120" className="h-40 w-40 shrink-0" role="img" aria-label={`${totalSolved} problems solved`}>
          <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="rgb(148 163 184 / 0.18)" strokeWidth="10" />
          {SEGMENTS.map((segment, index) => {
            const share = totalSolved ? (solved[segment.key] ?? 0) / totalSolved : 0;
            const length = share * CIRCUMFERENCE;
            const start = offset;
            offset += length;
            return (
              <circle
                key={segment.key}
                cx="60"
                cy="60"
                r={RADIUS}
                fill="none"
                stroke={segment.color}
                strokeWidth="10"
                strokeLinecap="butt"
                transform="rotate(-90 60 60)"
                strokeDasharray={`${inView ? length : 0} ${CIRCUMFERENCE}`}
                strokeDashoffset={-start}
                style={{ transition: `stroke-dasharray 1.2s ease-out ${index * 0.25}s` }}
              />
            );
          })}
          <text x="60" y="62" textAnchor="middle" className="fill-ink font-display text-[26px] font-bold">
            {totalSolved}
          </text>
          <text x="60" y="80" textAnchor="middle" className="fill-muted font-mono text-[9px]">
            solved
          </text>
        </svg>

        <ul className="w-full space-y-3">
          {SEGMENTS.map((segment) => (
            <li key={segment.key} className="flex items-center justify-between gap-4 text-sm">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: segment.color }} />
                {segment.label}
              </span>
              <span className="font-mono text-muted">
                <span className="text-ink">{solved[segment.key] ?? 0}</span>
                {stats.totals?.[segment.key] ? ` / ${stats.totals[segment.key]}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {(stats.ranking || stats.contest) && (
        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5 text-center">
          {stats.ranking && (
            <div>
              <dt className="font-mono text-[11px] text-muted">Global rank</dt>
              <dd className="mt-1 font-display text-lg font-semibold text-cyan">
                <CountUp value={stats.ranking} />
              </dd>
            </div>
          )}
          {stats.contest && (
            <>
              <div>
                <dt className="font-mono text-[11px] text-muted">Contest rating</dt>
                <dd className="mt-1 font-display text-lg font-semibold text-cyan">
                  <CountUp value={stats.contest.rating} />
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-muted">Top</dt>
                <dd className="mt-1 font-display text-lg font-semibold text-cyan">{stats.contest.top_percent}%</dd>
              </div>
            </>
          )}
        </dl>
      )}

      <p className="mt-auto pt-5 font-mono text-[11px] text-muted">updated {timeAgo(stats.fetched_at)}</p>
    </article>
  );
}