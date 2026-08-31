import "@/modules/shell/workspace.css";
import "@/modules/shell/workspace-shopify.css";
import "@/modules/shell/workspace-pro.css";
import "@/modules/shell/workspace-monitor.css";
import "@/modules/shell/workspace-skymetrics.css";
import "@/modules/shell/workspace-intelligence-v2.css";
import "@/modules/shell/workspace-intelligence-details.css";
import "@/modules/shell/workspace-readable-theme.css";
import "@/modules/shell/workspace-theme-v3.css";
import "@/modules/shell/workspace-theme-compat.css";
import { AppShell } from "@/modules/shell/AppShell";

const themeBootstrap = `
(function () {
  try {
    var key = "stride-workspace-theme";
    var saved = window.localStorage.getItem(key);
    var theme = saved === "light" || saved === "dark"
      ? saved
      : window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    document.documentElement.dataset.strideTheme = theme;
  } catch (_) {
    document.documentElement.dataset.strideTheme = "dark";
  }
})();`;

export default function ApplicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      <AppShell>{children}</AppShell>
    </>
  );
}
