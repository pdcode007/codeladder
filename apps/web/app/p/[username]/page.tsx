"use client";

import Link from "next/link";
import { use } from "react";
import { BadgeCheck, Calendar, ExternalLink, EyeOff, GitPullRequest, History, Lock, MessageSquareText, School, Star } from "lucide-react";
import type { Evidence, Profile, VisibilitySettings } from "@codeladder/types";
import { Logo } from "@/components/layout/logo";
import { useSession } from "@/components/layout/session-provider";
import { Ladder, LevelBadge, RungBadge, StatCard, VerifiedDot } from "@/components/shared/bits";
import { GithubIcon } from "@/components/shared/github-icon";
import { ErrorState, InlineError, LoadingState } from "@/components/shared/states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { initials, RUNG_NAMES, shortDate } from "@/lib/format";

const EV_ICON: Record<Evidence["type"], React.ComponentType<{ className?: string }>> = {
  pr: GitPullRequest,
  replay: History,
  explain_back: MessageSquareText,
  company_rating: Star,
  mentor_note: BadgeCheck,
};

/** F10: public profile — every skill links to its proof. */
export default function ProfilePage({ params }: PageProps<"/p/[username]">) {
  const { username } = use(params);
  const { user } = useSession();
  const state = useApi<Profile>(`/api/profile/${username}`);
  const isOwner = Boolean(user && state.data && user.id === state.data.student.id);
  const save = useMutation((patch: Partial<VisibilitySettings>) => api<VisibilitySettings>("/api/me/visibility", { method: "PATCH", body: patch }));

  return (
    <div className="min-h-dvh bg-brand-aura">
      <header className="mx-auto flex max-w-page items-center justify-between px-6 py-5 lg:px-10">
        <Logo />
        {user ? (
          <Link href="/student" className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-primary/50">
            Back to app
          </Link>
        ) : (
          <Link href="/" className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-primary/50">
            What is CodeLadder?
          </Link>
        )}
      </header>
      <main className="mx-auto max-w-page px-6 pb-16 lg:px-10">
        {state.error ? (
          <ErrorState error={state.error.status === 404 ? Object.assign(new Error("This profile is private or doesn't exist."), { status: 404 }) : state.error} onRetry={state.reload} />
        ) : !state.data ? (
          <LoadingState rows={4} />
        ) : (
          (() => {
            const { student, skills, stats } = state.data;
            const verified = skills.filter((s) => s.verified);
            const other = skills.filter((s) => !s.verified);
            return (
              <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
                <aside className="space-y-4">
                  <Card>
                    <CardContent className="space-y-4 p-6">
                      <Avatar className="size-20 ring-2 ring-primary/50">
                        {student.avatarUrl && <AvatarImage src={student.avatarUrl} alt="" />}
                        <AvatarFallback className="bg-brand-gradient text-xl text-white">{initials(student.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <h1 className="text-xl font-semibold">{student.name}</h1>
                        <p className="font-mono text-xs text-muted-foreground">@{student.username}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">{student.bio}</p>
                      <div className="space-y-1.5 text-sm">
                        <p className="flex items-center gap-2">
                          <School className="size-4 text-muted-foreground" /> {student.college}
                        </p>
                        <p className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="size-4" /> Year {student.year} · {student.branch}
                        </p>
                        <a href={student.githubUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-primary hover:underline">
                          <GithubIcon className="size-4" /> GitHub
                        </a>
                      </div>
                      <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
                        <p className="text-xs text-muted-foreground">Current rung</p>
                        <p className="font-heading">
                          {student.currentRung} · {RUNG_NAMES[student.currentRung]}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-5">
                      <Ladder current={student.currentRung} compact />
                    </CardContent>
                  </Card>
                  {isOwner && (
                    <Card className="border-brand-sky/30">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-sm">
                          <EyeOff className="size-4 text-[color:var(--brand-sky)]" /> Privacy
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">Only you see these switches. Private company work always shows as “Verified by company, details private”.</p>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {(
                          [
                            ["profilePublic", "Profile is public"],
                            ["showCompanyWork", "Show company ratings"],
                            ["showScores", "Show scores"],
                          ] as const
                        ).map(([k, label]) => (
                          <label key={k} className="flex items-center justify-between gap-3 text-sm">
                            {label}
                            <Switch
                              checked={student.visibility[k]}
                              disabled={save.pending}
                              onCheckedChange={async (v) => {
                                const r = await save.run({ [k]: v });
                                if (r) state.setData((d) => d && { ...d, student: { ...d.student, visibility: r } });
                              }}
                            />
                          </label>
                        ))}
                        <InlineError error={save.error} />
                      </CardContent>
                    </Card>
                  )}
                </aside>

                <section className="space-y-6">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <StatCard label="Verified skills" value={stats.verifiedSkills} />
                    <StatCard label="Merged PRs" value={stats.mergedPrs} />
                    <StatCard label="Replays passed" value={stats.replaysPassed} />
                    <StatCard label="Company ratings" value={stats.companyRatings} />
                  </div>

                  <div>
                    <h2 className="mb-3 flex items-center gap-2 font-heading text-base">
                      <BadgeCheck className="size-5 text-success" /> Verified skills
                    </h2>
                    {verified.length === 0 && <p className="text-sm text-muted-foreground">No verified skills yet.</p>}
                    <div className="space-y-3">
                      {verified.map((s) => (
                        <Card key={s.skillId}>
                          <CardContent className="p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium">{s.name}</p>
                              <span className="text-xs text-muted-foreground">{s.group}</span>
                              <span className="ml-auto flex items-center gap-2">
                                <RungBadge rung={s.rung} />
                                <LevelBadge level={s.level} />
                              </span>
                            </div>
                            {s.evidence.length > 0 && (
                              <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
                                {s.evidence.map((e) => {
                                  const Icon = EV_ICON[e.type];
                                  const hidden = e.isPrivate && !e.url;
                                  return (
                                    <li key={e.id} className="flex items-center gap-2 text-sm">
                                      {hidden ? <Lock className="size-3.5 shrink-0 text-muted-foreground" /> : <Icon className="size-3.5 shrink-0 text-primary" />}
                                      {e.url ? (
                                        <a href={e.url} target={e.url.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="truncate hover:underline">
                                          {e.title}
                                        </a>
                                      ) : (
                                        <span className={hidden ? "truncate italic text-muted-foreground" : "truncate"}>{e.title}</span>
                                      )}
                                      {e.url?.startsWith("http") && <ExternalLink className="size-3 shrink-0 text-muted-foreground" />}
                                      <span className="ml-auto shrink-0 font-mono text-[11px] text-muted-foreground">
                                        {e.score !== null && e.score !== undefined ? `${e.score} · ` : ""}
                                        {shortDate(e.createdAt)}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {other.length > 0 && (
                    <div>
                      <h2 className="mb-3 font-heading text-base text-muted-foreground">Learning</h2>
                      <div className="flex flex-wrap gap-2">
                        {other.map((s) => (
                          <span key={s.skillId} className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
                            {s.name} <VerifiedDot verified={false} />
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            );
          })()
        )}
      </main>
    </div>
  );
}
