"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileCode2,
  Layers,
  LogOut,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from "lucide-react";
import { companies, problems as MOCK_PROBLEMS, replayIssues, skills as SKILL_CATALOG } from "@codeladder/mock";
import type { Company, Problem, WeightedSkill } from "@codeladder/types";
import {
  GlassActionButton,
  GlassButton,
  GlassInput,
  GlassTabs,
} from "@/components/liquid-glass";
import { useUserWorkspace } from "@/components/layout/user-workspace-provider";
import { cn } from "@/lib/utils";

type FilterMode = "all" | "best_match" | "micro_task" | "project";
type NotebookSpread = "cover" | "requirements" | "personalized" | "lagged" | "apply";

interface PersonalizedBook {
  problem: Problem;
  company: Company | undefined;
  variant: "obsidian" | "linen";
  matchedSkills: (WeightedSkill & { verified: boolean })[];
  laggedSkills: (WeightedSkill & { impactPercent: number; bridgeHref: string; bridgeLabel: string })[];
  bonusSkills: string[];
  matchPercent: number;
}

function normalizeSkill(s: string): string {
  return s.trim().toLowerCase();
}

function bridgeForSkill(skillName: string): { href: string; label: string } {
  const lower = normalizeSkill(skillName);
  const replay = replayIssues.find((r) =>
    r.skills.some((sk) => normalizeSkill(sk) === lower),
  );
  if (replay) {
    return {
      href: `/student/replay/${replay.id}`,
      label: `Replay ${replay.repo}#${replay.issueNumber}`,
    };
  }
  if (lower.includes("git") || lower.includes("branch") || lower.includes("pull")) {
    return { href: "/student/learn", label: "Rung 1 Git Lessons" };
  }
  return { href: `/student/issues?q=${encodeURIComponent(skillName)}`, label: `Find ${skillName} issues` };
}

function computePersonalizedBook(
  problem: Problem,
  index: number,
  userSkills: string[],
  verifiedSkills: string[],
): PersonalizedBook {
  const userSet = new Set(userSkills.map(normalizeSkill));
  const verifiedSet = new Set(verifiedSkills.map(normalizeSkill));
  const company = companies.find((c) => c.id === problem.companyId);

  const totalWeight = problem.card.skills.reduce((sum, s) => sum + s.weight, 0) || 1;
  let matchedWeight = 0;

  const matchedSkills: PersonalizedBook["matchedSkills"] = [];
  const laggedSkills: PersonalizedBook["laggedSkills"] = [];

  for (const req of problem.card.skills) {
    const key = normalizeSkill(req.name);
    if (userSet.has(key)) {
      matchedWeight += req.weight;
      matchedSkills.push({ ...req, verified: verifiedSet.has(key) });
    } else {
      const bridge = bridgeForSkill(req.name);
      laggedSkills.push({
        ...req,
        impactPercent: Math.max(5, Math.round((req.weight / totalWeight) * 100)),
        bridgeHref: bridge.href,
        bridgeLabel: bridge.label,
      });
    }
  }

  matchedSkills.sort((a, b) => b.weight - a.weight);
  laggedSkills.sort((a, b) => b.weight - a.weight);

  const reqSet = new Set(problem.card.skills.map((s) => normalizeSkill(s.name)));
  const bonusSkills = userSkills.filter((s) => !reqSet.has(normalizeSkill(s))).slice(0, 5);
  const matchPercent = Math.round((matchedWeight / totalWeight) * 100);

  return {
    problem,
    company,
    // Cardenden Boy stark monochrome alternating dark obsidian & crisp white editions
    variant: index % 2 === 0 ? "obsidian" : "linen",
    matchedSkills,
    laggedSkills,
    bonusSkills,
    matchPercent,
  };
}

const SPREAD_TABS: { id: NotebookSpread; short: string; pageNum: string }[] = [
  { id: "cover", short: "Cover", pageNum: "00" },
  { id: "requirements", short: "Requirements", pageNum: "01" },
  { id: "personalized", short: "Your Skills", pageNum: "02" },
  { id: "lagged", short: "You Lag", pageNum: "03" },
  { id: "apply", short: "Apply", pageNum: "04" },
];

export function BookDesk() {
  const { profile, signOut, toggleSkill } = useUserWorkspace();

  const [filter, setFilter] = useState<FilterMode>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [openedBookId, setOpenedBookId] = useState<string | null>(null);
  const [spread, setSpread] = useState<NotebookSpread>("cover");
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [skillFilter, setSkillFilter] = useState("");
  const [proposals, setProposals] = useState<Record<string, string>>({});
  const [submittedIds, setSubmittedIds] = useState<Record<string, boolean>>({});

  // Horizontal bookshelf scroll & drag-to-slide refs
  const shelfRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const books = useMemo(() => {
    const computed = MOCK_PROBLEMS.map((p, idx) =>
      computePersonalizedBook(p, idx, profile.skills, profile.verifiedSkills),
    );
    if (filter === "best_match") {
      return [...computed].sort((a, b) => b.matchPercent - a.matchPercent);
    }
    if (filter === "micro_task" || filter === "project") {
      return computed.filter((b) => b.problem.type === filter);
    }
    return computed;
  }, [filter, profile.skills, profile.verifiedSkills]);

  const safeIndex = Math.min(activeIndex, Math.max(0, books.length - 1));
  const currentBook = books[safeIndex] ?? books[0];
  const isBookOpen = Boolean(
    openedBookId && currentBook && openedBookId === currentBook.problem.id && spread !== "cover",
  );

  const scrollShelfBy = (deltaPx: number) => {
    const el = shelfRef.current;
    if (!el) return;
    el.scrollBy({ left: deltaPx, behavior: "smooth" });
  };

  const scrollToBookIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(books.length - 1, idx));
    setActiveIndex(clamped);
    const el = shelfRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(`[data-book-index="${clamped}"]`);
    if (card) {
      el.scrollTo({
        left: Math.max(0, card.offsetLeft - 24),
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowRight") {
        setOpenedBookId(null);
        setSpread("cover");
        scrollToBookIndex(safeIndex + 1);
      } else if (e.key === "ArrowLeft") {
        setOpenedBookId(null);
        setSpread("cover");
        scrollToBookIndex(safeIndex - 1);
      } else if (e.key === "Escape" && isBookOpen) {
        setOpenedBookId(null);
        setSpread("cover");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const openBookAt = (idx: number, initialSpread: NotebookSpread = "requirements") => {
    const b = books[idx];
    if (!b) return;
    setActiveIndex(idx);
    setOpenedBookId(b.problem.id);
    setSpread(initialSpread);
  };

  const closeCurrentBook = () => {
    setOpenedBookId(null);
    setSpread("cover");
  };

  const onShelfPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input, textarea")) return;
    const el = shelfRef.current;
    if (!el) return;
    dragState.current = { startX: e.clientX, scrollLeft: el.scrollLeft, moved: false };
    setIsDragging(true);
  };

  const onShelfPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = dragState.current;
    const el = shelfRef.current;
    if (!st || !el) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 5) st.moved = true;
    el.scrollLeft = st.scrollLeft - dx;
  };

  const onShelfPointerUp = () => {
    dragState.current = null;
    setIsDragging(false);
  };

  const onShelfScroll = () => {
    const el = shelfRef.current;
    if (!el) return;
    const approxStep = 340;
    const idx = Math.round(el.scrollLeft / approxStep);
    const clamped = Math.max(0, Math.min(books.length - 1, idx));
    if (clamped !== activeIndex) setActiveIndex(clamped);
  };

  const filteredCatalog = useMemo(() => {
    const q = skillFilter.trim().toLowerCase();
    const list = SKILL_CATALOG.map((s) => s.name);
    if (!q) return list;
    return list.filter((s) => s.toLowerCase().includes(q));
  }, [skillFilter]);

  return (
    <div className="min-h-dvh bg-brand-aura text-[#0b0b0c]">
      {/* BriefReady Monochrome Top Bar */}
      <header className="sticky top-0 z-40 border-b border-black/[0.07] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-xl bg-[#0b0b0c] text-white shadow-glow">
                <BookOpen className="size-4" />
              </span>
              <span className="font-heading text-lg font-medium tracking-tight text-[#0b0b0c]">
                Code<span className="italic text-neutral-500">Ladder</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Workspace sections">
              <Link
                href="/student"
                className="rounded-full px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-black/[0.04] hover:text-[#0b0b0c]"
              >
                Dashboard
              </Link>
              <Link
                href="/student/replay"
                className="rounded-full px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-black/[0.04] hover:text-[#0b0b0c]"
              >
                Replay Mode
              </Link>
              <Link
                href="/student/skills"
                className="rounded-full px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-black/[0.04] hover:text-[#0b0b0c]"
              >
                Skills &amp; Gaps
              </Link>
              <Link
                href="/company"
                className="rounded-full px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-black/[0.04] hover:text-[#0b0b0c]"
              >
                Company View
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <GlassButton
              size="sm"
              tint={0.8}
              icon={<SlidersHorizontal />}
              iconPosition="start"
              onClick={() => setToolkitOpen((v) => !v)}
            >
              My skills ({profile.skills.length})
            </GlassButton>
            <GlassButton
              size="sm"
              tint={0.7}
              icon={<LogOut />}
              iconPosition="start"
              onClick={signOut}
            >
              <span className="hidden sm:inline">Sign out</span>
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Expandable Live Skill Toolkit Drawer */}
      {toolkitOpen && (
        <section className="border-b border-black/[0.08] bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-page px-4 py-5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
                  Live Skill Calibration
                </p>
                <p className="mt-0.5 text-sm text-neutral-600">
                  Toggle skills below — every book updates its matched &amp; lagged skill pages immediately.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <GlassInput
                  size="sm"
                  tint={0.9}
                  placeholder="Filter or add skill…"
                  value={skillFilter}
                  onValueChange={setSkillFilter}
                  start={<Search />}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && skillFilter.trim()) {
                      e.preventDefault();
                      toggleSkill(skillFilter.trim());
                      setSkillFilter("");
                    }
                  }}
                />
                {skillFilter.trim() && (
                  <GlassButton
                    size="sm"
                    icon={<Plus />}
                    onClick={() => {
                      toggleSkill(skillFilter.trim());
                      setSkillFilter("");
                    }}
                  >
                    Add
                  </GlassButton>
                )}
                <GlassButton size="sm" onClick={() => setToolkitOpen(false)}>
                  Done
                </GlassButton>
              </div>
            </div>

            <div className="mt-4 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {Array.from(new Set([...profile.skills, ...filteredCatalog])).map((sk) => {
                const active = profile.skills.some((u) => normalizeSkill(u) === normalizeSkill(sk));
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => toggleSkill(sk)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all",
                      active
                        ? "border-[#0b0b0c] bg-[#0b0b0c] text-white"
                        : "border-black/10 bg-white text-neutral-700 hover:border-black/25",
                    )}
                  >
                    {active && <Check className="size-3 text-white" />}
                    {sk}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Main Editorial Desk */}
      <main className="mx-auto max-w-page px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
        {/* Cardenden Boy Greeting */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-neutral-500">
              Signed in with {profile.loginWith} · {profile.skills.length} skills active
            </p>
            <h1 className="mt-2 font-heading text-4xl font-normal tracking-[-0.03em] text-[#0b0b0c] sm:text-5xl lg:text-[3.75rem] lg:leading-[1.02]">
              Hey, <span className="italic">{profile.username}</span>.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Slide right to browse more company books. Open any book to read project requirements,
              your matched skills, and the skills you lag.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <GlassTabs
              aria-label="Filter company books"
              size="sm"
              value={filter}
              onValueChange={(v) => {
                setFilter(v as FilterMode);
                setActiveIndex(0);
                setOpenedBookId(null);
                setSpread("cover");
                shelfRef.current?.scrollTo({ left: 0, behavior: "smooth" });
              }}
              options={[
                { value: "all", label: "All Books" },
                { value: "best_match", label: "Best Match" },
                { value: "micro_task", label: "Micro-tasks" },
                { value: "project", label: "Projects" },
              ]}
            />
          </div>
        </div>

        {/* Book Shelf / Opened Notebook */}
        {currentBook ? (
          <section className="mt-8 sm:mt-10" aria-label="Company project books">
            {!isBookOpen ? (
              <>
                {/* Slide Rightward Controls */}
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <GlassButton
                      size="sm"
                      onClick={() => scrollShelfBy(-360)}
                      icon={<ChevronLeft />}
                      iconPosition="start"
                      aria-label="Slide left"
                    >
                      Slide left
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      onClick={() => scrollShelfBy(360)}
                      icon={<ChevronRight />}
                      iconPosition="end"
                      aria-label="Slide right for more books"
                    >
                      Slide right
                    </GlassButton>
                  </div>

                  <span className="font-mono text-xs text-neutral-500">
                    {books.length} books · Drag or slide rightward →
                  </span>
                </div>

                {/* Horizontal Shelf of Physical Books (all visible as books as you slide right!) */}
                <div className="relative -mx-4 sm:-mx-8">
                  <div
                    ref={shelfRef}
                    onScroll={onShelfScroll}
                    onPointerDown={onShelfPointerDown}
                    onPointerMove={onShelfPointerMove}
                    onPointerUp={onShelfPointerUp}
                    onPointerLeave={onShelfPointerUp}
                    className={cn(
                      "no-scrollbar flex snap-x snap-mandatory gap-8 overflow-x-auto px-4 pb-10 pt-3 sm:gap-10 sm:px-8",
                      isDragging ? "cursor-grabbing select-none" : "cursor-grab",
                    )}
                  >
                    {books.map((book, idx) => (
                      <div
                        key={book.problem.id}
                        data-book-index={idx}
                        className="w-[295px] shrink-0 snap-start sm:w-[345px]"
                      >
                        <CardendenBookCover
                          book={book}
                          volumeNumber={idx + 1}
                          onOpen={() => {
                            if (dragState.current?.moved) return;
                            openBookAt(idx, "requirements");
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              /* Opened Physical Notebook Spread */
              <OpenedNotebook
                book={currentBook}
                volumeNumber={safeIndex + 1}
                username={profile.username}
                spread={spread}
                onSelectSpread={setSpread}
                onClose={closeCurrentBook}
                onToggleKnownSkill={toggleSkill}
                proposal={proposals[currentBook.problem.id] ?? ""}
                onProposalChange={(val) =>
                  setProposals((prev) => ({ ...prev, [currentBook.problem.id]: val }))
                }
                submitted={Boolean(submittedIds[currentBook.problem.id])}
                onSubmitProposal={async () => {
                  await new Promise((r) => setTimeout(r, 550));
                  setSubmittedIds((prev) => ({ ...prev, [currentBook.problem.id]: true }));
                }}
                onNextBook={
                  safeIndex < books.length - 1
                    ? () => {
                        const nextIdx = safeIndex + 1;
                        setActiveIndex(nextIdx);
                        setOpenedBookId(books[nextIdx].problem.id);
                        setSpread("requirements");
                      }
                    : undefined
                }
              />
            )}
          </section>
        ) : (
          <div className="mt-12 rounded-3xl border border-black/10 bg-white p-10 text-center">
            <p className="font-heading text-xl">No books match this filter.</p>
            <GlassButton className="mt-4" onClick={() => setFilter("all")}>
              Show all books
            </GlassButton>
          </div>
        )}
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Cardenden Boy Monochrome Physical Hardcover Book                           */
/* -------------------------------------------------------------------------- */

function CardendenBookCover({
  book,
  volumeNumber,
  onOpen,
}: {
  book: PersonalizedBook;
  volumeNumber: number;
  onOpen: () => void;
}) {
  const { problem, company, variant, matchPercent, laggedSkills, matchedSkills } = book;
  const darkCover = variant === "obsidian";

  return (
    <div className="group relative w-full">
      {/* Stacked crisp paper page edges on right */}
      <div
        aria-hidden
        className="absolute inset-y-2 -right-2.5 left-4 rounded-r-[12px] border border-black/15 bg-gradient-to-r from-[#e5e5e7] via-[#ffffff] to-[#d4d4d8] shadow-[10px_22px_38px_-16px_rgba(10,10,12,0.28)]"
      />
      <div
        aria-hidden
        className="absolute inset-y-3 -right-1.5 left-4 rounded-r-[10px] border-r border-black/12 bg-white"
      />

      {/* Hardcover Front */}
      <div
        onClick={onOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        className={cn(
          "book-cover-grain relative z-10 flex min-h-[470px] cursor-pointer flex-col overflow-hidden rounded-l-[5px] rounded-r-[14px] border p-6 transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:-translate-y-1.5 sm:min-h-[500px] sm:p-7",
          darkCover
            ? "border-black bg-[#0d0d0f] text-white shadow-[0_22px_48px_-18px_rgba(10,10,12,0.45)]"
            : "border-black/15 bg-white text-[#0b0b0c] shadow-[0_22px_48px_-18px_rgba(10,10,12,0.16)]",
        )}
      >
        {/* Left Book Spine Crease */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-y-0 left-0 w-6 border-r",
            darkCover ? "border-white/10" : "border-black/10",
          )}
          style={{
            background: darkCover
              ? "linear-gradient(90deg, #050506 0%, rgba(255,255,255,0.08) 65%, rgba(0,0,0,0.45) 100%)"
              : "linear-gradient(90deg, #e4e4e7 0%, rgba(255,255,255,0.9) 65%, rgba(0,0,0,0.08) 100%)",
          }}
        />

        {/* Cover Layout */}
        <div className="relative z-10 flex flex-1 flex-col pl-4">
          {/* Top: Company Name */}
          <div
            className={cn(
              "flex items-start justify-between gap-2 border-b pb-4",
              darkCover ? "border-white/14" : "border-black/10",
            )}
          >
            <div>
              <p
                className={cn(
                  "font-mono text-[10px] uppercase tracking-[0.24em]",
                  darkCover ? "text-neutral-400" : "text-neutral-500",
                )}
              >
                No. {String(volumeNumber).padStart(2, "0")} · {company?.domain ?? "Partner"}
              </p>
              <h2 className="mt-1.5 font-heading text-lg font-medium tracking-wide">
                {problem.companyName}
              </h2>
            </div>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider",
                darkCover
                  ? "border-white/20 bg-white/10 text-white"
                  : "border-black/12 bg-neutral-100 text-neutral-800",
              )}
            >
              {problem.type === "project" ? "Project" : "Task"}
            </span>
          </div>

          {/* Center: Bold Cardenden-style Editorial Serif Title */}
          <div className="my-auto py-7">
            <p
              className={cn(
                "font-mono text-[10px] uppercase tracking-[0.2em]",
                darkCover ? "text-neutral-400" : "text-neutral-500",
              )}
            >
              Rung {problem.minRung} · {problem.difficulty}
            </p>
            <h3 className="mt-3 font-heading text-[1.8rem] font-normal leading-[1.12] tracking-[-0.025em]">
              {problem.title}
            </h3>
            <p
              className={cn(
                "mt-3.5 line-clamp-3 text-xs leading-relaxed sm:text-[13px]",
                darkCover ? "text-neutral-300" : "text-neutral-600",
              )}
            >
              {problem.card.summary}
            </p>
          </div>

          {/* Personalized Cover Ledger */}
          <div
            className={cn(
              "mb-4 flex items-center justify-between rounded-2xl border px-3.5 py-2.5",
              darkCover
                ? "border-white/14 bg-white/[0.06]"
                : "border-black/10 bg-neutral-50",
            )}
          >
            <div>
              <p
                className={cn(
                  "font-mono text-[10px] uppercase tracking-wider",
                  darkCover ? "text-neutral-400" : "text-neutral-500",
                )}
              >
                Your fit
              </p>
              <p className="font-heading text-xl">{matchPercent}%</p>
            </div>
            <div className="text-right font-mono text-[11px]">
              <p>{matchedSkills.length} matched</p>
              <p className={darkCover ? "text-neutral-400" : "text-neutral-500"}>
                {laggedSkills.length} lagged
              </p>
            </div>
          </div>

          {/* Cover Footer */}
          <div
            className={cn(
              "flex items-center justify-between gap-2 border-t pt-3.5",
              darkCover ? "border-white/14" : "border-black/10",
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <span
              className={cn(
                "flex items-center gap-1.5 font-mono text-[11px]",
                darkCover ? "text-neutral-400" : "text-neutral-500",
              )}
            >
              <Clock className="size-3.5" /> {problem.card.timeline}
            </span>

            <GlassButton
              size="sm"
              tint={darkCover ? 0.2 : 0.78}
              className={
                darkCover
                  ? "border-white/25 bg-white/15 text-white"
                  : "border-black/12 bg-white text-[#0b0b0c]"
              }
              icon={<ArrowRight />}
              onClick={onOpen}
            >
              Open
            </GlassButton>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Opened Two-Page Monochrome Editorial Notebook                              */
/* -------------------------------------------------------------------------- */

function OpenedNotebook({
  book,
  volumeNumber,
  username,
  spread,
  onSelectSpread,
  onClose,
  onToggleKnownSkill,
  proposal,
  onProposalChange,
  submitted,
  onSubmitProposal,
  onNextBook,
}: {
  book: PersonalizedBook;
  volumeNumber: number;
  username: string;
  spread: NotebookSpread;
  onSelectSpread: (s: NotebookSpread) => void;
  onClose: () => void;
  onToggleKnownSkill: (skill: string) => void;
  proposal: string;
  onProposalChange: (val: string) => void;
  submitted: boolean;
  onSubmitProposal: () => Promise<void>;
  onNextBook?: () => void;
}) {
  const { problem, company, matchedSkills, laggedSkills, bonusSkills, matchPercent } = book;
  const showingFirstPair = spread === "requirements" || spread === "personalized";

  return (
    <div className="relative animate-in fade-in zoom-in-95 duration-300">
      {/* Top Notebook Action Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <GlassButton size="sm" icon={<ArrowLeft />} iconPosition="start" onClick={onClose}>
            Back to shelf
          </GlassButton>
          <span className="font-mono text-xs text-neutral-500">
            No. {String(volumeNumber).padStart(2, "0")} · {problem.companyName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SPREAD_TABS.filter((t) => t.id !== "cover").map((t) => {
            const active = spread === t.id;
            return (
              <GlassButton
                key={t.id}
                size="sm"
                material={active ? "tinted" : "clear"}
                tint={active ? 0.92 : 0.7}
                onClick={() => onSelectSpread(t.id)}
                className={active ? "bg-[#0b0b0c] text-white" : "text-neutral-700"}
              >
                <span className="font-mono text-[10px] opacity-60">{t.pageNum}</span>
                {t.short}
              </GlassButton>
            );
          })}
        </div>
      </div>

      {/* Physical Monochrome Book Binding */}
      <div className="relative rounded-[24px] bg-[#0b0b0c] p-2.5 shadow-[0_32px_70px_-24px_rgba(10,10,12,0.42)] sm:p-4">
        {/* Right-edge protruding bookmark tabs */}
        <div className="absolute -right-3 top-14 z-30 hidden flex-col gap-2 xl:flex">
          {SPREAD_TABS.filter((t) => t.id !== "cover").map((t) => {
            const active = spread === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectSpread(t.id)}
                className={cn(
                  "cursor-pointer rounded-r-lg border border-l-0 border-black/15 px-2.5 py-2 text-left font-mono text-[10px] uppercase tracking-wider shadow-sm transition-all",
                  active
                    ? "translate-x-1 bg-white font-semibold text-[#0b0b0c]"
                    : "bg-neutral-200 text-neutral-600 hover:translate-x-0.5 hover:bg-white",
                )}
              >
                {t.pageNum}
              </button>
            );
          })}
        </div>

        {/* Two-page spread container */}
        <div className="relative grid overflow-hidden rounded-[16px] border border-black/10 bg-white lg:grid-cols-2">
          {/* Center Spine Gutter Shadow */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-8 -translate-x-1/2 lg:block"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(10,10,12,0.06) 45%, rgba(10,10,12,0.16) 50%, rgba(10,10,12,0.06) 55%, transparent 100%)",
            }}
          />

          {/* LEFT PAGE */}
          <div
            className={cn(
              "notebook-paper notebook-spine-gutter-left relative min-h-[560px] border-b border-black/10 p-6 sm:p-9 lg:border-b-0 lg:border-r lg:border-black/10",
              !showingFirstPair && spread === "apply" && "hidden lg:block",
              showingFirstPair && spread === "personalized" && "hidden lg:block",
            )}
          >
            {/* Subtle Monochrome Margin Line */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-8 hidden w-px bg-black/[0.08] sm:block"
            />

            <div className="relative sm:pl-5">
              {showingFirstPair ? (
                /* PAGE 01: PROJECT REQUIREMENTS */
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-black/10 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                      Page 01 · Project Requirements
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[11px] text-neutral-700">
                      <Building2 className="size-3.5" /> {problem.companyName}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-heading text-2xl font-normal leading-tight text-[#0b0b0c] sm:text-3xl">
                      {problem.title}
                    </h2>
                    {company && (
                      <p className="mt-1.5 text-xs text-neutral-500">
                        {company.domain} · {company.about}
                      </p>
                    )}
                  </div>

                  <p className="text-sm leading-[1.7] text-neutral-800">{problem.card.summary}</p>

                  <div className="rounded-xl border border-black/10 bg-neutral-50 p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                      Company Prompt
                    </p>
                    <p className="mt-1 font-heading text-sm italic text-neutral-700">
                      &ldquo;{problem.rawText}&rdquo;
                    </p>
                  </div>

                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Deliverables
                    </p>
                    <ul className="mt-2 space-y-2">
                      {problem.card.deliverables.map((d) => (
                        <li key={d} className="flex items-start gap-2.5 text-sm text-neutral-800">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#0b0b0c]" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Required Skills &amp; Weights
                    </p>
                    <div className="mt-2.5 space-y-2">
                      {problem.card.skills.map((s) => (
                        <div key={s.name} className="flex items-center gap-3 text-xs">
                          <span className="w-36 truncate font-medium text-neutral-900">
                            {s.name}
                          </span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                            <div
                              className="h-full rounded-full bg-[#0b0b0c]"
                              style={{ width: `${Math.round(s.weight * 100)}%` }}
                            />
                          </div>
                          <span className="w-9 text-right font-mono text-[11px] text-neutral-500">
                            {Math.round(s.weight * 100)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 border-t border-black/10 pt-4 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                        Environment &amp; Data
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-700">
                        {problem.card.dataAvailable}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                        Timeline &amp; Rung
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-700">
                        {problem.card.timeline} · {problem.difficulty} · Rung {problem.minRung}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* PAGE 03: SKILLS YOU LAG */
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-black/10 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                      Page 03 · Skills You Lag
                    </span>
                    <span className="font-mono text-[11px] text-neutral-600">
                      For {username}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-heading text-2xl font-normal leading-tight text-[#0b0b0c]">
                      {laggedSkills.length === 0
                        ? "You cover every required skill."
                        : `${laggedSkills.length} skill${laggedSkills.length === 1 ? "" : "s"} you lag for this project`}
                    </h2>
                    <p className="mt-1.5 text-sm text-neutral-600">
                      {laggedSkills.length === 0
                        ? "Nothing is missing from your toolkit. Turn to Page 04 to write your proposal."
                        : "Ordered by how heavily each missing skill affects this project."}
                    </p>
                  </div>

                  {laggedSkills.length === 0 ? (
                    <div className="rounded-2xl border border-black/15 bg-neutral-50 p-5">
                      <div className="flex items-center gap-2 text-[#0b0b0c]">
                        <CheckCircle2 className="size-5" />
                        <p className="font-medium">100% Skill Coverage</p>
                      </div>
                      <p className="mt-2 text-sm text-neutral-600">
                        You hold every skill requested by {problem.companyName}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {laggedSkills.map((gap) => (
                        <div
                          key={gap.name}
                          className="rounded-2xl border border-black/12 bg-neutral-50 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="size-4 text-neutral-700" />
                              <span className="font-medium text-[#0b0b0c]">{gap.name}</span>
                              {gap.weight >= 0.7 && (
                                <span className="rounded-full bg-[#0b0b0c] px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                                  Core gap
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-xs font-medium text-neutral-700">
                              +{gap.impactPercent}% match
                            </span>
                          </div>

                          <p className="mt-1.5 text-xs text-neutral-500">
                            Weighted {Math.round(gap.weight * 100)}% in {problem.companyName}&apos;s brief.
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <GlassButton asChild size="sm" tint={0.85}>
                              <Link href={gap.bridgeHref}>
                                <Wrench className="size-3.5" /> {gap.bridgeLabel}
                              </Link>
                            </GlassButton>
                            <button
                              type="button"
                              onClick={() => onToggleKnownSkill(gap.name)}
                              className="cursor-pointer rounded-full border border-black/12 bg-white px-3 py-1 text-xs font-medium text-neutral-700 transition hover:border-black hover:text-[#0b0b0c]"
                            >
                              + Mark {gap.name} known
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PAGE */}
          <div
            className={cn(
              "notebook-paper notebook-spine-gutter-right relative min-h-[560px] p-6 sm:p-9",
              showingFirstPair && spread === "requirements" && "hidden lg:block",
              !showingFirstPair && spread === "lagged" && "hidden lg:block",
            )}
          >
            <div className="relative space-y-5">
              {showingFirstPair ? (
                /* PAGE 02: PERSONALIZED TO USER */
                <>
                  <div className="flex items-center justify-between border-b border-black/10 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                      Page 02 · Personalized Fit
                    </span>
                    <span className="font-mono text-[11px] text-neutral-600">
                      For {username}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-black/12 bg-neutral-50 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">
                          Skill Alignment
                        </p>
                        <p className="mt-1 font-heading text-4xl font-normal text-[#0b0b0c]">
                          {matchPercent}%
                        </p>
                      </div>
                      <div className="text-right text-xs text-neutral-600">
                        <p className="font-semibold text-[#0b0b0c]">
                          {matchedSkills.length} of {problem.card.skills.length} matched
                        </p>
                        <p className="mt-0.5">
                          {laggedSkills.length} lagged
                        </p>
                      </div>
                    </div>
                    <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                      <div
                        className="h-full rounded-full bg-[#0b0b0c] transition-all duration-500"
                        style={{ width: `${matchPercent}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Skills You Already Bring
                    </p>
                    {matchedSkills.length === 0 ? (
                      <p className="mt-2 rounded-xl border border-dashed border-black/15 p-4 text-sm text-neutral-500">
                        None of the required skills are in your profile yet — turn to Page 03 to see what to bridge.
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2">
                        {matchedSkills.map((sk) => (
                          <div
                            key={sk.name}
                            className="flex items-center justify-between gap-3 rounded-xl border border-black/12 bg-white px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="size-4 text-[#0b0b0c]" />
                              <span className="text-sm font-medium text-[#0b0b0c]">{sk.name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-700">
                                {sk.verified ? "Verified" : "In profile"}
                              </span>
                              <span className="font-mono text-[11px] text-neutral-500">
                                {Math.round(sk.weight * 100)}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {bonusSkills.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                        Other Skills in Your Toolkit
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {bonusSkills.map((b) => (
                          <span
                            key={b}
                            className="rounded-full border border-black/10 bg-neutral-50 px-3 py-1 text-xs text-neutral-700"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-black/10 pt-4">
                    <span className="text-xs text-neutral-500">
                      Next: {laggedSkills.length} lagged skill{laggedSkills.length === 1 ? "" : "s"}
                    </span>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className="bg-[#0b0b0c] text-white"
                      icon={<ArrowRight />}
                      onClick={() => onSelectSpread("lagged")}
                    >
                      View lagged skills
                    </GlassButton>
                  </div>
                </>
              ) : (
                /* PAGE 04: MARGIN NOTES & APPLY */
                <>
                  <div className="flex items-center justify-between border-b border-black/10 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                      Page 04 · Margin Notes &amp; Apply
                    </span>
                    <span className="font-mono text-[11px] text-neutral-600">
                      Rung {problem.minRung} · {problem.card.timeline}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-heading text-2xl font-normal leading-tight text-[#0b0b0c]">
                      Pitch your approach to {problem.companyName}
                    </h2>
                    <p className="mt-1.5 text-sm text-neutral-600">
                      Reference your matched skills ({matchedSkills.map((m) => m.name).slice(0, 3).join(", ") || "your foundations"}) and explain how you&apos;ll tackle the deliverables.
                    </p>
                  </div>

                  {submitted ? (
                    <div className="rounded-2xl border border-black/15 bg-neutral-50 p-5">
                      <div className="flex items-center gap-2 text-[#0b0b0c]">
                        <Sparkles className="size-5" />
                        <p className="font-heading text-lg font-medium">
                          Proposal saved for {problem.companyName}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-neutral-600">
                        Your {matchPercent}% skill ledger and margin notes are attached. Continue sliding to browse more books or open the task board.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {onNextBook && (
                          <GlassButton
                            size="sm"
                            material="tinted"
                            className="bg-[#0b0b0c] text-white"
                            icon={<ArrowRight />}
                            onClick={onNextBook}
                          >
                            Next book
                          </GlassButton>
                        )}
                        <GlassButton asChild size="sm">
                          <Link href={`/student/tasks?open=${problem.id}`}>
                            Open in Task Board
                          </Link>
                        </GlassButton>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <textarea
                        rows={7}
                        value={proposal}
                        onChange={(e) => onProposalChange(e.target.value)}
                        placeholder={`Hi ${problem.companyName} team — I'm ${username}. I matched ${matchedSkills.length} of your required skills and here is my plan for "${problem.title}"...`}
                        className="w-full rounded-2xl border border-black/15 bg-white p-4 text-sm leading-relaxed text-[#0b0b0c] outline-none transition focus:border-black"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-[11px] text-neutral-500">
                          {proposal.trim().length} chars · {matchPercent}% match attached
                        </span>
                        <GlassActionButton
                          material="tinted"
                          className="bg-[#0b0b0c] text-white"
                          pendingLabel="Sending"
                          successLabel="Sent"
                          disabled={proposal.trim().length < 10}
                          onAction={onSubmitProposal}
                        >
                          Submit proposal
                        </GlassActionButton>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-black/10 pt-4 text-xs text-neutral-500">
                    <button
                      type="button"
                      onClick={() => onSelectSpread("requirements")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#0b0b0c]"
                    >
                      <ArrowLeft className="size-3.5" /> Back to Page 01
                    </button>
                    <Link
                      href={`/student/tasks?open=${problem.id}`}
                      className="inline-flex items-center gap-1 text-[#0b0b0c] hover:underline"
                    >
                      <FileCode2 className="size-3.5" /> Full task details
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Spread Bottom Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Compass className="size-3.5 text-[#0b0b0c]" />
          <span>
            {showingFirstPair
              ? "Spread I · Requirements & Personalized Fit"
              : "Spread II · Skills You Lag & Proposal"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {showingFirstPair ? (
            <GlassButton size="sm" icon={<ArrowRight />} onClick={() => onSelectSpread("lagged")}>
              Turn to Spread II (Lagged Skills)
            </GlassButton>
          ) : (
            <GlassButton
              size="sm"
              icon={<ArrowLeft />}
              iconPosition="start"
              onClick={() => onSelectSpread("requirements")}
            >
              Back to Spread I
            </GlassButton>
          )}
          {onNextBook && (
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-[#0b0b0c] text-white"
              icon={<Layers />}
              iconPosition="start"
              onClick={onNextBook}
            >
              Next book
            </GlassButton>
          )}
        </div>
      </div>
    </div>
  );
}
