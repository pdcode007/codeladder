import * as M from "@codeladder/mock";
import type {
  Applicant,
  ApplicantsResponse,
  ApplyRequest,
  Difficulty,
  Problem,
  ProblemCard,
  ProblemType,
  Rating,
  RatingRequest,
  RatingResponse,
  Rung,
  SessionUser,
  StudentSkill,
  Submission,
} from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { problemInclude, toProblem } from "../mappers";
import { newId, store } from "../mock-store";
import { db } from "../prisma";
import { mockSkills, mockStudent } from "./student";
import { notify } from "./notifications";

const PROPOSAL_MAX = 1500;
const LEVEL_VALUE = { Beginner: 0.5, Working: 0.8, Strong: 1 } as const;

/* ------------------------------------------------------------------ helpers */

/** Which company does this user act for? (mock: Nimbus Labs; real: CompanyMember row) */
async function companyIdFor(user: SessionUser): Promise<string | null> {
  if (env.useMocks) return user.role === "company" || user.role === "admin" ? M.demoCompanyId : null;
  const m = await db().companyMember.findUnique({ where: { userId: user.id } });
  return m?.companyId ?? null;
}

async function requireOwnProblem(user: SessionUser, problemId: string): Promise<Problem> {
  const p = await getProblemRaw(problemId);
  if (user.role === "admin") return p;
  const cid = await companyIdFor(user);
  if (!cid || cid !== p.companyId) throw forbidden("This problem belongs to another company.");
  return p;
}

async function getProblemRaw(id: string): Promise<Problem> {
  if (env.useMocks) {
    const p = store().problems.find((x) => x.id === id);
    if (!p) throw notFound("Problem");
    return { ...p, applicantsCount: store().applications.filter((a) => a.problemId === id).length };
  }
  const row = await db().problem.findUnique({ where: { id }, include: problemInclude });
  if (!row) throw notFound("Problem");
  return toProblem(row);
}

function minRungFor(type: ProblemType): Rung {
  return type === "project" ? 4 : 3;
}

async function studentRung(userId: string): Promise<number> {
  if (env.useMocks) return store().currentRung[userId] ?? 0;
  const p = await db().studentProfile.findUnique({ where: { userId } });
  return p?.currentRung ?? 0;
}

function sanitizeCard(card: ProblemCard): ProblemCard {
  return {
    ...card,
    title: card.title.trim().slice(0, 140),
    deliverables: card.deliverables.map((d) => d.trim()).filter(Boolean).slice(0, 12),
    skills: card.skills.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), weight: Math.min(1, Math.max(0, s.weight)) })),
  };
}

/* ------------------------------------------------------------------ list / get */

/** Students see open problems (locked when their rung is too low); companies see their own. */
export async function listProblems(user: SessionUser): Promise<Problem[]> {
  if (user.role === "company") {
    const cid = await companyIdFor(user);
    if (env.useMocks) return store().problems.filter((p) => p.companyId === cid).map((p) => ({ ...p, applicantsCount: store().applications.filter((a) => a.problemId === p.id).length }));
    const rows = await db().problem.findMany({ where: { companyId: cid ?? "-" }, include: problemInclude, orderBy: { createdAt: "desc" } });
    return rows.map(toProblem);
  }

  const rung = await studentRung(user.id);
  let problems: Problem[];
  let status: Map<string, Problem["applicationStatus"]>;
  let subs: Map<string, string>;
  if (env.useMocks) {
    problems = store().problems.filter((p) => p.status !== "draft").map((p) => ({ ...p, applicantsCount: store().applications.filter((a) => a.problemId === p.id).length }));
    status = new Map(store().applications.filter((a) => a.studentId === user.id).map((a) => [a.problemId, a.status]));
    subs = new Map(store().submissions.filter((s) => s.studentId === user.id).map((s) => [s.problemId, s.id]));
  } else {
    const rows = await db().problem.findMany({ where: { status: { not: "draft" } }, include: problemInclude, orderBy: { createdAt: "desc" } });
    problems = rows.map(toProblem);
    const apps = await db().application.findMany({ where: { studentId: user.id }, select: { problemId: true, status: true } });
    status = new Map(apps.map((a) => [a.problemId, a.status]));
    const ss = await db().submission.findMany({ where: { studentId: user.id }, select: { problemId: true, id: true } });
    subs = new Map(ss.map((x) => [x.problemId, x.id]));
  }
  return problems.map((p) => ({ ...p, locked: rung < p.minRung, applied: status.has(p.id), applicationStatus: status.get(p.id) ?? null, submissionId: subs.get(p.id) ?? null }));
}

export async function getProblem(user: SessionUser, id: string): Promise<Problem> {
  const p = await getProblemRaw(id);
  if (user.role === "student") {
    if (p.status === "draft") throw notFound("Problem");
    const rung = await studentRung(user.id);
    const applied = env.useMocks
      ? store().applications.some((a) => a.problemId === id && a.studentId === user.id)
      : Boolean(await db().application.findFirst({ where: { problemId: id, studentId: user.id } }));
    return { ...p, locked: rung < p.minRung, applied };
  }
  return p;
}

/* ------------------------------------------------------------------ F11: post a problem */

export async function draftProblem(user: SessionUser, body: { rawText?: string; type?: ProblemType; pdfBase64?: string }): Promise<Problem> {
  const rawText = (body.rawText ?? "").trim();
  const type: ProblemType = body.type === "project" ? "project" : "micro_task";
  if (!rawText && !body.pdfBase64) throw badRequest("Describe the problem, or attach a PDF.");
  if (rawText.length > 20_000) throw badRequest("Please keep the description under 20,000 characters.");
  if (body.pdfBase64 && body.pdfBase64.length > 8_000_000) throw badRequest("The PDF is too large (max ~6 MB).");
  const companyId = await companyIdFor(user);
  if (!companyId) throw forbidden("Only company accounts can post problems.");

  let card: ProblemCard;
  let minRung: Rung;
  if (env.useMocks) {
    // H1: a fixed, realistic card. The real AI service returns one built from the text.
    card = { ...(M.problems.find((p) => p.id === "p7")?.card ?? M.problems[0].card) };
    if (rawText) card.title = rawText.split(/[.\n]/)[0].slice(0, 80) || card.title;
    minRung = minRungFor(type);
  } else {
    const known = (await db().skill.findMany({ select: { name: true } })).map((s) => s.name);
    const res = await aiPost("/problems/structure", { rawText, pdfBase64: body.pdfBase64 ?? null, type, knownSkills: known }, { userId: user.id });
    card = res.card as ProblemCard;
    minRung = Math.max(res.minRung, minRungFor(type)) as Rung;
  }
  card = sanitizeCard(card);

  if (env.useMocks) {
    const company = M.companies.find((c) => c.id === companyId)!;
    const p: Problem = {
      id: newId("p"),
      companyId,
      companyName: company.name,
      title: card.title,
      rawText: rawText || "(from PDF)",
      card,
      type,
      minRung,
      difficulty: card.difficulty,
      status: "draft",
      applicantsCount: 0,
      createdAt: new Date().toISOString(),
    };
    store().problems.unshift(p);
    return p;
  }
  const row = await db().problem.create({
    data: { companyId, title: card.title, rawText: rawText || "(from PDF)", card: card as unknown as object, skills: card.skills as unknown as object, type, minRung, difficulty: card.difficulty },
    include: problemInclude,
  });
  return toProblem(row);
}

/** Edit the card before publishing; overriding difficulty is allowed and remembered. */
export async function updateProblem(user: SessionUser, id: string, body: { card?: ProblemCard; type?: ProblemType; difficulty?: Difficulty }): Promise<Problem> {
  const p = await requireOwnProblem(user, id);
  const card = body.card ? sanitizeCard({ ...p.card, ...body.card }) : p.card;
  const type = body.type ?? p.type;
  let difficulty = body.difficulty ?? card.difficulty;
  let overridden = Boolean(body.difficulty);

  // Card changed but no manual override → re-estimate with the rubric (always real logic).
  if (body.card && !body.difficulty) {
    try {
      const est = await aiPost("/problems/difficulty", { skills: card.skills, deliverables: card.deliverables, timeline: card.timeline, type }, { userId: user.id, timeoutMs: 10_000 });
      difficulty = est.difficulty as Difficulty;
      card.difficultyReason = est.reason;
      overridden = false;
    } catch {
      /* AI service down: keep what we have */
    }
  }
  card.difficulty = difficulty;
  const minRung = Math.max(p.minRung, minRungFor(type)) as Rung;

  if (env.useMocks) {
    const row = store().problems.find((x) => x.id === id)!;
    Object.assign(row, { card, type, difficulty, title: card.title, minRung });
    return getProblemRaw(id);
  }
  const row = await db().problem.update({
    where: { id },
    data: { card: card as unknown as object, skills: card.skills as unknown as object, title: card.title, type, difficulty, difficultyOverridden: overridden, minRung },
    include: problemInclude,
  });
  return toProblem(row);
}

export async function publishProblem(user: SessionUser, id: string): Promise<Problem> {
  const p = await requireOwnProblem(user, id);
  if (p.status !== "draft") throw conflict("This problem is already published.");
  if (!p.card.deliverables.length || !p.card.skills.length) throw badRequest("Add at least one deliverable and one skill before publishing.");
  if (env.useMocks) {
    store().problems.find((x) => x.id === id)!.status = "open";
    return getProblemRaw(id);
  }
  return toProblem(await db().problem.update({ where: { id }, data: { status: "open" }, include: problemInclude }));
}

/* ------------------------------------------------------------------ F12: apply */

export async function applyToProblem(user: SessionUser, problemId: string, body: ApplyRequest): Promise<{ applicationId: string }> {
  const proposal = (body.proposal ?? "").trim();
  if (proposal.length < 40) throw badRequest("Write at least a couple of sentences about how you'd approach it.");
  if (proposal.length > PROPOSAL_MAX) throw badRequest(`Keep your proposal under ${PROPOSAL_MAX} characters.`);
  const p = await getProblemRaw(problemId);
  if (p.status !== "open") throw conflict("This problem isn't taking applications.");
  const rung = await studentRung(user.id);
  if (rung < p.minRung) throw forbidden(`This needs Rung ${p.minRung}. You're on Rung ${rung}.`);

  if (env.useMocks) {
    if (store().applications.some((a) => a.problemId === problemId && a.studentId === user.id)) throw conflict("You've already applied.");
    const applicationId = newId("ap");
    store().applications.push({ applicationId, problemId, studentId: user.id, proposal, matchScore: 0, reasons: [], verifiedSkills: [], status: "pending", pastRating: null });
    return { applicationId };
  }
  const exists = await db().application.findUnique({ where: { problemId_studentId: { problemId, studentId: user.id } } });
  if (exists) throw conflict("You've already applied.");
  const row = await db().application.create({ data: { problemId, studentId: user.id, teamId: body.teamId ?? null, proposal } });
  return { applicationId: row.id };
}

/* ------------------------------------------------------------------ F13: ranked applicants */

/** Same weights as the AI service (0.4 coverage, 0.2 difficulty fit, 0.15 ratings; similarity approximated). */
function mockRank(problem: Problem, apps: typeof M.applications): Applicant[] {
  const target = { Easy: 0.5, Medium: 0.8, Hard: 1 }[problem.difficulty];
  return apps
    .map((a) => {
      const s = mockStudent(a.studentId)!;
      const skills = mockSkills(a.studentId);
      let cov = 0;
      let total = 0;
      const verified: string[] = [];
      const matched: string[] = [];
      for (const ws of problem.card.skills) {
        total += ws.weight * 2;
        const have = skills.find((k) => k.name.toLowerCase() === ws.name.toLowerCase());
        if (!have) continue;
        cov += ws.weight * LEVEL_VALUE[have.level] * (have.verified ? 2 : 1);
        matched.push(ws.name);
        if (have.verified) verified.push(ws.name);
      }
      const coverage = total ? cov / total : 0;
      const levels = skills.map((k) => LEVEL_VALUE[k.level]);
      const avg = levels.length ? levels.reduce((x, y) => x + y, 0) / levels.length : 0.5;
      const fit = 1 - Math.min(1, Math.abs(avg - target) * 2);
      const words = new Set(problem.card.summary.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
      const overlap = a.proposal.toLowerCase().split(/\W+/).filter((w) => words.has(w)).length;
      const similarity = Math.min(1, overlap / 6);
      const rating = a.pastRating ? a.pastRating / 5 : 0.5;
      const score = 0.4 * coverage + 0.25 * similarity + 0.2 * fit + 0.15 * rating;
      const reasons = [
        verified.length ? `Verified in ${verified.slice(0, 3).join(", ")}` : matched.length ? `Has ${matched.slice(0, 3).join(", ")} (not yet verified)` : "Few of the required skills yet",
        a.pastRating ? `Past company rating ${a.pastRating.toFixed(1)}★` : "No company ratings yet",
        similarity > 0.4 ? "Proposal addresses the problem directly" : "Proposal is fairly general",
      ];
      return {
        applicationId: a.applicationId,
        student: { id: s.id, name: s.name, username: s.username, avatarUrl: s.avatarUrl, college: s.college, year: s.year, branch: s.branch, currentRung: s.currentRung },
        proposal: a.proposal,
        matchScore: Math.round(score * 100),
        reasons,
        verifiedSkills: verified,
        status: a.status,
        pastRating: a.pastRating,
      } satisfies Applicant;
    })
    .sort((x, y) => y.matchScore - x.matchScore);
}

export async function listApplicants(user: SessionUser, problemId: string): Promise<ApplicantsResponse> {
  const problem = await requireOwnProblem(user, problemId);
  if (env.useMocks) {
    const apps = store().applications.filter((a) => a.problemId === problemId);
    const ranked = mockRank(problem, apps);
    for (const r of ranked) {
      const a = apps.find((x) => x.applicationId === r.applicationId)!;
      a.matchScore = r.matchScore;
      a.reasons = r.reasons;
    }
    return { problem, applicants: ranked };
  }

  const apps = await db().application.findMany({
    where: { problemId, studentId: { not: null } },
    include: { student: { include: { studentProfile: true, college: true, skills: { include: { skill: true } }, ratings: true } } },
  });
  if (!apps.length) return { problem, applicants: [] };

  const pastRating = (rs: { stars: number }[]) => (rs.length ? rs.reduce((x, r) => x + r.stars, 0) / rs.length : null);
  const res = await aiPost(
    "/match/applicants",
    {
      problem: { title: problem.title, summary: problem.card.summary, skills: problem.card.skills, difficulty: problem.difficulty },
      applicants: apps.map((a) => ({
        applicationId: a.id,
        studentId: a.studentId!,
        name: a.student!.name ?? "",
        skills: a.student!.skills.map((k) => ({ name: k.skill.name, level: k.level, verified: k.verified })),
        proposal: a.proposal,
        pastRating: pastRating(a.student!.ratings),
      })),
    },
    { userId: user.id },
  );

  // Persist the score so the company sees the same order next time.
  await db().$transaction(res.ranked.map((r) => db().application.update({ where: { id: r.applicationId }, data: { matchScore: r.matchScore, reasons: r.reasons } })));

  const byId = new Map(apps.map((a) => [a.id, a]));
  const applicants: Applicant[] = res.ranked.map((r) => {
    const a = byId.get(r.applicationId)!;
    const u = a.student!;
    return {
      applicationId: a.id,
      student: {
        id: u.id,
        name: u.name ?? u.githubUsername ?? "Student",
        username: u.githubUsername ?? u.id,
        avatarUrl: u.image,
        college: u.college?.name ?? "",
        year: u.studentProfile?.year ?? 1,
        branch: u.studentProfile?.branch ?? "",
        currentRung: (u.studentProfile?.currentRung ?? 0) as Rung,
      },
      proposal: a.proposal,
      matchScore: r.matchScore,
      reasons: r.reasons,
      verifiedSkills: r.verifiedSkills,
      status: a.status,
      pastRating: pastRating(u.ratings),
    };
  });
  return { problem, applicants };
}

async function findApplication(applicationId: string) {
  if (env.useMocks) {
    const a = store().applications.find((x) => x.applicationId === applicationId);
    if (!a) throw notFound("Application");
    return { problemId: a.problemId, studentId: a.studentId };
  }
  const a = await db().application.findUnique({ where: { id: applicationId } });
  if (!a) throw notFound("Application");
  return { problemId: a.problemId, studentId: a.studentId };
}

export async function shortlistApplication(user: SessionUser, applicationId: string): Promise<{ ok: true }> {
  const a = await findApplication(applicationId);
  await requireOwnProblem(user, a.problemId);
  if (env.useMocks) {
    const row = store().applications.find((x) => x.applicationId === applicationId)!;
    row.status = row.status === "shortlisted" ? "pending" : "shortlisted";
    return { ok: true };
  }
  const row = await db().application.findUniqueOrThrow({ where: { id: applicationId } });
  await db().application.update({ where: { id: applicationId }, data: { status: row.status === "shortlisted" ? "pending" : "shortlisted" } });
  return { ok: true };
}

/** Accept one applicant (micro-task): others are told politely, problem moves to in progress. */
export async function acceptApplication(user: SessionUser, applicationId: string): Promise<{ ok: true }> {
  const a = await findApplication(applicationId);
  const problem = await requireOwnProblem(user, a.problemId);
  if (problem.status !== "open") throw conflict("This problem already has someone working on it.");

  if (env.useMocks) {
    for (const x of store().applications.filter((x) => x.problemId === a.problemId)) x.status = x.applicationId === applicationId ? "accepted" : "rejected";
    store().problems.find((p) => p.id === a.problemId)!.status = "in_progress";
  } else {
    await db().$transaction([
      db().application.updateMany({ where: { problemId: a.problemId, id: { not: applicationId } }, data: { status: "rejected" } }),
      db().application.update({ where: { id: applicationId }, data: { status: "accepted" } }),
      db().problem.update({ where: { id: a.problemId }, data: { status: "in_progress" } }),
    ]);
  }
  if (a.studentId) {
    await notify(a.studentId, { kind: "task_accepted", title: "You're in!", body: `${problem.companyName} accepted you for "${problem.title}".`, href: `/student/tasks?open=${problem.id}` });
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ submissions + F14 rating */

export async function submitWork(user: SessionUser, problemId: string, body: { summary?: string; prUrl?: string }): Promise<{ submissionId: string }> {
  const summary = (body.summary ?? "").trim();
  const prUrl = (body.prUrl ?? "").trim();
  if (summary.length < 30) throw badRequest("Describe what you changed in a few sentences.");
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(prUrl)) throw badRequest("Add the link to your pull request (https://github.com/owner/repo/pull/123).");
  const problem = await getProblemRaw(problemId);

  if (env.useMocks) {
    const accepted = store().applications.some((a) => a.problemId === problemId && a.studentId === user.id && a.status === "accepted");
    if (!accepted && user.role !== "admin") throw forbidden("You can submit only for work you've been accepted on.");
    const id = newId("r");
    store().submissions.push({ id, problemId, studentId: user.id, summary, prUrl, diff: "", submittedAt: new Date().toISOString(), explainBackPassed: false, rating: null });
    store().problems.find((p) => p.id === problemId)!.status = "review";
    return { submissionId: id };
  }
  const app = await db().application.findUnique({ where: { problemId_studentId: { problemId, studentId: user.id } } });
  const onTeam = await db().teamMember.findFirst({ where: { studentId: user.id, team: { problemId } } });
  if (app?.status !== "accepted" && !onTeam) throw forbidden("You can submit only for work you've been accepted on.");
  const m = prUrl.match(/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/)!;
  const { pullRequestDiff } = await import("../github");
  const diff = await pullRequestDiff(m[1], Number(m[2])).catch(() => "");
  const row = await db().submission.create({ data: { problemId, studentId: user.id, summary, prUrl, diff } });
  if (problem.type === "micro_task") await db().problem.update({ where: { id: problemId }, data: { status: "review" } });
  return { submissionId: row.id };
}

export async function getSubmission(user: SessionUser, id: string): Promise<Submission> {
  if (env.useMocks) {
    const s = store().submissions.find((x) => x.id === id);
    if (!s) throw notFound("Submission");
    const problem = await getProblemRaw(s.problemId);
    if (user.role === "student" && s.studentId !== user.id) throw forbidden();
    const st = mockStudent(s.studentId)!;
    return { ...s, problem, student: { id: st.id, name: st.name, username: st.username }, rating: store().ratings.find((r) => r.problemId === s.problemId && r.studentId === s.studentId) ?? s.rating };
  }
  const s = await db().submission.findUnique({ where: { id }, include: { problem: { include: problemInclude }, student: true, rating: true } });
  if (!s) throw notFound("Submission");
  if (user.role === "student" && s.studentId !== user.id) throw forbidden();
  if (user.role === "company") await requireOwnProblem(user, s.problemId);
  const eb = s.explainBackId ? await db().explainBack.findUnique({ where: { id: s.explainBackId } }) : null;
  return {
    id: s.id,
    problem: toProblem(s.problem),
    student: { id: s.student.id, name: s.student.name ?? "Student", username: s.student.githubUsername ?? s.student.id },
    summary: s.summary,
    prUrl: s.prUrl,
    diff: s.diff,
    submittedAt: s.submittedAt.toISOString(),
    explainBackPassed: eb?.passed ?? false,
    rating: s.rating ? toRating(s.rating) : null,
  };
}

function toRating(r: { id: string; problemId: string; studentId: string; stars: number; feedback: string; hireInterest: boolean; createdAt: Date }): Rating {
  return { id: r.id, problemId: r.problemId, studentId: r.studentId, stars: r.stars, feedback: r.feedback, hireInterest: r.hireInterest, createdAt: r.createdAt.toISOString() };
}

/**
 * F14: company rates finished work. Adds private company_rating evidence, notifies the student,
 * and unlocks the next rung for related skills when stars ≥ 4 and the explain-back passed.
 */
export async function rateSubmission(user: SessionUser, body: RatingRequest): Promise<RatingResponse> {
  const stars = Math.round(Number(body.stars));
  if (!(stars >= 1 && stars <= 5)) throw badRequest("Pick 1 to 5 stars.");
  const feedback = (body.feedback ?? "").trim();
  if (feedback.length < 10) throw badRequest("Add a sentence of feedback — students learn the most from it.");
  const sub = await getSubmission(user, body.submissionId);
  const problem = await requireOwnProblem(user, sub.problem.id);
  if (sub.rating) throw conflict("This work has already been rated.");

  const related = problem.card.skills.filter((s) => s.weight >= 0.5).map((s) => s.name);
  const unlockedRung = Math.min(4, problem.minRung + 1) as Rung;
  const unlock = stars >= 4 && sub.explainBackPassed;
  const unlocked: RatingResponse["unlocked"] = [];

  let rating: Rating;
  if (env.useMocks) {
    rating = { id: newId("rt"), problemId: problem.id, studentId: sub.student.id, stars, feedback, hireInterest: Boolean(body.hireInterest), createdAt: new Date().toISOString() };
    store().ratings.push(rating);
    const row = store().submissions.find((s) => s.id === sub.id)!;
    row.rating = rating;
    const skills = store().studentSkills[sub.student.id] ?? [];
    for (const name of related) {
      const sk = M.skillByName(name);
      if (!sk) continue;
      store().evidence.unshift({ id: newId("e"), studentId: sub.student.id, skillId: sk.id, type: "company_rating", title: `${stars}★ from ${problem.companyName} — ${problem.title}`, url: null, score: stars * 20, isPrivate: true, verifiedBy: problem.companyName, createdAt: rating.createdAt });
      if (unlock) {
        const have = skills.find((k) => k.skillId === sk.id);
        if (have) have.rung = Math.max(have.rung, unlockedRung) as Rung;
        else skills.push({ skillId: sk.id, name: sk.name, group: sk.group, rung: unlockedRung, level: "Working", verified: true, evidenceCount: 1 } satisfies StudentSkill);
        unlocked.push({ skill: sk.name, rung: unlockedRung });
      }
    }
    store().studentSkills[sub.student.id] = skills;
    if (unlock) store().currentRung[sub.student.id] = Math.max(store().currentRung[sub.student.id] ?? 0, unlockedRung);
    store().problems.find((p) => p.id === problem.id)!.status = problem.type === "micro_task" ? "closed" : problem.status;
  } else {
    const row = await db().rating.create({ data: { problemId: problem.id, studentId: sub.student.id, submissionId: sub.id, stars, feedback, hireInterest: Boolean(body.hireInterest) } });
    rating = toRating(row);
    const skills = await db().skill.findMany({ where: { name: { in: related } } });
    for (const sk of skills) {
      await db().evidence.create({ data: { studentId: sub.student.id, skillId: sk.id, type: "company_rating", title: `${stars}★ from ${problem.companyName} — ${problem.title}`, score: stars * 20, isPrivate: true, verifiedBy: problem.companyName } });
      if (unlock) {
        const existing = await db().studentSkill.findUnique({ where: { studentId_skillId: { studentId: sub.student.id, skillId: sk.id } }, include: { skill: true } });
        await db().studentSkill.upsert({
          where: { studentId_skillId: { studentId: sub.student.id, skillId: sk.id } },
          create: { studentId: sub.student.id, skillId: sk.id, rung: unlockedRung, level: "Working", verified: true },
          update: { rung: Math.max(existing?.rung ?? 0, unlockedRung), verified: true },
        });
        unlocked.push({ skill: sk.name, rung: unlockedRung });
      }
    }
    if (unlock) {
      const prof = await db().studentProfile.findUnique({ where: { userId: sub.student.id } });
      if ((prof?.currentRung ?? 0) < unlockedRung) await db().studentProfile.update({ where: { userId: sub.student.id }, data: { currentRung: unlockedRung } });
    }
    if (problem.type === "micro_task") await db().problem.update({ where: { id: problem.id }, data: { status: "closed" } });
  }

  await notify(sub.student.id, {
    kind: "rating_received",
    title: `${stars}★ from ${problem.companyName}`,
    body: unlocked.length ? `Great work — you unlocked Rung ${unlockedRung} in ${unlocked.map((u) => u.skill).join(", ")}.` : feedback.slice(0, 140),
    href: `/student/tasks?open=${problem.id}`,
  });
  return { rating, unlocked };
}

/** Helper used by dashboards. */
export async function pendingReviewsFor(companyId: string): Promise<{ id: string; problemTitle: string; studentName: string; submittedAt: string }[]> {
  if (env.useMocks) {
    return store()
      .submissions.filter((s) => !s.rating && store().problems.find((p) => p.id === s.problemId)?.companyId === companyId)
      .map((s) => ({ id: s.id, problemTitle: store().problems.find((p) => p.id === s.problemId)!.title, studentName: mockStudent(s.studentId)?.name ?? "Student", submittedAt: s.submittedAt }));
  }
  const rows = await db().submission.findMany({ where: { rating: null, problem: { companyId } }, include: { problem: true, student: true }, orderBy: { submittedAt: "desc" } });
  return rows.map((s) => ({ id: s.id, problemTitle: s.problem.title, studentName: s.student.name ?? "Student", submittedAt: s.submittedAt.toISOString() }));
}

export { companyIdFor };
