import { Suspense } from "react";
import { TripShell } from "./TripShell";

export default function TripLayout({ children }: { children: React.ReactNode }) {
  // The trip id is only known at request time.
  return (
    <Suspense fallback={<div className="h-96" aria-hidden />}>
      <TripShell>{children}</TripShell>
    </Suspense>
  );
}
