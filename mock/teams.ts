import type { Team, TeamMember, WeeklySummary } from "@codeladder/types";
import { mentors } from "./people";
import { milestones } from "./milestones";

const m = (id: string) => {
  const x = mentors.find((p) => p.id === id)!;
  return { id: x.id, name: x.name, username: x.username, title: x.title };
};

const member = (studentId: string, name: string, username: string, role: string, level: TeamMember["level"], topSkills: string[]): TeamMember => ({
  studentId, name, username, role, level, topSkills,
});

export const weeklySummaries: WeeklySummary[] = [
  {
    teamId: "t1",
    weekOf: "2026-12-14",
    lines: [
      "6 PRs merged, 2 open; FastAPI endpoints are done and signed off.",
      "Aarav's yield chart PR (#12) is in review — filters work, legend needs contrast fix.",
      "Rohan added a rainfall join query; response time dropped from 900 ms to 140 ms.",
      "Isha flagged that the red/green palette fails for colour-blind users; fix planned.",
      "Risk: deploy milestone is 18 days out and nobody has picked it up yet.",
    ],
  },
  {
    teamId: "t2",
    weekOf: "2026-12-14",
    lines: [
      "3 PRs merged; service worker caching is done and waiting for sign-off.",
      "Kabir started the sync queue; retries are in, back-off still hard-coded.",
      "Sneha's offline banner PR needs a rebase after the layout change.",
      "Vikram wrote 14 tests for the sync queue — coverage is 81%.",
      "Risk: no decision yet on conflict rules; needs mentor input this week.",
    ],
  },
];

export const teams: Team[] = [
  {
    id: "t1",
    name: "Team Sprout",
    problemId: "p3",
    problemTitle: "Crop yield dashboard for co-operatives",
    companyName: "Greenleaf Analytics",
    repoUrl: "https://github.com/greenleaf-sprout/yield-dashboard",
    members: [
      member("s2", "Diya Patel", "diya", "Team lead · API", "Strong", ["Node.js", "TypeScript", "Unit testing"]),
      member("s1", "Aarav Sharma", "aarav", "Front end · charts", "Working", ["TypeScript", "Accessibility", "Debugging"]),
      member("s3", "Rohan Mehta", "rohan", "Data + FastAPI", "Working", ["Python", "FastAPI", "Data visualisation"]),
      member("s4", "Isha Reddy", "isha", "Front end · a11y", "Working", ["Accessibility", "React", "HTML & CSS"]),
    ],
    facultyGuide: m("m1"),
    mentor: m("m2"),
    milestones: milestones.filter((x) => x.teamId === "t1"),
    weeklySummary: weeklySummaries[0],
    progress: 45,
  },
  {
    id: "t2",
    name: "Team Lumen",
    problemId: "p6",
    problemTitle: "Offline-first lesson sync",
    companyName: "Pixelforge Studio",
    repoUrl: "https://github.com/pixelforge-lumen/offline-sync",
    members: [
      member("s5", "Kabir Singh", "kabir", "Team lead · sync", "Strong", ["Docker", "CI/CD", "Node.js"]),
      member("s6", "Sneha Nair", "sneha", "Front end", "Working", ["React", "Tailwind CSS"]),
      member("s7", "Vikram Rao", "vikram", "Testing + data", "Strong", ["Unit testing", "PostgreSQL", "Go"]),
    ],
    facultyGuide: m("m1"),
    mentor: m("m4"),
    milestones: milestones.filter((x) => x.teamId === "t2"),
    weeklySummary: weeklySummaries[1],
    progress: 30,
  },
];
