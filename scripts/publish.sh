#!/usr/bin/env bash
# Publish only the validated output, never the source tree or test files.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test -s dist/index.html
source_commit=$(git rev-parse HEAD)
ref=refs/heads/gh-pages
remote=$(git ls-remote --heads origin "$ref")
parents=()
if [[ -n "$remote" ]]; then
  git fetch --no-tags --depth=1 origin "$ref"
  previous=$(git rev-parse FETCH_HEAD)
  if ! git cat-file -e "$previous:.snow-quiz" 2>/dev/null; then
    echo "Existing gh-pages is not managed by this project. Stopping." >&2
    exit 1
  fi
  parents=(-p "$previous")
fi
blob=$(git hash-object -w -- dist/index.html)
empty=$(git hash-object -w --stdin </dev/null)
tree=$(printf '100644 blob %s\tindex.html\n100644 blob %s\t.nojekyll\n100644 blob %s\t.snow-quiz\n' "$blob" "$empty" "$empty" | git mktree)
if [[ -n "$remote" ]] && [[ "$tree" == "$(git rev-parse "$previous^{tree}")" ]]; then
  echo "gh-pages already up to date"
  exit 0
fi
commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$tree" "${parents[@]}" -m "Build $source_commit")
git push origin "$commit:$ref"
