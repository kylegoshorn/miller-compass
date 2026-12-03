"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MailCheck } from "lucide-react";
import { GoogleButton } from "./google-button";
import { Top } from "./brand";
import { api, message } from "@/lib/client";
export function AuthScreen({
  confirm = false,
  initialMode = "signin",
  googleRetry = false,
  passwordRecovery = false,
}: {
  confirm?: boolean;
  initialMode?: string;
  googleRetry?: boolean;
  passwordRecovery?: boolean;
}) {
  const [mode, setMode] = useState(confirm ? "confirm" : initialMode),
    [practice, setPractice] = useState(false),
    [feedback, setFeedback] = useState(""),
    [error, setError] = useState(""),
    [link, setLink] = useState(""),
    [busy, setBusy] = useState(false),
    [recovery, setRecovery] = useState(passwordRecovery);
  useEffect(() => {
    api<{ practice: boolean }>("mode", {})
      .then((v) => setPractice(v.practice))
      .catch(() => {});
    setRecovery(
      passwordRecovery ||
        new URLSearchParams(location.search).get("type") === "recovery",
    );
  }, [passwordRecovery]);
  const change = (m: string) => {
    setMode(m);
    setError("");
    setFeedback("");
    setLink("");
  };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const args =
        mode === "confirm"
          ? {
              token_hash: new URLSearchParams(location.search).get(
                "token_hash",
              ),
              code: new URLSearchParams(location.search).get("code"),
              type: recovery
                ? "recovery"
                : new URLSearchParams(location.search).get("type") || "signup",
            }
          : {};
      const r = await api<{ practice_link?: string }>("auth", {
        op: mode,
        ...form,
        ...args,
      });
      if (mode === "signin") {
        location.assign("/workspace");
        return;
      }
      setLink(r.practice_link || "");
      setFeedback(
        mode === "register"
          ? "Check your email to verify your school address. Your administrator can then approve your account."
          : mode === "forgot"
            ? "If this address is registered, a recovery link is available in your inbox."
            : recovery
              ? "Your password has been updated. You can sign in."
              : "Your email is verified. Open your workspace to check your approval status.",
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Top />
      <main id="main" className="narrow">
        <div className="kicker">Teacher access</div>
        <h1>
          {mode === "signin"
            ? "Welcome back."
            : mode === "register"
              ? "Request your workspace."
              : mode === "forgot"
                ? "Reset your password."
                : recovery
                  ? "Choose a new password."
                  : "Verify your email."}
        </h1>
        <p className="muted">
          {mode === "register"
            ? "Use the school email address your administrator invited."
            : mode === "signin"
              ? "Sign in to your private Miller Compass workspace."
              : mode === "confirm"
                ? "Confirm below to finish this account step."
                : "Enter your school email to receive a recovery link."}
        </p>
        {(mode === "signin" || mode === "register") && <GoogleButton />}
        {googleRetry && (
          <p role="status" className="notice">
            Google sign-in did not finish. Try again or use your school email
            and password.
          </p>
        )}
        <form onSubmit={submit} className="panel formstack">
          {mode === "register" && (
            <div className="grid2">
              <label>
                First name
                <input name="first_name" required maxLength={60} />
              </label>
              <label>
                Last name
                <input name="last_name" required maxLength={60} />
              </label>
            </div>
          )}
          {mode !== "confirm" && (
            <label>
              School email
              <input type="email" name="email" autoComplete="email" required />
            </label>
          )}
          {(mode === "signin" ||
            mode === "register" ||
            (mode === "confirm" && recovery)) && (
            <label>
              {mode === "signin"
                ? "Password"
                : "New password · 12 characters minimum"}
              <input
                name="password"
                type="password"
                required
                minLength={mode === "signin" ? 1 : 12}
                maxLength={128}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
              />
            </label>
          )}
          {mode === "register" && (
            <>
              <label>
                Subject or department
                <input required name="department" />
              </label>
              <label>
                Grade levels (optional)
                <input name="grades" placeholder="6, 7, 8" />
              </label>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {feedback && (
            <p className="notice" role="status">
              {feedback}
            </p>
          )}
          {mode === "confirm" && feedback && (
            <Link className="textlink" href="/workspace">
              Open teacher workspace
            </Link>
          )}
          {link && (
            <Link className="textlink" href={link}>
              <MailCheck size={16} /> Open fictional practice email
            </Link>
          )}
          {!(mode === "confirm" && feedback) && (
            <button className="button gold" disabled={busy}>
              {busy
                ? "Working…"
                : mode === "signin"
                  ? "Sign in"
                  : mode === "register"
                    ? "Request account"
                    : mode === "forgot"
                      ? "Send recovery link"
                      : recovery
                        ? "Save password"
                        : "Verify email"}{" "}
              <ArrowRight size={16} />
            </button>
          )}
          {mode === "signin" ? (
            <div className="between">
              <button
                type="button"
                className="plain"
                onClick={() => change("register")}
              >
                Register with an invitation
              </button>
              <button
                type="button"
                className="plain"
                onClick={() => change("forgot")}
              >
                Forgot password?
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="plain"
              onClick={() => {
                if (confirm) location.assign("/sign-in");
                else change("signin");
              }}
            >
              Back to sign in
            </button>
          )}
        </form>
        {practice && (
          <details className="practice">
            <summary>Local practice accounts</summary>
            <p>
              Register as <b>teacher@school.test</b>. Open the fictional email
              to verify it. In a separate private window, approve it with{" "}
              <b>admin@school.test</b> and password <b>Compass-Practice-26!</b>.
              Use fictional student names.
            </p>
          </details>
        )}
      </main>
    </>
  );
}
