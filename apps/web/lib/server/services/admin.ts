import { randomBytes } from "node:crypto";
import * as M from "@codeladder/mock";
import type { AdminUser, LiveIssue, Problem, Role, SessionUser, Skill, SkillGroup } from "@codeladder/types";
import { SKILL_GROUPS } from "@codeladder/types";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { problemInclude, toProblem } from "../mappers";
import { store } from "../mock-store";
import { db } from "../prisma";
import { DEMO_USERS } from "../session";
import { enqueue } from "./jobs";

const ROLES: Role[] = ["student", "company", "mentor", "admin"];

/* ------------------------------------------------------------------ H6 users */

const mockRoles = globalThis as unknown as { __roles?: Record<string, Role> };

function mockUsers(): AdminUser[] {
  const created = "2026-09-01T09:00:00.000Z";
  const roles = (mockRoles.__roles ??= {});
  return [
    ...M.students.map((s) => ({ id: s.id, name: s.name, username: s.username, role: roles[s.id] ?? ("student" as Role), email: null, createdAt: created })),
    ...M.companies.map((c, i) => ({ id: `cu${i + 1}`, name: c.name, username: c.name.toLowerCase().replace(/\s+/g, "-"), role: roles[`cu${i + 1}`] ?? ("company" as Role), email: null, createdAt: created })),
    ...M.mentors.map((m) => ({ id: m.id, name: m.name, username: m.username, role: roles[m.id] ?? ("mentor" as Role), email: null, createdAt: created })),
    { ...DEMO_USERS.admin, email: null, createdAt: created, role: "admin" as Role },
  ];
}

export async function listUsers(query = ""): Promise<AdminUser[]> {
  const q = query.trim().toLowerCase();
  if (env.useMocks) return mockUsers().filter((u) => !q || u.name.toLowerCase().includes(q) || u.username.includes(q));
  const rows = await db().user.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { githubUsername: { contains: q, mode: "insensitive" } }] } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((u) => ({ id: u.id, name: u.name ?? u.githubUsername ?? "User", username: u.githubUsername ?? u.id, role: u.role as Role, email: u.email, createdAt: u.createdAt.toISOString() }));
}

export async function setUserRole(id: string, role: Role, companyId?: string): Promise<AdminUser> {
  if (!ROLES.includes(role)) throw badRequest("Unknown role.");
  if (env.useMocks) {
    const u = mockUsers().find((x) => x.id === id);
    if (!u) throw notFound("User");
    (mockRoles.__roles ??= {})[id] = role;
    return { ...u, role };
  }
  const u = await db().user.update({ where: { id }, data: { role } });
  if (role === "student") await db().studentProfile.upsert({ where: { userId: id }, create: { userId: id }, update: {} });
  if (role === "mentor") await db().mentorProfile.upsert({ where: { userId: id }, create: { userId: id, domain: [] }, update: {} });
  if (role === "company" && companyId) await db().companyMember.upsert({ where: { userId: id }, create: { userId: id, companyId }, update: { companyId } });
  return { id: u.id, name: u.name ?? "User", username: u.githubUsername ?? u.id, role: u.role as Role, email: u.email, createdAt: u.createdAt.toISOString() };
}

/* ------------------------------------------------------------------ invites (companies + mentors join by invite) */

export interface InviteRow {
  token: string;
  role: Role;
  companyId: string | null;
  note: string | null;
  url: string;
  usedAt: string | null;
  createdAt: string;
}

const mockInvites = globalThis as unknown as { __invites?: InviteRow[] };

export async function listInvites(): Promise<InviteRow[]> {
  if (env.useMocks) return mockInvites.__invites ?? [];
  const rows = await db().invite.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return rows.map((r) => ({ token: r.token, role: r.role as Role, companyId: r.companyId, note: r.note, url: `${env.appUrl}/invite/${r.token}`, usedAt: r.usedAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() }));
}

export async function createInvite(body: { role: Role; companyId?: string | null; companyName?: string; note?: string }): Promise<InviteRow> {
  if (body.role !== "company" && body.role !== "mentor") throw badRequest("Invites are for company and mentor accounts.");
  const token = randomBytes(16).toString("base64url");
  let companyId = body.companyId ?? null;
  if (env.useMocks) {
    const row: InviteRow = { token, role: body.role, companyId, note: body.note ?? null, url: `${env.appUrl}/invite/${token}`, usedAt: null, createdAt: new Date().toISOString() };
    (mockInvites.__invites ??= []).unshift(row);
    return row;
  }
  if (body.role === "company" && !companyId) {
    const name = (body.companyName ?? "").trim();
    if (!name) throw badRequest("Pick a company or type a new company name.");
    const c = await db().company.upsert({ where: { name }, create: { name }, update: {} });
    companyId = c.id;
  }
  const r = await db().invite.create({ data: { token, role: body.role, companyId, note: body.note ?? null } });
  return { token, role: r.role as Role, companyId, note: r.note, url: `${env.appUrl}/invite/${token}`, usedAt: null, createdAt: r.createdAt.toISOString() };
}

export async function inviteInfo(token: string): Promise<{ role: Role; companyName: string | null; valid: boolean }> {
  if (env.useMocks) {
    const row = (mockInvites.__invites ?? []).find((i) => i.token === token);
    // Any token works in the demo so the page can be shown.
    return { role: row?.role ?? "company", companyName: row?.companyId ? (M.companies.find((c) => c.id === row.companyId)?.name ?? null) : "Nimbus Labs", valid: true };
  }
  const r = await db().invite.findUnique({ where: { token } });
  if (!r) return { role: "student", companyName: null, valid: false };
  const c = r.companyId ? await db().company.findUnique({ where: { id: r.companyId } }) : null;
  return { role: r.role as Role, companyName: c?.name ?? null, valid: !r.usedAt };
}

export async function listCompanies(): Promise<{ id: string; name: string }[]> {
  if (env.useMocks) return M.companies.map(({ id, name }) => ({ id, name }));
  return db().company.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
}

/* ------------------------------------------------------------------ problems, issues, skills */

export async function adminProblems(): Promise<Problem[]> {
  if (env.useMocks) return store().problems;
  return (await db().problem.findMany({ include: problemInclude, orderBy: { createdAt: "desc" } })).map(toProblem);
}

export async function setProblemStatus(id: string, status: Problem["status"]): Promise<Problem> {
  if (!["draft", "open", "in_progress", "review", "closed"].includes(status)) throw badRequest("Unknown status.");
  if (env.useMocks) {
    const p = store().problems.find((x) => x.id === id);
    if (!p) throw notFound("Problem");
    p.status = status;
    return p;
  }
  return toProblem(await db().problem.update({ where: { id }, data: { status }, include: problemInclude }));
}

export async function adminIssues(): Promise<LiveIssue[]> {
  if (env.useMocks) return M.liveIssues;
  const rows = await db().liveIssue.findMany({ orderBy: { lastSynced: "desc" }, take: 300 });
  return rows.map((r) => ({
    id: r.id,
    repo: r.repo,
    issueNumber: r.issueNumber,
    title: r.title,
    body: r.body,
    labels: r.labels,
    skills: r.skills,
    language: r.language,
    url: r.url,
    comments: r.comments,
    matchPercent: 0,
    reason: "",
    closesGap: null,
    repoResponsiveness: r.repoMergesLast30d >= 10 ? "fast" : r.repoMergesLast30d >= 3 ? "steady" : "slow",
    lastSynced: r.lastSynced.toISOString(),
  }));
}

export async function removeIssue(id: string): Promise<{ ok: true }> {
  if (!env.useMocks) await db().liveIssue.delete({ where: { id } }).catch(() => undefined);
  return { ok: true };
}

export async function listSkills(): Promise<Skill[]> {
  if (env.useMocks) return M.skills;
  const rows = await db().skill.findMany({ orderBy: [{ group: "asc" }, { name: "asc" }] });
  return rows.map((r) => ({ id: r.id, name: r.name, group: r.group as SkillGroup, aliases: r.aliases }));
}

export async function upsertSkill(body: { id?: string; name: string; group: SkillGroup; aliases?: string[] }): Promise<Skill> {
  const name = (body.name ?? "").trim();
  if (!name) throw badRequest("Skill name is required.");
  if (!(SKILL_GROUPS as readonly string[]).includes(body.group)) throw badRequest("Unknown skill group.");
  const id = body.id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const aliases = (body.aliases ?? []).map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (env.useMocks) return { id, name, group: body.group, aliases };
  const r = await db().skill.upsert({ where: { id }, create: { id, name, group: body.group, aliases }, update: { name, group: body.group, aliases } });
  return { id: r.id, name: r.name, group: r.group as SkillGroup, aliases: r.aliases };
}

/* ------------------------------------------------------------------ jobs */

export async function triggerJob(user: SessionUser, body: { job: "sync-issues" | "index-repo" | "mine-replays" | "weekly-summary"; repo?: string }) {
  if (body.job === "index-repo" && !/^[\w.-]+\/[\w.-]+$/.test(body.repo ?? "")) throw badRequest("Give the repo as owner/name.");
  return enqueue(body.job, { repo: body.repo, requestedBy: user.id });
}
