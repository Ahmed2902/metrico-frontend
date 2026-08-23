import "@/modules/shell/workspace.css";
import "@/modules/shell/workspace-shopify.css";
import { SessionProvider } from "@/modules/session/SessionProvider";
import { AppShell } from "@/modules/shell/AppShell";

export default function ApplicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
