import { Link } from 'react-router';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span>
        StudyMate <span className="font-medium text-ink-soft">AI</span>
      </span>
    </Link>
  );
}
