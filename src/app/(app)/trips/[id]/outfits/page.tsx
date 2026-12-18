import { OutfitsView } from "./OutfitsView";

// The trip shell above waits for the trip id, so this page is rendered inside it.
export const instant = false;

export default function TripOutfitsPage() {
  return <OutfitsView />;
}
