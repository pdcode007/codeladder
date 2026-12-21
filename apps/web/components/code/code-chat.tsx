"use client";

import { ArrowUp, FileCode2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, CodeReference, ExplainResponse } from "@codeladder/types";
import { Markdown } from "@/components/shared/markdown";
import { InlineError } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/** F7: "What does this do?" chat. Answers cite path:line; clicking one jumps the editor there. */
export function CodeChat({
  repo,
  replayId,
  currentPath,
  selection,
  onReference,
  suggestions = ["What does this folder do?", "Where is the discount calculated?", "Which test covers this?"],
}: {
  repo: string;
  replayId?: string;
  currentPath: string | null;
  selection: { startLine: number; endLine: number } | null;
  onReference: (ref: CodeReference) => void;
  suggestions?: string[];
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [q, setQ] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const ask = useMutation((question: string) =>
    api<ExplainResponse>("/api/explain", {
      body: { repo, question, path: currentPath ?? undefined, startLine: selection?.startLine, endLine: selection?.endLine, replayId },
    }),
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, ask.pending]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || ask.pending) return;
    const context = selection && currentPath ? ` (${currentPath}:${selection.startLine}${selection.endLine !== selection.startLine ? `-${selection.endLine}` : ""})` : "";
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", content: text + context }]);
    setQ("");
    const res = await ask.run(text);
    if (res) setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: res.answer, references: res.references }]);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <div className="space-y-3 p-2 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-heading text-xs text-foreground">
              <Sparkles className="size-4 text-primary" /> Ask about this code
            </p>
            <p className="text-xs">Select lines in the editor to ask about them. Answers point to exact files and lines.</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary/50 hover:text-foreground">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn("rounded-xl px-3 py-2.5 text-sm", m.role === "user" ? "ml-6 bg-primary/10 text-foreground" : "mr-2 border border-border bg-surface")}>
            {m.role === "assistant" ? <Markdown text={m.content} className="text-[13px] text-foreground/90" /> : m.content}
            {m.references && m.references.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.references.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onReference(r)}
                    className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/5 px-2 py-0.5 font-mono text-[11px] text-primary hover:bg-primary/15"
                  >
                    <FileCode2 className="size-3" />
                    {r.path}:{r.line}
                    {r.endLine && r.endLine !== r.line ? `-${r.endLine}` : ""}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {ask.pending && <div className="mr-2 animate-pulse rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-muted-foreground">Reading the code…</div>}
        <InlineError error={ask.error} />
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(q);
        }}
      >
        <textarea
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(q);
            }
          }}
          rows={2}
          maxLength={1000}
          placeholder={selection ? `Ask about lines ${selection.startLine}–${selection.endLine}…` : "Ask about the code…"}
          aria-label="Question about the code"
          className="min-h-10 flex-1 resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
        />
        <Button type="submit" size="icon" disabled={!q.trim() || ask.pending} aria-label="Send" className="bg-brand-gradient">
          <ArrowUp />
        </Button>
      </form>
    </div>
  );
}
