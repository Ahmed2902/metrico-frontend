"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { Brand } from "./Brand";

export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const { ready, user } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!ready || user) return;
    const next = pathname.startsWith("/app") ? pathname : "/app/overview";
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [pathname, ready, router, user]);

  if (!ready || !user) {
    return (
      <main className="session-loading-screen">
        <div className="session-loading-card">
          <Brand />
          <span>Secure merchant workspace</span>
          <strong>{ready ? "Taking you to sign in…" : "Restoring your session…"}</strong>
          <i aria-hidden="true" />
        </div>
      </main>
    );
  }

  return children;
}
