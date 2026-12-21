"use client";

import Link from "next/link";
import { use, useState } from "react";
import { Building2, GraduationCap } from "lucide-react";
import type { Role } from "@codeladder/types";
import { signInWithGithub } from "@/app/actions";
import { Logo } from "@/components/layout/logo";
import { useSession } from "@/components/layout/session-provider";
import { GithubIcon } from "@/components/shared/github-icon";
import { Async, InlineError } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Info = { role: Role; companyName: string | null; valid: boolean };

/** Companies and mentors join by invite: remember the invite, then sign in with GitHub. */
export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = use(params);
  const state = useApi<Info>(`/api/invites/${token}`);
  const { mocks } = useSession();
  const [accepted, setAccepted] = useState(false);
  const accept = useMutation(() => api<Info>(`/api/invites/${token}`, { method: "POST" }));

  return (
    <div className="grid min-h-dvh place-items-center bg-brand-aura px-6">
      <div className="w-full max-w-md space-y-6">
        <Logo />
        <Async state={state}>
          {(info) =>
            !info.valid ? (
              <Card>
                <CardContent className="space-y-3 p-6">
                  <p className="font-heading">This invite has been used or doesn&apos;t exist</p>
                  <p className="text-sm text-muted-foreground">Ask your CodeLadder contact for a new link.</p>
                  <Link href="/" className={buttonVariants({ variant: "outline" })}>Go home</Link>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-primary/40 shadow-glow">
                <CardContent className="space-y-5 p-6">
                  <span className="grid size-12 place-items-center rounded-full bg-brand-gradient text-white">
                    {info.role === "company" ? <Building2 className="size-5" /> : <GraduationCap className="size-5" />}
                  </span>
                  <div>
                    <h1 className="text-2xl font-semibold">You&apos;re invited</h1>
                    <p className="mt-2 text-muted-foreground">
                      {info.role === "company" ? `Join ${info.companyName ?? "your company"} on CodeLadder to post problems and rate student work.` : "Join CodeLadder as a faculty guide or industry mentor."}
                    </p>
                  </div>
                  {mocks ? (
                    <Link href={info.role === "company" ? "/company" : "/mentor"} className={cn(buttonVariants({ size: "lg" }), "h-11 w-full rounded-full bg-brand-gradient")}>
                      Continue (demo)
                    </Link>
                  ) : accepted ? (
                    <form action={signInWithGithub}>
                      <input type="hidden" name="next" value={info.role === "company" ? "/company" : "/mentor"} />
                      <Button type="submit" size="lg" className="h-11 w-full gap-2 rounded-full bg-brand-gradient">
                        <GithubIcon className="size-5" /> Continue with GitHub
                      </Button>
                    </form>
                  ) : (
                    <Button size="lg" className="h-11 w-full rounded-full bg-brand-gradient" disabled={accept.pending} onClick={async () => { if (await accept.run()) setAccepted(true); }}>
                      Accept invite
                    </Button>
                  )}
                  <InlineError error={accept.error} />
                </CardContent>
              </Card>
            )
          }
        </Async>
      </div>
    </div>
  );
}
