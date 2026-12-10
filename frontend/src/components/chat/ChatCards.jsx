import SafeLink, { isSafeUrl } from "./SafeLink";

/** Project and contact cards chosen by tool calling (all data comes from the database). */
export default function ChatCards({ blocks }) {
  return blocks.map((block, index) => {
    if (block.type === "projects") {
      return (
        <ul key={index} className="mt-3 space-y-2">
          {block.items.map((item) => (
            <li key={item.slug} className="rounded-xl border border-line bg-bg/60 p-3">
              <p className="font-display text-sm font-semibold">{item.name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
              {item.tech?.length > 0 && (
                <p className="mt-1.5 font-mono text-[10px] text-muted">{item.tech.join(" · ")}</p>
              )}
              <div className="mt-2 flex gap-4 font-mono text-[11px]">
                {isSafeUrl(item.repo_url) && (
                  <SafeLink href={item.repo_url} className="text-cyan hover:underline">Code ↗</SafeLink>
                )}
                {isSafeUrl(item.live_url) && (
                  <SafeLink href={item.live_url} className="text-violet hover:underline">Live ↗</SafeLink>
                )}
              </div>
            </li>
          ))}
        </ul>
      );
    }

    if (block.type === "contact") {
      return (
        <div key={index} className="mt-3 flex flex-wrap gap-2">
          {block.items.filter((link) => isSafeUrl(link.url)).map((link) => (
            <SafeLink
              key={link.label}
              href={link.url}
              className="rounded-full border border-cyan/50 px-3 py-1.5 font-mono text-xs text-cyan transition-colors hover:bg-cyan hover:text-bg"
            >
              {link.label}
            </SafeLink>
          ))}
        </div>
      );
    }

    return null;
  });
}