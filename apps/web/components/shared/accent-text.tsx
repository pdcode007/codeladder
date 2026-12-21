/**
 * Renders "Plain text with *accent* words": words wrapped in asterisks are set in the
 * serif italic accent font (the reference's "AI-led *automation*" style).
 */
export function AccentText({ text, accentClassName = "font-accent text-brand-sky" }: { text: string; accentClassName?: string }) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
          <em key={i} className={accentClassName}>
            {p.slice(1, -1)}
          </em>
        ) : (
          p
        ),
      )}
    </>
  );
}
