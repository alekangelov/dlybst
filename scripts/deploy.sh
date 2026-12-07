#!/usr/bin/env bash
# Manual deploy: checks, build, publish dist/ to the gh-pages branch (GitHub Pages serves it).
# CI does the same on every push to main; this is for deploying from the laptop.
set -euo pipefail
cd "$(dirname "$0")/.."

bunx tsc --noEmit
bun run test
bun run build
touch dist/.nojekyll

rev=$(git rev-parse --short HEAD)
tmp=$(mktemp -d)
trap 'git worktree remove --force "$tmp" >/dev/null 2>&1 || true' EXIT

if git ls-remote --exit-code --heads origin gh-pages >/dev/null 2>&1; then
  git fetch -q origin gh-pages
  git worktree add -q -B gh-pages "$tmp" origin/gh-pages
else
  git worktree add -q --detach "$tmp"
  git -C "$tmp" checkout -q --orphan gh-pages
fi

find "$tmp" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$tmp"/
git -C "$tmp" add -A
git -C "$tmp" commit -q -m "deploy ${rev}" || echo "Nothing changed"
git -C "$tmp" push -q origin HEAD:gh-pages
echo "Deployed ${rev} → https://alekangelov.github.io/dlybst/"
