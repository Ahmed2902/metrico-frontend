import "@/modules/shell/workspace.css";
import "@/modules/shell/workspace-shopify.css";
import "@/modules/shell/workspace-pro.css";
import "@/modules/shell/workspace-monitor.css";
import "@/modules/shell/workspace-skymetrics.css";
import "@/modules/shell/workspace-intelligence-v2.css";
import "@/modules/shell/workspace-intelligence-details.css";
import "@/modules/shell/workspace-systemly-theme.css";
import "@/modules/shell/workspace-systemly-legacy-coverage.css";
import "@/modules/shell/workspace-systemly-states.css";
import "@/modules/shell/workspace-v1.css";
import "@/modules/shell/workspace-v1-intelligence.css";
import "@/modules/shell/workspace-skymetrics-product.css";
import "@/modules/shell/workspace-skymetrics-v1.css";
import "@/modules/shell/workspace-integration-final.css";
import "@/modules/shell/workspace-premium.css";
import "@/modules/shell/workspace-premium-components.css";
import "@/modules/shell/workspace-premium-responsive.css";
import "@/modules/shell/workspace-integrations-v2.css";
import "@/modules/shell/workspace-skymetrics-refinement.css";
import "@/modules/shell/workspace-dashboard-v2.css";
import "@/modules/shell/workspace-accessibility.css";
// V2 is the forward design layer. Legacy files above remain compatibility-only while secondary
// routes migrate. Some of those old layers use shell-level !important declarations, so the small
// reset below is imported last only to neutralize legacy shell geometry until those imports go away.
import "@/modules/shell/workspace-v2.css";
import "@/modules/shell/workspace-v2-legacy-reset.css";
import "@/modules/shell/workspace-chart-polish.css";
import "@/modules/shell/workspace-typography-final.css";
import { AppShell } from "@/modules/shell/AppShell";

const themeBootstrap = `
(function () {
  try {
    var key = "stride-workspace-theme-v2";
    var saved = window.localStorage.getItem(key);
    var theme = saved === "light" || saved === "dark" ? saved : "light";
    window.localStorage.setItem(key, theme);

    var root = document.documentElement;
    var isDark = theme === "dark";
    root.dataset.strideTheme = theme;
    root.classList.toggle("stride-dark", isDark);
    root.classList.toggle("stride-light", !isDark);
    root.style.colorScheme = theme;

    if (document.body) {
      document.body.dataset.strideTheme = theme;
      document.body.classList.toggle("stride-dark", isDark);
      document.body.classList.toggle("stride-light", !isDark);
    }
  } catch (_) {
    document.documentElement.dataset.strideTheme = "light";
    document.documentElement.classList.add("stride-light");
    document.documentElement.style.colorScheme = "light";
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
