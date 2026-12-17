import { Suspense } from "react";
import { ProfileProvider } from "@/components/ProfileProvider";
import { ProjectsProvider } from "@/components/projects/ProjectsProvider";
import { BottomBar, TopNav } from "@/components/TopNav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ProfileProvider>
      <ProjectsProvider>
        {/* The nav reads the URL, which pages like /projects/[id] only know per request. */}
        <Suspense fallback={<div className="h-[118px]" aria-hidden />}>
          <TopNav />
        </Suspense>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-8 sm:px-8 sm:pb-10">{children}</main>
        <Suspense fallback={null}>
          <BottomBar />
        </Suspense>
      </ProjectsProvider>
    </ProfileProvider>
  );
}
