import "@/modules/shell/workspace-entry.css";
import { AppShell } from "@/modules/shell/AppShell";

export const metadata = { robots: { index: false, follow: false } };

const themeBootstrap = `
(function () {
  try {
    var key = "stride-workspace-theme-v2";
    var saved = window.localStorage.getItem(key);
    var preference = saved === "system" || saved === "light" || saved === "dark" ? saved : "light";
    var theme = preference === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : preference;
    window.localStorage.setItem(key, preference);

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

export default function ApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="metrico-workspace-fonts">
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: themeBootstrap }}
      />
      <AppShell>{children}</AppShell>
    </div>
  );
}
