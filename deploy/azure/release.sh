#!/usr/bin/env bash
# Lancer sur la VM après docker load. Ne toucher qu'aux deux services applicatifs.
set -euo pipefail
cd /opt/ebank/mourchid
exec </dev/null
exec 9>.release.lock
flock -n 9 || exit 75
sha=${1:?commit absent}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || exit 2
apps=(mourchid-backend mourchid-frontend)
for app in "${apps[@]}"; do
  docker image inspect "$app:$sha" >/dev/null
done
check() {
  local status
  for _ in {1..40}; do
    status=$(curl -s --max-time 4 -o /dev/null -w '%{http_code}' https://api.mourchid.172-160-251-3.sslip.io/api/auth/me || true)
    if [[ $status == 401 ]] &&
       curl -fsS --max-time 5 https://mourchid.172-160-251-3.sslip.io/ | grep -q 'id="root"' &&
       curl -fsS --max-time 5 https://auth.172-160-251-3.sslip.io/realms/mourchid/.well-known/openid-configuration >/dev/null &&
       docker compose exec -T mourchid-backend python -c 'import urllib.request as u;u.urlopen("http://qdrant:6333/readyz",timeout=4)' ; then
      return 0
    fi
    sleep 3
  done
  return 1
}
cp compose.yaml compose.yaml.previous
sed -E "s#^    image: mourchid-(azure-)?(backend|frontend):.*\$#    image: mourchid-\\2:$sha#" compose.yaml.previous > compose.yaml.next
grep -Fxq "    image: mourchid-backend:$sha" compose.yaml.next
grep -Fxq "    image: mourchid-frontend:$sha" compose.yaml.next
docker compose -f compose.yaml.next config --quiet
rollback() {
  trap - EXIT
  cp compose.yaml.previous compose.yaml
  docker compose up -d --no-deps --pull never "${apps[@]}"
  check || echo "Échec du contrôle après restauration" >&2
  exit 1
}
trap rollback EXIT
mv compose.yaml.next compose.yaml
docker compose up -d --no-deps --pull never "${apps[@]}"
check
trap - EXIT
echo "Version validée : $sha"
