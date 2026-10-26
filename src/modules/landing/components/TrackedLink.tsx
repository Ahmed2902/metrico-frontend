"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { trackLandingEvent, type LandingEventName, type LandingEventProperties } from "../analytics";
import { SHOPIFY_INSTALL_URL } from "@/shared/config/shopify";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & {
  href: string;
  event: LandingEventName;
  properties?: LandingEventProperties;
  children: ReactNode;
};

export function TrackedLink({ href, event, properties, children, ...rest }: Props) {
  const destination = href === "/install" ? SHOPIFY_INSTALL_URL : href;
  const handleClick = () => {
    trackLandingEvent(event, properties);
    if (href === "/install") trackLandingEvent("signup_started", { origin: properties?.origin ?? event });
  };

  if (destination.startsWith("/")) {
    return (
      <Link href={destination} onClick={handleClick} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <a href={destination} onClick={handleClick} target="_top" {...rest}>
      {children}
    </a>
  );
}
