import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RoleProvider } from "@/components/layout/role-provider";
import { SessionProvider } from "@/components/layout/session-provider";
import { UserWorkspaceProvider } from "@/components/layout/user-workspace-provider";
import { GlassStyles } from "@/components/liquid-glass";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CodeLadder — Editorial Field Notebooks",
  description:
    "Personalized company project notebooks, verified skill proof, and live open-source challenges.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <GlassStyles />
        <SessionProvider>
          <RoleProvider>
            <UserWorkspaceProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </UserWorkspaceProvider>
          </RoleProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
