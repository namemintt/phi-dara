import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-line bg-card p-8">
        <Logo />
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
