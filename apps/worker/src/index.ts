import { Queue, Worker } from "bullmq";
import { env } from "./env.ts";
import { HANDLERS, QUEUE_NAME, SCHEDULES } from "./jobs.ts";
import { log } from "./clients.ts";

const connection = { url: env.redisUrl, maxRetriesPerRequest: null };

async function main() {
  const queue = new Queue(QUEUE_NAME, { connection });
  for (const s of SCHEDULES) {
    await queue.upsertJobScheduler(s.id, s.pattern ? { pattern: s.pattern } : { every: s.every! }, { name: s.name, data: {} });
  }
  log("worker", `schedules: ${SCHEDULES.map((s) => `${s.name} (${s.pattern ?? `every ${s.every! / 3_600_000}h`})`).join(", ")}`);

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const handler = HANDLERS[job.name];
      if (!handler) throw new Error(`Unknown job ${job.name}`);
      log(job.name, `start #${job.id} ${JSON.stringify(job.data)}`);
      const result = await handler(job.data);
      log(job.name, `done #${job.id}: ${result}`);
      return result;
    },
    { connection, concurrency: 2 },
  );
  worker.on("failed", (job, err) => log(job?.name ?? "?", `FAILED #${job?.id}: ${err.message}`));
  log("worker", `listening on queue "${QUEUE_NAME}" (${env.redisUrl.replace(/\/\/[^@]*@/, "//")})`);

  const stop = async () => {
    await worker.close();
    await queue.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
