"use client";
import { useState } from "react";
import { api, message } from "@/lib/client";
export function GoogleButton() {
  const [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false);
  async function start() {
    setPending(true);
    setNotice("");
    try {
      const data = await api<{ url: string }>("auth", { op: "google" });
      window.location.assign(data.url);
    } catch (e) {
      setNotice(message(e));
      setPending(false);
    }
  }
  return (
    <div className="googleAction">
      <button
        type="button"
        className="button google"
        onClick={start}
        disabled={pending}
      >
        <b aria-hidden="true">G</b>
        {pending ? "Opening Google…" : "Continue with Google"}
      </button>
      {notice && (
        <p className="notice" role="status">
          {notice} <a href="/sign-in">Teacher Login</a>
        </p>
      )}
    </div>
  );
}
