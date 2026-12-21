import { BookOpen, ChevronRight, GitPullRequest, History, LayoutDashboard, MessageSquareText, Search, Sparkles, Star, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/** Decorative, static picture of the student dashboard for the landing hero. */
export function ProductPreview() {
  const nav = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "Learn Git", icon: BookOpen },
    { label: "Replay mode", icon: History, active: true },
    { label: "Live issues", icon: GitPullRequest },
    { label: "Explain-back", icon: MessageSquareText },
    { label: "Tasks", icon: Star },
    { label: "My team", icon: Users },
  ];
  const stats = [
    { label: "Current rung", value: "3", chip: "+1" },
    { label: "Verified skills", value: "9", chip: "+3" },
    { label: "Merged PRs", value: "4", chip: "+2" },
    { label: "Explain-backs", value: "3/3", chip: "100%" },
  ];
  const bars = [30, 55, 42, 70, 48, 88, 62, 95, 58, 76, 40, 84, 66, 92, 50, 73];

  return (
    <div className="relative mx-auto w-full max-w-5xl" aria-hidden>
      {/* Outer glass frame */}
      <div className="rounded-[1.75rem] border border-brand-sky/25 bg-brand-blue/5 p-2 shadow-[0_0_80px_-20px_oklch(0.64_0.19_262/70%)] backdrop-blur">
        <div className="grid overflow-hidden rounded-[1.35rem] border border-border bg-background/95 text-left sm:grid-cols-[11rem_1fr]">
          {/* Sidebar */}
          <div className="hidden border-r border-border bg-surface/50 p-3 sm:block">
            <p className="flex items-center gap-1.5 px-1 text-sm font-medium">
              <span className="grid size-5 place-items-center rounded-md bg-brand-gradient text-[10px]">CL</span> CodeLadder
            </p>
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-[10px] text-muted-foreground">
              <Search className="size-3" /> Search for…
            </div>
            <ul className="mt-3 space-y-0.5 text-[11px]">
              {nav.map((n) => (
                <li key={n.label} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5", n.active ? "bg-brand-gradient text-white" : "text-muted-foreground")}>
                  <n.icon className="size-3" /> {n.label}
                  {!n.active && <ChevronRight className="ml-auto size-3 opacity-50" />}
                </li>
              ))}
            </ul>
          </div>

          {/* Main */}
          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-medium">Welcome back, Aarav</p>
                <p className="text-[10px] text-muted-foreground">Track your proof, replays and live contributions.</p>
              </div>
              <div className="hidden gap-1.5 sm:flex">
                <span className="rounded-full border border-border px-2.5 py-1 text-[10px]">Share profile</span>
                <span className="rounded-full bg-brand-gradient px-2.5 py-1 text-[10px]">Start replay</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-border bg-surface/60 p-2.5">
                  <p className="text-[10px] text-muted-foreground">{s.label}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-lg font-medium">
                    {s.value}
                    <span className="rounded-full bg-brand-blue/25 px-1.5 text-[9px] text-brand-sky">{s.chip}</span>
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-2 grid gap-2 md:grid-cols-[1.6fr_1fr]">
              {/* Area chart */}
              <div className="relative rounded-xl border border-border bg-surface/60 p-3">
                <p className="text-[10px] text-muted-foreground">Skill score</p>
                <p className="text-lg font-medium">
                  76.3 <span className="rounded-full bg-brand-blue/25 px-1.5 text-[9px] text-brand-sky">+12%</span>
                </p>
                <svg viewBox="0 0 400 140" className="mt-2 h-32 w-full">
                  <defs>
                    <linearGradient id="pv-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[28, 56, 84, 112].map((y) => (
                    <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="var(--border)" />
                  ))}
                  <path d="M0 125 C 40 120, 60 95, 100 100 S 150 50, 190 70 S 240 110, 270 80 S 330 20, 400 15 L 400 140 L 0 140 Z" fill="url(#pv-fill)" />
                  <path d="M0 125 C 40 120, 60 95, 100 100 S 150 50, 190 70 S 240 110, 270 80 S 330 20, 400 15" fill="none" stroke="var(--brand-sky)" strokeWidth="2" />
                  <path d="M0 130 C 50 128, 90 120, 130 112 S 210 105, 250 95 S 330 90, 400 70" fill="none" stroke="var(--brand-indigo)" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="190" cy="70" r="4" fill="var(--brand-ice)" />
                </svg>
                <div className="absolute left-[44%] top-[38%] rounded-lg bg-brand-gradient px-2 py-1 text-[10px] shadow-glow">
                  Replay passed · 6/6 tests
                </div>
              </div>

              {/* Bar chart */}
              <div className="rounded-xl border border-border bg-surface/60 p-3">
                <p className="text-[10px] text-muted-foreground">Contributions</p>
                <p className="text-lg font-medium">
                  24 <span className="rounded-full bg-brand-blue/25 px-1.5 text-[9px] text-brand-sky">this month</span>
                </p>
                <div className="mt-3 flex h-28 items-end gap-1">
                  {bars.map((h, i) => (
                    <span key={i} className={cn("flex-1 rounded-sm", i % 3 === 1 ? "bg-brand-sky" : "bg-brand-blue/70")} style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Glowing orb under the frame, like the reference */}
      <div className="absolute -bottom-6 left-1/2 grid size-12 -translate-x-1/2 place-items-center rounded-full border border-brand-sky/40 bg-background shadow-[0_0_30px_oklch(0.64_0.19_262/70%)]">
        <span className="grid size-7 place-items-center rounded-full bg-brand-gradient">
          <Sparkles className="size-3.5" />
        </span>
      </div>
    </div>
  );
}
