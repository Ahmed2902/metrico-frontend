import "./app.css";
import { AppShell } from "@/modules/application/AppShell";

export default function ApplicationLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
