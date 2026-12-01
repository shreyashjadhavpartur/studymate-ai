import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { Plus, Trash2, Send, Square, MessageSquareText, ArrowLeft, FileText } from 'lucide-react';
import { api, errorMessage, streamChatMessage } from '../api/client';
import Markdown from '../components/Markdown';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import { usePersistentState } from '../hooks/usePersistentState';

const SUGGESTIONS = [
  'Summarise the key ideas in these notes',
  'What questions are most likely to come in the exam?',
  'Explain the hardest concept here in simple words',
];

// ---------- New chat: pick which documents to talk to ----------
function NewChatModal({ onClose, onCreate }) {
  const [docs, setDocs] = useState(null);
  const [selected, setSelected] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .get('/documents')
      .then(({ data }) => setDocs(data.documents.filter((d) => d.status === 'ready')))
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const create = async () => {
    setCreating(true);
    await onCreate(selected);
    setCreating(false);
  };

  return (
    <Modal title="New chat" onClose={onClose}>
      {!docs ? (
        <Spinner label="Loading documents" />
      ) : docs.length === 0 ? (
        <p className="text-sm text-ink-soft">
          You don't have any processed notes yet.{' '}
          <Link to="/dashboard" className="font-semibold text-pen">
            Upload a document
          </Link>{' '}
          first.
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-soft">Choose the notes this chat should answer from.</p>
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {docs.map((d) => (
              <li key={d._id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-paper">
                  <input
                    type="checkbox"
                    className="size-4 accent-pen"
                    checked={selected.includes(d._id)}
                    onChange={() => toggle(d._id)}
                  />
                  <span className="truncate text-sm font-medium">{d.title}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={onClose} className="btn btn-ghost">Cancel</button>
            <button onClick={create} className="btn btn-primary" disabled={!selected.length || creating}>
              {creating ? 'Starting…' : 'Start chat'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

// ---------- One assistant answer with its sources ----------
function AssistantMessage({ message }) {
  const [openSource, setOpenSource] = useState(null);
  const sources = message.sources || [];
  const source = openSource ? sources[openSource - 1] : null;

  return (
    <div className="max-w-[46rem]">
      <div className={message.streaming && !message.content ? '' : 'rounded-2xl rounded-bl-sm bg-white px-4 py-3 ring-1 ring-line'}>
        {message.streaming && !message.content ? (
          <Spinner label="Searching your notes…" />
        ) : (
          <div className={message.streaming ? 'caret' : ''}>
            <Markdown onCitationClick={(n) => setOpenSource(openSource === n ? null : n)}>
              {message.content}
            </Markdown>
          </div>
        )}
      </div>

      {sources.length > 0 && !message.streaming && (
        <div className="mt-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink-soft">Sources:</span>
            {sources.map((s, i) => (
              <button
                key={i}
                onClick={() => setOpenSource(openSource === i + 1 ? null : i + 1)}
                className={`max-w-56 truncate rounded-md px-2 py-1 font-medium ring-1 ring-line ${
                  openSource === i + 1 ? 'bg-marker text-ink ring-marker' : 'bg-white text-ink-soft hover:text-ink'
                }`}
                aria-expanded={openSource === i + 1}
              >
                {i + 1}. {s.documentTitle}
              </button>
            ))}
          </div>

          {source && (
            <figure className="mt-2 rounded-lg bg-white ring-1 ring-line">
              <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs text-ink-soft">
                <FileText className="size-3.5" />
                <span className="font-semibold text-ink">{source.documentTitle}</span>
                <span>passage {source.chunkIndex + 1}</span>
                <span className="ml-auto">{Math.round(source.score * 100)}% match</span>
              </figcaption>
              <blockquote className="ruled mx-4 my-2 pl-3 text-sm whitespace-pre-line">
                {source.snippet}
                {source.snippet?.length >= 400 && '…'}
              </blockquote>
            </figure>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Page ----------
export default function Chat() {
  const { chatId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [chats, setChats] = useState([]);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [showNew, setShowNew] = useState(false);
  // Unsent text is kept per chat, so it's still there when you come back.
  const [input, setInput] = usePersistentState(chatId ? `chat:draft:${chatId}` : null, '');
  const [streaming, setStreaming] = useState(false);

  const abortRef = useRef(null);
  const bottomRef = useRef(null);
  const startedFromDoc = useRef(false);
  const currentChatRef = useRef(chatId);

  // Load the list of chats once
  useEffect(() => {
    api
      .get('/chats')
      .then(({ data }) => setChats(data.chats))
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  // Load the selected chat whenever the URL changes
  useEffect(() => {
    currentChatRef.current = chatId;
    if (!chatId) {
      setChat(null);
      setMessages([]);
      return;
    }
    setLoadingChat(true);
    api
      .get(`/chats/${chatId}`)
      .then(({ data }) => {
        setChat(data.chat);
        setMessages(data.chat.messages);
      })
      .catch((err) => {
        toast.error(errorMessage(err));
        navigate('/chat', { replace: true });
      })
      .finally(() => setLoadingChat(false));
    return () => abortRef.current?.abort();
  }, [chatId, navigate]);

  const createChat = useCallback(
    async (documentIds) => {
      try {
        const { data } = await api.post('/chats', { documentIds });
        setChats((cs) => [data.chat, ...cs]);
        setShowNew(false);
        navigate(`/chat/${data.chat._id}`, { replace: true });
      } catch (err) {
        toast.error(errorMessage(err));
      }
    },
    [navigate]
  );

  // "Ask" button on the dashboard links to /chat?doc=<id>
  useEffect(() => {
    const docId = searchParams.get('doc');
    if (docId && !startedFromDoc.current) {
      startedFromDoc.current = true;
      createChat([docId]);
    }
  }, [searchParams, createChat]);

  // Keep the newest message in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const updateLastMessage = (fn) =>
    setMessages((ms) => [...ms.slice(0, -1), fn(ms[ms.length - 1])]);

  const sendMessage = async (text) => {
    const content = text.trim();
    if (!content || streaming || !chatId) return;

    setInput('');
    setStreaming(true);
    setMessages((ms) => [
      ...ms,
      { _id: `local-${Date.now()}`, role: 'user', content },
      { _id: 'streaming', role: 'assistant', content: '', sources: [], streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    let received = '';

    try {
      await streamChatMessage(chatId, content, {
        signal: controller.signal,
        onSources: (sources) => updateLastMessage((m) => ({ ...m, sources })),
        onToken: (token) => {
          received += token;
          updateLastMessage((m) => ({ ...m, content: m.content + token }));
        },
        onDone: ({ title }) =>
          setChats((cs) => cs.map((c) => (c._id === chatId ? { ...c, title } : c))),
      });
    } catch (err) {
      if (err.name !== 'AbortError') toast.error(err.message);
    } finally {
      // The user switched to another chat mid-answer: leave its messages alone.
      if (currentChatRef.current !== chatId) {
        setStreaming(false);
        return;
      }
      if (received) {
        updateLastMessage((m) => ({ ...m, streaming: false }));
      } else {
        // Nothing came back: remove both bubbles and give the text back.
        setMessages((ms) => ms.slice(0, -2));
        setInput(content);
      }
      setStreaming(false);
    }
  };

  const deleteChat = async (id) => {
    if (!window.confirm('Delete this chat?')) return;
    try {
      await api.delete(`/chats/${id}`);
      setChats((cs) => cs.filter((c) => c._id !== id));
      if (id === chatId) navigate('/chat');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] md:h-dvh">
      {/* Chat list */}
      <aside
        className={`w-full shrink-0 flex-col border-r border-line bg-white md:flex md:w-72 ${
          chatId ? 'hidden' : 'flex'
        }`}
      >
        <div className="p-3">
          <button onClick={() => setShowNew(true)} className="btn btn-primary w-full">
            <Plus className="size-4" /> New chat
          </button>
        </div>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          {chats.length === 0 && <li className="px-3 py-2 text-sm text-ink-soft">No chats yet.</li>}
          {chats.map((c) => (
            <li key={c._id} className="group flex items-center">
              <Link
                to={`/chat/${c._id}`}
                className={`min-w-0 flex-1 rounded-lg px-3 py-2 ${
                  c._id === chatId ? 'bg-grid font-semibold text-ink' : 'text-ink-soft hover:bg-paper hover:text-ink'
                }`}
              >
                <span className="block truncate text-sm">{c.title}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {c.documents?.map((d) => d.title).join(', ') || 'Documents deleted'}
                </span>
              </Link>
              <button
                onClick={() => deleteChat(c._id)}
                className="btn btn-danger px-2 opacity-0 group-hover:opacity-100 focus:opacity-100"
                aria-label={`Delete chat ${c.title}`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Conversation */}
      <section className={`min-w-0 flex-1 flex-col ${chatId ? 'flex' : 'hidden md:flex'}`}>
        {!chatId ? (
          <div className="grid flex-1 place-items-center p-6">
            <EmptyState
              icon={MessageSquareText}
              title="Ask your notes a question"
              action={
                <button onClick={() => setShowNew(true)} className="btn btn-primary">
                  <Plus className="size-4" /> New chat
                </button>
              }
            >
              Start a chat, choose which notes it should use, and ask anything. Answers point to the
              passage they came from.
            </EmptyState>
          </div>
        ) : loadingChat || !chat ? (
          <div className="grid flex-1 place-items-center">
            <Spinner label="Opening chat" />
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3">
              <Link to="/chat" className="btn btn-ghost px-2 md:hidden" aria-label="All chats">
                <ArrowLeft className="size-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold">{chats.find((c) => c._id === chatId)?.title ?? chat.title}</h1>
                <p className="truncate text-xs text-ink-soft">
                  Answering from: {chat.documents.map((d) => d.title).join(', ') || 'no documents'}
                </p>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-6">
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.length === 0 && (
                  <div className="py-10 text-center">
                    <p className="font-display text-xl font-bold">What do you want to know?</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button key={s} onClick={() => sendMessage(s)} className="btn btn-secondary text-ink-soft">
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((m) =>
                  m.role === 'user' ? (
                    <p
                      key={m._id}
                      className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-pen px-4 py-2 text-[15px] whitespace-pre-wrap text-white"
                    >
                      {m.content}
                    </p>
                  ) : (
                    <AssistantMessage key={m._id} message={m} />
                  )
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="border-t border-line bg-white p-3"
            >
              <div className="mx-auto flex max-w-3xl items-end gap-2">
                <label htmlFor="chat-input" className="sr-only">Your question</label>
                <textarea
                  id="chat-input"
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(input);
                    }
                  }}
                  placeholder="Ask about your notes…  (Shift + Enter for a new line)"
                  className="input max-h-40 min-h-[42px] resize-none py-2.5"
                  disabled={!chat.documents.length}
                />
                {streaming ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-secondary h-[42px]">
                    <Square className="size-4" /> Stop
                  </button>
                ) : (
                  <button type="submit" className="btn btn-primary h-[42px]" disabled={!input.trim()}>
                    <Send className="size-4" /> Send
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </section>

      {showNew && <NewChatModal onClose={() => setShowNew(false)} onCreate={createChat} />}
    </div>
  );
}
