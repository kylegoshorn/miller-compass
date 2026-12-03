import { NextRequest, NextResponse } from "next/server";
import { hostedTeacher, origin, practice } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const deny = () =>
    new NextResponse(null, {
      status: 303,
      headers: {
        Location: "/sign-in?google=retry",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  if (practice(req)) return deny();
  try {
    const canonical = origin(req);
    const code = req.nextUrl.searchParams.get("code");
    if (!code || code.length > 2048 || req.nextUrl.searchParams.has("error"))
      return deny();
    const client = await hostedTeacher();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) return deny();
    const { data, error: who } = await client.auth.getUser();
    if (who || !data.user?.email_confirmed_at) {
      await client.auth.signOut({ scope: "local" });
      return deny();
    }
    const profile = await client.rpc("mc_workspace", { p: { op: "me" } });
    if (profile.error || !profile.data) {
      await client.auth.signOut({ scope: "local" });
      return deny();
    }
    return new NextResponse(null, {
      status: 303,
      headers: {
        Location: canonical + "/workspace",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return deny();
  }
}
