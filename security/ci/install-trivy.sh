#!/usr/bin/env bash
set -euo pipefail

destination="${1:?Indiquer le répertoire de destination}"
version=0.77.0
archive="$(mktemp)"
trap 'rm -f "$archive"' EXIT

curl --fail --location --silent --show-error \
  "https://github.com/aquasecurity/trivy/releases/download/v${version}/trivy_${version}_Linux-64bit.tar.gz" \
  --output "$archive"
printf '%s  %s\n' \
  'c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6' "$archive" \
  | sha256sum --check --status
mkdir -p "$destination"
tar -xzf "$archive" -C "$destination" trivy
chmod 755 "$destination/trivy"
"$destination/trivy" --version
