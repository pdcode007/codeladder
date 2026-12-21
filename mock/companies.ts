import type { Company } from "@codeladder/types";

export const companies: Company[] = [
  {
    id: "c1",
    name: "Nimbus Labs",
    website: "https://nimbuslabs.example",
    verified: true,
    domain: "Fintech",
    about: "Payments and invoicing APIs for small businesses across India.",
  },
  {
    id: "c2",
    name: "Greenleaf Analytics",
    website: "https://greenleaf.example",
    verified: true,
    domain: "Agritech",
    about: "Field sensors and crop analytics for farmer co-operatives.",
  },
  {
    id: "c3",
    name: "Pixelforge Studio",
    website: "https://pixelforge.example",
    verified: true,
    domain: "Edtech",
    about: "Interactive courses and quiz tools used by 300+ schools.",
  },
];

/** The company shown in the demo's Company view. */
export const demoCompanyId = "c1";
