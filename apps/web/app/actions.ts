"use server";

import { signIn, signOut } from "@/auth";

/** Server actions for GitHub sign-in / sign-out (Auth.js handles CSRF for these). */
export async function signInWithGithub(formData: FormData): Promise<void> {
  const next = String(formData.get("next") ?? "") || "/student";
  await signIn("github", { redirectTo: next.startsWith("/") ? next : "/student" });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
