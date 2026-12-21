"use client";

import { ChevronRight, FileCode2, Folder, FolderOpen } from "lucide-react";
import { useState } from "react";
import type { RepoTreeNode } from "@codeladder/types";
import { cn } from "@/lib/utils";

function Node({ node, depth, selected, onSelect, changed }: { node: RepoTreeNode; depth: number; selected: string | null; onSelect: (p: string) => void; changed?: Set<string> }) {
  const [open, setOpen] = useState(depth < 2);
  const pad = { paddingLeft: `${depth * 0.75 + 0.5}rem` };
  if (node.type === "dir") {
    return (
      <li>
        <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-[13px] text-muted-foreground hover:bg-muted/50 hover:text-foreground" style={pad} aria-expanded={open}>
          <ChevronRight className={cn("size-3 shrink-0 transition-transform", open && "rotate-90")} />
          {open ? <FolderOpen className="size-3.5 shrink-0 text-[color:var(--brand-sky)]" /> : <Folder className="size-3.5 shrink-0 text-[color:var(--brand-sky)]" />}
          <span className="truncate">{node.name}</span>
        </button>
        {open && node.children && (
          <ul>
            {node.children.map((c) => (
              <Node key={c.path} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} changed={changed} />
            ))}
          </ul>
        )}
      </li>
    );
  }
  const active = selected === node.path;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(node.path)}
        className={cn("flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left font-mono text-[12px]", active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground")}
        style={{ paddingLeft: `${depth * 0.75 + 1.25}rem` }}
        aria-current={active ? "true" : undefined}
      >
        <FileCode2 className={cn("size-3.5 shrink-0", active ? "text-primary" : "")} />
        <span className="truncate">{node.name}</span>
        {changed?.has(node.path) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-warning" title="Edited" />}
      </button>
    </li>
  );
}

export function FileTree({ tree, selected, onSelect, changed }: { tree: RepoTreeNode[]; selected: string | null; onSelect: (path: string) => void; changed?: Set<string> }) {
  if (!tree.length) return <p className="p-3 text-xs text-muted-foreground">No files indexed for this repo yet.</p>;
  return (
    <ul className="py-1" aria-label="Files">
      {tree.map((n) => (
        <Node key={n.path} node={n} depth={0} selected={selected} onSelect={onSelect} changed={changed} />
      ))}
    </ul>
  );
}
