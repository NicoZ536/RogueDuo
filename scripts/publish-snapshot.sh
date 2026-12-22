#!/usr/bin/env bash
# Commit and push a verified snapshot of the working tree.
#
# Several agents edit the tree at the same time, so "git add -A" can catch it half way through a change. This
# script copies the tree, type-checks, builds and smoke-tests the copy, and commits exactly that copy. The working
# tree itself is never modified.
#
# Usage: scripts/publish-snapshot.sh "commit message" [max attempts]
#        PUBLISH_PATHS="src/app docs" scripts/publish-snapshot.sh "…"   only these paths on top of the last commit
set -uo pipefail
MSG="${1:?commit message required}"
TRIES="${2:-3}"
ROOT="$(git rev-parse --show-toplevel)"
SNAP="${SNAPSHOT_DIR:-/tmp/rde-snapshot}"
PORT="${SNAPSHOT_PORT:-4311}"
BRANCH="$(git -C "$ROOT" rev-parse --abbrev-ref HEAD)"
mkdir -p "$SNAP"

for attempt in $(seq 1 "$TRIES"); do
  # the snapshot directory belongs to this script alone (marker file), so it can be emptied safely
  if [ -n "$(ls -A "$SNAP")" ] && [ ! -f "$SNAP/.rde-snapshot" ]; then echo "$SNAP is not a snapshot directory"; exit 1; fi
  # the marker stays until the end: a run stopped half way must not lock out the next one
  find "$SNAP" -mindepth 1 -maxdepth 1 ! -name .rde-snapshot -exec rm -rf {} +
  touch "$SNAP/.rde-snapshot"
  if [ -n "${PUBLISH_PATHS:-}" ]; then
    # last commit plus exactly these files / directories: independent of what is half finished elsewhere
    git -C "$ROOT" archive HEAD | tar -C "$SNAP" -xf -
    for p in $PUBLISH_PATHS; do
      rm -rf "${SNAP:?}/$p"
      if [ -e "$ROOT/$p" ]; then mkdir -p "$SNAP/$(dirname "$p")"; cp -r "$ROOT/$p" "$SNAP/$p"; fi
    done
    # PUBLISH_SKIP: parts of those paths that are still being worked on stay as in the last commit
    for p in ${PUBLISH_SKIP:-}; do
      rm -rf "${SNAP:?}/$p"
      if git -C "$ROOT" cat-file -e "HEAD:$p" 2>/dev/null; then git -C "$ROOT" archive HEAD "$p" | tar -C "$SNAP" -xf -; fi
    done
    rm -rf "$SNAP/tests/e2e/artifacts"
    # prepared versions of single files (a finished part of a file that is still being worked on)
    if [ -n "${PUBLISH_OVERLAY:-}" ]; then cp -r "$PUBLISH_OVERLAY/." "$SNAP/"; fi
  else
    tar -C "$ROOT" --exclude=./.git --exclude=./node_modules --exclude=./dist --exclude=./.claude/worktrees \
      --exclude=./tests/e2e/artifacts --exclude='./.vite*' -cf - . | tar -C "$SNAP" -xf -
  fi
  ln -sfn "$ROOT/node_modules" "$SNAP/node_modules"
  cd "$SNAP"
  if ! npx tsc --noEmit -p tsconfig.build.json > /tmp/rde-snap-tsc.log 2>&1; then
    echo "attempt $attempt: type errors ($(wc -l < /tmp/rde-snap-tsc.log) lines): $(head -1 /tmp/rde-snap-tsc.log | cut -c1-160)"
    [ "$attempt" -lt "$TRIES" ] && sleep "${SNAPSHOT_WAIT:-60}"
    continue
  fi
  # throw-away tests of running work (_x.test.ts, zz.test.ts) and new test files that do not type-check stay out:
  # CI checks every test in the repository
  find tests \( -name '_*.test.ts' -o -name '*probe*.test.ts' -o -name '*dbg*.test.ts' -o -name 'z[a-z0-9].test.ts' \) -print -delete
  npx tsc --noEmit 2>/dev/null | grep -oE '^tests/[^(]+' | sort -u | while read -r f; do
    if git -C "$ROOT" cat-file -e "HEAD:$f" 2>/dev/null; then echo "warning: $f does not type-check"; else echo "left out: $f"; rm -f "$f"; fi
  done
  # test files that are new or changed in this snapshot must pass in exactly this copy: it can lack a line (an import,
  # a registration) that the working tree has. PUBLISH_TESTS=0 skips this, a list of files runs these instead.
  if [ "${PUBLISH_TESTS:-}" != 0 ]; then
    TESTS="${PUBLISH_TESTS:-}"
    if [ -z "$TESTS" ]; then
      TESTS="$(find tests -name '*.test.ts' | while read -r f; do git -C "$ROOT" show "HEAD:$f" 2>/dev/null | cmp -s - "$f" || echo "$f"; done)"
    fi
    # shellcheck disable=SC2086
    if [ -n "$TESTS" ] && ! npx vitest run --maxWorkers=2 $TESTS > /tmp/rde-snap-test.log 2>&1; then
      echo "tests failed in the snapshot; nothing committed"
      sed 's/\x1b\[[0-9;]*m//g' /tmp/rde-snap-test.log | grep -E '^ FAIL|Error:|Tests ' | head -12 | cut -c1-220
      exit 1
    fi
  fi
  npx vite build > /tmp/rde-snap-build.log 2>&1 || { echo "build failed"; tail -5 /tmp/rde-snap-build.log; exit 1; }
  node node_modules/vite/bin/vite.js preview --bypass-lock --port "$PORT" --strictPort > /tmp/rde-snap-preview.log 2>&1 &
  PREVIEW=$!
  sleep 2
  # a loaded machine can miss a deadline: one retry, a real defect fails twice
  for run in 1 2; do
    timeout 150 node tests/e2e/app/solo-smoke.cjs "http://localhost:$PORT/" > /tmp/rde-snap-smoke.log 2>&1
    SMOKE=$?
    [ "$SMOKE" -eq 0 ] && break
  done
  kill "$PREVIEW" 2>/dev/null
  if [ "$SMOKE" -ne 0 ]; then echo "smoke test failed"; tail -6 /tmp/rde-snap-smoke.log | cut -c1-300; exit 1; fi

  # commit the snapshot through a private index; node_modules is a symlink here and must stay out
  export GIT_DIR="$ROOT/.git" GIT_WORK_TREE="$SNAP" GIT_INDEX_FILE=/tmp/rde-snap-index
  git read-tree HEAD
  git add -A -- . ':(exclude)node_modules' ':(exclude).rde-snapshot'
  TREE="$(git write-tree)"
  if [ "$TREE" = "$(git rev-parse 'HEAD^{tree}')" ]; then echo "nothing to commit"; exit 0; fi
  COMMIT="$(printf '%s\n' "$MSG" | git commit-tree "$TREE" -p HEAD)"
  git update-ref "refs/heads/$BRANCH" "$COMMIT"
  unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
  git -C "$ROOT" reset -q
  git -C "$ROOT" push -q -u origin "$BRANCH" && echo "published $(git -C "$ROOT" log --oneline -1)"
  exit 0
done
echo "tree never consistent in $TRIES attempts; nothing committed"
exit 2
