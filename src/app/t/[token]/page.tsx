import { Suspense } from "react";
import { PublicTrip } from "./PublicTrip";

export const metadata = { title: "Trip plan · Phi Dara", robots: { index: false } };

export default function PublicTripPage() {
  // The token is only known at request time.
  return (
    <Suspense fallback={<div className="h-96" aria-hidden />}>
      <PublicTrip />
    </Suspense>
  );
}
