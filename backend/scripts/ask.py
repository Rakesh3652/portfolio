"""Ask the local API a question and print the streamed answer.

Start the API first (uvicorn main:app --reload), then from the backend folder:
    python -m scripts.ask "What did Rakesh build with FastAPI?"
"""

import json
import sys

import httpx

URL = "http://127.0.0.1:8000/api/chat"


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit('Usage: python -m scripts.ask "your question"')
    question = " ".join(sys.argv[1:])

    with httpx.stream("POST", URL, json={"message": question}, timeout=90) as response:
        if response.status_code != 200:
            response.read()
            sys.exit(f"HTTP {response.status_code}: {response.text}")

        event = None
        for line in response.iter_lines():
            if line.startswith("event: "):
                event = line[len("event: "):]
            elif line.startswith("data: "):
                data = json.loads(line[len("data: "):])
                if event == "token":
                    print(data["text"], end="", flush=True)
                elif event == "sources" and data:
                    print("\n\nSources:")
                    for source in data:
                        print(f"  - {source['title']}" + (f"  ({source['url']})" if source["url"] else ""))
                elif event == "error":
                    print(f"\n[error] {data['message']}")
    print()


if __name__ == "__main__":
    main()