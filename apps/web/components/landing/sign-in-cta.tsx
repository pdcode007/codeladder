"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signInWithGithub } from "@/app/actions";
import { GithubIcon } from "@/components/shared/github-icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CTA_CLASS = cn(buttonVariants({ size: "lg" }), "h-12 gap-2 rounded-full bg-brand-gradient px-7 text-base shadow-glow");

/**
 * "Continue with GitHub". Reads ?next= on the client so the landing page itself stays static
 * (prerendered once at build time and served from Vercel's CDN).
 */
export function SignInCta({ mocks }: { mocks: boolean }) {
  const next = useSearchParams().get("next") || "/student";

  return mocks ? (
    <Link href="/onboarding" className={CTA_CLASS}>
      <GithubIcon className="size-5" /> Continue with GitHub
    </Link>
  ) : (
    <form action={signInWithGithub}>
      <input type="hidden" name="next" value={next.startsWith("/") ? next : "/student"} />
      <button type="submit" className={CTA_CLASS}>
        <GithubIcon className="size-5" /> Continue with GitHub
      </button>
    </form>
  );
}

/** The same button, shown while the client part loads (no layout shift). */
export function SignInCtaFallback() {
  return (
    <span className={CTA_CLASS}>
      <GithubIcon className="size-5" /> Continue with GitHub
    </span>
  );
}

/** "Sign in to continue" banner, shown when proxy.ts redirected here with ?signin=1. */
export function SignInNotice() {
  if (useSearchParams().get("signin") !== "1") return null;
  return <p className="mt-6 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm">Sign in with GitHub to continue.</p>;
}
