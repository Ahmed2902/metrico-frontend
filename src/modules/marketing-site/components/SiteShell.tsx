import "../site-pages.css";
import type { ReactNode } from "react";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";

/** The frame of a free tool or a guide: the site's header and footer around it. */
export function SiteShell({ children }: { children: ReactNode }) {
  return <main className="lp-site mp-page"><LandingNav />{children}<LandingFooter /></main>;
}
