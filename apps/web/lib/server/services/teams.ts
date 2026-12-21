import * as M from "@codeladder/mock";
import type {
  CompanyDashboard,
  MentorDashboard,
  Milestone,
  MilestoneCreateRequest,
  MilestoneUpdateRequest,
  SessionUser,
  Team,
  WeeklySummary,
  WorkStyle,
} from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest, forbidden, notFound } from "../errors";
import { teamInclude, toMilestone, toTeam } from "../mappers";
import { allMilestones, newId, store } from "../mock-store";
import { db } from "../prisma";
import { companyIdFor, listProblems, pendingReviewsFor } from "./problems";
import { mockSkills, mockStudent } from "./student";

/* ------------------------------------------------------------------ access */

function canSee(user: SessionUser, team: Team, companyId: string | null): boolean {
  if (user.role === "admin") return true;
  if (user.role === "student") return team.members.some((m) => m.studentId === user.id);
  if (user.role === "mentor") return team.facultyGuide.id === user.id || team.mentor.id === user.id;
  if (user.role === "company") {
    if (env.useMocks) return M.problems.find((p) => p.id === team.problemId)?.companyId === companyId || store().problems.find((p) => p.id === team.problemId)?.companyId === companyId;
    return true; // checked against problem.companyId by the caller in real mode
  }
  return false;
}

function mockTeam(id: string): Team {
  const t = store().teams.find((x) => x.id === id);
  if (!t) throw notFound("Team");
  const done = t.milestones.filter((m) => m.status === "done").length;
  return { ...t, progress: t.milestones.length ? Math.round((done / t.milestones.length) * 100) : 0 };
}

async function loadTeam(id: string): Promise<{ team: Team; companyId: string }> {
  if (env.useMocks) {
    const team = mockTeam(id);
    const companyId = store().problems.find((p) => p.id === team.problemId)?.companyId ?? "";
    return { team, companyId };
  }
  const row = await db().team.findUnique({ where: { id }, include: teamInclude });
  if (!row) throw notFound("Team");
  return { team: toTeam(row), companyId: row.problem.companyId };
}

/* ------------------------------------------------------------------ F17 team page */

export async function getTeam(user: SessionUser, id: string): Promise<Team> {
  const { team, companyId } = await loadTeam(id);
  const myCompany = user.role === "company" ? await companyIdFor(user) : null;
  if (!canSee(user, team, myCompany) || (user.role === "company" && myCompany !== companyId)) throw forbidden("You're not part of this team.");
  return team;
}

/** The student's current team, if any (used by the dashboard + sidebar). */
export async function myTeamId(userId: string): Promise<string | null> {
  if (env.useMocks) return store().teams.find((t) => t.members.some((m) => m.studentId === userId))?.id ?? null;
  const m = await db().teamMember.findFirst({ where: { studentId: userId }, orderBy: { team: { createdAt: "desc" } } });
  return m?.teamId ?? null;
}

export async function createMilestone(user: SessionUser, body: MilestoneCreateRequest): Promise<Milestone> {
  const title = (body.title ?? "").trim();
  if (title.length < 3) throw badRequest("Give the milestone a short title.");
  const due = new Date(body.dueDate);
  if (Number.isNaN(due.getTime())) throw badRequest("Pick a due date.");
  const team = await getTeam(user, body.teamId);
  if (user.role === "company") throw forbidden("Companies can view milestones but not add them.");

  if (env.useMocks) {
    const m: Milestone = { id: newId("ms"), teamId: team.id, title, dueDate: body.dueDate.slice(0, 10), status: "todo", evidenceUrl: null, needsSignoff: true, signedOff: false };
    store().teams.find((t) => t.id === team.id)!.milestones.push(m);
    return m;
  }
  return toMilestone(await db().milestone.create({ data: { teamId: team.id, title, dueDate: due, needsSignoff: true } }));
}

/**
 * Move a milestone (students), attach evidence, or sign it off (faculty guide / mentor only).
 * Sign-off requires the milestone to be done.
 */
export async function updateMilestone(user: SessionUser, id: string, body: MilestoneUpdateRequest): Promise<Milestone> {
  let current: Milestone | undefined;
  if (env.useMocks) current = allMilestones().find((m) => m.id === id);
  else {
    const row = await db().milestone.findUnique({ where: { id } });
    current = row ? toMilestone(row) : undefined;
  }
  if (!current) throw notFound("Milestone");
  const team = await getTeam(user, current.teamId);

  if (body.signedOff !== undefined) {
    const isGuide = user.role === "admin" || team.facultyGuide.id === user.id || team.mentor.id === user.id;
    if (!isGuide) throw forbidden("Only the team's guide or mentor can sign off milestones.");
    if (body.signedOff && (body.status ?? current.status) !== "done") throw badRequest("Mark the milestone done before signing it off.");
  }
  if (body.status && user.role === "company") throw forbidden();
  if (body.evidenceUrl && !/^https?:\/\//.test(body.evidenceUrl)) throw badRequest("Evidence must be a link.");

  const patch = {
    ...(body.status ? { status: body.status } : {}),
    ...(body.signedOff !== undefined ? { signedOff: body.signedOff } : {}),
    ...(body.evidenceUrl !== undefined ? { evidenceUrl: body.evidenceUrl } : {}),
  };
  // Moving a signed-off milestone back out of done clears the sign-off.
  if (body.status && body.status !== "done") Object.assign(patch, { signedOff: false });

  if (env.useMocks) {
    const m = allMilestones().find((x) => x.id === id)!;
    Object.assign(m, patch);
    return { ...m };
  }
  return toMilestone(await db().milestone.update({ where: { id }, data: patch }));
}

/* ------------------------------------------------------------------ F18 weekly summary */

function mondayOf(d = new Date()): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() - day + 1);
  return x.toISOString().slice(0, 10);
}

/** Regenerate this week's 5-line summary from GitHub activity (stored by the webhook) + milestones. */
export async function regenerateSummary(user: SessionUser | null, teamId: string): Promise<WeeklySummary> {
  const weekOf = mondayOf();
  if (env.useMocks) {
    const team = user ? await getTeam(user, teamId) : mockTeam(teamId);
    const existing = M.weeklySummaries.find((s) => s.teamId === team.id);
    const s: WeeklySummary = existing ? { ...existing, weekOf } : { teamId, weekOf, lines: ["No activity recorded yet this week.", "", "", "", ""] };
    store().teams.find((t) => t.id === teamId)!.weeklySummary = s;
    return s;
  }
  if (user) await getTeam(user, teamId);
  const team = await db().team.findUniqueOrThrow({ where: { id: teamId }, include: { milestones: true } });
  const since = new Date(Date.now() - 7 * 864e5);
  const activity = await db().teamActivity.findMany({ where: { teamId, createdAt: { gte: since } } });
  const prs = activity.filter((a) => a.kind === "pr" && a.number !== null);
  const commitsByAuthor: Record<string, number> = {};
  for (const a of activity.filter((a) => a.kind === "commit")) commitsByAuthor[a.author] = (commitsByAuthor[a.author] ?? 0) + 1;

  const res = await aiPost(
    "/summary/weekly",
    {
      teamName: team.name,
      weekOf,
      prs: prs.map((p) => ({ number: p.number!, title: p.title, author: p.author, state: (["open", "merged", "closed"].includes(p.state) ? p.state : "open") as "open" | "merged" | "closed" })),
      commitsByAuthor,
      checkins: activity.filter((a) => a.kind === "checkin").map((a) => `${a.author}: ${a.title}`),
      milestones: team.milestones.map((m) => ({ title: m.title, status: m.status, dueDate: m.dueDate.toISOString().slice(0, 10) })),
    },
    { userId: user?.id },
  );
  const row = await db().weeklySummary.upsert({
    where: { teamId_weekOf: { teamId, weekOf: new Date(weekOf) } },
    create: { teamId, weekOf: new Date(weekOf), lines: res.lines },
    update: { lines: res.lines },
  });
  return { teamId, weekOf, lines: row.lines };
}

/* ------------------------------------------------------------------ F15 / F16 suggestions */

const DEFAULT_STYLE: WorkStyle = { communication: "mixed", hours: "flexible", teamRole: "either" };

export interface TeamSuggestion {
  members: { id: string; name: string; username: string; level: string }[];
  coverage: number;
  missingSkills: string[];
  flags: string[];
}

export interface TeamSuggestResult {
  teams: TeamSuggestion[];
  unassigned: string[];
  mentors: { facultyGuide: { id: string; name: string; reason: string } | null; mentor: { id: string; name: string; reason: string } | null };
}

/** Suggest balanced teams from a project's applicants, plus a faculty guide and industry mentor. */
export async function suggestTeams(user: SessionUser, problemId: string): Promise<TeamSuggestResult> {
  const cid = await companyIdFor(user);
  const problems = await listProblems(user);
  const problem = problems.find((p) => p.id === problemId);
  if (!problem || (user.role === "company" && problem.companyId !== cid)) throw notFound("Problem");
  if (problem.type !== "project") throw badRequest("Team suggestions are for projects only.");

  type Cand = { studentId: string; name: string; username: string; skills: { name: string; level: "Beginner" | "Working" | "Strong"; verified: boolean }[]; hoursPerWeek: number; workStyle: WorkStyle };
  let candidates: Cand[];
  let mentorPool: { id: string; name: string; kind: "faculty" | "industry"; domain: string[]; activeTeams: number; capacity: number }[];

  if (env.useMocks) {
    const ids = new Set(store().applications.filter((a) => a.problemId === problemId).map((a) => a.studentId));
    // Demo projects have few applicants; fall back to every seeded student so the feature is visible.
    const pool = ids.size >= 3 ? [...ids] : M.students.map((s) => s.id);
    candidates = pool.map((id) => {
      const s = mockStudent(id)!;
      return { studentId: id, name: s.name, username: s.username, skills: mockSkills(id).map((k) => ({ name: k.name, level: k.level, verified: k.verified })), hoursPerWeek: s.hoursPerWeek, workStyle: s.workStyle ?? DEFAULT_STYLE };
    });
    mentorPool = M.mentors.map(({ id, name, kind, domain, activeTeams, capacity }) => ({ id, name, kind, domain, activeTeams, capacity }));
  } else {
    const apps = await db().application.findMany({
      where: { problemId, studentId: { not: null }, status: { in: ["pending", "shortlisted", "accepted"] } },
      include: { student: { include: { studentProfile: true, skills: { include: { skill: true } } } } },
    });
    candidates = apps.map((a) => ({
      studentId: a.studentId!,
      name: a.student!.name ?? "Student",
      username: a.student!.githubUsername ?? a.studentId!,
      skills: a.student!.skills.map((k) => ({ name: k.skill.name, level: k.level, verified: k.verified })),
      hoursPerWeek: a.student!.studentProfile?.hoursPerWeek ?? 6,
      workStyle: (a.student!.studentProfile?.workStyle as unknown as WorkStyle) ?? DEFAULT_STYLE,
    }));
    const mentors = await db().mentorProfile.findMany({ include: { user: { include: { _count: { select: { guidedTeams: true, mentoredTeams: true } } } } } });
    mentorPool = mentors.map((m) => ({
      id: m.userId,
      name: m.user.name ?? "Mentor",
      kind: m.kind === "industry" ? "industry" : "faculty",
      domain: m.domain,
      activeTeams: m.user._count.guidedTeams + m.user._count.mentoredTeams,
      capacity: m.capacity,
    }));
  }
  if (candidates.length < 3) throw badRequest("You need at least 3 applicants before teams can be suggested.");

  const byId = new Map(candidates.map((c) => [c.studentId, c]));
  const call = () =>
    Promise.all([
      aiPost("/teams/suggest", { problemSkills: problem.card.skills, candidates: candidates.map(({ studentId, name, skills, hoursPerWeek, workStyle }) => ({ studentId, name, skills, hoursPerWeek, workStyle })), teamSize: 4, maxTeams: 3 }, { userId: user.id, timeoutMs: 15_000 }),
      aiPost("/mentors/suggest", { problemSkills: problem.card.skills, mentors: mentorPool }, { userId: user.id, timeoutMs: 15_000 }),
    ]);
  let teams: Awaited<ReturnType<typeof call>>[0];
  let mentors: Awaited<ReturnType<typeof call>>[1];
  try {
    [teams, mentors] = await call();
  } catch (e) {
    if (!env.useMocks) throw e;
    // H1: AI service not running in a pure-mock demo → the seeded Team Sprout as a fixed suggestion.
    const t1 = M.teams[0];
    teams = { teams: [{ memberIds: t1.members.map((m) => m.studentId).filter((id) => byId.has(id)), coverage: 0.86, missingSkills: ["Cloud deploy"], levelMix: { Strong: 1, Working: 3 }, flags: ["Demo suggestion (AI service offline)"] }], unassigned: [] };
    mentors = { facultyGuide: { id: "m1", kind: "faculty", score: 0.9, reason: "Teaches data visualisation and PostgreSQL; has room for 2 more teams." }, mentor: { id: "m2", kind: "industry", score: 0.85, reason: "Builds React + FastAPI dashboards at Greenleaf." }, ranked: [] };
  }
  const name = (id?: string) => mentorPool.find((m) => m.id === id)?.name ?? "";
  return {
    teams: teams.teams.map((t) => ({
      members: t.memberIds.map((id) => {
        const c = byId.get(id)!;
        const top = c.skills.some((s) => s.level === "Strong") ? "Strong" : c.skills.some((s) => s.level === "Working") ? "Working" : "Beginner";
        return { id, name: c.name, username: c.username, level: top };
      }),
      coverage: Math.round(t.coverage * 100),
      missingSkills: t.missingSkills,
      flags: t.flags,
    })),
    unassigned: teams.unassigned.map((id) => byId.get(id)?.name ?? id),
    mentors: {
      facultyGuide: mentors.facultyGuide ? { id: mentors.facultyGuide.id, name: name(mentors.facultyGuide.id), reason: mentors.facultyGuide.reason } : null,
      mentor: mentors.mentor ? { id: mentors.mentor.id, name: name(mentors.mentor.id), reason: mentors.mentor.reason } : null,
    },
  };
}

/** Company confirms a suggested team for a project. */
export async function createTeam(user: SessionUser, body: { problemId: string; name: string; memberIds: string[]; facultyGuideId?: string | null; mentorId?: string | null; repoUrl?: string }): Promise<Team> {
  const name = (body.name ?? "").trim() || "New team";
  if (!Array.isArray(body.memberIds) || body.memberIds.length < 2 || body.memberIds.length > 5) throw badRequest("A team needs 2–5 members.");
  const cid = await companyIdFor(user);
  const problems = await listProblems(user);
  const problem = problems.find((p) => p.id === body.problemId);
  if (!problem || (user.role === "company" && problem.companyId !== cid)) throw notFound("Problem");

  if (env.useMocks) {
    const person = (id?: string | null) => {
      const m = M.mentors.find((x) => x.id === id);
      return m ? { id: m.id, name: m.name, username: m.username, title: m.title } : { id: "", name: "Not assigned yet", username: "", title: "" };
    };
    const team: Team = {
      id: newId("t"),
      name,
      problemId: problem.id,
      problemTitle: problem.title,
      companyName: problem.companyName,
      repoUrl: body.repoUrl ?? "",
      members: body.memberIds.map((id) => {
        const s = mockStudent(id)!;
        const sk = mockSkills(id);
        return { studentId: id, name: s.name, username: s.username, role: "", level: sk.some((k) => k.level === "Strong") ? "Strong" : "Working", topSkills: sk.slice(0, 3).map((k) => k.name) };
      }),
      facultyGuide: person(body.facultyGuideId),
      mentor: person(body.mentorId),
      milestones: [],
      weeklySummary: null,
      progress: 0,
    };
    store().teams.push(team);
    store().problems.find((p) => p.id === problem.id)!.status = "in_progress";
    return team;
  }
  const row = await db().team.create({
    data: {
      name,
      problemId: problem.id,
      repoUrl: body.repoUrl ?? "",
      facultyGuideId: body.facultyGuideId ?? null,
      mentorId: body.mentorId ?? null,
      members: { create: body.memberIds.map((studentId) => ({ studentId })) },
    },
    include: teamInclude,
  });
  await db().application.updateMany({ where: { problemId: problem.id, studentId: { in: body.memberIds } }, data: { status: "accepted", teamId: row.id } });
  await db().problem.update({ where: { id: problem.id }, data: { status: "in_progress" } });
  const { notify } = await import("./notifications");
  for (const id of body.memberIds) await notify(id, { kind: "task_accepted", title: `You're on ${name}`, body: `${problem.companyName} picked your team for "${problem.title}".`, href: `/student/team/${row.id}` });
  return toTeam(row);
}

/* ------------------------------------------------------------------ dashboards */

export async function mentorDashboard(user: SessionUser): Promise<MentorDashboard> {
  if (env.useMocks) {
    const id = user.role === "mentor" ? user.id : M.demoMentorId;
    const m = M.mentors.find((x) => x.id === id) ?? M.mentors[0];
    const teams = store().teams.filter((t) => t.facultyGuide.id === m.id || t.mentor.id === m.id).map((t) => mockTeam(t.id));
    return {
      mentor: { id: m.id, name: m.name, username: m.username, title: m.title },
      teams,
      pendingSignoffs: teams.flatMap((t) => t.milestones.filter((x) => x.status === "done" && x.needsSignoff && !x.signedOff).map((x) => ({ ...x, teamName: t.name }))),
    };
  }
  const u = await db().user.findUniqueOrThrow({ where: { id: user.id }, include: { mentorProfile: true } });
  const rows = await db().team.findMany({ where: { OR: [{ facultyGuideId: user.id }, { mentorId: user.id }] }, include: teamInclude, orderBy: { createdAt: "desc" } });
  const teams = rows.map(toTeam);
  return {
    mentor: { id: u.id, name: u.name ?? "Mentor", username: u.githubUsername ?? u.id, avatarUrl: u.image, title: u.mentorProfile?.title ?? "" },
    teams,
    pendingSignoffs: teams.flatMap((t) => t.milestones.filter((x) => x.status === "done" && x.needsSignoff && !x.signedOff).map((x) => ({ ...x, teamName: t.name }))),
  };
}

export async function companyDashboard(user: SessionUser): Promise<CompanyDashboard> {
  const cid = await companyIdFor(user);
  if (!cid) throw forbidden("This account isn't linked to a company yet. Ask an admin for an invite.");
  const problems = await listProblems({ ...user, role: "company" });
  const pendingReviews = await pendingReviewsFor(cid);

  if (env.useMocks) {
    const company = M.companies.find((c) => c.id === cid)!;
    const ids = new Set(problems.map((p) => p.id));
    const activeTeams = store().teams.filter((t) => ids.has(t.problemId)).map((t) => mockTeam(t.id));
    const ratings = store().ratings.filter((r) => ids.has(r.problemId));
    return {
      company,
      problems,
      activeTeams,
      pendingReviews,
      stats: {
        openProblems: problems.filter((p) => p.status === "open").length,
        totalApplicants: problems.reduce((n, p) => n + p.applicantsCount, 0),
        activeTeams: activeTeams.length,
        avgRating: ratings.length ? ratings.reduce((n, r) => n + r.stars, 0) / ratings.length : null,
      },
    };
  }
  const company = await db().company.findUniqueOrThrow({ where: { id: cid } });
  const teamRows = await db().team.findMany({ where: { problem: { companyId: cid } }, include: teamInclude });
  const avg = await db().rating.aggregate({ where: { problem: { companyId: cid } }, _avg: { stars: true } });
  return {
    company: { id: company.id, name: company.name, website: company.website, verified: company.verified, about: company.about, domain: company.domain },
    problems,
    activeTeams: teamRows.map(toTeam),
    pendingReviews,
    stats: {
      openProblems: problems.filter((p) => p.status === "open").length,
      totalApplicants: problems.reduce((n, p) => n + p.applicantsCount, 0),
      activeTeams: teamRows.length,
      avgRating: avg._avg.stars,
    },
  };
}
