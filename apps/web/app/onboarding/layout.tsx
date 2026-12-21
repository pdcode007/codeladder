import { Logo } from "@/components/layout/logo";

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <div className="min-h-dvh bg-brand-aura">
      <header className="mx-auto flex max-w-3xl items-center px-6 py-6">
        <Logo />
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-16">{children}</main>
    </div>
  );
}
