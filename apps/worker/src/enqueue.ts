import { Queue } from "bullmq";
import { env } from "./env.ts";
import { HANDLERS, QUEUE_NAME } from "./jobs.ts";

/**
 * Run a job now:  npm run enqueue -w @codeladder/worker -- index-repo repo=owner/name
 * Or run it inline without Redis:  ... -- index-repo repo=owner/name --inline
 */
const [name, ...rest] = process.argv.slice(2);
if (!name || !HANDLERS[name]) {
  console.error(`Usage: enqueue <${Object.keys(HANDLERS).join("|")}> [key=value ...] [--inline]`);
  process.exit(1);
}
const inline = rest.includes("--inline");
const data = Object.fromEntries(rest.filter((a) => a.includes("=")).map((a) => a.split(/=(.*)/s).slice(0, 2)));

if (inline) {
  console.info(await HANDLERS[name](data));
  process.exit(0);
}
const q = new Queue(QUEUE_NAME, { connection: { url: env.redisUrl, maxRetriesPerRequest: null } });
const job = await q.add(name, data, { attempts: 3, backoff: { type: "exponential", delay: 30_000 } });
console.info(`Queued ${name} as job ${job.id}`);
await q.close();
