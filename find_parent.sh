#!/usr/bin/env zsh
set -euo pipefail

echo "--- RUNNING DEBUG SCRIPT VERSION ---" >&2

if [ "$#" -ne 3 ]; then
    echo "Usage: $0 <path_to_repo> <grep_pattern> <approx_date_YYYY-MM-DD>" >&2
    exit 1
fi

REPO_PATH="$1"
GREP_PATTERN="$2"
APPROX_DATE="$3"

echo "DEBUG: Grep Pattern = '${GREP_PATTERN}'" >&2

cd "$REPO_PATH"

START_DATE=$(date -d "$APPROX_DATE -1 month" +"%Y-%m-%d")
END_DATE=$(date -d "$APPROX_DATE +1 month" +"%Y-%m-%d")

echo "Searching for commit between ${START_DATE} and ${END_DATE}..." >&2

# --- Detect the default branch dynamically
default_branch_ref=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null || echo "")
if [[ -z "$default_branch_ref" ]]; then
    # fallback to main, then master if remote HEAD isn't set
    if git show-ref --verify --quiet refs/remotes/origin/main; then
        default_branch="main"
    elif git show-ref --verify --quiet refs/remotes/origin/master; then
        default_branch="master"
    else
        echo "Error: Could not determine default branch." >&2
        exit 1
    fi
else
    default_branch=${default_branch_ref##refs/remotes/origin/}
fi

echo "DEBUG: Using default branch = '${default_branch}'" >&2

# Step 1: Find the target commit.
match_sha=$(git log "origin/$default_branch" --grep="${GREP_PATTERN}" --after="$START_DATE" --before="$END_DATE" --format="%H" -n 1) || true

echo "DEBUG: Found match_sha = '${match_sha}'" >&2

if [[ -z "$match_sha" ]]; then
    echo "Error: Commit not found with pattern '${GREP_PATTERN}' in the specified date range." >&2
    exit 1
fi

# Step 2: Use git rev-parse to get the parent.
parent_sha=$(git rev-parse "${match_sha}~1")

echo "DEBUG: Calculated parent_sha from '${match_sha}~1' = '${parent_sha}'" >&2

if [[ -z "$parent_sha" ]]; then
    echo "Error: Could not find parent for commit ${match_sha}" >&2
    exit 1
fi

echo "DEBUG: Final script output will be '${parent_sha}'" >&2
echo "$parent_sha"
