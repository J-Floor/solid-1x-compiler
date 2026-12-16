#!/usr/bin/env bash
# Builds the packaged distribution of the compiler for one platform, the same
# way locally and in .github/workflows/native-dist.yml, so a consumer can
# check a local build against the released digest:
#
#   packages/compiler/scripts/build-dist.sh <linux-x64|linux-arm64|darwin-arm64|darwin-x64> [out-dir]
#
# The toolchain comes from rust-toolchain.toml. Paths are remapped and the
# binary is stripped by cargo, so the bytes do not depend on where the
# checkout or the cargo home lives. Prints the J-OS pin row of the archive.
set -euo pipefail

platform="${1:?usage: build-dist.sh <platform> [out-dir]}"
compiler="$(cd "$(dirname "$0")/.." && pwd)"
root="$(cd "$compiler/../.." && pwd)"
out="$(mkdir -p "${2:-$root/dist}" && cd "${2:-$root/dist}" && pwd)"

case "$platform" in
  linux-x64) suffix=linux-x64-gnu; library=libdom_expressions_compiler.so ;;
  linux-arm64) suffix=linux-arm64-gnu; library=libdom_expressions_compiler.so ;;
  darwin-arm64) suffix=darwin-arm64; library=libdom_expressions_compiler.dylib ;;
  darwin-x64) suffix=darwin-x64; library=libdom_expressions_compiler.dylib ;;
  *) echo "build-dist.sh: no build for platform $platform" >&2; exit 2 ;;
esac

export CARGO_PROFILE_RELEASE_STRIP=symbols
export RUSTFLAGS="--remap-path-prefix=$root=/build --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo"

cd "$compiler"
if [ -n "${RUST_TARGET:-}" ]; then
  cargo build --release --locked --target "$RUST_TARGET"
  target_dir="$(cargo metadata --format-version 1 --no-deps | python3 -c 'import json,sys; print(json.load(sys.stdin)["target_directory"])')"
  artifact="$target_dir/$RUST_TARGET/release/$library"
else
  cargo build --release --locked
  target_dir="$(cargo metadata --format-version 1 --no-deps | python3 -c 'import json,sys; print(json.load(sys.stdin)["target_directory"])')"
  artifact="$target_dir/release/$library"
fi
binary="compiler.$suffix.node"
cp "$artifact" "$binary"
node scripts/stamp-binding.mjs "$platform" >/dev/null

name="dom-expressions-compiler-$suffix"
stage="$(mktemp -d)"
mkdir "$stage/$name"
cp index.js types.d.ts package.json "$binary" "$binary.sha256" "$root/LICENSE" "$stage/$name/"
python3 scripts/dist-archive.py archive "$stage/$name" "$out/$name.tar.gz"
rm -rf "$stage"
python3 scripts/dist-archive.py pin-row "$out/$name.tar.gz" "$binary"
