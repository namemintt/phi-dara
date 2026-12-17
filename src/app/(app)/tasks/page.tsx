import { Suspense } from "react";
import { TasksView } from "./TasksView";

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="h-96" aria-hidden />}>
      <TasksView />
    </Suspense>
  );
}
