#!/usr/bin/env bash
# Relais sortant uniquement. Installer avec release.sh dans un dossier local de confiance.
set -euo pipefail
umask 077
repo=ahmed-douyry/mourchid-Enset-Assistant
state=${XDG_STATE_HOME:-$HOME/.local/state}/mourchid
mkdir -p "$state"
exec 9>"$state/lock"
flock -n 9 || exit 0
head_sha() { gh api "repos/$repo/commits/main" --jq .sha; }
sha=$(head_sha)
[[ $sha =~ ^[a-f0-9]{40}$ ]] || exit 2
if [[ -f "$state/current" && $(cat "$state/current") == "$sha" ]]; then exit 0; fi
run=$(gh api "repos/$repo/actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=$sha&per_page=1" \
  --jq '.workflow_runs[0] | select(.conclusion == "success" and .head_repository.full_name == "ahmed-douyry/mourchid-Enset-Assistant") | .id')
[[ $run =~ ^[0-9]+$ ]] || exit 0
target=ebankadmin@172.160.251.3
remote=(ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 -i "$HOME/.ssh/ebank_azure_ed25519" "$target")
"${remote[@]}" 'test -f /opt/ebank/mourchid/compose.yaml'
artifact=$(gh api "repos/$repo/actions/runs/$run/artifacts" --jq ".artifacts[] | select(.name == \"release-$sha\" and .expired == false) | [.id, .digest] | @tsv")
read -r id digest <<< "$artifact"
[[ $id =~ ^[0-9]+$ && $digest =~ ^sha256:[0-9a-f]{64}$ ]] || exit 3
# Le jeton GitHub reste sur le poste. Seule l’URL temporaire du téléchargement
# passe sur l’entrée standard SSH, jamais dans les arguments ou le journal.
python3 - "$repo" "$id" <<'PYTHON' | "${remote[@]}" "bash /opt/ebank/mourchid/fetch-images.sh ${digest#sha256:}"
import requests, subprocess, sys
token = subprocess.check_output(["gh", "auth", "token"], text=True).strip()
r = requests.get(f"https://api.github.com/repos/{sys.argv[1]}/actions/artifacts/{sys.argv[2]}/zip",
                 headers={"Authorization": "Bearer " + token}, allow_redirects=False, timeout=20)
if r.status_code != 302 or not r.headers["Location"].startswith("https://"):
    raise SystemExit("Redirection GitHub invalide")
print(r.headers["Location"])
PYTHON
[[ $(head_sha) == "$sha" ]] || exit 0
"${remote[@]}" "set -e; script=\$(mktemp); trap 'rm -f \"\$script\"' EXIT; cat > \"\$script\"; bash \"\$script\" $sha" < "$(dirname "$0")/release.sh"
echo "$sha" > "$state/current"
