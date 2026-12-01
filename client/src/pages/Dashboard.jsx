import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { FileText, Trash2, MessageSquareText, ListChecks, Layers, Sparkles, AlertCircle } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import UploadDropzone from '../components/UploadDropzone';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import Markdown from '../components/Markdown';
import { formatBytes, formatDate, percent } from '../utils/format';

function StatsStrip({ stats }) {
  if (!stats) return null;
  const items = [
    [stats.documents, stats.documents === 1 ? 'document' : 'documents'],
    [stats.quizAttempts, stats.quizAttempts === 1 ? 'quiz taken' : 'quizzes taken'],
    [stats.averageScore === null ? '—' : `${stats.averageScore}%`, 'average quiz score'],
    [stats.decks, stats.decks === 1 ? 'flashcard deck' : 'flashcard decks'],
  ];
  return (
    <dl className="panel mb-8 grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
      {items.map(([value, label]) => (
        <div key={label} className="px-5 py-4">
          <dt className="sr-only">{label}</dt>
          <dd className="font-display text-2xl font-bold">{value}</dd>
          <dd className="text-sm text-ink-soft">{label}</dd>
        </div>
      ))}
    </dl>
  );
}

function DocumentRow({ doc, onDelete, onSummarize, summarizing }) {
  const [showSummary, setShowSummary] = useState(false);
  const ready = doc.status === 'ready';

  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-start gap-3">
        <FileText className="mt-0.5 size-5 shrink-0 text-pen" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{doc.title}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-ink-soft">
            {doc.pageCount > 0 && <span>{doc.pageCount} pages</span>}
            <span>{formatBytes(doc.size)}</span>
            <span>Added {formatDate(doc.createdAt)}</span>
          </p>
          {doc.status === 'processing' && (
            <Spinner className="mt-2" label="Reading and indexing your notes…" />
          )}
          {doc.status === 'failed' && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-margin">
              <AlertCircle className="size-4" /> {doc.error || 'Processing failed'}
            </p>
          )}
        </div>
        <button onClick={() => onDelete(doc)} className="btn btn-danger px-2" aria-label={`Delete ${doc.title}`}>
          <Trash2 className="size-4" />
        </button>
      </div>

      {ready && (
        <div className="mt-3 flex flex-wrap gap-2 pl-8">
          <Link to={`/chat?doc=${doc._id}`} className="btn btn-secondary py-1.5">
            <MessageSquareText className="size-4" /> Ask
          </Link>
          <Link to={`/quizzes?doc=${doc._id}`} className="btn btn-secondary py-1.5">
            <ListChecks className="size-4" /> Quiz
          </Link>
          <Link to={`/flashcards?doc=${doc._id}`} className="btn btn-secondary py-1.5">
            <Layers className="size-4" /> Flashcards
          </Link>
          <button
            onClick={() => (doc.summary ? setShowSummary(!showSummary) : onSummarize(doc).then(() => setShowSummary(true)))}
            className="btn btn-ghost py-1.5"
            disabled={summarizing}
          >
            <Sparkles className="size-4" />
            {summarizing ? 'Summarising…' : doc.summary ? (showSummary ? 'Hide summary' : 'Show summary') : 'Summarise'}
          </button>
        </div>
      )}

      {showSummary && doc.summary && (
        <div className="mt-4 ml-8 rounded-lg bg-paper p-4">
          <Markdown>{doc.summary}</Markdown>
          {doc.keyTopics?.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {doc.keyTopics.map((topic) => (
                <li key={topic} className="marker text-sm font-semibold">
                  {topic}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [summarizingId, setSummarizingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [docsRes, statsRes] = await Promise.all([api.get('/documents'), api.get('/stats')]);
      setDocuments(docsRes.data.documents);
      setStats(statsRes.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // While any document is still processing, refresh the list every 3 seconds.
  const hasProcessing = documents.some((d) => d.status === 'processing');
  useEffect(() => {
    if (!hasProcessing) return;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [hasProcessing, load]);

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      const { data } = await api.post('/documents', formData);
      setDocuments((docs) => [data.document, ...docs]);
      toast.success('Uploaded. Indexing takes a few seconds.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}"? Its quizzes and flashcards will be deleted too.`)) return;
    try {
      await api.delete(`/documents/${doc._id}`);
      setDocuments((docs) => docs.filter((d) => d._id !== doc._id));
      toast.success('Document deleted');
      api.get('/stats').then(({ data }) => setStats(data));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSummarize = async (doc) => {
    setSummarizingId(doc._id);
    try {
      const { data } = await api.post(`/documents/${doc._id}/summary`);
      setDocuments((docs) => docs.map((d) => (d._id === doc._id ? data.document : d)));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSummarizingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8">
      <PageHeader
        title={`Hi ${user?.name?.split(' ')[0] ?? ''}`}
        description="Upload notes, then ask questions about them, quiz yourself or revise with flashcards."
      />

      <StatsStrip stats={stats} />

      <UploadDropzone onUpload={handleUpload} uploading={uploading} />

      <h2 className="mt-10 mb-3 text-xl font-bold">My notes</h2>
      {loading ? (
        <Spinner label="Loading documents" />
      ) : documents.length === 0 ? (
        <EmptyState icon={FileText} title="No notes yet">
          Upload a PDF of your lecture notes above to get started.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {documents.map((doc) => (
            <DocumentRow
              key={doc._id}
              doc={doc}
              onDelete={handleDelete}
              onSummarize={handleSummarize}
              summarizing={summarizingId === doc._id}
            />
          ))}
        </ul>
      )}

      {stats?.recentAttempts?.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold">Recent quiz scores</h2>
          <ul className="panel divide-y divide-line">
            {stats.recentAttempts.map((a, i) => (
              <li key={i} className="flex items-center justify-between px-4 py-3 text-sm">
                <Link to={`/quizzes/${a._id}`} className="font-semibold hover:text-pen">
                  {a.title}
                </Link>
                <span className="text-ink-soft">
                  {a.score}/{a.total} ({percent(a.score, a.total)}%), {formatDate(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
