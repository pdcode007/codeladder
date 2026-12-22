import type { LucideIcon } from "lucide-react";
import {
  Award,
  BookOpen,
  Briefcase,
  CircleDot,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  History,
  LayoutDashboard,
  MessageSquareText,
  Settings2,
  Activity,
  Milestone,
  Radar,
  Star,
  UserRound,
  Users,
} from "lucide-react";

export type Role = "student" | "company" | "mentor";

export const ROLES: readonly Role[] = ["student", "company", "mentor"] as const;

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  company: "Company",
  mentor: "Faculty / Mentor",
};

export const ROLE_HOME: Record<Role, string> = {
  student: "/student",
  company: "/company",
  mentor: "/mentor",
};

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

/** Demo user per role, so the top bar can show who you're viewing as. */
export const ROLE_DEMO_USER: Record<Role, { name: string; subtitle: string; initials: string }> = {
  student: { name: "Aarav Sharma", subtitle: "2nd-year B.Tech · Rung 3", initials: "AS" },
  company: { name: "Nimbus Labs", subtitle: "Verified company", initials: "NL" },
  mentor: { name: "Dr. Meera Iyer", subtitle: "Faculty guide", initials: "MI" },
};

export const ROLE_NAV: Record<Role, NavSection[]> = {
  student: [
    {
      items: [
        { label: "Notebooks desk", href: "/", icon: BookOpen },
        { label: "Dashboard", href: "/student", icon: LayoutDashboard },
      ],
    },
    {
      title: "Climb the ladder",
      items: [
        { label: "Learn Git", href: "/student/learn", icon: BookOpen },
        { label: "Replay mode", href: "/student/replay", icon: History },
        { label: "Live issues", href: "/student/issues", icon: CircleDot },
        { label: "Micro-tasks & projects", href: "/student/tasks", icon: Briefcase },
        { label: "My team", href: "/student/team", icon: Users },
        { label: "Explain-back", href: "/student/explainback", icon: MessageSquareText },
      ],
    },
    {
      title: "Proof",
      items: [
        { label: "Skills & gaps", href: "/student/skills", icon: Radar },
        { label: "Public profile", href: "/p/aarav", icon: UserRound },
      ],
    },
  ],
  company: [
    {
      items: [{ label: "Dashboard", href: "/company", icon: LayoutDashboard }],
    },
    {
      title: "Problems",
      items: [
        { label: "Post a problem", href: "/company/new", icon: FilePlus2 },
        { label: "Applicants (demo)", href: "/company/problems/p1", icon: Users },
        { label: "Build a team (demo)", href: "/company/problems/p8", icon: Users },
        { label: "Rate work (demo)", href: "/company/review/r1", icon: Star },
      ],
    },
  ],
  mentor: [
    {
      items: [{ label: "Dashboard", href: "/mentor", icon: LayoutDashboard }],
    },
    {
      title: "Guiding",
      items: [
        { label: "My teams", href: "/mentor#teams", icon: GraduationCap },
        { label: "Weekly summaries", href: "/mentor#summaries", icon: Milestone },
        { label: "Sign-offs", href: "/mentor#signoffs", icon: ClipboardCheck },
        { label: "Verified students", href: "/mentor#verified", icon: Award },
      ],
    },
  ],
};

/** Works out which role a path belongs to (null for shared/public pages). */
export function roleFromPath(pathname: string): Role | null {
  if (pathname.startsWith("/company")) return "company";
  if (pathname.startsWith("/mentor")) return "mentor";
  if (pathname.startsWith("/student")) return "student";
  return null;
}

/** Admin tools (H6–H8, H12). */
export const ADMIN_NAV: NavSection[] = [
  {
    title: "Admin",
    items: [
      { label: "Users & roles", href: "/admin", icon: Settings2 },
      { label: "System status", href: "/status", icon: Activity },
    ],
  },
];
