import { Suspense } from "react";
import { SettingsView } from "./SettingsView";

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-96" aria-hidden />}>
      <SettingsView />
    </Suspense>
  );
}
