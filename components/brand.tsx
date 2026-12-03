"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Sun, Moon, ArrowLeft } from "lucide-react";
export function CompassMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="2" />
      <path
        d="M32 4v8m0 40v8M4 32h8m40 0h8"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="m46 14-8 25-20 11 8-25z"
        fill="var(--gold)"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="m46 14-15 19-13 17 8-25z" fill="currentColor" />
      <circle cx="32" cy="32" r="2.4" fill="var(--paper)" />
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/">
      <CompassMark />
      <span>
        Miller <b>Compass</b>
      </span>
    </Link>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("mc-theme");
    const v = saved
      ? saved === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    set(v);
    document.documentElement.dataset.theme = v ? "dark" : "light";
  }, []);
  return (
    <button
      type="button"
      className="iconbutton"
      aria-label={dark ? "Use light mode" : "Use dark mode"}
      onClick={() => {
        set(!dark);
        document.documentElement.dataset.theme = dark ? "light" : "dark";
        localStorage.setItem("mc-theme", dark ? "light" : "dark");
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
export function Top({
  workspace = false,
  demo = false,
}: {
  workspace?: boolean;
  demo?: boolean;
}) {
  return (
    <header className="top">
      <div className="container topinner">
        <Brand />
        <div className="actions">
          <Link
            className="navlink"
            href={demo ? "/demo" : workspace ? "/workspace" : "/join"}
          >
            {demo
              ? "Demo workspace"
              : workspace
                ? "Workspace"
                : "Join a session"}
          </Link>
          <Theme />
        </div>
      </div>
    </header>
  );
}
export function Back({
  href = "/workspace",
  label = "Workspace",
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Link className="back" href={href}>
      <ArrowLeft size={15} />
      {label}
    </Link>
  );
}
