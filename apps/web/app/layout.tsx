import type { Metadata } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RoleProvider } from "@/components/layout/role-provider";
import { SessionProvider } from "@/components/layout/session-provider";
import "./globals.css";

// Headings + body: clean neo-grotesk, set light and tight (like the reference)
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Serif italic accent words inside headings and big numbers
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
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
      className={`dark ${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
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
