#!/usr/bin/env bash
# This script prepares a local repository by checking out a specific
# historical commit and provides an interactive loop to reset to that state.

set -euo pipefail

# --- Script Functions ---
print_header() {
    echo ""
    echo "--- $1 ---"
    echo ""
}

# --- Main Script Logic ---

# 1. Check for required arguments
if [ "$#" -ne 3 ]; then
    echo "Usage: $0 <project_name> <issue_fix_message> <approx_date_YYYY-MM-DD>"
    echo "Example: $0 django \"Fixes CVE-2023-12345\" \"2023-10-20\""
    exit 1
fi

PROJECT_NAME="$1"
ISSUE_MESSAGE="$2"
APPROX_DATE="$3"
PROJECT_DIR="./${PROJECT_NAME}"

if [ ! -d "$PROJECT_DIR" ]; then
    echo "Error: Project directory not found at '${PROJECT_DIR}'"
    exit 1
fi

# 2. Clean Slate
print_header "Step 1: Cleaning workspace for project: ${PROJECT_NAME}"
(
    cd "$PROJECT_DIR"
    git fetch origin
    PRIMARY_BRANCH=$(git symbolic-ref refs/remotes/origin/HEAD | sed 's@^refs/remotes/origin/@@')
    git checkout "$PRIMARY_BRANCH"
    git reset --hard "origin/${PRIMARY_BRANCH}"
    git pull
)
echo "Repository cleaned and updated."

# 3. Find the Target Commit
print_header "Step 2: Finding target commit"
TARGET_COMMIT=$(./find_parent.sh "$PROJECT_DIR" "$ISSUE_MESSAGE" "$APPROX_DATE")
echo "Found target commit to work from: ${TARGET_COMMIT}"

# 4. Initial checkout of the target commit
print_header "Step 3: Checking out target commit"
(cd "$PROJECT_DIR" && git reset --hard "$TARGET_COMMIT")
echo "✅ Repository is now at the target commit."


# 5. Interactive Loop for resetting the repository
print_header "Step 4: Ready for manual work"
echo "You can now apply patches and work in the '${PROJECT_DIR}' directory."

while true; do
    echo ""
    read -p "Choose an option: [r]eset repo to target commit, or [q]uit: " choice

    case "$choice" in
        [Rr]* )
            echo "Resetting repository to ${TARGET_COMMIT}..."
            (cd "$PROJECT_DIR" && git reset --hard "$TARGET_COMMIT")
            echo "Repo has been reset."
            ;;
        [Qq]* )
            echo "Exiting."
            break
            ;;
        * )
            echo "Invalid option. Please enter r or q."
            ;;
    esac
done