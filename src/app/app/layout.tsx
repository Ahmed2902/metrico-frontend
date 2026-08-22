import "./app.css";
import "./live.css";
import { AppShell } from "@/modules/application/AppShell";
import { ShopifySessionProvider } from "@/modules/application/ShopifySession";

export default function ApplicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShopifySessionProvider>
      <AppShell>{children}</AppShell>
    </ShopifySessionProvider>
  );
}
