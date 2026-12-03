import "server-only";
export function classroomConfigured() {
  if (process.env.COMPASS_MODE === "practice" && !process.env.VERCEL)
    return true;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    process.env.COMPASS_GATEWAY_KEY &&
    process.env.COMPASS_RATE_SECRET &&
    process.env.COMPASS_ORIGIN?.startsWith("https://"),
  );
}
