import type { Skill, SkillGroup } from "@codeladder/types";

const s = (id: string, name: string, group: SkillGroup, aliases: string[] = []): Skill => ({ id, name, group, aliases });

/** 40 skills in 6 groups. */
export const skills: Skill[] = [
  // Git & GitHub (7)
  s("git-basics", "Git basics", "Git & GitHub", ["git", "commit", "clone"]),
  s("branching", "Branching", "Git & GitHub", ["branch", "checkout", "switch"]),
  s("pull-requests", "Pull requests", "Git & GitHub", ["pr", "pull request"]),
  s("code-review", "Code review", "Git & GitHub", ["review"]),
  s("merge-conflicts", "Merge conflicts", "Git & GitHub", ["conflict", "merge"]),
  s("github-issues", "GitHub Issues", "Git & GitHub", ["issues", "triage"]),
  s("git-rebase", "Rebase & history", "Git & GitHub", ["rebase", "squash"]),
  // Languages (7)
  s("javascript", "JavaScript", "Languages", ["js", "ecmascript"]),
  s("typescript", "TypeScript", "Languages", ["ts"]),
  s("python", "Python", "Languages", ["py"]),
  s("java", "Java", "Languages"),
  s("cpp", "C++", "Languages", ["c++", "cpp"]),
  s("go", "Go", "Languages", ["golang"]),
  s("sql", "SQL", "Languages", ["postgres sql", "queries"]),
  // Web (7)
  s("html-css", "HTML & CSS", "Web", ["html", "css"]),
  s("react", "React", "Web", ["reactjs", "jsx"]),
  s("nextjs", "Next.js", "Web", ["next"]),
  s("tailwind", "Tailwind CSS", "Web", ["tailwindcss"]),
  s("accessibility", "Accessibility", "Web", ["a11y", "aria"]),
  s("rest-apis", "REST APIs", "Web", ["rest", "http api"]),
  s("web-performance", "Web performance", "Web", ["lighthouse", "perf"]),
  // Backend & Data (7)
  s("nodejs", "Node.js", "Backend & Data", ["node"]),
  s("express", "Express", "Backend & Data", ["expressjs"]),
  s("fastapi", "FastAPI", "Backend & Data"),
  s("postgresql", "PostgreSQL", "Backend & Data", ["postgres", "pg"]),
  s("redis", "Redis", "Backend & Data"),
  s("data-modelling", "Data modelling", "Backend & Data", ["schema design"]),
  s("data-viz", "Data visualisation", "Backend & Data", ["charts", "dashboards"]),
  // DevOps & Tools (6)
  s("docker", "Docker", "DevOps & Tools", ["containers"]),
  s("ci-cd", "CI/CD", "DevOps & Tools", ["github actions", "pipelines"]),
  s("linux-shell", "Linux shell", "DevOps & Tools", ["bash", "terminal"]),
  s("cloud-deploy", "Cloud deploy", "DevOps & Tools", ["vercel", "render", "aws"]),
  s("observability", "Logging & monitoring", "DevOps & Tools", ["logs", "metrics"]),
  s("kubernetes", "Kubernetes", "DevOps & Tools", ["k8s"]),
  // Engineering practice (6)
  s("unit-testing", "Unit testing", "Engineering practice", ["tests", "jest", "vitest", "pytest"]),
  s("debugging", "Debugging", "Engineering practice"),
  s("documentation", "Documentation", "Engineering practice", ["docs", "readme"]),
  s("code-reading", "Reading unfamiliar code", "Engineering practice"),
  s("refactoring", "Refactoring", "Engineering practice", ["clean code"]),
  s("security-basics", "Security basics", "Engineering practice", ["owasp", "auth"]),
];

export const skillById = (id: string): Skill | undefined => skills.find((sk) => sk.id === id);
export const skillByName = (name: string): Skill | undefined =>
  skills.find((sk) => sk.name.toLowerCase() === name.toLowerCase() || sk.aliases.includes(name.toLowerCase()));
