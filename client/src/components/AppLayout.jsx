import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { usePersistentState } from '../hooks/usePersistentState';
import { BookOpen, MessageSquareText, ListChecks, Layers, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from './Logo';

const NAV = [
  { to: '/dashboard', label: 'My notes', icon: BookOpen },
  { to: '/chat', label: 'Ask', icon: MessageSquareText },
  { to: '/quizzes', label: 'Quizzes', icon: ListChecks },
  { to: '/flashcards', label: 'Flashcards', icon: Layers },
];

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? 'bg-pen text-white' : 'text-ink-soft hover:bg-grid hover:text-ink'
  }`;

// Sidebar on desktop, top bar on mobile; the page renders in <Outlet />.
export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Remember the last page visited in each section, so clicking "Ask" takes
  // you back to the chat you had open instead of an empty chat page.
  const [lastPaths, setLastPaths] = usePersistentState('nav:lastPaths', {});
  useEffect(() => {
    const section = NAV.find(({ to }) => location.pathname === to || location.pathname.startsWith(`${to}/`));
    if (section && lastPaths[section.to] !== location.pathname) {
      setLastPaths((p) => ({ ...p, [section.to]: location.pathname }));
    }
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    try {
      sessionStorage.clear(); // don't leave one user's drafts for the next
    } catch {
      /* ignore */
    }
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 md:px-5">
          <Logo to="/dashboard" />
          <button onClick={handleLogout} className="btn btn-ghost md:hidden" aria-label="Log out">
            <LogOut className="size-4" />
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:pb-0">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              // Clicking the section you're already in goes to its main page.
              to={location.pathname.startsWith(to) ? to : lastPaths[to] || to}
              className={() => linkClass({ isActive: location.pathname === to || location.pathname.startsWith(`${to}/`) })}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden border-t border-line p-4 md:block">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="truncate text-xs text-ink-soft">{user?.email}</p>
          <button onClick={handleLogout} className="btn btn-ghost mt-3 w-full justify-start px-2">
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
