import { Star } from "lucide-react";
import type { Difficulty, SkillLevel } from "@codeladder/types";
import { Badge } from "@/components/ui/badge";
import { RUNG_NAMES } from "@/lib/format";
import { cn } from "@/lib/utils";

export function RungBadge({ rung, className }: { rung: number; className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-black/15 bg-neutral-100 font-mono text-[11px] text-neutral-900", className)}>
      Rung {rung}
    </Badge>
  );
}

const LEVEL_STYLE: Record<SkillLevel, string> = {
  Beginner: "border-black/10 text-neutral-600 bg-white",
  Working: "border-black/20 text-neutral-800 bg-neutral-100",
  Strong: "border-black bg-[#0b0b0c] text-white",
};

export function LevelBadge({ level, className }: { level: SkillLevel; className?: string }) {
  return (
    <Badge variant="outline" className={cn(LEVEL_STYLE[level], className)}>
      {level}
    </Badge>
  );
}

const DIFF_STYLE: Record<Difficulty, string> = {
  Easy: "border-black/15 text-neutral-700 bg-white",
  Medium: "border-black/25 text-neutral-900 bg-neutral-100",
  Hard: "border-black bg-[#0b0b0c] text-white",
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
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-900">
      <span className="size-1.5 rounded-full bg-neutral-950" /> Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
      <span className="size-1.5 rounded-full bg-neutral-400" /> Self-reported
    </span>
  );
}

export function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            size === "lg" ? "size-5" : "size-3.5",
            i <= Math.round(value) ? "fill-neutral-950 text-neutral-950" : "text-neutral-300",
          )}
        />
      ))}
    </span>
  );
}

export function MatchMeter({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-200">
        <div className="h-full rounded-full bg-[#0b0b0c]" style={{ width: `${v}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-foreground">{v}%</span>
    </div>
  );
}

export function StatCard({ label, value, hint, className }: { label: string; value: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-white p-4 shadow-card", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-medium tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SectionTitle({ children, action, id }: { children: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-3 flex scroll-mt-24 items-center justify-between gap-3">
      <h2 className="font-heading text-lg font-medium">{children}</h2>
      {action}
    </div>
  );
}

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
              here && "border-black bg-neutral-950 text-white shadow-glow",
              done && "border-black/15 bg-neutral-100 text-neutral-900",
              !here && !done && "border-border bg-white text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs",
                here ? "bg-white text-neutral-950" : done ? "bg-neutral-950 text-white" : "bg-neutral-100",
              )}
            >
              {r}
            </span>
            <span className={cn("text-sm", here && "font-medium text-white")}>{RUNG_NAMES[r]}</span>
            {here && <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-neutral-300">You</span>}
            {done && <span className="ml-auto text-[11px] text-neutral-600">Done</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function DiffView({ diff, className, maxHeight = "28rem" }: { diff: string; className?: string; maxHeight?: string }) {
  const lines = diff.split("\n");
  return (
    <pre className={cn("overflow-auto rounded-xl border border-border bg-code p-3 font-mono text-[12px] leading-5", className)} style={{ maxHeight }}>
      {lines.map((l, i) => (
        <div
          key={i}
          className={cn(
            "whitespace-pre px-2",
            l.startsWith("+") && !l.startsWith("+++") && "bg-emerald-50 text-emerald-800",
            l.startsWith("-") && !l.startsWith("---") && "bg-rose-50 text-rose-800",
            l.startsWith("@@") && "text-neutral-900 font-semibold",
            (l.startsWith("diff ") || l.startsWith("+++") || l.startsWith("---")) && "text-muted-foreground",
          )}
        >
          {l || " "}
        </div>
      ))}
    </pre>
  );
}
