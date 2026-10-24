import { InventoryScreen } from "@/modules/inventory/components/InventoryScreen";
import { CommerceAnalysisPanel } from "@/modules/analytics/components/CommerceAnalysisPanel";
import { LocationsScreen } from "@/modules/locations/components/LocationsScreen";
export default function InventoryPage() { return <><InventoryScreen /><CommerceAnalysisPanel view="inventory" embedded /><LocationsScreen /></>; }
