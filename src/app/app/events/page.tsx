import Link from "next/link";
import { EventsScreen } from "@/modules/conversions/EventsScreen";
export default function Page() {
  return (
    <>
      <p>
        <Link href="/app/make-meta/events">Make CAPI delivery ledger →</Link>
      </p>
      <EventsScreen />
    </>
  );
}
