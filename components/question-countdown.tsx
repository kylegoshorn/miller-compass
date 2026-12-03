import { Clock3, Pause, TimerOff } from "lucide-react";

export function QuestionCountdown({
  remainingMs,
  paused = false,
  closed = false,
  projector = false,
}: {
  remainingMs: number;
  paused?: boolean;
  closed?: boolean;
  projector?: boolean;
}) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const ended = closed || (!paused && seconds === 0);
  const endingSoon = !ended && !paused && seconds <= 10;
  const Icon = ended ? TimerOff : paused ? Pause : Clock3;
  let label = "Time left";
  if (ended) label = "Question closed";
  else if (paused) label = "Paused";
  else if (endingSoon) label = "Ending soon";

  return (
    <div
      className="questionCountdown"
      data-ending-soon={endingSoon || undefined}
      data-projector={projector || undefined}
    >
      <span className="countdownLabel">
        <Icon size={16} aria-hidden="true" />
        <span role="status">{label}</span>
      </span>
      {!ended && (
        <time
          role="timer"
          aria-label={
            seconds +
            (seconds === 1 ? " second remaining" : " seconds remaining")
          }
          aria-live="off"
          dateTime={`PT${seconds}S`}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </time>
      )}
    </div>
  );
}
