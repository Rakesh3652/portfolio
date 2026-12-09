"""Chat with the local API from the terminal.

Start the API first (uvicorn main:app --reload), then from the backend folder:
    python -m scripts.ask "One question"     # single question
    python -m scripts.ask                    # interactive chat with memory (empty line quits)
"""

import json
import os
import sys

import httpx

URL = os.environ.get("CHAT_URL", "http://127.0.0.1:8000/api/chat")
MAX_HISTORY = 10


def ask(question: str, history: list[dict]) -> str:
    answer_parts: list[str] = []
    with httpx.stream("POST", URL, json={"message": question, "history": history}, timeout=90) as response:
        if response.status_code != 200:
            response.read()
            print(f"HTTP {response.status_code}: {response.text}")
            return ""

        event = None
        for line in response.iter_lines():
            if line.startswith("event: "):
                event = line[len("event: "):]
            elif line.startswith("data: "):
                data = json.loads(line[len("data: "):])
                if event == "meta" and data["search_query"] != question:
                    print(f"  (searched: {data['search_query']})")
                elif event == "token":
                    answer_parts.append(data["text"])
                    print(data["text"], end="", flush=True)
                elif event == "cards":
                    for block in data:
                        if block["type"] == "projects":
                            print("\n\n[Project cards]")
                            for item in block["items"]:
                                print(f"  * {item['name']}: {item['summary']}  {item['repo_url'] or ''}")
                        elif block["type"] == "contact":
                            print("\n\n[Contact buttons] " + " | ".join(f"{i['label']}: {i['url']}" for i in block["items"]))
                elif event == "sources" and data:
                    print("\n\nSources:")
                    for source in data:
                        print(f"  - {source['title']}" + (f"  ({source['url']})" if source["url"] else ""))
                elif event == "error":
                    print(f"\n[error] {data['message']}")
    print()
    return "".join(answer_parts)


def main() -> None:
    if len(sys.argv) > 1:
        ask(" ".join(sys.argv[1:]), [])
        return

    print("Chat with your portfolio assistant. Press Enter on an empty line to quit.")
    history: list[dict] = []
    while True:
        question = input("\nYou: ").strip()
        if not question:
            break
        answer = ask(question, history)
        history += [{"role": "user", "content": question}, {"role": "assistant", "content": answer}]
        history = history[-MAX_HISTORY:]


if __name__ == "__main__":
    main()