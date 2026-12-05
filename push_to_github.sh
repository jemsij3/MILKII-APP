#!/usr/bin/env bash
# Milkii App - GitHub Push Helper Script
# Run this script to push your local repository changes to GitHub.

echo "=========================================="
echo "Preparing to push Milkii App to GitHub..."
echo "=========================================="

# Check if remote 'origin' is set, prompt if not
if ! git remote get-url origin > /dev/null 2>&1; then
  echo "No remote 'origin' found."
  read -p "Enter your GitHub repository URL (e.g. https://github.com/jemsij3/MILKII-APP.git): " repo_url
  if [ -n "$repo_url" ]; then
    git remote add origin "$repo_url"
  else
    echo "Error: Repository URL cannot be empty."
    exit 1
  fi
fi

# Ensure branch is main
git branch -M main

echo "Pushing code to GitHub (origin main)..."
git push -u origin main

if [ $? -eq 0 ]; then
  echo "=========================================="
  echo "Successfully pushed Milkii App to GitHub!"
  echo "=========================================="
else
  echo "=========================================="
  echo "Push failed. Please check your credentials or token."
  echo "=========================================="
fi
