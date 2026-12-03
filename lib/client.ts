export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(area: string, body: unknown): Promise<T> {
  if (
    typeof window !== "undefined" &&
    /^\/demo(?:\/|$)/.test(location.pathname) &&
    area !== "demo"
  ) {
    const { exampleApi } = await import("./demo-workspace");
    return exampleApi(area, body) as T;
  }
  const res = await fetch("/api/compass/" + area, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok)
    throw new ApiError(data.error || "Please try again.", res.status);
  return data as T;
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";
