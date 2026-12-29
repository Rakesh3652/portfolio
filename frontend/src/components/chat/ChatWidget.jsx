import { useEffect, useRef, useState } from "react";
import { useChat } from "../../hooks/useChat";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import ChatMessage from "./ChatMessage";

const STARTERS = [
  "What did Rakesh build with AI?",
  "Tell me about SecureDocs AI",
  "What's his tech stack?",
  "How can I contact him?",
];
const MAX_CHARS = 500;

export default function ChatWidget({ onOpenChange, bubbleClass = "flex" }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { messages, busy, announcement, send, stop, clear } = useChat();
  const reducedMotion = useReducedMotion();

  const bubbleRef = useRef(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const wasOpen = useRef(false);

  // Other components (e.g. the hero button) can open the chat with: window.dispatchEvent(new Event("open-chat"))
  useEffect(() => {
    const openChat = () => setOpen(true);
    const closeChat = () => setOpen(false);
    window.addEventListener("open-chat", openChat);
    window.addEventListener("close-chat", closeChat);
    return () => {
      window.removeEventListener("open-chat", openChat);
      window.removeEventListener("close-chat", closeChat);
    };
  }, []);

  useEffect(() => onOpenChange?.(open), [open, onOpenChange]);

  // Focus the input when opening; return focus to the bubble when closing.
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) bubbleRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: reducedMotion ? "auto" : "smooth" });
  }, [messages, reducedMotion]);

  function submit(text) {
    if (!text.trim() || busy) return;
    send(text);
    setDraft("");
  }

  function onKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit(draft);
    }
  }

  return (
    <>
      {open && (
        <section
          id="chat-panel"
          role="dialog"
          aria-label="Chat with Rakesh's AI assistant"
          onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
          className="fixed inset-x-3 bottom-24 top-20 z-50 flex animate-chat-in flex-col overflow-hidden rounded-3xl border border-line bg-card/85 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:inset-x-auto sm:right-5 sm:top-auto sm:h-[600px] sm:max-h-[calc(100vh-11rem)] sm:w-[400px]"
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-cyan shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold">Ask about Rakesh</h2>
              <p className="font-mono text-[11px] text-muted">AI assistant · answers from his portfolio</p>
            </div>
            <div className="ml-auto flex gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clear}
                  aria-label="Clear conversation"
                  className="rounded-lg p-2 text-muted transition-colors hover:bg-bg/60 hover:text-ink"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="rounded-lg p-2 text-muted transition-colors hover:bg-bg/60 hover:text-ink"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 ? (
              <div>
                <p className="text-sm text-ink/90">
                  Hi! I can answer questions about Rakesh's projects, skills and experience.
                </p>
                <ul className="mt-4 space-y-2">
                  {STARTERS.map((question) => (
                    <li key={question}>
                      <button
                        type="button"
                        onClick={() => submit(question)}
                        className="w-full rounded-full border border-line px-4 py-2 text-left text-sm transition-colors hover:border-cyan hover:text-cyan"
                      >
                        {question}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              messages.map((message) => <ChatMessage key={message.id} message={message} />)
            )}
            <div ref={endRef} />
          </div>

          {/* Screen readers hear each finished answer once, not every streamed word. */}
          <p aria-live="polite" className="sr-only">{announcement}</p>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              submit(draft);
            }}
            className="border-t border-line p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">Your question</label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={1}
                maxLength={MAX_CHARS}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={messages.length ? "Ask a follow-up…" : "Ask anything about Rakesh…"}
                className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm placeholder:text-muted focus:border-cyan focus:outline-none"
              />
              {busy ? (
                <button
                  type="button"
                  onClick={stop}
                  className="h-11 rounded-xl border border-violet px-4 text-sm text-violet transition-colors hover:bg-violet hover:text-bg"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="h-11 rounded-xl bg-cyan px-4 text-sm font-medium text-bg transition-colors hover:bg-cyan/85 disabled:opacity-40"
                >
                  Send
                </button>
              )}
            </div>
            <p className="mt-2 font-mono text-[10px] text-muted">
              AI can make mistakes. Answers come only from Rakesh's portfolio.
            </p>
          </form>
        </section>
      )}

      <button
        ref={bubbleRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close chat" : "Open chat with Rakesh's AI assistant"}
        aria-expanded={open}
        aria-controls="chat-panel"
        className={`${open ? "flex" : bubbleClass} fixed bottom-5 right-5 z-50 h-14 w-14 items-center justify-center rounded-full bg-cyan text-bg shadow-[0_0_30px_rgba(34,211,238,0.5)] transition-transform hover:scale-105`}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z" />
            <path d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
          </svg>
        )}
      </button>
    </>
  );
}