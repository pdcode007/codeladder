import type { Lesson, SandboxReview } from "@codeladder/types";

type L = Omit<Lesson, "completedStepIds">;

/** Rung 1 lessons. In the real app these are Markdown files in apps/web/content/lessons. */
export const lessons: L[] = [
  {
    id: "l1",
    order: 1,
    title: "What are Git and GitHub?",
    summary: "Git keeps the history of your code. GitHub is where that history lives online so people can work together.",
    durationMinutes: 8,
    steps: [
      { id: "l1s1", title: "Git is a time machine for folders", body: "Every time you **commit**, Git saves a snapshot of your project. You can go back to any snapshot later.\n\nThink of it like save points in a game." },
      { id: "l1s2", title: "GitHub is Git + people", body: "GitHub stores your repository online. Other people can read it, copy it (**fork**), and suggest changes (**pull requests**)." },
      { id: "l1s3", title: "Check Git is installed", body: "Open a terminal and run the command below. You should see a version number.", command: "git --version" },
    ],
  },
  {
    id: "l2",
    order: 2,
    title: "Clone a repo and look around",
    summary: "Download a project to your laptop and find your way around it.",
    durationMinutes: 10,
    steps: [
      { id: "l2s1", title: "Clone the sandbox", body: "Cloning copies the repository, with its whole history, to your machine.", command: "git clone https://github.com/codeladder-sandbox/playground.git" },
      { id: "l2s2", title: "See the history", body: "Each line is a commit: an id, an author and a message.", command: "git log --oneline -5" },
      { id: "l2s3", title: "Read the README first", body: "The README tells you what the project does and how to run it. Always start there." },
    ],
  },
  {
    id: "l3",
    order: 3,
    title: "Branches: work without breaking main",
    summary: "Make your changes on a branch so main always works.",
    durationMinutes: 10,
    steps: [
      { id: "l3s1", title: "Why branches?", body: "`main` is the version everyone trusts. A branch is your own copy where you can experiment safely." },
      { id: "l3s2", title: "Create a branch", body: "Name it after what you're doing, like `fix/typo-in-readme`.", command: "git switch -c fix/typo-in-readme" },
      { id: "l3s3", title: "Check where you are", body: "The branch with a `*` is the one you're on.", command: "git branch" },
    ],
  },
  {
    id: "l4",
    order: 4,
    title: "Commits that tell a story",
    summary: "Small commits with clear messages make reviewers happy.",
    durationMinutes: 12,
    steps: [
      { id: "l4s1", title: "Stage your change", body: "Staging chooses which changes go into the next commit.", command: "git add README.md" },
      { id: "l4s2", title: "Write a good message", body: "Use the imperative mood and say *why*: `Fix typo in setup steps` beats `changes`.", command: "git commit -m \"Fix typo in setup steps\"" },
      { id: "l4s3", title: "One idea per commit", body: "If your message needs the word *and*, it's probably two commits." },
    ],
  },
  {
    id: "l5",
    order: 5,
    title: "Your first pull request",
    summary: "Push your branch and ask for your change to be merged.",
    durationMinutes: 15,
    steps: [
      { id: "l5s1", title: "Push your branch", body: "This uploads your branch to GitHub.", command: "git push -u origin fix/typo-in-readme" },
      { id: "l5s2", title: "Open the PR", body: "On GitHub, click **Compare & pull request**. Describe *what* changed and *why*." },
      { id: "l5s3", title: "Get a bot review", body: "In the sandbox repo, the CodeLadder bot reviews your PR within a minute: branch name, commit message and description." },
    ],
  },
  {
    id: "l6",
    order: 6,
    title: "Responding to review",
    summary: "Reviews are a conversation, not a grade.",
    durationMinutes: 10,
    steps: [
      { id: "l6s1", title: "Read every comment", body: "Reply to each one, even if it's just *Done in 3f2a1c*." },
      { id: "l6s2", title: "Push follow-up commits", body: "New commits on the same branch update the PR automatically.", command: "git commit -am \"Address review: clarify step 3\" && git push" },
      { id: "l6s3", title: "Say thanks", body: "Maintainers are volunteers. A thank-you goes a long way." },
    ],
  },
];

/** Aarav finished every Rung 1 lesson. */
export const lessonProgress: Record<string, string[]> = {
  s1: lessons.flatMap((l) => l.steps.map((s) => s.id)),
  s8: ["l1s1", "l1s2", "l1s3", "l2s1"],
};

export const sandboxRepoUrl = "https://github.com/codeladder-sandbox/playground";

export const sandboxReviews: Record<string, SandboxReview> = {
  s1: {
    prNumber: 19,
    prTitle: "Fix typo in setup steps",
    branch: "fix/typo-in-readme",
    url: "https://github.com/codeladder-sandbox/playground/pull/19",
    checks: [
      { label: "Branch name", passed: true, note: "`fix/typo-in-readme` says what the branch is for." },
      { label: "Commit message", passed: true, note: "Imperative mood and under 50 characters." },
      { label: "PR description", passed: false, note: "Add one line on *why* — e.g. new students got stuck at step 3." },
    ],
    comment:
      "Nice work, Aarav! 🎉 Your branch name and commit message are exactly what maintainers like to see. One small thing: the PR description says what changed but not why. Add a sentence about who this helps and you're ready for Rung 2.",
    createdAt: "2026-07-26T10:01:00Z",
  },
  s8: {
    prNumber: 31,
    prTitle: "changes",
    branch: "patch-1",
    url: "https://github.com/codeladder-sandbox/playground/pull/31",
    checks: [
      { label: "Branch name", passed: false, note: "`patch-1` doesn't say what the branch is for. Try `fix/readme-typo`." },
      { label: "Commit message", passed: false, note: "\"changes\" doesn't tell reviewers anything. Say what you fixed." },
      { label: "PR description", passed: false, note: "The description is empty. Add what changed and why." },
    ],
    comment: "Welcome, Ananya! You opened your first PR — that's the hardest part. 🙌 Three quick tweaks will make it look like a pro's PR; see the checks above.",
    createdAt: "2026-12-01T10:01:00Z",
  },
};
