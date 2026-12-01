import { Link } from 'react-router';
import { MessageSquareText, ListChecks, Layers } from 'lucide-react';
import Logo from '../components/Logo';

const FEATURES = [
  {
    icon: MessageSquareText,
    title: 'Ask questions, get cited answers',
    text: 'Every answer is built from your uploaded notes and marks the passage it came from, so you can check it before the exam.',
  },
  {
    icon: ListChecks,
    title: 'Quiz yourself',
    text: 'Generate multiple-choice quizzes at the difficulty you pick. Answers are graded with an explanation for each question.',
  },
  {
    icon: Layers,
    title: 'Revise with flashcards',
    text: 'Turn a chapter into flashcards in seconds. Cards you get wrong come back until you know them.',
  },
];

const STEPS = [
  ['Upload', 'Add lecture notes, lab manuals or reference chapters as PDF, TXT or Markdown.'],
  ['StudyMate reads them', 'Your notes are split into passages and indexed by meaning, not just keywords.'],
  ['Study', 'Ask anything, take quizzes or flip through flashcards — all from your own material.'],
];

// A static preview of the product: a passage from the notes and the
// answer that cites it. The highlighter swipe is the page's one animation.
function DemoPreview() {
  return (
    <div className="panel overflow-hidden shadow-[0_18px_40px_-24px_rgba(27,42,78,0.45)]">
      <div className="border-b border-line px-5 py-3 text-xs font-semibold text-ink-soft">
        Unit 3 — CPU Scheduling.pdf
      </div>
      <div className="ruled px-5 py-1 text-[15px]">
        <p>
          Round Robin gives every process a fixed time quantum before moving it to the back of the
          ready queue.{' '}
          <span className="marker marker-animate">
            If the quantum is very large, Round Robin behaves like FCFS.
          </span>{' '}
          If it is very small, context-switch overhead dominates.
        </p>
      </div>
      <div className="space-y-3 border-t border-line bg-paper p-5">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-pen px-4 py-2 text-sm text-white">
          What happens if the RR time quantum is too big?
        </p>
        <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-sm leading-6 ring-1 ring-line">
          It turns into First-Come-First-Served: most processes finish inside one quantum, so
          nothing is ever pre-empted <span className="marker citation">1</span>
        </p>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="graph-paper min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/login" className="btn btn-ghost">
            Log in
          </Link>
          <Link to="/register" className="btn btn-primary">
            Sign up
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5">
        <section className="grid items-center gap-12 py-12 md:grid-cols-[1.05fr_1fr] md:py-20">
          <div>
            <h1 className="text-5xl leading-[1.02] font-extrabold md:text-6xl">
              Ask your lecture notes anything.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-ink-soft">
              Upload the PDFs from your semester. StudyMate answers from them, shows the exact
              passage it used, and turns them into quizzes and flashcards for revision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-primary px-5 py-3 text-base">
                Create free account
              </Link>
              <Link to="/login" className="btn btn-secondary px-5 py-3 text-base">
                I have an account
              </Link>
            </div>
          </div>
          <DemoPreview />
        </section>

        <section className="grid gap-8 border-t border-line py-14 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="mb-3 size-6 text-pen" aria-hidden />
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-2 leading-7 text-ink-soft">{text}</p>
            </div>
          ))}
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-3xl font-bold">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-pen font-display font-bold text-pen">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line bg-white/70 py-6 text-center text-sm text-ink-soft">
        Built with MongoDB, Express, React, Node.js and Google Gemini.
      </footer>
    </div>
  );
}
