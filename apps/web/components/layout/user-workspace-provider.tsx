"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";

export type LoginProvider = "github" | "google" | "email";

export interface WorkspaceUserProfile {
  name: string;
  username: string;
  email: string;
  loginWith: LoginProvider;
  skills: string[];
  verifiedSkills: string[];
  rung: number;
  onboarded: boolean;
  isDemo: boolean;
}

const STORAGE_KEY = "codeladder_workspace_user_v1";

export const DEMO_PROFILE: WorkspaceUserProfile = {
  name: "Aarav Sharma",
  username: "Aarav",
  email: "aarav@codeladder.dev",
  loginWith: "github",
  skills: [
    "Git basics",
    "Branching",
    "Pull requests",
    "Code review",
    "TypeScript",
    "JavaScript",
    "React",
    "HTML & CSS",
    "Accessibility",
    "Unit testing",
    "Debugging",
  ],
  verifiedSkills: [
    "Git basics",
    "Branching",
    "Pull requests",
    "Code review",
    "TypeScript",
    "JavaScript",
    "HTML & CSS",
    "Accessibility",
    "Unit testing",
    "Debugging",
  ],
  rung: 3,
  onboarded: true,
  isDemo: true,
};

const EMPTY_PROFILE: WorkspaceUserProfile = {
  name: "",
  username: "",
  email: "",
  loginWith: "github",
  skills: ["Git basics", "TypeScript", "React"],
  verifiedSkills: ["Git basics"],
  rung: 3,
  onboarded: false,
  isDemo: false,
};

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedProfile: WorkspaceUserProfile = EMPTY_PROFILE;

function readStoredProfile(): WorkspaceUserProfile {
  if (typeof window === "undefined") return EMPTY_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedProfile;
    cachedRaw = raw;
    if (!raw) {
      cachedProfile = EMPTY_PROFILE;
      return cachedProfile;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceUserProfile>;
    cachedProfile = {
      ...EMPTY_PROFILE,
      ...parsed,
      skills: Array.isArray(parsed.skills) ? parsed.skills : EMPTY_PROFILE.skills,
      verifiedSkills: Array.isArray(parsed.verifiedSkills) ? parsed.verifiedSkills : [],
    };
    return cachedProfile;
  } catch {
    return EMPTY_PROFILE;
  }
}

function writeStoredProfile(next: WorkspaceUserProfile) {
  const raw = JSON.stringify(next);
  cachedRaw = raw;
  cachedProfile = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn());
}

function subscribeProfile(listener: () => void) {
  listeners.add(listener);
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

interface UserWorkspaceContextValue {
  profile: WorkspaceUserProfile;
  hydrated: boolean;
  completeLogin: (next: {
    name: string;
    username: string;
    email: string;
    loginWith: LoginProvider;
    skills: string[];
  }) => void;
  enterDemo: () => void;
  signOut: () => void;
  toggleSkill: (skillName: string) => void;
  setSkills: (skills: string[]) => void;
}

const UserWorkspaceContext = createContext<UserWorkspaceContextValue | null>(null);

export function deriveGreetingName(name: string, username: string): string {
  const cleanUser = username.trim().replace(/^@/, "");
  if (cleanUser) return cleanUser;
  const cleanName = name.trim();
  if (!cleanName) return "Builder";
  return cleanName.split(/\s+/)[0];
}

export function UserWorkspaceProvider({ children }: { children: ReactNode }) {
  const profile = useSyncExternalStore(
    subscribeProfile,
    readStoredProfile,
    () => EMPTY_PROFILE,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const completeLogin = useCallback<UserWorkspaceContextValue["completeLogin"]>(
    ({ name, username, email, loginWith, skills }) => {
      const greetingName = deriveGreetingName(name, username);
      const cleanedSkills = skills.length ? Array.from(new Set(skills)) : ["Git basics"];
      const nextRung = cleanedSkills.length >= 7 ? 4 : cleanedSkills.length >= 3 ? 3 : 2;
      writeStoredProfile({
        name: name.trim() || greetingName,
        username: greetingName,
        email: email.trim(),
        loginWith,
        skills: cleanedSkills,
        verifiedSkills: cleanedSkills.slice(0, Math.min(3, cleanedSkills.length)),
        rung: nextRung,
        onboarded: true,
        isDemo: false,
      });
    },
    [],
  );

  const enterDemo = useCallback(() => {
    writeStoredProfile(DEMO_PROFILE);
  }, []);

  const signOut = useCallback(() => {
    const current = readStoredProfile();
    writeStoredProfile({ ...current, onboarded: false, isDemo: false });
  }, []);

  const toggleSkill = useCallback((skillName: string) => {
    const current = readStoredProfile();
    const exists = current.skills.some((s) => s.toLowerCase() === skillName.toLowerCase());
    const nextSkills = exists
      ? current.skills.filter((s) => s.toLowerCase() !== skillName.toLowerCase())
      : [...current.skills, skillName];
    writeStoredProfile({
      ...current,
      skills: nextSkills,
    });
  }, []);

  const setSkills = useCallback((skills: string[]) => {
    const current = readStoredProfile();
    writeStoredProfile({
      ...current,
      skills: Array.from(new Set(skills)),
    });
  }, []);

  return (
    <UserWorkspaceContext.Provider
      value={{ profile, hydrated, completeLogin, enterDemo, signOut, toggleSkill, setSkills }}
    >
      {children}
    </UserWorkspaceContext.Provider>
  );
}

export function useUserWorkspace() {
  const ctx = useContext(UserWorkspaceContext);
  if (!ctx) throw new Error("useUserWorkspace must be used inside UserWorkspaceProvider");
  return ctx;
}
