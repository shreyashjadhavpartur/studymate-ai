import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { ListChecks, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { useReadyDocuments } from '../hooks/useReadyDocuments';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { formatDate } from '../utils/format';
import { usePersistentState } from '../hooks/usePersistentState';

export default function Quizzes() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { documents, loading: docsLoading } = useReadyDocuments();

  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = usePersistentState('quizzes:form', {
    documentId: '',
    numQuestions: 10,
    difficulty: 'medium',
  });

  // "Quiz" button on the dashboard links here with ?doc=<id>
  useEffect(() => {
    const doc = searchParams.get('doc');
    if (doc) setForm((f) => ({ ...f, documentId: doc }));
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api
      .get('/quizzes')
      .then(({ data }) => setQuizzes(data.quizzes))
      .catch((err) => toast.error(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const generate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { data } = await api.post('/quizzes', form);
      toast.success('Quiz ready');
      navigate(`/quizzes/${data.quiz._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setGenerating(false);
    }
  };

  const remove = async (quiz) => {
    if (!window.confirm(`Delete "${quiz.title}"?`)) return;
    try {
      await api.delete(`/quizzes/${quiz._id}`);
      setQuizzes((qs) => qs.filter((q) => q._id !== quiz._id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8">
      <PageHeader title="Quizzes" description="Test yourself with multiple-choice questions written from your notes." />

      <form onSubmit={generate} className="panel mb-10 grid gap-4 p-5 md:grid-cols-[1fr_auto_auto_auto] md:items-end">
        <div>
          <label htmlFor="documentId" className="label">Notes</label>
          <select id="documentId" name="documentId" value={form.documentId} onChange={update} className="input" required>
            <option value="" disabled>
              {docsLoading ? 'Loading…' : documents.length ? 'Choose a document' : 'Upload notes first'}
            </option>
            {documents.map((d) => (
              <option key={d._id} value={d._id}>{d.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="numQuestions" className="label">Questions</label>
          <select id="numQuestions" name="numQuestions" value={form.numQuestions} onChange={update} className="input">
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="difficulty" className="label">Difficulty</label>
          <select id="difficulty" name="difficulty" value={form.difficulty} onChange={update} className="input">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary h-[38px]" disabled={!form.documentId || generating}>
          {generating ? 'Writing questions…' : 'Create quiz'}
        </button>
      </form>

      <h2 className="mb-3 text-xl font-bold">Your quizzes</h2>
      {loading ? (
        <Spinner label="Loading quizzes" />
      ) : quizzes.length === 0 ? (
        <EmptyState icon={ListChecks} title="No quizzes yet">
          Pick a document above and create your first quiz.
        </EmptyState>
      ) : (
        <ul className="panel divide-y divide-line">
          {quizzes.map((q) => (
            <li key={q._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/quizzes/${q._id}`} className="font-semibold hover:text-pen">
                  {q.title}
                </Link>
                <p className="flex flex-wrap gap-x-3 text-xs text-ink-soft">
                  <span>{q.document?.title ?? 'Deleted document'}</span>
                  <span>{q.questionCount} questions</span>
                  <span className="capitalize">{q.difficulty}</span>
                  <span>{formatDate(q.createdAt)}</span>
                </p>
              </div>
              <span className="text-sm text-ink-soft">
                {q.bestScore === null ? 'Not taken yet' : `Best ${q.bestScore}%`}
              </span>
              <Link to={`/quizzes/${q._id}`} className="btn btn-secondary py-1.5">
                {q.attemptCount ? 'Retake' : 'Start'}
              </Link>
              <button onClick={() => remove(q)} className="btn btn-danger px-2" aria-label={`Delete ${q.title}`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
