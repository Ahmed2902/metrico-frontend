import "@/modules/auth/auth.css";
import { LoginForm } from "@/modules/auth/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = Array.isArray(query.next) ? query.next[0] : query.next;
  return <LoginForm nextPath={next ?? "/app/overview"} />;
}
