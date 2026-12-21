import Link from "next/link";
import { cn } from "@/lib/utils";

/** CodeLadder wordmark: 4-rung ladder glyph + name. */
export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand-gradient shadow-glow">
        <svg viewBox="0 0 20 20" className="size-4 text-primary-foreground" aria-hidden>
          <path
            d="M6 2v16M14 2v16M6 5h8M6 9h8M6 13h8M6 17h8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </span>
      <span className="font-heading text-[15px] font-medium tracking-tight">
        Code<span className="font-accent text-[17px] text-brand-sky">Ladder</span>
      </span>
    </Link>
  );
}
