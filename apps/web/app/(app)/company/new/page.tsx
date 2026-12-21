"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { FileText, Loader2, Plus, Rocket, Save, Sparkles, Trash2, Upload, X } from "lucide-react";
import type { Difficulty, Problem, ProblemCard, ProblemDraftResponse, ProblemType } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DifficultyBadge } from "@/components/shared/bits";
import { ErrorState, InlineError, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX_PDF_BYTES = 6 * 1024 * 1024;
const EXAMPLE =
  "our webhook sender just drops events if the merchant's server is down. we need retries w/ backoff, maybe 5 tries over a day? also failed ones should go somewhere we can replay them from the dashboard. it's node + redis. tests are jest. would be nice to have a small admin page later but not now";

/** F11: paste a messy problem (or a PDF) → editable task card → publish. */
export default function NewProblemPage() {
  return (
    <Suspense fallback={<div className="p-10"><LoadingState /></div>}>
      <NewProblem />
    </Suspense>
  );
}

function NewProblem() {
  const sp = useSearchParams();
  const editId = sp.get("edit");
  const existing = useApi<Problem>(editId ? `/api/problems/${editId}` : null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const current = problem ?? existing.data ?? null;

  return (
    <PageContainer eyebrow="Post a problem" title={current ? "Check the task *card*" : "Describe your *problem*"} description={current ? "We structured your description. Edit anything, then publish." : "Write it however it comes out — bullet points, a Slack message, a PDF brief. We'll turn it into a clear task card."}>
      {editId && existing.error ? (
        <ErrorState error={existing.error} onRetry={existing.reload} />
      ) : editId && !current ? (
        <LoadingState rows={4} />
      ) : current ? (
        <CardEditor key={current.id} problem={current} onSaved={setProblem} />
      ) : (
        <DraftForm onDrafted={setProblem} />
      )}
    </PageContainer>
  );
}

function DraftForm({ onDrafted }: { onDrafted: (p: Problem) => void }) {
  const [type, setType] = useState<ProblemType>("micro_task");
  const [rawText, setRawText] = useState("");
  const [pdf, setPdf] = useState<{ name: string; base64: string } | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const draft = useMutation(() => api<ProblemDraftResponse>("/api/problems", { body: { rawText, type, pdfBase64: pdf?.base64 } }));

  async function pickPdf(file: File | undefined) {
    setPdfError(null);
    if (!file) return;
    if (file.type !== "application/pdf") return setPdfError("Please choose a PDF file.");
    if (file.size > MAX_PDF_BYTES) return setPdfError("That PDF is over 6 MB. Paste the key parts as text instead.");
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    setPdf({ name: file.name, base64: btoa(bin) });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      <Card>
        <CardContent className="space-y-5 p-6">
          <div>
            <p className="mb-2 text-sm font-medium">What size is it?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["micro_task", "Micro-task", "One student, 1–2 weeks. Needs Rung 3."],
                  ["project", "Project", "A team of 3–4 with a guide and mentor, 6–10 weeks. Needs Rung 4."],
                ] as const
              ).map(([v, label, hint]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setType(v)}
                  aria-pressed={type === v}
                  className={cn("rounded-xl border p-4 text-left transition-colors", type === v ? "border-primary/60 bg-primary/10" : "border-border hover:bg-muted/40")}
                >
                  <p className="font-medium">{label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="raw" className="text-sm font-medium">
                Describe the problem
              </label>
              <button type="button" className="text-xs text-primary hover:underline" onClick={() => setRawText(EXAMPLE)}>
                Use an example
              </button>
            </div>
            <textarea
              id="raw"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={10}
              maxLength={20000}
              placeholder="What's broken or missing, what you have (code, data), and when you need it…"
              className="w-full resize-y rounded-xl border border-border bg-surface p-4 text-sm outline-none focus:border-primary/50"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground">
              <Upload className="size-4" /> Attach a PDF brief
              <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => pickPdf(e.target.files?.[0])} />
            </label>
            {pdf && (
              <span className="inline-flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5 text-sm">
                <FileText className="size-4 text-primary" /> {pdf.name}
                <button type="button" aria-label="Remove PDF" onClick={() => setPdf(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </span>
            )}
            {pdfError && <span className="text-sm text-destructive">{pdfError}</span>}
          </div>
          <div className="flex items-center gap-4 border-t border-border pt-5">
            <Button
              size="lg"
              className="h-11 rounded-full bg-brand-gradient px-6 shadow-glow"
              disabled={draft.pending || (!rawText.trim() && !pdf)}
              onClick={async () => {
                const r = await draft.run();
                if (r) onDrafted(r.problem);
              }}
            >
              {draft.pending ? <Loader2 className="animate-spin" /> : <Sparkles />} {draft.pending ? "Structuring…" : "Turn into a task card"}
            </Button>
            <InlineError error={draft.error} />
          </div>
        </CardContent>
      </Card>
      <aside className="space-y-3 text-sm text-muted-foreground">
        <Card>
          <CardContent className="space-y-2 p-5">
            <p className="font-heading text-sm text-foreground">What you&apos;ll get</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>A clear title and summary</li>
              <li>Deliverables students can tick off</li>
              <li>Skills with how much each matters</li>
              <li>A difficulty estimate with the reason</li>
            </ul>
            <p className="pt-2">Nothing is published until you say so.</p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function CardEditor({ problem, onSaved }: { problem: Problem; onSaved: (p: Problem) => void }) {
  const router = useRouter();
  const [card, setCard] = useState<ProblemCard>(problem.card);
  const [type, setType] = useState<ProblemType>(problem.type);
  const [difficulty, setDifficulty] = useState<Difficulty>(problem.difficulty);
  const [overridden, setOverridden] = useState(false);
  const [newSkill, setNewSkill] = useState("");
  const [dirty, setDirty] = useState(false);
  const save = useMutation(() => api<Problem>(`/api/problems/${problem.id}`, { method: "PATCH", body: { card, type, ...(overridden ? { difficulty } : {}) } }));
  const publish = useMutation(() => api<Problem>(`/api/problems/${problem.id}/publish`, { method: "POST" }));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (patch: Partial<ProblemCard>) => {
    setCard((c) => ({ ...c, ...patch }));
    setDirty(true);
  };

  async function doSave() {
    const r = await save.run();
    if (r) {
      setDirty(false);
      setCard(r.card);
      setDifficulty(r.difficulty);
      onSaved(r);
    }
    return r;
  }

  const published = problem.status !== "draft";
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <Card>
        <CardContent className="space-y-5 p-6">
          <Field label="Title">
            <Input value={card.title} onChange={(e) => edit({ title: e.target.value })} />
          </Field>
          <Field label="Summary">
            <textarea value={card.summary} onChange={(e) => edit({ summary: e.target.value })} rows={3} className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary/50" />
          </Field>
          <Field label="Deliverables">
            <div className="space-y-2">
              {card.deliverables.map((d, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={d} onChange={(e) => edit({ deliverables: card.deliverables.map((x, k) => (k === i ? e.target.value : x)) })} aria-label={`Deliverable ${i + 1}`} />
                  <Button variant="ghost" size="icon" aria-label="Remove deliverable" onClick={() => edit({ deliverables: card.deliverables.filter((_, k) => k !== i) })}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => edit({ deliverables: [...card.deliverables, ""] })}>
                <Plus /> Add deliverable
              </Button>
            </div>
          </Field>
          <Field label="Skills (how much each matters)">
            <div className="space-y-2">
              {card.skills.map((s, i) => (
                <div key={s.name} className="flex items-center gap-3">
                  <span className="w-40 truncate text-sm">{s.name}</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.1}
                    value={s.weight}
                    aria-label={`Weight for ${s.name}`}
                    onChange={(e) => edit({ skills: card.skills.map((x, k) => (k === i ? { ...x, weight: Number(e.target.value) } : x)) })}
                    className="flex-1 accent-[var(--brand-sky)]"
                  />
                  <span className="w-10 text-right font-mono text-xs">{Math.round(s.weight * 100)}%</span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${s.name}`} onClick={() => edit({ skills: card.skills.filter((_, k) => k !== i) })}>
                    <X />
                  </Button>
                </div>
              ))}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newSkill.trim();
                  if (!name || card.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
                  edit({ skills: [...card.skills, { name, weight: 0.5 }] });
                  setNewSkill("");
                }}
              >
                <Input value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Add a skill, e.g. PostgreSQL" className="max-w-xs" />
                <Button type="submit" variant="outline" size="sm" className="h-9">
                  <Plus /> Add
                </Button>
              </form>
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Data / access available">
              <textarea value={card.dataAvailable} onChange={(e) => edit({ dataAvailable: e.target.value })} rows={2} className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary/50" />
            </Field>
            <Field label="Timeline">
              <Input value={card.timeline} onChange={(e) => edit({ timeline: e.target.value })} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <aside className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Difficulty</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              {(["Easy", "Medium", "Hard"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDifficulty(d);
                    setOverridden(true);
                    setDirty(true);
                  }}
                  className={cn("flex-1 rounded-lg border py-2 text-sm", difficulty === d ? "border-primary/60 bg-primary/10" : "border-border text-muted-foreground")}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{overridden ? "You set this by hand. Save to keep it." : card.difficultyReason}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Type:
              {(["micro_task", "project"] as const).map((t) => (
                <button key={t} type="button" onClick={() => { setType(t); setDirty(true); }} className={cn("rounded-full border px-2.5 py-0.5", type === t ? "border-primary/60 text-foreground" : "border-border")}>
                  {t === "project" ? "Project" : "Micro-task"}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Students need Rung {type === "project" ? 4 : 3}+ to apply. <DifficultyBadge difficulty={difficulty} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 p-5">
            <Button variant="outline" className="w-full" disabled={save.pending || !dirty} onClick={doSave}>
              {save.pending ? <Loader2 className="animate-spin" /> : <Save />} {dirty ? "Save changes" : "Saved"}
            </Button>
            {!published && (
              <Button
                className="h-10 w-full rounded-full bg-brand-gradient shadow-glow"
                disabled={publish.pending || save.pending}
                onClick={async () => {
                  if (dirty && !(await doSave())) return;
                  const r = await publish.run();
                  if (r) router.push(`/company/problems/${r.id}`);
                }}
              >
                <Rocket /> {publish.pending ? "Publishing…" : "Publish to students"}
              </Button>
            )}
            <InlineError error={save.error ?? publish.error} />
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Your original text</summary>
              <p className="mt-2 whitespace-pre-wrap rounded-lg bg-surface p-3">{problem.rawText}</p>
            </details>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}
