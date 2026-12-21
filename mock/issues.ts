import type { LiveIssue } from "@codeladder/types";

type Row = [
  id: string, repo: string, n: number, title: string, labels: string[], skills: string[], language: string,
  match: number, reason: string, closesGap: string | null, resp: LiveIssue["repoResponsiveness"], comments: number,
];

const rows: Row[] = [
  ["i1", "tinyshop/cart-utils", 58, "Add 'buy X get Y free' discount type", ["good first issue", "enhancement"], ["TypeScript", "Unit testing"], "TypeScript", 94, "You've fixed 2 discount bugs in this exact file; maintainers merge within 2 days.", null, "fast", 3],
  ["i2", "readable-dates/readable-dates", 245, "relative() should say 'yesterday' instead of '1 day ago'", ["good first issue"], ["TypeScript", "Unit testing"], "TypeScript", 89, "Matches your merged PRs in this repo; small, well-specified change.", null, "fast", 5],
  ["i3", "fieldnotes/sensor-api", 88, "Add pagination to GET /devices", ["good first issue", "api"], ["FastAPI", "SQL", "Python"], "Python", 82, "Closes your SQL gap with a guided, test-covered change.", "SQL", "steady", 2],
  ["i4", "kitchen-ui/kitchen", 355, "Add aria-describedby to Tooltip trigger", ["good first issue", "a11y"], ["React", "Accessibility"], "TypeScript", 80, "Uses your verified Accessibility skill in React.", null, "fast", 4],
  ["i5", "pyquiz/quizkit", 120, "Export results as CSV with UTF-8 BOM", ["help wanted"], ["Python"], "Python", 76, "Builds Python from Beginner to Working.", "Python", "steady", 1],
  ["i6", "openmess/menu-bot", 47, "Dockerfile: run as non-root user", ["good first issue", "docker"], ["Docker", "Linux shell"], "Dockerfile", 74, "Closes your Docker gap — the most common Rung 4 requirement.", "Docker", "steady", 2],
  ["i7", "kitchen-ui/kitchen", 361, "Docs: add example for controlled Tabs", ["documentation", "good first issue"], ["React", "Documentation"], "MDX", 72, "Quick docs win; strengthens Documentation.", "Documentation", "fast", 0],
  ["i8", "fieldnotes/sensor-api", 92, "Log request IDs in error responses", ["help wanted"], ["FastAPI", "Logging & monitoring"], "Python", 69, "Touches logging, which Rung 4 projects expect.", "Logging & monitoring", "steady", 1],
  ["i9", "readable-dates/readable-dates", 251, "Add Hindi (hi-IN) locale strings", ["good first issue", "i18n"], ["TypeScript"], "TypeScript", 67, "Familiar repo; mostly data entry plus tests.", null, "fast", 6],
  ["i10", "chartlet/chartlet", 133, "Bar chart labels overlap on narrow screens", ["good first issue", "bug"], ["Data visualisation", "React"], "TypeScript", 65, "Starts your Data visualisation skill, needed for Team Sprout.", "Data visualisation", "steady", 3],
  ["i11", "openmess/menu-bot", 52, "GitHub Action to run tests on PRs", ["help wanted", "ci"], ["CI/CD"], "YAML", 61, "Closes your CI/CD gap with a 20-line workflow.", "CI/CD", "slow", 1],
  ["i12", "pgtiny/pgtiny", 77, "Add --dry-run flag to migrate command", ["good first issue"], ["PostgreSQL", "Node.js"], "TypeScript", 58, "Closes PostgreSQL gap; CLI code is easy to follow.", "PostgreSQL", "steady", 2],
  ["i13", "chartlet/chartlet", 140, "Tooltip shows NaN for null values", ["bug", "good first issue"], ["Data visualisation", "TypeScript"], "TypeScript", 57, "Debugging-heavy; good use of your verified Debugging skill.", "Data visualisation", "steady", 2],
  ["i14", "studynotes/flashcards", 19, "Dark mode colours fail contrast check", ["a11y", "good first issue"], ["Accessibility", "HTML & CSS"], "CSS", 55, "Matches verified Accessibility; repo is slow to review.", null, "slow", 0],
  ["i15", "gojot/gojot", 66, "Add `jot search --tag` filter", ["good first issue"], ["Go"], "Go", 41, "New language for you — stretch goal.", null, "steady", 1],
  ["i16", "pgtiny/pgtiny", 81, "Document connection-string env vars", ["documentation"], ["Documentation", "PostgreSQL"], "Markdown", 52, "Easy docs change in a Postgres tool.", "Documentation", "steady", 0],
  ["i17", "fieldnotes/sensor-api", 97, "Add Redis cache for /stats", ["help wanted"], ["Redis", "FastAPI"], "Python", 47, "Introduces Redis; medium effort.", "Redis", "steady", 3],
  ["i18", "kitchen-ui/kitchen", 370, "Combobox: support async options", ["help wanted"], ["React", "TypeScript"], "TypeScript", 63, "Bigger React change; good next step after i4.", null, "fast", 7],
  ["i19", "openmess/menu-bot", 58, "Handle Telegram rate-limit (429) with retry", ["good first issue"], ["Node.js", "REST APIs"], "JavaScript", 60, "Closes your Node.js gap; mirrors the Nimbus retries task.", "Node.js", "slow", 2],
  ["i20", "studynotes/flashcards", 24, "Keyboard shortcuts for next/prev card", ["good first issue", "a11y"], ["JavaScript", "Accessibility"], "JavaScript", 71, "Same pattern as your Pixelforge keyboard-nav task.", null, "slow", 1],
];

/** 20 live good-first issues, pre-ranked for Aarav (the AI service re-ranks per student). */
export const liveIssues: LiveIssue[] = rows
  .map(([id, repo, issueNumber, title, labels, skills, language, matchPercent, reason, closesGap, repoResponsiveness, comments]) => ({
    id,
    repo,
    issueNumber,
    title,
    body: `${title}.\n\nContext: this has been requested by several users. A maintainer has confirmed the approach in the comments — keep the change small and add a test.\n\nAcceptance:\n- Behaviour described above works\n- Existing tests pass\n- New test covers the change`,
    labels,
    skills,
    language,
    url: `https://github.com/${repo}/issues/${issueNumber}`,
    matchPercent,
    reason,
    closesGap,
    repoResponsiveness,
    comments,
    lastSynced: "2026-12-21T06:00:00Z",
  }))
  .sort((a, b) => b.matchPercent - a.matchPercent);
