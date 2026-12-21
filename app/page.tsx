import Link from "next/link";
import {
  Navigation,
  BriefcaseBusiness,
  Send,
  CalendarDays,
} from "lucide-react";
export default function Home() {
  return (
    <main>
      <header>
        <b className="brand">
          <Navigation />
          CareerPilot AI
        </b>
        <Link href="/auth">Sign in →</Link>
      </header>
      <section className="hero mt-10">
        <small className="text-teal-200 tracking-widest">
          YOUR JOB SEARCH WORKSPACE
        </small>
        <h1>
          Stay on top of
          <br />
          <em>every opportunity.</em>
        </h1>
        <p>
          Keep jobs, recruiter conversations and interviews together. Draft
          personal messages with AI and decide exactly when to send.
        </p>
        <Link className="btn" href="/auth?mode=signup">
          Create your workspace →
        </Link>
      </section>
      <div className="gridcards">
        {[BriefcaseBusiness, Send, CalendarDays].map((Icon, i) => (
          <article key={i}>
            <Icon color="#2856dc" />
            <h2>
              {
                [
                  "Build a shortlist",
                  "Write a personal note",
                  "Plan the next step",
                ][i]
              }
            </h2>
            <p>
              {
                [
                  "Save roles, deadlines and the people behind them.",
                  "Review Gmail drafts or copy a LinkedIn introduction.",
                  "Track follow-ups and interview dates in one place.",
                ][i]
              }
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
