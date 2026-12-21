import type { Metadata } from "next";
import { JetBrains_Mono, Poppins, Unbounded } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RoleProvider } from "@/components/layout/role-provider";
import { SessionProvider } from "@/components/layout/session-provider";
import "./globals.css";

// Display headings: wide, extended (like "OPTICORE" in the reference)
const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  display: "swap",
});

// Body text: clean geometric sans
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

// Code, labels, small caps accents
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CodeLadder",
  description:
    "From “what is GitHub?” to real company projects — every skill linked to proof.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${unbounded.variable} ${poppins.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SessionProvider>
          <RoleProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </RoleProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
