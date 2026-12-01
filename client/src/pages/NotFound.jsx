import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div className="graph-paper grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="font-display text-7xl font-extrabold text-pen">404</p>
        <h1 className="mt-2 text-2xl font-bold">This page isn't in your notes</h1>
        <p className="mt-1 text-ink-soft">Check the address, or head back to your dashboard.</p>
        <Link to="/" className="btn btn-primary mt-6">
          Go home
        </Link>
      </div>
    </div>
  );
}
