import "@/modules/auth/auth.css";
import "@/modules/auth/auth-oauth.css";
import { GoogleCallbackScreen } from "@/modules/auth/components/GoogleCallbackScreen";

export default async function GoogleCallbackPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const entry = query.error;
  const errorCode = Array.isArray(entry) ? entry[0] : entry;
  return <GoogleCallbackScreen errorCode={errorCode} />;
}
