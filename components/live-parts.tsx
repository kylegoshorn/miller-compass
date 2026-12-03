"use client";
import { useEffect, useState } from "react";
import {
  Check,
  RotateCcw,
  Compass,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";
import { numberOrDash, type Result } from "@/lib/model";
export function JoinCode({
  code,
  path = "/join",
}: {
  code: string;
  path?: string;
}) {
  const [url, setUrl] = useState(""),
    [qr, setQR] = useState({ code: "", image: "" });
  useEffect(() => {
    const page = new URL(path, location.origin);
    page.searchParams.set("code", code);
    setUrl(page.href);
    let active = true;
    import("qrcode")
      .then(async ({ default: qr }) => {
        const v = await qr.toDataURL(page.href, {
          width: 384,
          margin: 4,
          errorCorrectionLevel: "M",
        });
        if (active) setQR({ code, image: v });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [code, path]);
  return (
    <div className="rowitem">
      <div>
        <div className="kicker">Session code</div>
        <div className="code">{code}</div>
        {url.endsWith("code=" + code) && (
          <a className="textlink" href={url} target="_blank" rel="noreferrer">
            Open student join page ↗
          </a>
        )}
      </div>
      {qr.code === code && qr.image && (
        <img
          className="qr"
          src={qr.image}
          alt={"QR code to join session " + code}
        />
      )}
    </div>
  );
}
export function Results({
  r,
  privateView = false,
}: {
  r: Result;
  privateView?: boolean;
}) {
  const action = r.override || r.recommendation;
  const Icon =
    action === "Reteach"
      ? RotateCcw
      : action === "Quick Check"
        ? Compass
        : ArrowUpRight;
  return (
    <div className="stack">
      {(action || privateView) && (
        <div
          className={
            "decision " +
            (action === "Reteach"
              ? "decision-0"
              : action === "Quick Check"
                ? "decision-1"
                : action
                  ? "decision-2"
                  : "")
          }
        >
          <Icon size={18} />
          <b>{action || "Insufficient evidence"}</b>
          <span>
            {r.accuracy != null ? numberOrDash(r.accuracy) + " correct" : ""}
          </span>
        </div>
      )}
      {privateView && (
        <div className="miniStats">
          {[
            [r.present, "Present"],
            [r.responses, "Responses"],
            [r.correct, "Correct"],
            [r.incorrect, "Incorrect"],
            [r.unanswered, "Unanswered"],
            [numberOrDash(r.participation), "Participation"],
            [numberOrDash(r.incorrect_pct), "Incorrect rate"],
          ].map(([n, l]) => (
            <div key={l}>
              <b>{n}</b>
              <small>{l}</small>
            </div>
          ))}
        </div>
      )}
      {r.low_participation && privateView && (
        <p className="warning inline">
          <AlertTriangle size={18} /> Low participation. Check who answered
          before deciding.
        </p>
      )}
      <div className="dist">
        {r.distribution.map((row) => (
          <div className={"distrow " + (row.correct ? "key" : "")} key={row.id}>
            <span className="letter">{String.fromCharCode(65 + row.id)}</span>
            <div>
              <span>
                {row.text}{" "}
                {row.correct && (
                  <>
                    <Check size={14} /> <small>Correct</small>
                  </>
                )}
              </span>
              <div className="track">
                <i
                  style={{
                    width:
                      (row.count /
                        Math.max(1, ...r.distribution.map((v) => v.count))) *
                        100 +
                      "%",
                  }}
                />
              </div>
            </div>
            <b>{row.count}</b>
          </div>
        ))}
      </div>
      {privateView && r.most_missed?.length > 0 && (
        <p>
          <b>
            Most selected incorrect choice{r.most_missed.length > 1 ? "s" : ""}
          </b>{" "}
          · {r.most_missed.join(", ")}
        </p>
      )}
      {privateView &&
        r.distribution
          .filter((v) => v.misconception)
          .map((v) => (
            <p className="warning" key={v.id}>
              <b>
                {v.count} chose {v.text}.
              </b>{" "}
              {v.misconception}
            </p>
          ))}
      {r.explanation && <p>{r.explanation}</p>}
    </div>
  );
}
