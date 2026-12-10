/** Error with a message that is safe to show to visitors (e.g. rate-limit text from the API). */
export class ChatError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ChatError";
    this.status = status;
  }
}

const GENERIC_ERROR = "The assistant is unavailable right now. Please try again later.";

/**
 * POST /api/chat and parse the Server-Sent Events stream.
 * EventSource only supports GET, so we read the stream from fetch() ourselves.
 */
export async function streamChat({ message, history, signal, onEvent }) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ message, history }),
    signal,
  });

  if (!response.ok) {
    let detail = GENERIC_ERROR;
    try {
      const data = await response.json();
      if (typeof data.detail === "string") detail = data.detail;
    } catch {
      // body was not JSON; keep the generic message
    }
    throw new ChatError(detail, response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // Events are separated by a blank line.
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      let event = "message";
      const dataLines = [];
      for (const line of raw.split("\n")) {
        if (line.startsWith("event: ")) event = line.slice(7);
        else if (line.startsWith("data: ")) dataLines.push(line.slice(6));
      }
      if (dataLines.length) onEvent(event, JSON.parse(dataLines.join("\n")));
    }
  }
}