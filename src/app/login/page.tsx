import { redirect } from "next/navigation";
import { LoginForm } from "@/modules/auth/components/LoginForm";

export default function Page() {
  const localDevelopmentAccess = process.env.NODE_ENV === "development"
    && process.env.NEXT_PUBLIC_DEV_STANDALONE_AUTH === "true";

  if (!localDevelopmentAccess) redirect("/install");
  return <LoginForm />;
}
