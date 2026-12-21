import { Star } from "lucide-react";
import type { Difficulty, SkillLevel } from "@codeladder/types";
import { Badge } from "@/components/ui/badge";
import { RUNG_NAMES } from "@/lib/format";
import { cn } from "@/lib/utils";

export function RungBadge({ rung, className }: { rung: number; className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-primary/40 font-mono text-[11px] text-primary", className)}>
      Rung {rung}
    </Badge>
  );
}

const LEVEL_STYLE: Record<SkillLevel, string> = {
  Beginner: "border-border text-muted-foreground",
  Working: "border-brand-sky/50 text-[color:var(--brand-sky)] bg-brand-sky/10",
  Strong: "border-primary/50 text-primary bg-primary/10",
};

export function LevelBadge({ level, className }: { level: SkillLevel; className?: string }) {
  return (
    <Badge variant="outline" className={cn(LEVEL_STYLE[level], className)}>
      {level}
    </Badge>
  );
}

const DIFF_STYLE: Record<Difficulty, string> = {
  Easy: "border-success/40 text-success bg-success/10",
  Medium: "border-warning/40 text-warning bg-warning/10",
  Hard: "border-destructive/40 text-destructive bg-destructive/10",
};

export function DifficultyBadge({ difficulty, className }: { difficulty: Difficulty; className?: string }) {
  return (
    <Badge variant="outline" className={cn(DIFF_STYLE[difficulty], className)}>
      {difficulty}
    </Badge>
  );
}

export function VerifiedDot({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
      <span className="size-1.5 rounded-full bg-success" /> Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
      <span className="size-1.5 rounded-full bg-muted-foreground/50" /> Self-reported
    </span>
  );
}

export function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(size === "lg" ? "size-5" : "size-3.5", i <= Math.round(value) ? "fill-primary text-primary" : "text-muted-foreground/40")} />
      ))}
    </span>
  );
}

/** Horizontal match bar with % label. */
export function MatchMeter({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${v}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-foreground">{v}%</span>
    </div>
  );
}

export function StatCard({ label, value, hint, className }: { label: string; value: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={cn("rounded-2xl glass p-4", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-4xl italic leading-none text-brand-sky tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SectionTitle({ children, action, id }: { children: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-3 flex scroll-mt-24 items-center justify-between gap-3">
      <h2 className="font-heading text-base font-medium">{children}</h2>
      {action}
    </div>
  );
}

/** The 4-rung ladder: current rung glows, completed rungs are filled. */
export function Ladder({ current, compact = false }: { current: number; compact?: boolean }) {
  return (
    <ol className={cn("flex flex-col-reverse gap-2", compact && "gap-1.5")} aria-label={`Ladder: you are on rung ${current} of 4`}>
      {[1, 2, 3, 4].map((r) => {
        const done = r < current;
        const here = r === current;
        return (
          <li
            key={r}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors",
              here && "border-primary/60 bg-primary/10 shadow-glow",
              done && "border-brand-sky/40 bg-brand-sky/10",
              !here && !done && "border-border bg-surface/60 text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs",
                here ? "bg-brand-gradient text-white" : done ? "bg-brand-sky/30 text-foreground" : "bg-muted",
              )}
            >
              {r}
            </span>
            <span className={cn("text-sm", here && "font-medium text-foreground")}>{RUNG_NAMES[r]}</span>
            {here && <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-primary">You</span>}
            {done && <span className="ml-auto text-[11px] text-muted-foreground">Done</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Coloured unified diff. */
export function DiffView({ diff, className, maxHeight = "28rem" }: { diff: string; className?: string; maxHeight?: string }) {
  const lines = diff.split("\n");
  return (
    <pre className={cn("overflow-auto rounded-xl border border-border bg-code p-3 font-mono text-[12px] leading-5", className)} style={{ maxHeight }}>
      {lines.map((l, i) => (
        <div
          key={i}
          className={cn(
            "whitespace-pre px-2",
            l.startsWith("+") && !l.startsWith("+++") && "bg-success/10 text-success",
            l.startsWith("-") && !l.startsWith("---") && "bg-destructive/10 text-destructive",
            l.startsWith("@@") && "text-[color:var(--brand-sky)]",
            (l.startsWith("diff ") || l.startsWith("+++") || l.startsWith("---")) && "text-muted-foreground",
          )}
        >
          {l || " "}
        </div>
      ))}
    </pre>
  );
}
