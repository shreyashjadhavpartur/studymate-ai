import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { Layers, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { useReadyDocuments } from '../hooks/useReadyDocuments';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { formatDate } from '../utils/format';
import { usePersistentState } from '../hooks/usePersistentState';

export default function Flashcards() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { documents, loading: docsLoading } = useReadyDocuments();

  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = usePersistentState('flashcards:form', { documentId: '', count: 12 });

  // "Flashcards" button on the dashboard links here with ?doc=<id>
  useEffect(() => {
    const doc = searchParams.get('doc');
    if (doc) setForm((f) => ({ ...f, documentId: doc }));
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api
      .get('/flashcards')
      .then(({ data }) => setDecks(data.decks))
      .catch((err) => toast.error(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const generate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { data } = await api.post('/flashcards', form);
      toast.success('Flashcards ready');
      navigate(`/flashcards/${data.deck._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setGenerating(false);
    }
  };

  const remove = async (deck) => {
    if (!window.confirm(`Delete "${deck.title}"?`)) return;
    try {
      await api.delete(`/flashcards/${deck._id}`);
      setDecks((ds) => ds.filter((d) => d._id !== deck._id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8">
      <PageHeader title="Flashcards" description="Quick-fire revision cards made from your notes." />

      <form onSubmit={generate} className="panel mb-10 grid gap-4 p-5 md:grid-cols-[1fr_auto_auto] md:items-end">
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
          <label htmlFor="count" className="label">Cards</label>
          <select id="count" name="count" value={form.count} onChange={update} className="input">
            {[8, 12, 20, 30].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary h-[38px]" disabled={!form.documentId || generating}>
          {generating ? 'Making cards…' : 'Create flashcards'}
        </button>
      </form>

      <h2 className="mb-3 text-xl font-bold">Your decks</h2>
      {loading ? (
        <Spinner label="Loading decks" />
      ) : decks.length === 0 ? (
        <EmptyState icon={Layers} title="No flashcards yet">
          Pick a document above to make your first deck.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {decks.map((d) => (
            <li key={d._id} className="panel flex items-start gap-3 p-4">
              <Link to={`/flashcards/${d._id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold hover:text-pen">{d.title}</p>
                <p className="truncate text-xs text-ink-soft">
                  {d.cardCount} cards from {d.document?.title ?? 'a deleted document'}, {formatDate(d.createdAt)}
                </p>
              </Link>
              <button onClick={() => remove(d)} className="btn btn-danger px-2" aria-label={`Delete ${d.title}`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
