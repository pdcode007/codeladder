import { cn } from "@/lib/utils";

interface PageContainerProps {
  title?: string;
  description?: string;
  /** Small mono label above the title, e.g. "Rung 2". */
  eyebrow?: string;
  /** Buttons shown on the right of the header. */
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Standard page wrapper: max width, padding, and an optional header. */
export function PageContainer({
  title,
  description,
  eyebrow,
  actions,
  className,
  children,
}: PageContainerProps) {
  return (
    <div className={cn("mx-auto w-full max-w-page px-6 py-8 lg:px-10", className)}>
      {(title || actions) && (
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
            )}
            {title && <h1 className="text-2xl font-semibold lg:text-3xl">{title}</h1>}
            {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </div>
  );
}
