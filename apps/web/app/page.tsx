import { Suspense } from "react";
import Link from "next/link";
import { BadgeCheck, Building2, GitBranch, GitPullRequest, GraduationCap, History, MessageSquareText, Radar, Users } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ProductPreview } from "@/components/landing/product-preview";
import { SignInCta, SignInCtaFallback } from "@/components/landing/sign-in-cta";
import { env } from "@/lib/server/env";

/*
 * Landing page. No request-time APIs (cookies, headers, searchParams) are used here, so Next
 * prerenders it at build time and Vercel serves it from the CDN. The only per-request bits
 * (?next=, ?signin=1) live in the client <SignInCta />.
 */

const STATS = [
  { value: "4", title: "Rungs to climb", body: "From your first commit to an industry project with a real mentor" },
  { value: "3", title: "Questions per fix", body: "Explain your own diff back before a skill counts as verified" },
  { value: "100%", title: "Skills with proof", body: "Every skill links to a replay, a merged PR or a company rating" },
];

const RUNGS = [
  { n: 1, title: "Git basics", body: "Fork, branch, commit, PR, in a sandbox repo with a friendly review bot.", icon: GitBranch },
  { n: 2, title: "Open source", body: "Replay already-fixed issues, then take on live ones matched to you.", icon: GitPullRequest },
  { n: 3, title: "Company micro-tasks", body: "Small tasks from verified companies. Good ratings unlock the next rung.", icon: Building2 },
  { n: 4, title: "Industry projects", body: "A balanced team, a faculty guide and an industry mentor.", icon: Users },
];

const SPARKLES = [
  { top: "14%", left: "18%", delay: "0s" },
  { top: "10%", left: "78%", delay: "1.1s" },
  { top: "36%", left: "8%", delay: "0.6s" },
  { top: "34%", left: "90%", delay: "1.8s" },
  { top: "52%", left: "24%", delay: "2.4s" },
  { top: "48%", left: "72%", delay: "0.3s" },
];

export default function LandingPage() {
  const mocks = env.useMocks;

  const cta = (showNotice: boolean) => (
    <Suspense fallback={<SignInCtaFallback />}>
      <SignInCta mocks={mocks} showNotice={showNotice} />
    </Suspense>
  );

  return (
    <div className="min-h-dvh overflow-x-clip bg-background">
      {/* Hero */}
      <section className="relative bg-hero-glow">
        {SPARKLES.map((s, i) => (
          <span key={i} className="cl-sparkle" style={{ top: s.top, left: s.left, animationDelay: s.delay }} aria-hidden />
        ))}

        <header className="relative z-10 mx-auto flex max-w-page items-center justify-between px-4 py-5 sm:px-6 lg:px-10">
          <Logo />
          <nav className="flex items-center gap-1 text-sm">
            <a href="#about" className="hidden rounded-full px-3 py-1.5 text-foreground/75 hover:text-foreground sm:inline">About</a>
            <a href="#proof" className="hidden rounded-full px-3 py-1.5 text-foreground/75 hover:text-foreground sm:inline">How proof works</a>
            <a href="#companies" className="hidden rounded-full px-3 py-1.5 text-foreground/75 hover:text-foreground sm:inline">Companies</a>
            {mocks && (
              <Link href="/student" className="ml-2 rounded-full border border-foreground/25 bg-foreground/5 px-4 py-1.5 backdrop-blur hover:bg-foreground/10">
                Open demo
              </Link>
            )}
          </nav>
        </header>

        <div className="relative z-10 mx-auto flex max-w-page flex-col items-center px-4 pb-24 pt-14 text-center sm:px-6 lg:pt-20">
          <p className="eyebrow-pill"><span className="text-brand-sky">+</span> Proof-based skills for CS students</p>
          <h1 className="mt-6 max-w-3xl text-4xl font-normal leading-[1.08] tracking-[-0.035em] sm:text-5xl md:text-6xl">
            Go from your first commit to <em className="font-accent">real company projects</em>
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-foreground/75 sm:text-base">
            Climb four rungs. Every skill on your profile links to proof, and you explain your own code before it counts.
          </p>
          <div className="mt-8">{cta(true)}</div>
          <p className="mt-3 text-xs text-foreground/55">Read-only GitHub access. We never push to your repos.</p>

          <div className="mt-16 w-full">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* About + stats */}
      <section id="about" className="mx-auto max-w-page scroll-mt-10 px-4 pb-10 pt-16 text-center sm:px-6 lg:px-10">
        <p className="eyebrow-pill"><span className="text-brand-sky">+</span> About CodeLadder</p>
        <h2 className="mx-auto mt-6 max-w-3xl text-3xl font-normal leading-tight md:text-[2.6rem]">
          We help students prove what they can do with real code that is{" "}
          <span className="text-foreground/45">
            reviewed, replayed and <em className="font-accent">explained back</em>
          </span>
        </h2>

        <div className="mx-auto mt-16 grid max-w-4xl border-b border-border md:grid-cols-3">
          {STATS.map((s, i) => (
            <div key={s.title} className={`px-6 pb-10 pt-2 ${i > 0 ? "border-t border-border md:border-l md:border-t-0" : ""}`}>
              <p className="font-serif text-6xl italic text-brand-sky md:text-7xl">{s.value}</p>
              <p className="mt-6 text-sm font-medium">{s.title}</p>
              <p className="mx-auto mt-2 max-w-[16rem] text-xs leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Signature features */}
      <section id="proof" className="mx-auto grid max-w-page scroll-mt-10 items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-10">
        <div className="relative rounded-[1.75rem] glass p-6 sm:p-8" aria-hidden>
          <div className="rounded-2xl border border-brand-sky/30 bg-brand-sky/15 p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <History className="size-4 text-brand-sky" /> Replay · tinyshop/cart-utils#41
            </p>
            <p className="mt-1 text-xs text-foreground/70">Discount applied twice when a coupon is re-entered</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="rounded-xl border border-border bg-code p-3">
              <p className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">Your fix</p>
              <p className="text-destructive">- total -= discount</p>
              <p className="text-success">+ if (!applied.has(code))</p>
              <p className="text-success">+   total -= discount</p>
            </div>
            <div className="rounded-xl border border-border bg-code p-3">
              <p className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">Merged fix</p>
              <p className="text-destructive">- total -= discount</p>
              <p className="text-success">+ if (cart.coupon !== code)</p>
              <p className="text-success">+   total -= discount</p>
            </div>
          </div>
          <div className="ml-auto mt-3 w-fit rounded-2xl bg-brand-gradient px-4 py-3 shadow-glow">
            <p className="text-[11px] text-white/80">Tests passed</p>
            <p className="font-serif text-2xl italic">6 / 6</p>
          </div>
        </div>

        <div>
          <p className="eyebrow-pill"><span className="text-brand-sky">+</span> Two things nobody else does</p>
          <h2 className="mt-5 text-3xl font-normal leading-tight md:text-[2.4rem]">
            Skills you can&apos;t fake, checked by <em className="font-accent text-brand-sky">real code</em>
          </h2>
          <div className="mt-8 space-y-6">
            <div className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full glass"><History className="size-4 text-brand-sky" /></span>
              <div>
                <h3 className="text-base font-medium">Replay mode</h3>
                <p className="mt-1 text-sm text-muted-foreground">We rewind a repo to before an issue was fixed, run the real tests on your change, and show your diff next to the one that was merged.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full glass"><MessageSquareText className="size-4 text-brand-sky" /></span>
              <div>
                <h3 className="text-base font-medium">Explain-back check</h3>
                <p className="mt-1 text-sm text-muted-foreground">After a fix, answer three short questions about your own code. Pass, and the skill is verified on your profile.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rungs */}
      <section className="mx-auto max-w-page px-4 py-16 sm:px-6 lg:px-10">
        <div className="text-center">
          <p className="eyebrow-pill"><span className="text-brand-sky">+</span> The ladder</p>
          <h2 className="mt-5 text-3xl font-normal md:text-[2.4rem]">
            Four rungs, <em className="font-accent text-brand-sky">one at a time</em>
          </h2>
        </div>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {RUNGS.map((r) => (
            <li key={r.n} className="rounded-2xl glass p-5">
              <div className="flex items-center justify-between">
                <r.icon className="size-5 text-brand-sky" />
                <span className="font-serif text-3xl italic text-brand-sky/80">0{r.n}</span>
              </div>
              <h3 className="mt-6 text-base font-medium">{r.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{r.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Students / companies */}
      <section className="mx-auto grid max-w-page gap-4 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-10">
        <div id="students" className="scroll-mt-10 rounded-[1.75rem] glass p-7">
          <GraduationCap className="size-6 text-brand-sky" />
          <h2 className="mt-4 text-2xl font-normal">For <em className="font-accent text-brand-sky">students</em></h2>
          <ul className="mt-6 space-y-4 text-sm">
            {(
              [
                ["A 10-minute skill check places you on the right rung", Radar],
                ["Live issues ranked by how well they fit you, and why", GitPullRequest],
                ["An AI explainer that points to exact lines in the repo", MessageSquareText],
                ["A public profile where every skill links to proof", BadgeCheck],
              ] as const
            ).map(([t, I]) => (
              <li key={t} className="flex gap-3 text-foreground/85">
                <I className="mt-0.5 size-4 shrink-0 text-brand-sky" /> <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div id="companies" className="scroll-mt-10 rounded-[1.75rem] glass p-7">
          <Building2 className="size-6 text-brand-sky" />
          <h2 className="mt-4 text-2xl font-normal">For <em className="font-accent text-brand-sky">companies</em></h2>
          <ul className="mt-6 space-y-4 text-sm">
            {[
              "Paste a messy problem and get a clean task card with skills and difficulty",
              "Applicants ranked by verified skills, with reasons you can read",
              "Balanced teams and mentor suggestions for bigger projects",
              "Rate finished work, and your rating becomes the student's proof",
            ].map((t) => (
              <li key={t} className="flex gap-3 text-foreground/85">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand-sky" /> <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">Companies and mentors join by invite. Ask your CodeLadder contact for a link.</p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative mx-auto max-w-page px-4 py-24 text-center sm:px-6 lg:px-10">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto h-64 max-w-2xl -translate-y-1/2 rounded-full bg-brand-blue/25 blur-3xl" aria-hidden />
        <h2 className="relative mx-auto max-w-2xl text-3xl font-normal md:text-5xl">
          Start on the rung that <em className="font-accent text-brand-sky">fits you</em>
        </h2>
        <div className="relative mt-8">{cta(false)}</div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-10">
          <span>© 2026 CodeLadder</span>
          <Link href="/status" className="hover:text-foreground">System status</Link>
        </div>
      </footer>
    </div>
  );
}
