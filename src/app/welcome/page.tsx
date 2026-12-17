import { Logo } from "@/components/Logo";
import { WelcomeSteps } from "./WelcomeSteps";

export default function WelcomePage() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-8 sm:py-12">
      <div className="flex w-full justify-center">
        <Logo />
      </div>
      <WelcomeSteps />
    </main>
  );
}
