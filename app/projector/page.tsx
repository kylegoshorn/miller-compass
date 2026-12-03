"use client";
import { useEffect, useState } from "react";
import { JoinCode, Results } from "@/components/live-parts";
import { Timer, useRoom } from "@/components/live-hooks";
import { Brand, Theme } from "@/components/brand";
export default function Projector() {
  const [token, setToken] = useState("");
  useEffect(() => {
    const hash = location.hash.slice(1);
    const saved = hash || sessionStorage.getItem("mc-projector") || "";
    if (hash) {
      sessionStorage.setItem("mc-projector", hash);
      history.replaceState(null, "", "/projector");
    }
    setToken(saved);
  }, []);
  const { data: r, err, offset } = useRoom("screen", token);
  return (
    <main id="main" className="project stack">
      <div className="between">
        <Brand />
        <Theme />
      </div>
      {!r ? (
        <div>
          <h1>Classroom display</h1>
          <p>{err || "Open this display from the teacher lobby."}</p>
        </div>
      ) : (
        <>
          <div className="kicker">Classroom display · {r.title}</div>
          {!r.attempt ? (
            <>
              <h1>Join the session.</h1>
              <JoinCode code={r.code} />
            </>
          ) : (
            <>
              <div className="between">
                <span>
                  Question {(r.index ?? 0) + 1} of {r.total}
                </span>
                <Timer room={r} offset={offset} projector />
              </div>
              <h1>{r.question?.prompt}</h1>
              {r.result ? (
                <Results r={r.result} />
              ) : (
                <div className="grid2">
                  {r.question?.options.map((v) => (
                    <div className="answerpick" key={v.id}>
                      <span className="letter">
                        {String.fromCharCode(65 + v.id)}
                      </span>
                      {v.text}
                    </div>
                  ))}
                </div>
              )}
              <p>
                {r.responses} responses · Join code {r.code}
              </p>
            </>
          )}
        </>
      )}
    </main>
  );
}
