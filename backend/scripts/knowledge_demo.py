"""Try the knowledge manager from the terminal (Lesson 23 adds the real UI).

Usage (from the backend folder):
    python -m scripts.knowledge_demo propose "I learned GSAP and deploy on Vercel"
    python -m scripts.knowledge_demo list
    python -m scripts.knowledge_demo approve 3
    python -m scripts.knowledge_demo reject 4
    python -m scripts.knowledge_demo delete skill 57
"""

import json
import logging
import sys

from app.db import get_conn
from app.knowledge import approve, delete_item, list_proposals, propose_from_text, refresh_knowledge, reject

logging.basicConfig(level=logging.WARNING)


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    command, args = sys.argv[1], sys.argv[2:]

    with get_conn() as conn:
        if command == "propose":
            saved, problems = propose_from_text(conn, " ".join(args))
            for p in saved:
                print(f"#{p['id']}  {p['kind']:<13} {json.dumps(p['payload'])}  ({p['reason']})")
            for problem in problems:
                print(f"rejected: {problem}")
        elif command == "list":
            for p in list_proposals(conn):
                print(f"#{p['id']}  {p['kind']:<13} {json.dumps(p['payload'])}")
        elif command == "approve":
            print(approve(conn, int(args[0])))
        elif command == "reject":
            reject(conn, int(args[0]))
            print("rejected")
        elif command == "delete":
            delete_item(conn, args[0], int(args[1]))
            conn.commit()
            print("deleted;", refresh_knowledge(conn))
        else:
            sys.exit(__doc__)


if __name__ == "__main__":
    main()