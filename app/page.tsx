import Link from "next/link";
import {
  ArrowRight,
  UsersRound,
  BookOpenCheck,
  Layers3,
  ScanLine,
} from "lucide-react";
import { Brand, Theme } from "@/components/brand";
import { Sample } from "@/components/sample";
import { GoogleButton } from "@/components/google-button";
export default function Home() {
  return (
    <>
      <header className="top">
        <div className="container topinner">
          <Brand />
          <nav className="actions">
            <Link className="navlink" href="/join">
              <ScanLine size={16} /> Student join
            </Link>
            <Theme />
          </nav>
        </div>
      </header>
      <main id="main">
        <div className="hero">
          <div className="container heroInner">
            <div className="heroCopy">
              <div className="eyebrow">
                <i /> NOBLESVILLE EAST MIDDLE SCHOOL
              </div>
              <h1>
                Guiding instruction.
                <br />
                <em>Growing students.</em>
              </h1>
              <p className="intro">
                Use a quick check for understanding (CFU) during a lesson to see
                what students have learned. Decide when to reteach, check again,
                or move on, and follow their growth throughout the year.
              </p>
              <div className="actions heroActions">
                <Link className="button gold" href="/demo">
                  Try Interactive Demo <ArrowRight size={17} />
                </Link>
                <GoogleButton />
              </div>
              <div className="actions accountActions">
                <Link className="textlink" href="/sign-in">
                  Teacher Login
                </Link>
                <Link className="textlink" href="/sign-in?mode=register">
                  Create Teacher Account
                </Link>
              </div>
              <div className="herosign">
                Every student. Every lesson. Every step forward.
              </div>
            </div>
            <Sample />
          </div>
        </div>
        <section className="container features" aria-label="Classroom workflow">
          {[
            [
              UsersRound,
              "Build your class roster",
              "Students join by code. You confirm the names in the room.",
            ],
            [
              BookOpenCheck,
              "Check understanding",
              "See which questions students answered and how they responded.",
            ],
            [
              Layers3,
              "Choose the next step",
              "Use the evidence to plan practice, reteaching or enrichment.",
            ],
          ].map(([I, title, description]) => {
            const Icon = I as typeof Layers3;
            return (
              <article key={String(title)}>
                <Icon size={23} />
                <div>
                  <h3>{String(title)}</h3>
                  <p>{String(description)}</p>
                </div>
              </article>
            );
          })}
        </section>
      </main>
      <footer>
        <div className="container foot">
          <span>Miller Compass</span>
          <span>Independent development project for NEMS educators.</span>
        </div>
      </footer>
    </>
  );
}
