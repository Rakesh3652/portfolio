import { useCallback, useEffect, useRef, useState } from "react";
import { ChatError, streamChat } from "../lib/chatApi";

const STORAGE_KEY = "portfolio-chat";
const MAX_HISTORY = 10;
const NETWORK_ERROR = "Couldn't reach the assistant. Check your connection and try again.";

function loadMessages() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

/** Chat state: messages, streaming, stop, clear, and a screen-reader announcement. */
export function useChat() {
  const [messages, setMessages] = useState(loadMessages);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const controllerRef = useRef(null);

  // Keep the conversation for this browser tab only (never sent anywhere but the chat API).
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.filter((m) => m.status !== "streaming")));
    } catch {
      // storage unavailable (private mode); chat still works
    }
  }, [messages]);

  const patch = useCallback((id, update) => {
    setMessages((list) => list.map((m) => (m.id === id ? update(m) : m)));
  }, []);

  const send = useCallback(
    async (text) => {
      const message = text.trim();
      if (!message || busy) return;

      const history = messages
        .filter((m) => m.status === "done" && m.content)
        .slice(-MAX_HISTORY)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));

      const botId = crypto.randomUUID();
      setMessages((list) => [
        ...list,
        { id: crypto.randomUUID(), role: "user", content: message, status: "done" },
        { id: botId, role: "assistant", content: "", sources: [], cards: [], status: "streaming" },
      ]);
      setBusy(true);
      setAnnouncement("");

      const controller = new AbortController();
      controllerRef.current = controller;
      let finalText = "";

      try {
        await streamChat({
          message,
          history,
          signal: controller.signal,
          onEvent: (event, data) => {
            if (event === "token") {
              finalText += data.text;
              patch(botId, (m) => ({ ...m, content: m.content + data.text }));
            } else if (event === "sources") {
              patch(botId, (m) => ({ ...m, sources: data }));
            } else if (event === "cards") {
              patch(botId, (m) => ({ ...m, cards: data }));
            } else if (event === "error") {
              finalText = data.message;
              patch(botId, (m) => ({ ...m, content: data.message, status: "error" }));
            }
          },
        });
        patch(botId, (m) => (m.status === "error" ? m : { ...m, status: "done" }));
        setAnnouncement(finalText);
      } catch (error) {
        if (error.name === "AbortError") {
          patch(botId, (m) => ({ ...m, content: m.content || "Stopped.", status: "done" }));
        } else {
          const text = error instanceof ChatError ? error.message : NETWORK_ERROR;
          patch(botId, (m) => ({ ...m, content: text, status: "error" }));
          setAnnouncement(text);
        }
      } finally {
        setBusy(false);
        controllerRef.current = null;
      }
    },
    [busy, messages, patch],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);
  const clear = useCallback(() => {
    controllerRef.current?.abort();
    setMessages([]);
    setAnnouncement("");
  }, []);

  return { messages, busy, announcement, send, stop, clear };
}