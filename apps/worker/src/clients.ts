import { PrismaPg } from "@prisma/adapter-pg";
import { Octokit } from "octokit";
import type { AI } from "@codeladder/types";
import { PrismaClient } from "../../web/generated/prisma/client.ts";
import { env } from "./env.ts";

let prisma: PrismaClient | null = null;
export function db(): PrismaClient {
  if (!env.databaseUrl) throw new Error("DATABASE_URL is not set");
  prisma ??= new PrismaClient({ adapter: new PrismaPg({ connectionString: env.databaseUrl }) });
  return prisma;
}

export const github = new Octokit({ auth: env.githubToken || undefined, userAgent: "codeladder-worker" });

type Paths = AI.paths;
type PostPath = { [P in keyof Paths]: Paths[P] extends { post: unknown } ? P : never }[keyof Paths];
type Body<P extends PostPath> = Paths[P] extends { post: { requestBody: { content: { "application/json": infer B } } } } ? B : never;
type Res<P extends PostPath> = Paths[P] extends { post: { responses: { 200: { content: { "application/json": infer R } } } } } ? R : never;

/** Typed call to the AI service (same generated types as the web app). */
export async function ai<P extends PostPath>(p: P, body: Body<P>, timeoutMs = 300_000): Promise<Res<P>> {
  const res = await fetch(`${env.aiServiceUrl}${p}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": "worker" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`AI ${p} failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as Res<P>;
}

export function log(job: string, msg: string): void {
  console.info(`[${new Date().toISOString()}] [${job}] ${msg}`);
}
