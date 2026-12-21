import { ai, db, log } from "../clients.ts";

function mondayOf(d = new Date()): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() || 7) - 1));
  return x.toISOString().slice(0, 10);
}

/** F18: 5-line summary per team from the last 7 days of GitHub activity + milestones. */
export async function weeklySummary(data: { teamId?: string }): Promise<string> {
  const teams = await db().team.findMany({ where: data.teamId ? { id: data.teamId } : undefined, include: { milestones: true } });
  const weekOf = mondayOf();
  const since = new Date(Date.now() - 7 * 864e5);
  for (const team of teams) {
    const activity = await db().teamActivity.findMany({ where: { teamId: team.id, createdAt: { gte: since } } });
    const commitsByAuthor: Record<string, number> = {};
    for (const a of activity) if (a.kind === "commit") commitsByAuthor[a.author] = (commitsByAuthor[a.author] ?? 0) + 1;
    const res = await ai("/summary/weekly", {
      teamName: team.name,
      weekOf,
      prs: activity
        .filter((a) => a.kind === "pr" && a.number !== null)
        .map((a) => ({ number: a.number!, title: a.title, author: a.author, state: (["open", "merged", "closed"].includes(a.state) ? a.state : "open") as "open" | "merged" | "closed" })),
      commitsByAuthor,
      checkins: activity.filter((a) => a.kind === "checkin").map((a) => `${a.author}: ${a.title}`),
      milestones: team.milestones.map((m) => ({ title: m.title, status: m.status, dueDate: m.dueDate.toISOString().slice(0, 10) })),
    });
    await db().weeklySummary.upsert({
      where: { teamId_weekOf: { teamId: team.id, weekOf: new Date(weekOf) } },
      create: { teamId: team.id, weekOf: new Date(weekOf), lines: res.lines },
      update: { lines: res.lines },
    });
    log("weekly-summary", `${team.name}: ${res.lines[0]}`);
  }
  return `Wrote ${teams.length} summaries for week of ${weekOf}`;
}
