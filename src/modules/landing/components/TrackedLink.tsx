"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { trackLandingEvent, type LandingEventName, type LandingEventProperties } from "../analytics";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & {
  href: string;
  event: LandingEventName;
  properties?: LandingEventProperties;
  children: ReactNode;
};

export function TrackedLink({ href, event, properties, children, ...rest }: Props) {
  const handleClick = () => {
    trackLandingEvent(event, properties);
    if (href === "/install") trackLandingEvent("signup_started", { origin: properties?.origin ?? event });
  };

  if (href.startsWith("/")) {
    return (
      <Link href={href} onClick={handleClick} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
