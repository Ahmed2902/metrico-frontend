import "@/modules/auth/auth.css";
import "@/modules/auth/auth-oauth.css";
import { ResetPasswordForm } from "@/modules/auth/components/ResetPasswordForm";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const entry = query.token;
  const token = Array.isArray(entry) ? entry[0] : entry;
  return <ResetPasswordForm token={token} />;
}
