import type { SkillCheckTask } from "@codeladder/types";

export const skillCheckTasks: Record<SkillCheckTask["variant"], SkillCheckTask> = {
  beginner: {
    id: "sc-beginner",
    variant: "beginner",
    title: "Fix the planted typo",
    instructions:
      "The practice repo's README says “Instal the dependancies”. Fork the repo, clone it, make a branch, fix both typos, commit, and open a pull request. We time each step — there's no penalty for being slow, it just tells us where to start you.",
    repoUrl: "https://github.com/codeladder-sandbox/skill-check",
    timeLimitMinutes: 20,
    steps: [
      { id: "fork", label: "Fork the practice repo", hint: "Click Fork at the top right of the repo page.", done: false },
      { id: "clone", label: "Clone your fork", hint: "git clone https://github.com/<you>/skill-check.git", done: false },
      { id: "branch", label: "Create a branch", hint: "git switch -c fix/readme-typos", done: false },
      { id: "edit", label: "Fix both typos in README.md", hint: "Search for “Instal” and “dependancies”.", done: false },
      { id: "commit", label: "Commit with a clear message", hint: "git commit -am \"Fix typos in install steps\"", done: false },
      { id: "pr", label: "Open a pull request", hint: "Push the branch, then click Compare & pull request.", done: false },
    ],
  },
  standard: {
    id: "sc-standard",
    variant: "standard",
    title: "Fix a failing test",
    instructions:
      "The practice repo has one failing test in `slugify()`. Fork, branch, fix the function (not the test), and open a PR that explains the root cause.",
    repoUrl: "https://github.com/codeladder-sandbox/skill-check",
    timeLimitMinutes: 30,
    steps: [
      { id: "fork", label: "Fork the practice repo", hint: "Fork from the repo page.", done: false },
      { id: "clone", label: "Clone and run the tests", hint: "npm install && npm test", done: false },
      { id: "branch", label: "Create a branch", hint: "git switch -c fix/slugify-unicode", done: false },
      { id: "edit", label: "Fix slugify() so the test passes", hint: "Look at how non-ASCII letters are handled.", done: false },
      { id: "commit", label: "Commit with a clear message", hint: "Say what and why.", done: false },
      { id: "pr", label: "Open a PR explaining the root cause", hint: "One paragraph is enough.", done: false },
    ],
  },
  advanced: {
    id: "sc-advanced",
    variant: "advanced",
    title: "Resolve a merge conflict and add a test",
    instructions:
      "Two branches in the practice repo change the same function. Rebase `feature/currency` onto main, resolve the conflict, add a test that covers both changes, and open a PR.",
    repoUrl: "https://github.com/codeladder-sandbox/skill-check",
    timeLimitMinutes: 40,
    steps: [
      { id: "fork", label: "Fork the practice repo", hint: "Fork from the repo page.", done: false },
      { id: "clone", label: "Clone and fetch all branches", hint: "git fetch --all", done: false },
      { id: "branch", label: "Rebase feature/currency onto main", hint: "git rebase main", done: false },
      { id: "edit", label: "Resolve the conflict + add a test", hint: "Keep both behaviours.", done: false },
      { id: "commit", label: "Continue the rebase", hint: "git rebase --continue", done: false },
      { id: "pr", label: "Open a PR", hint: "Describe how you resolved the conflict.", done: false },
    ],
  },
};
