"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { signInWithGithub } from "@/app/actions";
import { GithubIcon } from "@/components/shared/github-icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CTA_CLASS = cn(buttonVariants({ variant: "light", size: "lg" }), "h-11 gap-2 px-6 text-sm");

/**
 * "Continue with GitHub". Reads ?next= and ?signin=1 on the client so the landing page itself
 * stays static (prerendered once, served from Vercel's CDN).
 */
export function SignInCta({ mocks, showNotice = false }: { mocks: boolean; showNotice?: boolean }) {
  const sp = useSearchParams();
  const next = sp.get("next") || "/student";
  const askSignIn = showNotice && sp.get("signin") === "1";

  return (
    <div className="flex flex-col items-center gap-4">
      {askSignIn && <p className="rounded-full border border-primary/40 bg-primary/15 px-4 py-1.5 text-xs">Sign in with GitHub to continue.</p>}
      {mocks ? (
        <Link href="/onboarding" className={CTA_CLASS}>
          <GithubIcon className="size-4" /> Continue with GitHub <ArrowUpRight className="size-4" />
        </Link>
      ) : (
        <form action={signInWithGithub}>
          <input type="hidden" name="next" value={next.startsWith("/") ? next : "/student"} />
          <button type="submit" className={CTA_CLASS}>
            <GithubIcon className="size-4" /> Continue with GitHub <ArrowUpRight className="size-4" />
          </button>
        </form>
      )}
    </div>
  );
}

/** Same button, rendered while the client part loads (no layout shift). */
export function SignInCtaFallback() {
  return (
    <div className="flex flex-col items-center gap-4">
      <span className={CTA_CLASS}>
        <GithubIcon className="size-4" /> Continue with GitHub <ArrowUpRight className="size-4" />
      </span>
    </div>
  );
}
