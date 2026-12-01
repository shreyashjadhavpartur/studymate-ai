import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, X, RotateCcw } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';
import { percent } from '../utils/format';
import { usePersistentState } from '../hooks/usePersistentState';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function QuizPlay() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState(null);
  // Kept in sessionStorage so a half-finished quiz survives switching pages.
  const [answers, setAnswers] = usePersistentState(`quiz:answers:${id}`, []);
  const [result, setResult] = usePersistentState(`quiz:result:${id}`, null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get(`/quizzes/${id}`)
      .then(({ data }) => {
        setQuiz(data.quiz);
        const n = data.quiz.questions.length;
        // Keep saved answers if they belong to this quiz, otherwise start fresh.
        setAnswers((saved) => (Array.isArray(saved) && saved.length === n ? saved : Array(n).fill(-1)));
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (qIndex, optionIndex) =>
    setAnswers((a) => a.map((v, i) => (i === qIndex ? optionIndex : v)));

  const answeredCount = answers.filter((a) => a !== -1).length;

  const submit = async () => {
    if (answeredCount < answers.length &&
        !window.confirm(`You skipped ${answers.length - answeredCount} question(s). Submit anyway?`)) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/quizzes/${id}/attempts`, { answers });
      setResult(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const retake = () => {
    setResult(null);
    setAnswers(Array(quiz.questions.length).fill(-1));
    window.scrollTo({ top: 0 });
  };

  if (!quiz) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner label="Loading quiz" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <Link to="/quizzes" className="btn btn-ghost -ml-3 mb-4 px-3">
        <ArrowLeft className="size-4" /> All quizzes
      </Link>

      <header className="mb-6">
        <h1 className="text-2xl font-bold md:text-3xl">{quiz.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {quiz.questions.length} questions, <span className="capitalize">{quiz.difficulty}</span>, from{' '}
          {quiz.document?.title ?? 'a deleted document'}
        </p>
      </header>

      {result && (
        <div className="panel mb-8 flex flex-wrap items-center gap-5 p-5">
          <p className="font-display text-5xl font-extrabold text-pen">{percent(result.score, result.total)}%</p>
          <div className="flex-1">
            <p className="font-bold">
              You got {result.score} of {result.total} right.
            </p>
            <p className="text-sm text-ink-soft">Read the explanations below for the ones you missed.</p>
          </div>
          <button onClick={retake} className="btn btn-secondary">
            <RotateCcw className="size-4" /> Retake quiz
          </button>
        </div>
      )}

      <ol className="space-y-5">
        {quiz.questions.map((q, qi) => {
          const graded = result?.results[qi];
          return (
            <li key={q._id} className="panel p-5">
              <p className="mb-3 font-semibold">
                <span className="mr-2 text-ink-soft">{qi + 1}.</span>
                {q.question}
              </p>
              <div className="space-y-2" role="radiogroup" aria-label={`Question ${qi + 1}`}>
                {q.options.map((opt, oi) => {
                  const selected = answers[qi] === oi;
                  let style = selected ? 'border-pen bg-pen/5' : 'border-line hover:border-ink-soft';
                  if (graded) {
                    if (oi === graded.correctIndex) style = 'border-ok bg-ok/10';
                    else if (selected) style = 'border-margin bg-margin/10';
                    else style = 'border-line opacity-70';
                  }
                  return (
                    <button
                      key={oi}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!!graded}
                      onClick={() => choose(qi, oi)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${style}`}
                    >
                      <span className="font-bold text-ink-soft">{LETTERS[oi]}</span>
                      <span className="flex-1">{opt}</span>
                      {graded && oi === graded.correctIndex && <Check className="size-4 text-ok" aria-label="Correct answer" />}
                      {graded && selected && oi !== graded.correctIndex && <X className="size-4 text-margin" aria-label="Your answer" />}
                    </button>
                  );
                })}
              </div>
              {graded && (
                <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${graded.isCorrect ? 'bg-ok/10' : 'bg-marker/40'}`}>
                  <strong>{graded.isCorrect ? 'Correct. ' : graded.selected === -1 ? 'Skipped. ' : 'Not quite. '}</strong>
                  {graded.explanation}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {!result && (
        <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-4 border-t border-line bg-paper/95 py-4 backdrop-blur">
          <p className="text-sm text-ink-soft">
            {answeredCount} of {answers.length} answered
          </p>
          <button onClick={submit} className="btn btn-primary" disabled={submitting || answeredCount === 0}>
            {submitting ? 'Checking…' : 'Submit answers'}
          </button>
        </div>
      )}
    </div>
  );
}
