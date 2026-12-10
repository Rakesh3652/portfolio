import Markdown from "react-markdown";
import ChatCards from "./ChatCards";
import SafeLink, { isSafeUrl } from "./SafeLink";

// Styles for the Markdown the model writes (bold, lists, inline code).
const MARKDOWN_CLASSES =
  "text-sm leading-relaxed [&_p+p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 " +
  "[&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_strong]:text-ink " +
  "[&_code]:rounded [&_code]:bg-bg/80 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12px] [&_code]:text-cyan";

export default function ChatMessage({ message }) {
  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-cyan/15 px-3.5 py-2 text-sm">
        {message.content}
      </div>
    );
  }

  const streaming = message.status === "streaming";
  const isError = message.status === "error";

  return (
    <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-bg/60 px-3.5 py-2.5">
      {streaming && !message.content ? (
        <p className="animate-pulse font-mono text-xs text-muted">Searching Rakesh's portfolio…</p>
      ) : isError ? (
        <p className="text-sm text-violet">{message.content}</p>
      ) : (
        <div className={MARKDOWN_CLASSES}>
          {/* skipHtml: raw HTML from the model is never rendered; links are filtered; images dropped. */}
          <Markdown skipHtml components={{ a: SafeLink, img: () => null }}>
            {message.content}
          </Markdown>
          {streaming && (
            <span aria-hidden="true" className="ml-0.5 inline-block h-4 w-[7px] translate-y-[3px] animate-blink bg-cyan" />
          )}
        </div>
      )}

      {message.cards?.length > 0 && <ChatCards blocks={message.cards} />}

      {message.sources?.length > 0 && (
        <p className="mt-2.5 font-mono text-[11px] text-muted">
          Sources:{" "}
          {message.sources.map((source, i) => (
            <span key={source.title}>
              {i > 0 && " · "}
              {isSafeUrl(source.url) ? (
                <SafeLink href={source.url} className="hover:text-cyan">{source.title} ↗</SafeLink>
              ) : (
                source.title
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}