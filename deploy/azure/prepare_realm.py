"""Adapt the local Mourchid realm for the HTTPS demo URL."""

import json
import sys
from pathlib import Path


def main() -> None:
    source, destination, frontend_url = map(str, sys.argv[1:4])
    realm = json.loads(Path(source).read_text(encoding="utf-8"))
    web = next(client for client in realm["clients"] if client["clientId"] == "mourchid-web")
    web["rootUrl"] = frontend_url
    web["redirectUris"] = [f"{frontend_url}/*"]
    web["webOrigins"] = [frontend_url]
    Path(destination).write_text(json.dumps(realm, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("usage: prepare_realm.py SOURCE DESTINATION FRONTEND_URL")
    main()
