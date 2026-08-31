import "@/modules/shell/workspace.css";
import "@/modules/shell/workspace-shopify.css";
import "@/modules/shell/workspace-pro.css";
import "@/modules/shell/workspace-monitor.css";
import "@/modules/shell/workspace-skymetrics.css";
import "@/modules/shell/workspace-intelligence-v2.css";
import "@/modules/shell/workspace-intelligence-details.css";
import "@/modules/shell/workspace-readable-theme.css";
import { AppShell } from "@/modules/shell/AppShell";

export default function ApplicationLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
