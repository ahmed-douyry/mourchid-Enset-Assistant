#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $1 =~ ^[0-9a-f]{64}$ ]]
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 -c '
import sys,urllib.request,shutil,zipfile
try:
    with urllib.request.urlopen(sys.stdin.readline().strip(),timeout=90) as src, open(sys.argv[1],"wb") as out:
        shutil.copyfileobj(src,out)
except Exception:
    sys.exit("Téléchargement échoué")
' "$tmp/images.zip"
printf '%s  %s\n' "$1" "$tmp/images.zip" | sha256sum -c -
python3 -c '
import sys,shutil,zipfile
with zipfile.ZipFile(sys.argv[1]) as z, z.open("images.tar.gz") as data:
    shutil.copyfileobj(data,sys.stdout.buffer)
' "$tmp/images.zip" | docker load
