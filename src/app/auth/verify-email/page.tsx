import "@/modules/auth/auth.css";
import "@/modules/auth/auth-oauth.css";
import { VerifyEmailScreen } from "@/modules/auth/components/VerifyEmailScreen";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const value = (key: string) => {
    const entry = query[key];
    return Array.isArray(entry) ? entry[0] : entry;
  };
  return <VerifyEmailScreen token={value("token")} email={value("email")} deliveryFailed={value("delivery") === "failed"} />;
}
