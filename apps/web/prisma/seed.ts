/**
 * H3 seed: the same demo world as mock mode, written to Postgres.
 * Aarav (s1), 3 companies with users cu1–cu3, 4 mentors, an admin, 40 skills, 6 lessons,
 * 10 replay issues, 20 live issues, problems, applications, teams, milestones and summaries.
 *
 *   npm run seed         (idempotent: upserts everything)
 *   npm run reset        (drops the database, migrates, seeds)
 */
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import * as M from "@codeladder/mock";
import { PrismaClient } from "../generated/prisma/client";
import { loadLessons } from "../lib/content/lessons";

try {
  process.loadEnvFile(path.join(import.meta.dirname, "../../../.env"));
} catch {
  /* env comes from the shell */
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const json = <T,>(v: T) => v as unknown as object;
const handle = (url: string) => url.replace("https://github.com/", "");

async function main() {
  console.info("Seeding CodeLadder demo data…");

  // Skills
  for (const s of M.skills) {
    await db.skill.upsert({ where: { id: s.id }, create: { id: s.id, name: s.name, group: s.group, aliases: s.aliases }, update: { name: s.name, group: s.group, aliases: s.aliases } });
  }

  // Colleges + students
  const colleges = new Map<string, string>();
  for (const name of new Set(M.students.map((s) => s.college))) {
    const c = await db.college.upsert({ where: { name }, create: { name }, update: {} });
    colleges.set(name, c.id);
  }
  for (const s of M.students) {
    const gh = handle(s.githubUrl);
    await db.user.upsert({
      where: { id: s.id },
      create: { id: s.id, name: s.name, githubUsername: gh, role: "student", collegeId: colleges.get(s.college), createdAt: new Date(s.joinedAt) },
      update: { name: s.name, githubUsername: gh, collegeId: colleges.get(s.college) },
    });
    const profile = { year: s.year, branch: s.branch, bio: s.bio, currentRung: s.currentRung, onboardingAnswers: s.onboardingAnswers ? json(s.onboardingAnswers) : undefined, workStyle: json(s.workStyle), hoursPerWeek: s.hoursPerWeek, visibility: json(s.visibility) };
    await db.studentProfile.upsert({ where: { userId: s.id }, create: { userId: s.id, ...profile }, update: profile });
    for (const k of M.studentSkills[s.id] ?? []) {
      await db.studentSkill.upsert({
        where: { studentId_skillId: { studentId: s.id, skillId: k.skillId } },
        create: { studentId: s.id, skillId: k.skillId, rung: k.rung, level: k.level, verified: k.verified },
        update: { rung: k.rung, level: k.level, verified: k.verified },
      });
    }
  }
  for (const e of M.evidence) {
    const data = { studentId: e.studentId, skillId: e.skillId, type: e.type, title: e.title, url: e.url, score: e.score, isPrivate: e.isPrivate, verifiedBy: e.verifiedBy ?? null, createdAt: new Date(e.createdAt) };
    await db.evidence.upsert({ where: { id: e.id }, create: { id: e.id, ...data }, update: data });
  }

  // Companies + company users (cu1–cu3)
  for (const [i, c] of M.companies.entries()) {
    const data = { name: c.name, website: c.website, verified: c.verified, about: c.about, domain: c.domain };
    await db.company.upsert({ where: { id: c.id }, create: { id: c.id, ...data }, update: data });
    const uid = `cu${i + 1}`;
    await db.user.upsert({ where: { id: uid }, create: { id: uid, name: c.name, role: "company" }, update: { name: c.name, role: "company" } });
    await db.companyMember.upsert({ where: { userId: uid }, create: { userId: uid, companyId: c.id }, update: { companyId: c.id } });
  }

  // Mentors
  for (const m of M.mentors) {
    await db.user.upsert({ where: { id: m.id }, create: { id: m.id, name: m.name, role: "mentor" }, update: { name: m.name, role: "mentor" } });
    const data = { kind: m.kind, title: m.title ?? "", domain: m.domain, capacity: m.capacity };
    await db.mentorProfile.upsert({ where: { userId: m.id }, create: { userId: m.id, ...data }, update: data });
  }

  // Admin (also add your GitHub username to ADMIN_GITHUB_USERNAMES)
  await db.user.upsert({ where: { id: "admin" }, create: { id: "admin", name: "Demo admin", role: "admin" }, update: { role: "admin" } });

  // Lessons from Markdown
  for (const l of loadLessons(path.join(import.meta.dirname, "../content/lessons"))) {
    const data = { order: l.order, title: l.title, summary: l.summary, durationMinutes: l.durationMinutes, steps: json(l.steps) };
    await db.lesson.upsert({ where: { id: l.id }, create: { id: l.id, ...data }, update: data });
  }
  for (const [studentId, stepIds] of Object.entries(M.lessonProgress)) {
    for (const l of M.lessons) {
      const done = l.steps.filter((s) => stepIds.includes(s.id)).map((s) => s.id);
      if (!done.length) continue;
      await db.lessonProgress.upsert({ where: { studentId_lessonId: { studentId, lessonId: l.id } }, create: { studentId, lessonId: l.id, completedStepIds: done }, update: { completedStepIds: done } });
    }
  }

  // Replay issues (the demo repo has a real file snapshot + real diff)
  for (const r of M.replayIssues) {
    const isDemoRepo = r.repo === M.demoRepo;
    const data = {
      repo: r.repo,
      issueNumber: r.issueNumber,
      title: r.title,
      body: r.body,
      language: r.language,
      fixPrNumber: r.fixPrNumber,
      parentCommit: r.parentCommit,
      filesChanged: r.filesChanged,
      difficulty: r.difficulty,
      skills: r.skills,
      estimatedMinutes: r.estimatedMinutes,
      testCommand: r.testCommand,
      hints: r.hints,
      realDiff: r.id === "rp1" ? M.realFixDiff : "",
      image: isDemoRepo ? "codeladder/replay-cart-utils:latest" : "",
      files: json(isDemoRepo ? M.repoFiles : []),
    };
    await db.replayIssue.upsert({ where: { id: r.id }, create: { id: r.id, ...data }, update: data });
  }

  // Live issues
  for (const i of M.liveIssues) {
    const data = {
      repo: i.repo,
      issueNumber: i.issueNumber,
      title: i.title,
      body: i.body,
      labels: i.labels,
      skills: i.skills,
      language: i.language,
      url: i.url,
      comments: i.comments,
      repoMergesLast30d: i.repoResponsiveness === "fast" ? 20 : i.repoResponsiveness === "steady" ? 6 : 1,
      lastSynced: new Date(i.lastSynced),
    };
    await db.liveIssue.upsert({ where: { id: i.id }, create: { id: i.id, ...data }, update: data });
  }

  // Problems, applications, submissions
  for (const p of M.problems) {
    const data = { companyId: p.companyId, title: p.title, rawText: p.rawText, card: json(p.card), type: p.type, minRung: p.minRung, difficulty: p.difficulty, skills: json(p.card.skills), status: p.status, createdAt: new Date(p.createdAt) };
    await db.problem.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });
  }
  for (const a of M.applications) {
    const data = { problemId: a.problemId, studentId: a.studentId, proposal: a.proposal, matchScore: a.matchScore, reasons: a.reasons, status: a.status };
    await db.application.upsert({ where: { id: a.applicationId }, create: { id: a.applicationId, ...data }, update: data });
  }

  // Explain-backs (rubric stays server-side)
  for (const eb of M.explainBacks) {
    const questions = eb.questions.map((q) => ({ ...q, rubric: { keywords: M.explainBackRubric[q.id]?.keywords ?? [], expected: "", hint: M.explainBackRubric[q.id]?.hint ?? "" } }));
    const data = { studentId: "s1", sourceType: eb.sourceType, sourceId: eb.sourceId, sourceTitle: eb.sourceTitle, skill: eb.skill, diff: eb.diff, questions: json(questions), status: eb.status, attempts: eb.attempts };
    await db.explainBack.upsert({ where: { id: eb.id }, create: { id: eb.id, ...data }, update: data });
  }
  const passedEb = await db.explainBack.upsert({
    where: { id: "eb-r1" },
    create: { id: "eb-r1", studentId: "s1", sourceType: "pr", sourceId: "r1", sourceTitle: "nimbus-labs/invoices#88", skill: "TypeScript", diff: M.submissions[0].diff, questions: json([]), status: "passed", passed: true, attempts: 1 },
    update: {},
  });
  for (const s of M.submissions) {
    const data = { problemId: s.problemId, studentId: s.studentId, summary: s.summary, prUrl: s.prUrl, diff: s.diff, submittedAt: new Date(s.submittedAt), explainBackId: s.explainBackPassed ? passedEb.id : null };
    await db.submission.upsert({ where: { id: s.id }, create: { id: s.id, ...data }, update: data });
  }

  // Teams, members, milestones, summaries
  for (const t of M.teams) {
    const data = { name: t.name, problemId: t.problemId, repoUrl: t.repoUrl, facultyGuideId: t.facultyGuide.id || null, mentorId: t.mentor.id || null };
    await db.team.upsert({ where: { id: t.id }, create: { id: t.id, ...data }, update: data });
    for (const m of t.members) {
      await db.teamMember.upsert({ where: { teamId_studentId: { teamId: t.id, studentId: m.studentId } }, create: { teamId: t.id, studentId: m.studentId, role: m.role }, update: { role: m.role } });
    }
  }
  for (const m of M.milestones) {
    const data = { teamId: m.teamId, title: m.title, dueDate: new Date(m.dueDate), status: m.status, evidenceUrl: m.evidenceUrl, needsSignoff: m.needsSignoff, signedOff: m.signedOff };
    await db.milestone.upsert({ where: { id: m.id }, create: { id: m.id, ...data }, update: data });
  }
  for (const w of M.weeklySummaries) {
    await db.weeklySummary.upsert({ where: { teamId_weekOf: { teamId: w.teamId, weekOf: new Date(w.weekOf) } }, create: { teamId: w.teamId, weekOf: new Date(w.weekOf), lines: w.lines }, update: { lines: w.lines } });
  }

  // Notifications (mock inboxes: s1, c1 → cu1, m1)
  const inboxUser: Record<string, string> = { s1: "s1", c1: "cu1", m1: "m1" };
  for (const [inbox, list] of Object.entries(M.notifications)) {
    for (const n of list) {
      const data = { userId: inboxUser[inbox] ?? inbox, kind: n.kind, title: n.title, body: n.body, href: n.href, read: n.read, createdAt: new Date(n.createdAt) };
      await db.notification.upsert({ where: { id: n.id }, create: { id: n.id, ...data }, update: data });
    }
  }

  console.info("Done. Demo users: s1 (Aarav, student), cu1 (Nimbus Labs), m1 (Dr. Meera Iyer), admin.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
