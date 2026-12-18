import { ItineraryView } from "./ItineraryView";

// The trip shell above waits for the trip id, so this page is rendered inside it.
export const instant = false;

export default function TripItineraryPage() {
  return <ItineraryView />;
}
