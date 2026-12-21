import type { Person } from "@codeladder/types";

/** Faculty guides and industry mentors. */
export const mentors: (Person & { kind: "faculty" | "industry"; domain: string[]; activeTeams: number; capacity: number })[] = [
  { id: "m1", name: "Dr. Meera Iyer", username: "meera-iyer", title: "Associate Professor, CSE", kind: "faculty", domain: ["Data visualisation", "Python", "PostgreSQL"], activeTeams: 2, capacity: 4 },
  { id: "m2", name: "Karan Malhotra", username: "karanm", title: "Senior engineer, Greenleaf Analytics", kind: "industry", domain: ["React", "Data visualisation", "FastAPI"], activeTeams: 1, capacity: 2 },
  { id: "m3", name: "Prof. Sanjay Kulkarni", username: "skulkarni", title: "Professor, IT", kind: "faculty", domain: ["Node.js", "Docker", "Security basics"], activeTeams: 1, capacity: 3 },
  { id: "m4", name: "Neha Bhatt", username: "nehab", title: "Staff engineer, Pixelforge Studio", kind: "industry", domain: ["Next.js", "Accessibility", "Web performance"], activeTeams: 1, capacity: 2 },
];

/** The mentor shown in the demo's Faculty / Mentor view. */
export const demoMentorId = "m1";
