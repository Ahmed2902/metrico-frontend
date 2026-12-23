import "../site-pages.css";
import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { TrackedLink } from "@/modules/landing/components/TrackedLink";
import { Brand } from "@/modules/shell/components/Brand";

/* Cairo (OFL), Arabic letters only: Latin text and digits keep the site's own typeface. */
const arabic = localFont({ src: "../../../app/fonts/Cairo-Arabic-Variable.woff2", variable: "--font-public-arabic", display: "swap", preload: false });

/** The frame of a marketing page: the site's header and footer in English, and its own right-to-left ones in Arabic. */
export function SiteShell({ lang, other, children }: { lang: "en" | "ar"; other: { label: string; href: string }; children: ReactNode }) {
  const otherLang = lang === "ar" ? "en" : "ar";
  const languageLink = <Link className="mp-lang" href={other.href} lang={otherLang} hrefLang={otherLang}>{other.label}</Link>;
  if (lang === "en") return <main className="lp-dark mp-page" lang="en"><LandingNav /><div className="lp-container mp-lang-row">{languageLink}</div>{children}<LandingFooter /></main>;
  return (
    <main className={`lp-dark mp-page ${arabic.variable}`} lang="ar" dir="rtl">
      <header className="lp-nav" data-scrolled="true">
        <nav className="lp-nav-inner" aria-label="التنقل الرئيسي">
          <div className="lp-nav-brand"><Brand href="/ar" compact tone="light" /></div>
          <div className="lp-nav-links"><Link href="/ar#features">المزايا</Link><Link href="/ar#pricing">الأسعار</Link><Link href="/ar#faq">الأسئلة</Link><Link href="/ar/profit-calculator">حاسبة الربح</Link></div>
          <div className="mp-nav-end">
            {languageLink}
            <TrackedLink className="lp-btn lp-btn-primary lp-btn-sm" href="/install" event="hero_install_click" properties={{ origin: "arabic_navigation" }}>ثبّت التطبيق</TrackedLink>
          </div>
        </nav>
      </header>
      {children}
      <footer className="mp-footer">
        <div className="lp-container">
          <nav aria-label="روابط الموقع">
            <Link href="/ar">الرئيسية</Link><Link href="/ar/profit-calculator">حاسبة الربح</Link><Link href="/ar#pricing">الأسعار</Link><Link href="/contact">تواصل معنا</Link><Link href="/privacy">الخصوصية</Link><Link href="/terms">الشروط</Link>
          </nav>
          <span>© 2026 Metrico</span>
        </div>
      </footer>
    </main>
  );
}
