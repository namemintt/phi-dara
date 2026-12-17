import { Suspense } from "react";
import { ProjectView } from "./ProjectView";

export default function ProjectPage() {
  // The project id is only known at request time.
  return (
    <Suspense fallback={<div className="h-96" aria-hidden />}>
      <ProjectView />
    </Suspense>
  );
}
