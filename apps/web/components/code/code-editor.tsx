"use client";

import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import { useEffect, useRef } from "react";
import { Skeleton } from "@/components/ui/skeleton";

type MonacoEditor = Parameters<OnMount>[0];

const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("codeladder", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6b7aa6", fontStyle: "italic" },
      { token: "keyword", foreground: "7fb2ff" },
      { token: "string", foreground: "a5f3fc" },
      { token: "number", foreground: "93c5fd" },
      { token: "type", foreground: "c7d2fe" },
    ],
    colors: {
      "editor.background": "#0b1026",
      "editor.lineHighlightBackground": "#131a3a",
      "editorLineNumber.foreground": "#4a5680",
      "editorLineNumber.activeForeground": "#7fb2ff",
      "editor.selectionBackground": "#3b6cf555",
      "editorCursor.foreground": "#7fb2ff",
      "editorIndentGuide.background1": "#1a2246",
    },
  });
};

const LANG: Record<string, string> = { ts: "typescript", tsx: "typescript", js: "javascript", jsx: "javascript", py: "python", md: "markdown", json: "json", go: "go", java: "java", rs: "rust", css: "css", html: "html", yml: "yaml", yaml: "yaml", sh: "shell", sql: "sql" };

export function languageFor(path: string, fallback = "plaintext"): string {
  return LANG[path.split(".").pop() ?? ""] ?? fallback;
}

/**
 * Monaco editor in the CodeLadder theme.
 * `highlight` scrolls to and highlights a line range (used when the explainer cites path:line).
 */
export function CodeEditor({
  path,
  value,
  onChange,
  readOnly = false,
  highlight,
  onSelectLines,
  height = "100%",
}: {
  path: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  highlight?: { line: number; endLine?: number } | null;
  onSelectLines?: (range: { startLine: number; endLine: number } | null) => void;
  height?: string;
}) {
  const editorRef = useRef<MonacoEditor | null>(null);
  const decorations = useRef<string[]>([]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed || !highlight) return;
    const end = highlight.endLine ?? highlight.line;
    ed.revealLinesInCenter(highlight.line, end);
    decorations.current = ed.deltaDecorations(decorations.current, [
      { range: { startLineNumber: highlight.line, startColumn: 1, endLineNumber: end, endColumn: 1 }, options: { isWholeLine: true, className: "cl-highlight-line", linesDecorationsClassName: "cl-highlight-gutter" } },
    ]);
  }, [highlight, path]);

  return (
    <Editor
      height={height}
      path={path}
      language={languageFor(path)}
      value={value}
      theme="codeladder"
      beforeMount={defineTheme}
      loading={<Skeleton className="m-4 h-[80%] w-[calc(100%-2rem)] bg-surface-raised" />}
      onMount={(ed) => {
        editorRef.current = ed;
        ed.onDidChangeCursorSelection((e) => {
          const s = e.selection;
          if (!onSelectLines) return;
          if (s.startLineNumber === s.endLineNumber && s.startColumn === s.endColumn) onSelectLines(null);
          else onSelectLines({ startLine: s.startLineNumber, endLine: s.endLineNumber });
        });
      }}
      onChange={(v) => onChange?.(v ?? "")}
      options={{
        readOnly,
        fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
        fontSize: 13,
        lineHeight: 20,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        padding: { top: 12 },
        renderLineHighlight: "all",
        smoothScrolling: true,
        tabSize: 2,
        automaticLayout: true,
      }}
    />
  );
}
