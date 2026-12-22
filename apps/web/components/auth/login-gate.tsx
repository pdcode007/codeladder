"use client";

import { useMemo, useState, type FormEvent } from "react";
import { BookOpen, Check, Globe, Mail, Plus, Search, Sparkles, User } from "lucide-react";
import { skills as SKILL_CATALOG } from "@codeladder/mock";
import { SKILL_GROUPS } from "@codeladder/types";
import {
  GlassActionButton,
  GlassButton,
  GlassInput,
  GlassInputMessage,
  GlassTabs,
} from "@/components/liquid-glass";
import { GithubIcon } from "@/components/shared/github-icon";
import {
  deriveGreetingName,
  useUserWorkspace,
  type LoginProvider,
} from "@/components/layout/user-workspace-provider";
import { cn } from "@/lib/utils";

const SWEEP_TO_DESK = ["#f4f4f6", "#e4e4e7", "#18181b", "#fbfbfc"];

const AUTH_INPUT_OPTICS = {
  borderColor: "#0b0b0c",
  borderAlpha: 0.14,
  borderWidth: 0.9,
  shadow: 0.14,
  shadowSoftness: 14,
  shadowOffset: 6,
};

const POPULAR_SKILL_NAMES = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "FastAPI",
  "PostgreSQL",
  "Redis",
  "Docker",
  "Unit testing",
  "Debugging",
  "Accessibility",
  "Data visualisation",
  "Tailwind CSS",
  "Git basics",
  "Data modelling",
  "Logging & monitoring",
  "Web performance",
  "REST APIs",
];

const PROVIDERS: { id: LoginProvider; label: string }[] = [
  { id: "github", label: "GitHub" },
  { id: "google", label: "Google" },
  { id: "email", label: "Email" },
];

export function LoginGate() {
  const { profile, completeLogin, enterDemo } = useUserWorkspace();

  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [name, setName] = useState(profile.name || "");
  const [username, setUsername] = useState(profile.username || "");
  const [email, setEmail] = useState(profile.email || "");
  const [loginWith, setLoginWith] = useState<LoginProvider>(profile.loginWith || "github");
  const [selectedSkills, setSelectedSkills] = useState<string[]>(
    profile.skills.length ? profile.skills : ["Git basics", "TypeScript", "React"],
  );
  const [skillQuery, setSkillQuery] = useState("");
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const previewGreeting = deriveGreetingName(name, username);

  const displayedSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    const base = showAllSkills || q ? SKILL_CATALOG.map((s) => s.name) : POPULAR_SKILL_NAMES;
    const merged = Array.from(new Set([...selectedSkills, ...base]));
    if (!q) return merged;
    return merged.filter((s) => s.toLowerCase().includes(q));
  }, [skillQuery, showAllSkills, selectedSkills]);

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.some((s) => s.toLowerCase() === skill.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== skill.toLowerCase())
        : [...prev, skill],
    );
  };

  const addCustomSkill = () => {
    const clean = skillQuery.trim();
    if (!clean) return;
    if (!selectedSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSelectedSkills((prev) => [...prev, clean]);
    }
    setSkillQuery("");
  };

  const handleEnterWork = async () => {
    if (!name.trim() && !username.trim()) {
      setNameError("Enter your name or username to personalize your books.");
      throw new Error("Name required");
    }
    setNameError(null);
    await new Promise<void>((resolve) => setTimeout(resolve, 420));
  };

  const handleQuickDemo = () => {
    enterDemo();
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-x-clip bg-[#fbfbfc] px-3 py-10 text-[#0b0b0c] sm:px-6">
      {/* BriefReady-inspired Crisp Monochrome Studio Backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-28 left-1/2 h-[34rem] w-[46rem] -translate-x-1/2 rounded-full opacity-70 blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(15, 23, 42, 0.08) 0%, rgba(148, 163, 184, 0.06) 52%, transparent 74%)",
          }}
        />
        <div
          className="absolute -bottom-24 left-1/4 h-[24rem] w-[32rem] rounded-full opacity-60 blur-3xl"
          style={{
            background:
              "radial-gradient(circle at center, rgba(15, 23, 42, 0.06) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-80"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(15, 23, 42, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.035) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top Monochrome Wordmark */}
      <div className="relative z-10 mb-6 flex w-full max-w-[660px] items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-[#0b0b0c] text-white shadow-glow">
            <BookOpen className="size-4" />
          </span>
          <span className="font-heading text-lg font-medium tracking-tight text-[#0b0b0c]">
            Code<span className="italic text-neutral-500">Ladder</span>
          </span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-500">
          Monochrome Edition
        </span>
      </div>

      {/* BriefReady Frosted Liquid-Glass Onboarding Card */}
      <div className="relative z-10 w-full max-w-[660px] rounded-[32px] border border-black/[0.08] bg-white/75 px-5 py-7 shadow-[0_24px_64px_-24px_rgba(10,10,12,0.16)] backdrop-blur-xl sm:p-9">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/85 px-3 py-1 font-mono text-[11px] font-medium text-neutral-700 backdrop-blur-sm">
            <Sparkles className="size-3.5 text-neutral-900" />
            CodeLadder · Project Notebooks
          </span>
          <h1 className="mt-4 font-heading text-3xl font-normal tracking-[-0.03em] text-[#0b0b0c] sm:text-[2.65rem] sm:leading-[1.06]">
            {authMode === "signup"
              ? "Tell us your name & skills."
              : "Welcome back."}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Every company posting becomes an editorial notebook — personalized with what you know and the exact skills you lag.
          </p>
        </div>

        {/* Mode Switcher + BriefReady Quick Demo Entry */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <GlassTabs
            aria-label="Authentication mode"
            size="md"
            value={authMode}
            onValueChange={(v) => setAuthMode(v as "signup" | "login")}
            options={[
              { value: "signup", label: "Sign up" },
              { value: "login", label: "Log in" },
            ]}
          />

          <GlassButton size="md" type="button" onClick={handleQuickDemo} tint={0.75}>
            Quick demo entry
          </GlassButton>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="mt-6 flex flex-col gap-5">
          {/* Name & Username */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cl-name" className="mb-1.5 block text-xs font-semibold text-neutral-800">
                Your name
              </label>
              <GlassInput
                id="cl-name"
                size="lg"
                tint={0.88}
                blur={8}
                optics={AUTH_INPUT_OPTICS}
                required
                aria-invalid={Boolean(nameError)}
                placeholder="e.g. Shrishti Verma"
                value={name}
                onValueChange={(v) => {
                  setName(v);
                  if (nameError) setNameError(null);
                }}
                start={<User />}
                className="w-full"
              />
              <GlassInputMessage message={nameError} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="cl-username" className="text-xs font-semibold text-neutral-800">
                  Username (greeting)
                </label>
                <span className="font-mono text-[11px] text-neutral-600">
                  &ldquo;Hey, {previewGreeting}&rdquo;
                </span>
              </div>
              <GlassInput
                id="cl-username"
                size="lg"
                tint={0.88}
                blur={8}
                optics={AUTH_INPUT_OPTICS}
                placeholder="e.g. shrishti"
                value={username}
                onValueChange={setUsername}
                start={<span className="font-mono text-xs opacity-60">@</span>}
                className="w-full"
              />
            </div>
          </div>

          {/* Login With Provider */}
          <div>
            <p className="mb-2 text-xs font-semibold text-neutral-800">Login with</p>
            <div className="grid grid-cols-3 gap-2.5">
              {PROVIDERS.map((p) => {
                const active = loginWith === p.id;
                return (
                  <GlassButton
                    key={p.id}
                    type="button"
                    size="md"
                    material={active ? "tinted" : "clear"}
                    tint={active ? 0.92 : 0.7}
                    onClick={() => setLoginWith(p.id)}
                    className={cn(
                      "h-11 w-full justify-start rounded-2xl px-3.5 text-left transition-all",
                      active
                        ? "bg-[#0b0b0c] text-white"
                        : "text-neutral-800",
                    )}
                    icon={
                      p.id === "github" ? (
                        <GithubIcon className="size-4" />
                      ) : p.id === "google" ? (
                        <Globe className="size-4" />
                      ) : (
                        <Mail className="size-4" />
                      )
                    }
                    iconPosition="start"
                  >
                    <span className="truncate text-xs sm:text-sm">{p.label}</span>
                  </GlassButton>
                );
              })}
            </div>

            {loginWith === "email" && (
              <div className="mt-3">
                <GlassInput
                  size="md"
                  tint={0.88}
                  blur={8}
                  optics={AUTH_INPUT_OPTICS}
                  type="email"
                  placeholder="you@university.edu"
                  value={email}
                  onValueChange={setEmail}
                  start={<Mail />}
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* Skills Selector */}
          <div className="rounded-[24px] border border-black/[0.07] bg-neutral-50/90 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-900">
                  Your current skills
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Selected ({selectedSkills.length}) — books highlight what matches &amp; what you lag.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllSkills((v) => !v)}
                className="cursor-pointer font-mono text-[11px] font-medium text-neutral-900 underline-offset-4 hover:underline"
              >
                {showAllSkills
                  ? "Show popular"
                  : `Browse all ${SKILL_CATALOG.length} (${SKILL_GROUPS.length} groups)`}
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <GlassInput
                size="sm"
                tint={0.92}
                blur={6}
                placeholder="Filter skills or type a custom one…"
                value={skillQuery}
                onValueChange={setSkillQuery}
                start={<Search />}
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
              />
              {skillQuery.trim() && (
                <GlassButton
                  type="button"
                  size="sm"
                  onClick={addCustomSkill}
                  icon={<Plus />}
                  iconPosition="start"
                >
                  Add
                </GlassButton>
              )}
            </div>

            <div className="mt-3.5 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {displayedSkills.map((skill) => {
                const picked = selectedSkills.some(
                  (s) => s.toLowerCase() === skill.toLowerCase(),
                );
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all duration-150 active:scale-95",
                      picked
                        ? "border-[#0b0b0c] bg-[#0b0b0c] text-white shadow-sm"
                        : "border-black/10 bg-white text-neutral-700 hover:border-black/25 hover:text-neutral-950",
                    )}
                  >
                    {picked && <Check className="size-3 text-white" />}
                    {skill}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Liquid-Glass Action Button with Sweep */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.07] pt-5">
            <p className="text-xs text-neutral-500">
              Login with{" "}
              <span className="font-medium text-neutral-900 capitalize">{loginWith}</span>
              {" · "}
              {selectedSkills.length} skill{selectedSkills.length === 1 ? "" : "s"} selected
            </p>

            <GlassActionButton
              type="button"
              size="lg"
              material="tinted"
              className="bg-[#0b0b0c] text-white"
              pendingLabel="Opening"
              successLabel="Ready"
              errorLabel="Enter name"
              onAction={handleEnterWork}
              sweep={{
                from: "center",
                colors: SWEEP_TO_DESK,
                change: () => {
                  completeLogin({
                    name,
                    username,
                    email,
                    loginWith,
                    skills: selectedSkills,
                  });
                },
              }}
            >
              Open my books
            </GlassActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
