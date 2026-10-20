import { EventsScreen } from "@/modules/conversions/EventsScreen";
import { MakeDeliveryPanel } from "@/modules/conversions/MakeDeliveryPanel";
export default async function EventsPage({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  return (await searchParams).source === "make" ? <MakeDeliveryPanel /> : <EventsScreen />;
}
