import { AuthScreen } from "@/components/auth";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const p = await searchParams;
  return (
    <AuthScreen
      initialMode={p.mode === "register" ? "register" : "signin"}
      googleRetry={p.google === "retry"}
    />
  );
}
