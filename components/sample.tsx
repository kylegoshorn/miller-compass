"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  RotateCcw,
  Check,
  Compass,
  ChevronLeft,
  ChevronRight,
  TriangleAlert,
} from "lucide-react";
const samples = [
  {
    prompt: "Which expression is equivalent to 3(x + 4)?",
    lesson: "Equivalent expressions",
    options: ["3x + 4", "3x + 12", "x + 12", "7x"],
    counts: [7, 18, 2, 1],
    key: 1,
    present: 28,
    note: "Seven students chose 3x + 4. Model multiplying both terms by 3.",
  },
  {
    prompt:
      "Which line gives the strongest evidence for the narrator’s point of view?",
    lesson: "Reading for evidence",
    options: [
      "The setting changes.",
      "The narrator describes a fear.",
      "A friend enters.",
      "The bell rings.",
    ],
    counts: [2, 15, 2, 1],
    key: 1,
    present: 30,
    note: "Only 20 of 30 students answered. Check in with the remaining students before continuing.",
  },
  {
    prompt: "Which change is an example of condensation?",
    lesson: "The water cycle",
    options: [
      "Ice melts.",
      "Water evaporates.",
      "Dew forms on grass.",
      "Snow melts.",
    ],
    counts: [1, 1, 24, 0],
    key: 2,
    present: 27,
    note: "Invite students to explain how water vapor becomes liquid on a cool surface.",
  },
];
export function Sample() {
  const [index, set] = useState(0);
  const q = samples[index];
  const n = q.counts.reduce((a, b) => a + b, 0);
  const pct = (100 * q.counts[q.key]) / n;
  const act = pct < 70 ? "Reteach" : pct < 85 ? "Quick Check" : "Move On";
  const Icon = pct < 70 ? RotateCcw : pct < 85 ? Compass : ArrowUpRight;
  return (
    <section
      className="samplecard"
      id="example"
      aria-label="Fictional classroom example"
    >
      <div className="samplehead">
        <span>
          <span className="dotgold" /> Classroom snapshot
        </span>
        <span className="exampletag">Fictional example</span>
      </div>
      <div className="samplebody">
        <div className="kicker">{q.lesson}</div>
        <h2>{q.prompt}</h2>
        <div className="dist">
          {q.options.map((v, i) => (
            <div className={"distrow " + (i === q.key ? "key" : "")} key={i}>
              <span className="letter">{String.fromCharCode(65 + i)}</span>
              <div>
                <span>
                  {v}
                  {i === q.key && <Check size={13} aria-label="Correct" />}
                </span>
                <div className="track">
                  <i style={{ width: (100 * q.counts[i]) / n + "%" }} />
                </div>
              </div>
              <b>{q.counts[i]}</b>
            </div>
          ))}
        </div>
        <div className={"decision decision-" + index}>
          <Icon size={18} />
          <b>{act}</b>
          <span>{Number(pct.toFixed(1))}% correct</span>
        </div>
        {index === 1 && (
          <small className="inline">
            <TriangleAlert size={13} /> Low participation · 20 of 30 answered
          </small>
        )}
        <p className="samplenote">{q.note}</p>
      </div>
      <div className="samplefoot">
        <span>
          Example {index + 1} of {samples.length}
        </span>
        <div>
          <button
            aria-label="Previous classroom example"
            onClick={() => set((index + 2) % 3)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            aria-label="Next classroom example"
            onClick={() => set((index + 1) % 3)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
