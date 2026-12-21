import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-brand-aura px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">404</p>
      <h1 className="text-2xl font-semibold">We couldn’t find that page</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        The link may be old, or the page was moved. Your dashboard is a good place to start again.
      </p>
      <Link href="/student" className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}>
        Back to dashboard
      </Link>
    </main>
  );
}
