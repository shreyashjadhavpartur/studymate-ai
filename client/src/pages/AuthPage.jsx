import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import Logo from '../components/Logo';

// One component for both /login and /register.
export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="graph-paper grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Logo />
        </div>
        <form onSubmit={handleSubmit} className="panel space-y-4 p-6 shadow-sm" noValidate>
          <h1 className="text-2xl font-bold">{isLogin ? 'Log in' : 'Create your account'}</h1>

          {!isLogin && (
            <div>
              <label htmlFor="name" className="label">Name</label>
              <input id="name" name="name" className="input" value={form.name} onChange={update} autoComplete="name" required />
            </div>
          )}
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" className="input" value={form.email} onChange={update} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              value={form.password}
              onChange={update}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
            />
            {!isLogin && <p className="mt-1 text-xs text-ink-soft">At least 8 characters.</p>}
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-margin/10 px-3 py-2 text-sm text-margin">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full py-2.5" disabled={submitting}>
            {submitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
          </button>

          <p className="text-center text-sm text-ink-soft">
            {isLogin ? 'New to StudyMate? ' : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-pen hover:underline">
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
