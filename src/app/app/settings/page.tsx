import { SettingsScreen } from "@/modules/settings/components/SettingsScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function SettingsPage() {
  return (
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Workspace controls"
        title="Settings"
        description="Manage the assumptions and safeguards that affect how Stride interprets your store, including inventory trust and data-quality controls."
      />
      <SettingsScreen />
    </div>
  );
}
