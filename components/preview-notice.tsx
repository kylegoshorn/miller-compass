import Link from "next/link";
import { Top } from "./brand";
export function PreviewNotice({ student = false }: { student?: boolean }) {
  return (
    <>
      <Top />
      <main id="main" className="narrow stack">
        <div className="kicker">Development preview</div>
        <h1>
          {student ? "Try a student question." : "Explore the teacher demo."}
        </h1>
        <p>
          The hosted classroom is awaiting a dedicated database. The demo lets
          you run a five-question check with a fictional class.
        </p>
        <div>
          <Link
            href={student ? "/demo?view=student" : "/demo"}
            className="button gold"
          >
            {student ? "Open student demo" : "Open teacher demo"} →
          </Link>
        </div>
      </main>
    </>
  );
}
