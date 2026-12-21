"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, ExternalLink, Link2, Plus, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type { Milestone, MilestoneStatus, Team, WeeklySummary } from "@codeladder/types";
import { LevelBadge, SectionTitle } from "@/components/shared/bits";
import { InlineError } from "@/components/shared/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { initials, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const COLUMNS: { status: MilestoneStatus; label: string }[] = [
  { status: "todo", label: "To do" },
  { status: "doing", label: "Doing" },
  { status: "done", label: "Done" },
];
const ORDER: MilestoneStatus[] = ["todo", "doing", "done"];

export type TeamViewer = "student" | "mentor" | "company";

/** F17 team page: members, guide + mentor, milestone board, F18 weekly summary. */
export function TeamView({ team, viewer, onChange }: { team: Team; viewer: TeamViewer; onChange: (t: Team) => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const canMove = viewer === "student";
  const canSign = viewer === "mentor";

  const update = useMutation((id: string, patch: Partial<Pick<Milestone, "status" | "signedOff" | "evidenceUrl">>) => api<Milestone>(`/api/milestones/${id}`, { method: "PATCH", body: patch }));
  const create = useMutation(() => api<Milestone>("/api/milestones", { body: { teamId: team.id, title, dueDate: due } }));
  const regen = useMutation(() => api<WeeklySummary>(`/api/teams/${team.id}/summary`, { method: "POST" }));

  function replace(m: Milestone) {
    const milestones = team.milestones.some((x) => x.id === m.id) ? team.milestones.map((x) => (x.id === m.id ? m : x)) : [...team.milestones, m];
    const done = milestones.filter((x) => x.status === "done").length;
    onChange({ ...team, milestones, progress: milestones.length ? Math.round((done / milestones.length) * 100) : 0 });
  }

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-6 p-5">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{team.companyName}</p>
              <p className="font-heading text-lg">{team.problemTitle}</p>
              {team.repoUrl && (
                <a href={team.repoUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline">
                  {team.repoUrl.replace("https://github.com/", "")} <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <div className="w-48">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span className="font-mono">{team.progress}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand-gradient transition-all" style={{ width: `${team.progress}%` }} />
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: "Faculty guide", p: team.facultyGuide },
            { label: "Industry mentor", p: team.mentor },
          ].map(({ label, p }) => (
            <Card key={label} className="min-w-52">
              <CardContent className="flex items-center gap-3 p-4">
                <Avatar className="size-9">
                  <AvatarFallback className="bg-brand-sky/20 text-xs">{initials(p.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  {p.title && <p className="truncate text-[11px] text-muted-foreground">{p.title}</p>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        {/* Board */}
        <section>
          <SectionTitle>Milestones</SectionTitle>
          <div className="grid gap-3 md:grid-cols-3">
            {COLUMNS.map((col) => {
              const items = team.milestones.filter((m) => m.status === col.status);
              return (
                <div key={col.status} className="rounded-2xl border border-border bg-surface/50 p-3">
                  <p className="mb-3 flex items-center justify-between px-1 text-xs font-medium text-muted-foreground">
                    {col.label} <span className="font-mono">{items.length}</span>
                  </p>
                  <div className="space-y-2">
                    {items.length === 0 && <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">Empty</p>}
                    {items.map((m) => {
                      const i = ORDER.indexOf(m.status);
                      return (
                        <div key={m.id} className="rounded-xl border border-border bg-card p-3 shadow-card">
                          <p className="text-sm font-medium leading-snug">{m.title}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">Due {shortDate(m.dueDate)}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {m.signedOff && (
                              <Badge className="bg-success/15 text-success">
                                <ShieldCheck /> Signed off
                              </Badge>
                            )}
                            {m.status === "done" && m.needsSignoff && !m.signedOff && <Badge variant="outline" className="text-warning">Awaiting sign-off</Badge>}
                            {m.evidenceUrl && (
                              <a href={m.evidenceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline">
                                <Link2 className="size-3" /> Evidence
                              </a>
                            )}
                          </div>
                          {(canMove || (canSign && m.status === "done" && m.needsSignoff)) && (
                            <div className="mt-2 flex items-center gap-1 border-t border-border pt-2">
                              {canMove && i > 0 && (
                                <Button size="icon-xs" variant="ghost" aria-label="Move back" disabled={update.pending} onClick={async () => { const r = await update.run(m.id, { status: ORDER[i - 1] }); if (r) replace(r); }}>
                                  <ArrowLeft />
                                </Button>
                              )}
                              {canMove && i < 2 && (
                                <Button size="xs" variant="ghost" disabled={update.pending} onClick={async () => { const r = await update.run(m.id, { status: ORDER[i + 1] }); if (r) replace(r); }}>
                                  {ORDER[i + 1] === "doing" ? "Start" : "Done"} <ArrowRight />
                                </Button>
                              )}
                              {canSign && m.status === "done" && m.needsSignoff && (
                                <Button size="xs" variant={m.signedOff ? "ghost" : "default"} className={cn("ml-auto", !m.signedOff && "bg-brand-gradient")} disabled={update.pending} onClick={async () => { const r = await update.run(m.id, { signedOff: !m.signedOff }); if (r) replace(r); }}>
                                  <BadgeCheck /> {m.signedOff ? "Undo sign-off" : "Sign off"}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <InlineError error={update.error} />
          {viewer !== "company" && (
            <form
              className="mt-3 flex flex-wrap items-center gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const m = await create.run();
                if (m) {
                  replace(m);
                  setTitle("");
                  setDue("");
                }
              }}
            >
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New milestone" aria-label="Milestone title" className="w-64" />
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" className="w-40" />
              <Button type="submit" variant="outline" disabled={!title.trim() || !due || create.pending}>
                <Plus /> Add
              </Button>
              <InlineError error={create.error} />
            </form>
          )}
        </section>

        <aside className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="size-4 text-primary" /> Weekly summary
              </CardTitle>
              {viewer !== "company" && (
                <Button size="icon-sm" variant="ghost" aria-label="Regenerate summary" disabled={regen.pending} onClick={async () => { const s = await regen.run(); if (s) onChange({ ...team, weeklySummary: s }); }}>
                  <RefreshCw className={cn(regen.pending && "animate-spin")} />
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {team.weeklySummary ? (
                <>
                  <p className="mb-2 font-mono text-[11px] text-muted-foreground">Week of {shortDate(team.weeklySummary.weekOf)}</p>
                  <ol className="space-y-2 text-sm">
                    {team.weeklySummary.lines.map((l, i) => (
                      <li key={i} className={cn("flex gap-2", l.toLowerCase().startsWith("risk") && "rounded-lg bg-warning/10 p-2 text-warning")}>
                        <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                        {l}
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No summary yet — it&apos;s written every Monday from the team&apos;s GitHub activity.</p>
              )}
              <InlineError error={regen.error} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Members</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {team.members.map((m) => (
                <div key={m.studentId} className="flex items-center gap-3">
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-surface-raised text-[11px]">{initials(m.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <a href={`/p/${m.username}`} className="text-sm font-medium hover:underline">
                      {m.name}
                    </a>
                    <p className="truncate text-[11px] text-muted-foreground">{m.role || m.topSkills.join(" · ")}</p>
                  </div>
                  <LevelBadge level={m.level} />
                </div>
              ))}
            </CardContent>
          </Card>
          {viewer === "student" && (
            <p className="text-xs text-muted-foreground">
              Tip: write <code className="font-mono text-foreground">Milestone: {team.milestones[0]?.title ?? "<title>"}</code> in a PR description and the milestone moves to Done when it&apos;s merged.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
