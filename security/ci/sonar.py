"""Analyse locale ou CI avec un serveur SonarQube de laboratoire dédié."""
import base64
import json
import os
from pathlib import Path
import secrets
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request

url = "http://127.0.0.1:9000"
project = "mourchid-enset"
storage = Path.home() / ".config" / "mourchid"
storage.mkdir(mode=0o700, parents=True, exist_ok=True)
credential = storage / "sonar-admin"
password = credential.read_text().strip() if credential.exists() else "admin"


def api(route, post=False, **params):
    query = urllib.parse.urlencode(params)
    req = urllib.request.Request(url + "/api/" + route + ("" if post else "?" + query),
                                 data=query.encode() if post else None)
    auth = base64.b64encode(f"admin:{password}".encode()).decode()
    req.add_header("Authorization", "Basic " + auth)
    with urllib.request.urlopen(req, timeout=15) as response:
        return json.loads(response.read() or "{}")


for _ in range(120):
    try:
        if api("system/status")["status"] == "UP":
            break
    except (OSError, ValueError):
        pass
    time.sleep(3)
else:
    raise SystemExit("SonarQube indisponible")
if not credential.exists():
    new = secrets.token_urlsafe(30) + "aA1!"
    api("users/change_password", True, login="admin", previousPassword=password, password=new)
    with open(credential, "x", opener=lambda path, flags: os.open(path, flags, 0o600)) as out:
        out.write(new)
    password = new

if not api("projects/search", projects=project)["components"]:
    api("projects/create", True, name="Mourchid ENSET", project=project, visibility="private")
name = "scan-" + secrets.token_hex(8)
token = api("user_tokens/generate", True, name=name, type="PROJECT_ANALYSIS_TOKEN", projectKey=project)["token"]
try:
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["git", "checkout-index", "--all", "--prefix=" + tmp + "/"], check=True)
        os.chmod(tmp, 0o755)
        subprocess.run(["docker", "run", "--rm", "--network=container:mourchid-sonar",
                        "-e", "SONAR_HOST_URL=" + url, "-e", "SONAR_TOKEN", "-e", "SONAR_SCANNER_JAVA_OPTS=-Xmx512m",
                        "-v", tmp + ":/usr/src:ro", "sonarsource/sonar-scanner-cli@sha256:8bb84373f00346f9a579adb7ccb2999f8cd050ab7167fa9ae08a16069de03c84",
                        "-Dsonar.working.directory=/tmp/analysis", "-Dsonar.qualitygate.wait=true"],
                       env={**os.environ, "SONAR_TOKEN": token}, check=True)
finally:
    api("user_tokens/revoke", True, name=name)
