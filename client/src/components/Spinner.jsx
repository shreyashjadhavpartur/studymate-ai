import { LoaderCircle } from 'lucide-react';

export default function Spinner({ label, className = '' }) {
  return (
    <div role="status" className={`flex items-center gap-2 text-sm text-ink-soft ${className}`}>
      <LoaderCircle className="size-4 animate-spin text-pen" aria-hidden />
      {label && <span>{label}</span>}
    </div>
  );
}
