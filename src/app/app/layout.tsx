import { Manrope } from "next/font/google";
import "@/modules/shell/workspace-entry.css";
import { AppShell } from "@/modules/shell/AppShell";

const workspaceFont = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--stride-font-manrope",
});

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
    <div className={workspaceFont.variable}>
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      <AppShell>{children}</AppShell>
    </div>
  );
}
