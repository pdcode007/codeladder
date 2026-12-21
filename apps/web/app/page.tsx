import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, GitBranch, GitPullRequest, GraduationCap, History, MessageSquareText, Radar, Users } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { SignInCta, SignInCtaFallback, SignInNotice } from "@/components/landing/sign-in-cta";
import { env } from "@/lib/server/env";
import { cn } from "@/lib/utils";

/*
 * Landing page. No request-time APIs (cookies, headers, searchParams) are used here, so Next
 * prerenders it at build time and Vercel serves it from the CDN. The only per-request bits
 * (?next=, ?signin=1) live in the client <SignInCta />.
 */

const RUNGS = [
  { n: 4, title: "Industry projects", body: "Team up on a real company project with a faculty guide and an industry mentor.", icon: Users },
  { n: 3, title: "Company micro-tasks", body: "Small, paid-in-proof tasks from verified companies. Rated work unlocks the next rung.", icon: Building2 },
  { n: 2, title: "Open source", body: "Practise on already-fixed issues, then fix live ones matched to your skills.", icon: GitPullRequest },
  { n: 1, title: "Git basics", body: "Fork, branch, commit, PR — in a sandbox repo with a friendly review bot.", icon: GitBranch },
];

export default function LandingPage() {
  const mocks = env.useMocks;

  const cta = (
    <Suspense fallback={<SignInCtaFallback />}>
      <SignInCta mocks={mocks} />
    </Suspense>
  );

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-page items-center justify-between px-6 py-5 lg:px-10">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <a href="#students" className="hidden rounded-full px-3 py-1.5 text-muted-foreground hover:text-foreground sm:inline">Students</a>
          <a href="#companies" className="hidden rounded-full px-3 py-1.5 text-muted-foreground hover:text-foreground sm:inline">Companies</a>
          <a href="#proof" className="hidden rounded-full px-3 py-1.5 text-muted-foreground hover:text-foreground sm:inline">How proof works</a>
          {mocks && (
            <Link href="/student" className="rounded-full border border-border px-4 py-1.5 hover:border-primary/50">
              Open demo
            </Link>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-aura">
        <div className="mx-auto grid max-w-page items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.15fr_1fr] lg:px-10 lg:pt-20">
          <div>
            <p className="mb-5 font-mono text-xs uppercase tracking-[0.25em] text-primary">Proof-based skills for CS students</p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight md:text-6xl">
              From <span className="text-brand-gradient">“what is GitHub?”</span> to real company projects.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Climb four rungs. Every skill on your profile links to proof — a merged PR, a replayed fix, or a company rating — and you explain your own code before it counts.
            </p>
            <Suspense fallback={null}>
              <SignInNotice />
            </Suspense>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {cta}
              <a href="#companies" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                I&apos;m a company <ArrowRight className="size-4" />
              </a>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Read-only GitHub access. We never push to your repos.</p>
          </div>

          {/* Ladder graphic */}
          <ol className="relative space-y-3" aria-label="The four rungs">
            <span className="absolute inset-y-4 left-[1.6rem] w-px bg-gradient-to-b from-primary via-brand-sky to-transparent" aria-hidden />
            {RUNGS.map((r, i) => (
              <li
                key={r.n}
                className={cn(
                  "relative flex gap-4 rounded-2xl border bg-card/80 p-4 backdrop-blur",
                  i === 0 ? "border-primary/50 shadow-glow" : "border-border",
                )}
                style={{ marginLeft: `${(3 - i) * 0.75}rem` }}
              >
                <span className={cn("relative z-10 grid size-9 shrink-0 place-items-center rounded-full font-mono text-sm", i === 0 ? "bg-brand-gradient text-white" : "bg-surface-raised")}>{r.n}</span>
                <div>
                  <p className="flex items-center gap-2 font-heading text-sm">
                    <r.icon className="size-4 text-primary" /> {r.title}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Proof */}
      <section id="proof" className="mx-auto max-w-page scroll-mt-10 px-6 py-20 lg:px-10">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Two things nobody else does</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold">Skills you can&apos;t fake</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
            <History className="size-6 text-primary" />
            <h3 className="mt-4 text-lg">Replay mode</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Fix real issues that were already fixed. We rewind the repo to before the fix, run the real tests on your change, and show your diff next to the one that was merged.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
            <MessageSquareText className="size-6 text-[color:var(--brand-sky)]" />
            <h3 className="mt-4 text-lg">Explain-back check</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              After a fix, answer three short questions about your own code — why it works, what if, what breaks. Pass, and the skill is verified on your profile.
            </p>
          </div>
        </div>
      </section>

      {/* Students / companies */}
      <section className="border-y border-border bg-surface/50">
        <div className="mx-auto grid max-w-page gap-10 px-6 py-20 lg:grid-cols-2 lg:px-10">
          <div id="students" className="scroll-mt-10">
            <GraduationCap className="size-7 text-primary" />
            <h2 className="mt-4 text-2xl font-semibold">For students</h2>
            <ul className="mt-6 space-y-4 text-sm">
              {(
                [
                  ["A 10-minute skill check places you on the right rung", Radar],
                  ["Live issues ranked by how well they fit you — and why", GitPullRequest],
                  ["An AI explainer that points to exact lines in the repo", MessageSquareText],
                  ["A public profile where every skill links to proof", BadgeCheck],
                ] as const
              ).map(([t, I]) => (
                <li key={t} className="flex gap-3">
                  <I className="mt-0.5 size-4 shrink-0 text-primary" /> <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div id="companies" className="scroll-mt-10">
            <Building2 className="size-7 text-[color:var(--brand-sky)]" />
            <h2 className="mt-4 text-2xl font-semibold">For companies</h2>
            <ul className="mt-6 space-y-4 text-sm">
              {[
                "Paste a messy problem — get a clean task card with skills and difficulty",
                "Applicants ranked by verified skills, with reasons you can read",
                "Balanced teams and mentor suggestions for bigger projects",
                "Rate finished work — your rating becomes the student's proof",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <BadgeCheck className="mt-0.5 size-4 shrink-0 text-[color:var(--brand-sky)]" /> <span>{t}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-muted-foreground">Companies and mentors join by invite. Ask your CodeLadder contact for a link.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-page flex-col items-center gap-6 px-6 py-20 text-center lg:px-10">
        <h2 className="max-w-2xl text-3xl font-semibold">Start on the rung that fits you.</h2>
        {cta}
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-muted-foreground lg:px-10">
          <span>© 2026 CodeLadder</span>
          <Link href="/status" className="hover:text-foreground">System status</Link>
        </div>
      </footer>
    </div>
  );
}
