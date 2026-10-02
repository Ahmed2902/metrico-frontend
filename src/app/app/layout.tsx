import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "@/modules/shell/workspace-entry.css";
import { AppShell } from "@/modules/shell/AppShell";

const workspaceSans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
});

const workspaceMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-mono",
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
    <div className={`${workspaceSans.variable} ${workspaceMono.variable}`}>
      {process.env.NEXT_PUBLIC_SHOPIFY_API_KEY ? <Script id="stride-shopify-app-bridge" src="https://cdn.shopify.com/shopifycloud/app-bridge.js" strategy="beforeInteractive" /> : null}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      <AppShell>{children}</AppShell>
    </div>
  );
}
