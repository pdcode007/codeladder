"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, LogIn, Play, Plus, RotateCcw, Search } from "lucide-react";
import { FEATURE_FLAGS, SKILL_GROUPS, type AdminUser, type FeatureFlag, type FeatureFlags, type Problem, type Role, type Skill, type SkillGroup } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { useSession } from "@/components/layout/session-provider";
import { Async, InlineError } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { shortDate } from "@/lib/format";

const FLAG_LABEL: Record<FeatureFlag, string> = {
  replay: "Replay mode (F5)",
  liveIssues: "Live issues (F6)",
  explainBack: "Explain-back (F8)",
  teamFormation: "Team formation (F15)",
  mentorMatching: "Mentor matching (F16)",
  milestones: "Milestones (F17)",
  weeklySummary: "Weekly AI summary (F18)",
  notifications: "Notifications (F19)",
};

const ROLES: Role[] = ["student", "company", "mentor", "admin"];

/** H6 admin panel, H7 "log in as", H8 feature flags. */
export default function AdminPage() {
  return (
    <PageContainer eyebrow="Admin" title="Admin *panel*" description="Manage users, invites, content and feature flags.">
      <Tabs defaultValue="users">
        <TabsList className="mb-4">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="invites">Invites</TabsTrigger>
          <TabsTrigger value="flags">Feature flags</TabsTrigger>
          <TabsTrigger value="problems">Problems</TabsTrigger>
          <TabsTrigger value="skills">Skills</TabsTrigger>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><Users /></TabsContent>
        <TabsContent value="invites"><Invites /></TabsContent>
        <TabsContent value="flags"><Flags /></TabsContent>
        <TabsContent value="problems"><Problems /></TabsContent>
        <TabsContent value="skills"><Skills /></TabsContent>
        <TabsContent value="jobs"><Jobs /></TabsContent>
      </Tabs>
    </PageContainer>
  );
}

function Users() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const state = useApi<AdminUser[]>(`/api/admin/users?q=${encodeURIComponent(query)}`);
  const { mocks, demoMode, reload } = useSession();
  const router = useRouter();
  const setRole = useMutation((id: string, role: Role) => api<AdminUser>(`/api/admin/users/${id}`, { method: "PATCH", body: { role } }));
  const loginAs = useMutation((userId: string) => api("/api/admin/impersonate", { body: { userId } }));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="text-sm">Users & roles</CardTitle>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or GitHub username" className="w-64" />
          <Button type="submit" variant="outline" size="icon" aria-label="Search"><Search /></Button>
        </form>
      </CardHeader>
      <CardContent>
        <InlineError error={setRole.error ?? loginAs.error} />
        <Async state={state}>
          {(users) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>GitHub</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">@{u.username}</TableCell>
                    <TableCell>
                      <select
                        value={u.role}
                        aria-label={`Role for ${u.name}`}
                        disabled={setRole.pending}
                        onChange={async (e) => {
                          const r = await setRole.run(u.id, e.target.value as Role);
                          if (r) state.setData((list) => list?.map((x) => (x.id === r.id ? r : x)));
                        }}
                        className="h-8 rounded-md border border-border bg-surface px-2 text-sm"
                      >
                        {ROLES.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{shortDate(u.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {!mocks && demoMode && u.role !== "admin" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loginAs.pending}
                          onClick={async () => {
                            if (await loginAs.run(u.id)) {
                              reload();
                              router.push(u.role === "company" ? "/company" : u.role === "mentor" ? "/mentor" : "/student");
                              router.refresh();
                            }
                          }}
                        >
                          <LogIn /> Log in as
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Async>
        {mocks && <p className="mt-3 text-xs text-muted-foreground">Mock mode: use the role switcher in the top bar instead of “Log in as”. Role changes here last until the server restarts.</p>}
      </CardContent>
    </Card>
  );
}

function Invites() {
  const state = useApi<{ token: string; role: Role; companyId: string | null; note: string | null; url: string; usedAt: string | null; createdAt: string }[]>("/api/admin/invites");
  const companies = useApi<{ id: string; name: string }[]>("/api/admin/companies");
  const [role, setRole] = useState<"company" | "mentor">("company");
  const [companyId, setCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const create = useMutation(() => api<{ url: string }>("/api/admin/invites", { body: { role, companyId: companyId || null, companyName } }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Invite a company or mentor</CardTitle>
        <p className="text-xs text-muted-foreground">They open the link, sign in with GitHub, and get the right role.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <select value={role} onChange={(e) => setRole(e.target.value as "company" | "mentor")} className="h-9 rounded-md border border-border bg-surface px-2 text-sm" aria-label="Role">
            <option value="company">Company</option>
            <option value="mentor">Mentor / faculty</option>
          </select>
          {role === "company" && (
            <>
              <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="h-9 rounded-md border border-border bg-surface px-2 text-sm" aria-label="Company">
                <option value="">New company…</option>
                {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {!companyId && <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" className="w-56" />}
            </>
          )}
          <Button disabled={create.pending} onClick={async () => { if (await create.run()) state.reload(); }}>
            <Plus /> Create invite
          </Button>
        </div>
        <InlineError error={create.error} />
        <Async state={state} isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-muted-foreground">No invites yet.</p>}>
          {(rows) => (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li key={r.token} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3 text-sm">
                  <Badge variant="outline">{r.role}</Badge>
                  <code className="min-w-0 flex-1 truncate font-mono text-xs">{r.url}</code>
                  {r.usedAt ? <Badge className="bg-success/15 text-success">Used</Badge> : (
                    <Button size="xs" variant="ghost" onClick={() => navigator.clipboard?.writeText(r.url).catch(() => undefined)}>
                      <Copy /> Copy
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Async>
      </CardContent>
    </Card>
  );
}

function Flags() {
  const state = useApi<FeatureFlags>("/api/admin/flags");
  const set = useMutation((key: FeatureFlag, enabled: boolean) => api<FeatureFlags>("/api/admin/flags", { method: "PATCH", body: { key, enabled } }));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Feature flags</CardTitle>
        <p className="text-xs text-muted-foreground">Switch off anything that isn&apos;t ready before a demo. Hidden features return a friendly “switched off” message.</p>
      </CardHeader>
      <CardContent>
        <Async state={state}>
          {(flags) => (
            <div className="grid gap-2 md:grid-cols-2">
              {FEATURE_FLAGS.map((k) => (
                <label key={k} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
                  {FLAG_LABEL[k]}
                  <Switch checked={flags[k]} disabled={set.pending} onCheckedChange={async (v) => { const r = await set.run(k, v); if (r) state.setData(r); }} />
                </label>
              ))}
            </div>
          )}
        </Async>
        <InlineError error={set.error} />
      </CardContent>
    </Card>
  );
}

function Problems() {
  const state = useApi<Problem[]>("/api/admin/problems");
  const set = useMutation((id: string, status: Problem["status"]) => api<Problem>(`/api/admin/problems/${id}`, { method: "PATCH", body: { status } }));
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">All problems</CardTitle></CardHeader>
      <CardContent>
        <InlineError error={set.error} />
        <Async state={state}>
          {(rows) => (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Problem</TableHead><TableHead>Company</TableHead><TableHead>Status</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-md truncate">{p.title}</TableCell>
                    <TableCell className="text-muted-foreground">{p.companyName}</TableCell>
                    <TableCell>
                      <select value={p.status} onChange={async (e) => { const r = await set.run(p.id, e.target.value as Problem["status"]); if (r) state.setData((l) => l?.map((x) => (x.id === r.id ? r : x))); }} className="h-8 rounded-md border border-border bg-surface px-2 text-sm" aria-label="Status">
                        {["draft", "open", "in_progress", "review", "closed"].map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Async>
      </CardContent>
    </Card>
  );
}

function Skills() {
  const state = useApi<Skill[]>("/api/admin/skills");
  const [name, setName] = useState("");
  const [group, setGroup] = useState<SkillGroup>(SKILL_GROUPS[0]);
  const [aliases, setAliases] = useState("");
  const add = useMutation(() => api<Skill>("/api/admin/skills", { body: { name, group, aliases: aliases.split(",") } }));
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">Skill catalogue</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const s = await add.run(); if (s) { state.setData((l) => [...(l ?? []).filter((x) => x.id !== s.id), s]); setName(""); setAliases(""); } }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Skill name" className="w-48" />
          <select value={group} onChange={(e) => setGroup(e.target.value as SkillGroup)} className="h-9 rounded-md border border-border bg-surface px-2 text-sm" aria-label="Group">
            {SKILL_GROUPS.map((g) => <option key={g}>{g}</option>)}
          </select>
          <Input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="Aliases, comma separated" className="w-64" />
          <Button type="submit" disabled={!name.trim() || add.pending}><Plus /> Add / update</Button>
        </form>
        <InlineError error={add.error} />
        <Async state={state}>
          {(skills) => (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {SKILL_GROUPS.map((g) => (
                <div key={g}>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">{g}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {skills.filter((s) => s.group === g).map((s) => <Badge key={s.id} variant="outline" title={s.aliases.join(", ")}>{s.name}</Badge>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Async>
      </CardContent>
    </Card>
  );
}

function Jobs() {
  const [repo, setRepo] = useState("");
  const { mocks } = useSession();
  const [msg, setMsg] = useState<string | null>(null);
  const run = useMutation((job: string) => api<{ jobId: string; queued: boolean }>("/api/admin/jobs", { body: { job, repo: repo || undefined } }));
  const reset = useMutation(() => api("/api/demo/reset", { method: "POST" }));
  const trigger = async (job: string) => {
    const r = await run.run(job);
    if (r) setMsg(r.queued ? `Queued ${job} (job ${r.jobId}). Watch the worker logs.` : `Mock mode: ${job} isn't run — start the worker with USE_MOCKS=false.`);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Background jobs</CardTitle>
        <p className="text-xs text-muted-foreground">These normally run on a schedule in apps/worker. Run one now if you need fresh data before a demo.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={run.pending} onClick={() => trigger("sync-issues")}><Play /> Sync live issues</Button>
          <Button variant="outline" disabled={run.pending} onClick={() => trigger("mine-replays")}><Play /> Mine replay issues</Button>
          <Button variant="outline" disabled={run.pending} onClick={() => trigger("weekly-summary")}><Play /> Weekly summaries</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repo to index" className="w-64" />
          <Button variant="outline" disabled={run.pending || !repo} onClick={() => trigger("index-repo")}><Play /> Index repo</Button>
        </div>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <InlineError error={run.error ?? reset.error} />
        {mocks && (
          <div className="border-t border-border pt-3">
            <Button variant="destructive" disabled={reset.pending} onClick={async () => { if (await reset.run()) setMsg("Demo data reset."); }}>
              <RotateCcw /> Reset demo data
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
