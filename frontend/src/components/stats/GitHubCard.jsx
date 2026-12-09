import { timeAgo } from "../../lib/format";
import CountUp from "../CountUp";

const LEVEL_CLASSES = [
  "bg-line",
  "bg-cyan/25",
  "bg-cyan/50",
  "bg-cyan/75",
  "bg-cyan",
];

function level(count) {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

/** Group days into week columns (Sunday first), padding the first week. */
function toWeeks(days) {
  if (!days?.length) return [];
  const [year, month, day] = days[0].date.split("-").map(Number);
  const padding = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const cells = [...Array(padding).fill(null), ...days];
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export default function GitHubCard({ stats, profileUrl, username }) {
  if (!stats) {
    return (
      <div className="rounded-2xl border border-line bg-card p-6 text-sm text-muted">
        GitHub stats will appear after the first sync.
      </div>
    );
  }

  const weeks = toWeeks(stats.calendar?.days);
  const total = stats.calendar?.total ?? 0;

  return (
    <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-card p-6">
      <header className="flex items-baseline justify-between">
        <h3 className="font-display text-lg font-semibold">GitHub</h3>
        <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-muted hover:text-cyan">
          @{username} ↗
        </a>
      </header>

      <dl className="mt-6 grid grid-cols-3 gap-4">
        <div>
          <dt className="font-mono text-[11px] text-muted">Public repos</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-cyan"><CountUp value={stats.repos} /></dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] text-muted">Contributions (1y)</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-cyan"><CountUp value={total} /></dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] text-muted">Stars</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-cyan"><CountUp value={stats.stars} /></dd>
        </div>
      </dl>

      <p className="sr-only">{total} contributions in the last year.</p>
      <div aria-hidden="true" className="mt-6 overflow-x-auto pb-2">
        <div className="flex w-max gap-[3px]">
          {weeks.map((week, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              {week.map((cell, d) =>
                cell ? (
                  <span
                    key={cell.date}
                    title={`${cell.count} contributions on ${cell.date}`}
                    className={`h-[11px] w-[11px] rounded-[3px] ${LEVEL_CLASSES[level(cell.count)]}`}
                  />
                ) : (
                  <span key={`pad-${d}`} className="h-[11px] w-[11px]" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-muted">
        <span className="flex items-center gap-1">
          less
          {LEVEL_CLASSES.map((cls) => (
            <span key={cls} className={`h-[11px] w-[11px] rounded-[3px] ${cls}`} />
          ))}
          more
        </span>
        {stats.top_languages?.length > 0 && <span>Top: {stats.top_languages.slice(0, 4).join(" · ")}</span>}
      </div>

      <p className="mt-auto pt-5 font-mono text-[11px] text-muted">updated {timeAgo(stats.fetched_at)}</p>
    </article>
  );
}