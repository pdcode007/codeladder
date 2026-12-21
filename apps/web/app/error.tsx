"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Friendly page for unexpected render errors (H10). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[ui]", error);
  }, [error]);
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6">
      <div className="max-w-md space-y-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/15 text-destructive">
          <AlertTriangle className="size-6" />
        </span>
        <h1 className="text-2xl font-semibold">Something broke on this page</h1>
        <p className="text-muted-foreground">It&apos;s not you. Try again — if it keeps happening, send us the code below.</p>
        {error.digest && <p className="font-mono text-xs text-muted-foreground">Error ID: {error.digest}</p>}
        <div className="flex justify-center gap-3">
          <Button onClick={reset}>
            <RefreshCw /> Try again
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
