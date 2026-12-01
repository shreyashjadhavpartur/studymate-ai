import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, RotateCcw, Shuffle } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

// Simple "learn until you know it" loop:
// "Got it" removes the card, "Again" sends it to the back of the queue.
export default function FlashcardDeck() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [queue, setQueue] = useState([]);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);

  useEffect(() => {
    api
      .get(`/flashcards/${id}`)
      .then(({ data }) => {
        setDeck(data.deck);
        setQueue(data.deck.cards);
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [id]);

  const card = queue[0];

  const answer = useCallback(
    (gotIt) => {
      if (!card) return;
      setFlipped(false);
      if (gotIt) setKnown((k) => k + 1);
      setQueue((q) => (gotIt ? q.slice(1) : [...q.slice(1), q[0]]));
    },
    [card]
  );

  // Keyboard: Space flips, → = got it, ← = again
  useEffect(() => {
    const onKey = (e) => {
      if (!card) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight' && flipped) answer(true);
      else if (e.key === 'ArrowLeft' && flipped) answer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, flipped, answer]);

  const restart = (doShuffle = false) => {
    setQueue(doShuffle ? shuffle(deck.cards) : deck.cards);
    setKnown(0);
    setFlipped(false);
  };

  if (!deck) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner label="Loading flashcards" />
      </div>
    );
  }

  const total = deck.cards.length;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <Link to="/flashcards" className="btn btn-ghost -ml-3 mb-4 px-3">
        <ArrowLeft className="size-4" /> All decks
      </Link>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{deck.title}</h1>
          <p className="text-sm text-ink-soft">
            {known} of {total} learned
          </p>
        </div>
        <button onClick={() => restart(true)} className="btn btn-secondary">
          <Shuffle className="size-4" /> Shuffle and restart
        </button>
      </header>

      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-grid">
        <div className="h-full bg-pen transition-all" style={{ width: `${(known / total) * 100}%` }} />
      </div>

      {card ? (
        <>
          <button
            type="button"
            onClick={() => setFlipped(!flipped)}
            className={`flip-card block w-full ${flipped ? 'is-flipped' : ''}`}
            aria-label={flipped ? 'Show question' : 'Show answer'}
          >
            <div className="flip-inner relative h-72">
              <div className="flip-face panel absolute inset-0 grid place-items-center p-8 shadow-sm">
                <p className="font-display text-2xl font-bold">{card.front}</p>
                <span className="absolute bottom-4 text-xs text-ink-soft">Click or press Space to flip</span>
              </div>
              <div className="flip-face flip-back panel ruled absolute inset-0 grid place-items-center p-8 shadow-sm">
                <p className="text-lg">{card.back}</p>
              </div>
            </div>
          </button>

          <div className={`mt-6 flex justify-center gap-3 ${flipped ? '' : 'invisible'}`}>
            <button onClick={() => answer(false)} className="btn btn-secondary px-6">
              Again
            </button>
            <button onClick={() => answer(true)} className="btn btn-primary px-6">
              Got it
            </button>
          </div>
          <p className="mt-3 text-center text-xs text-ink-soft">{queue.length} cards left in this round</p>
        </>
      ) : (
        <div className="panel p-10 text-center">
          <p className="font-display text-2xl font-bold">You've learned all {total} cards.</p>
          <p className="mt-1 text-ink-soft">Go again tomorrow to make it stick.</p>
          <button onClick={() => restart(false)} className="btn btn-primary mt-5">
            <RotateCcw className="size-4" /> Study again
          </button>
        </div>
      )}
    </div>
  );
}
