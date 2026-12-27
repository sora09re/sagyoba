#!/usr/bin/env bash
set -euo pipefail

version=0.5.0
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64)
    target=aarch64-apple-darwin
    checksum=d5a6abcf915b87061857c23a1934883a99b93970a66c627cc8b7f3286c0ba916
    ;;
  Linux-x86_64)
    target=x86_64-unknown-linux-gnu
    checksum=2afda6201b6afb1ee36c1ce51b95a538ec99310c79f661905536d917470a406a
    ;;
  *)
    cat >&2 <<EOF
No bundled release for this platform. Install it with Cargo:
  cargo install similarity-ts --version $version --locked
  mkdir -p node_modules/.cache/similarity-ts/$version
  install -m 755 "\$(command -v similarity-ts)" node_modules/.cache/similarity-ts/$version/similarity-ts
EOF
    exit 1
    ;;
esac

cd "$(dirname "$0")/.."
destination="$PWD/node_modules/.cache/similarity-ts/$version"
archive="similarity-v$version-$target"
temporary_directory=$(mktemp -d)
trap 'rm -rf "$temporary_directory"' EXIT

curl --fail --location --silent --show-error --retry 2 \
  "https://github.com/mizchi/similarity/releases/download/v$version/$archive.tar.gz" \
  --output "$temporary_directory/$archive.tar.gz"

(
  cd "$temporary_directory"
  if command -v sha256sum >/dev/null 2>&1; then
    printf '%s  %s.tar.gz\n' "$checksum" "$archive" | sha256sum --check -
  else
    printf '%s  %s.tar.gz\n' "$checksum" "$archive" | shasum -a 256 --check -
  fi
)

tar -xzf "$temporary_directory/$archive.tar.gz" -C "$temporary_directory" \
  "$archive/similarity-ts" "$archive/LICENSE"
mkdir -p "$destination"
install -m 755 "$temporary_directory/$archive/similarity-ts" "$destination/similarity-ts"
install -m 644 "$temporary_directory/$archive/LICENSE" "$destination/LICENSE"
"$destination/similarity-ts" --version
