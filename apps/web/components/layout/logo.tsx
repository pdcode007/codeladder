import Link from "next/link";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

/** CodeLadder monochrome editorial wordmark. */
export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-8 place-items-center rounded-xl bg-[#0b0b0c] text-white shadow-glow">
        <BookOpen className="size-4" aria-hidden />
      </span>
      <span className="font-heading text-lg font-medium tracking-tight text-[#0b0b0c]">
        Code<span className="italic text-neutral-500">Ladder</span>
      </span>
    </Link>
  );
}
