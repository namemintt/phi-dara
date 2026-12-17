import { BottomBar, TopNav } from "@/components/TopNav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <TopNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-8 sm:px-8 sm:pb-10">
        {children}
      </main>
      <BottomBar />
    </>
  );
}
