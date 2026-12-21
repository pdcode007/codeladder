import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

/** Signed-in layout: top bar, role-based sidebar, and the page area. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-brand-aura">
      <TopBar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
