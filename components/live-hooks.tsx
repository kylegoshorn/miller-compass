"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "@/lib/model";
import { api, ApiError, message } from "@/lib/client";
import { QuestionCountdown } from "./question-countdown";
type Area = "room" | "guest" | "screen";
export function useRoom(area: Area, identifier: string, enabled = true) {
  const [data, setData] = useState<Room | null>(null),
    [err, setError] = useState(""),
    [offset, setOffset] = useState(0);
  const version = useRef(0);
  const fetchState = useCallback(async () => {
    if (!enabled || !identifier) return;
    const sequence = ++version.current;
    try {
      const r = await api<Room>(
        area,
        area === "room"
          ? { op: "view", id: identifier }
          : area === "screen"
            ? { token: identifier }
            : { op: "state", code: identifier },
      );
      if (sequence === version.current) {
        setData(r);
        setOffset(Date.parse(r.server_now) - Date.now());
        setError("");
      }
    } catch (e) {
      if (sequence === version.current) {
        setError(message(e));
        if (
          area !== "room" ||
          (e instanceof ApiError && [401, 403].includes(e.status))
        )
          setData(null);
      }
    }
  }, [area, identifier, enabled]);
  useEffect(() => {
    if (!enabled || !identifier) return;
    void fetchState();
    const tick = setInterval(
      () => {
        if (document.visibilityState === "visible") void fetchState();
      },
      4000 + Math.random() * 1200,
    );
    window.addEventListener("focus", fetchState);
    window.addEventListener("online", fetchState);
    return () => {
      ++version.current;
      clearInterval(tick);
      window.removeEventListener("focus", fetchState);
      window.removeEventListener("online", fetchState);
    };
  }, [enabled, fetchState, identifier]);
  useEffect(() => {
    if (!data?.deadline || data.closed || data.pause_ms != null || data.ended)
      return;
    const timer = setTimeout(
      fetchState,
      Math.max(0, Date.parse(data.deadline) - Date.now() - offset) + 100,
    );
    return () => clearTimeout(timer);
  }, [
    data?.deadline,
    data?.closed,
    data?.ended,
    data?.pause_ms,
    offset,
    fetchState,
  ]);
  const topic = data?.signal;
  useEffect(() => {
    if (
      !enabled ||
      !topic ||
      data?.ended ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    )
      return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    let pending: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        },
      );
      if (area === "room") {
        const { token } = await api<{ token: string | null }>("realtime", {});
        if (!token) return;
        await client.realtime.setAuth(token);
      }
      if (disposed) return;
      const channel = client
        .channel(topic, { config: { private: true } })
        .on("broadcast", { event: "changed" }, () => {
          if (!pending)
            pending = setTimeout(() => {
              pending = undefined;
              void fetchState();
            }, 180);
        })
        .subscribe();
      cleanup = () => {
        void client.removeChannel(channel);
      };
    })().catch(() => {});
    return () => {
      disposed = true;
      if (pending) clearTimeout(pending);
      cleanup?.();
    };
  }, [area, enabled, topic, data?.ended, fetchState]);
  return { data, err, refresh: fetchState, offset };
}
export function Timer({
  room,
  offset,
  projector = false,
}: {
  room: Room;
  offset: number;
  projector?: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (room.closed || room.pause_ms != null || !room.deadline) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [room.deadline, room.pause_ms, room.closed]);
  const remainingMs =
    room.pause_ms ??
    (room.deadline ? Date.parse(room.deadline) - now - offset : 0);
  return (
    <QuestionCountdown
      remainingMs={remainingMs}
      paused={room.pause_ms != null}
      closed={room.closed}
      projector={projector}
    />
  );
}
