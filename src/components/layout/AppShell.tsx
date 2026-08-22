/**
 * EduCity — App Shell Layout
 *
 * Main layout wrapper for all authenticated pages.
 * Provides the navigation header, content area, and responsive layout.
 */

import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStudent } from '../../state/StudentContext';
import { clearState } from '../../state/persistence';

const navItems = [
  { to: '/city', label: 'My City', icon: '🏙️' },
  { to: '/dashboard', label: 'Dashboard', icon: '📊' },
  { to: '/dashboard/teacher', label: 'Teacher View', icon: '👩‍🏫' },
];

export default function AppShell() {
  const { state, dispatch } = useStudent();
  const location = useLocation();
  const navigate = useNavigate();
  const isLearning = location.pathname.startsWith('/learn/');

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-surface-900">
      {/* Header */}
      <header
        className="sticky top-0 z-50 border-b border-surface-200/50 bg-white/80 backdrop-blur-xl shadow-sm"
        role="banner"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          {/* Logo and Back */}
          <div className="flex items-center gap-4">
            {location.pathname !== '/city' && location.pathname !== '/' && (
              <button
                onClick={() => navigate(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-100 text-surface-600 transition-colors hover:bg-surface-200 hover:text-surface-900"
                aria-label="Go back"
                title="Go back"
              >
                ←
              </button>
            )}
            <NavLink
              to="/city"
              className="flex items-center gap-2 text-lg font-bold"
              aria-label="EduCity home"
            >
              <span className="text-2xl">🏙️</span>
              <span className="gradient-text font-display text-xl">EduCity</span>
            </NavLink>
          </div>

          {/* Navigation */}
          <nav aria-label="Main navigation" className="hidden sm:block">
            <ul className="flex items-center gap-1">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-primary-500/15 text-primary-600'
                          : 'text-surface-600 hover:bg-surface-100 hover:text-surface-900'
                      }`
                    }
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Student info */}
          <div className="flex items-center gap-3">
            {state.profile && (
              <div className="hidden text-right text-sm sm:flex sm:items-center sm:gap-4">
                <div>
                  <p className="font-medium text-surface-800">
                    Grade {state.profile.gradeLevel}
                  </p>
                  <p className="text-xs text-surface-500">
                    {state.subject?.name}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await clearState();
                    dispatch({ type: 'CLEAR_STATE' });
                    navigate('/');
                  }}
                  className="rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600 transition-colors hover:bg-surface-50 hover:text-surface-900 shadow-sm"
                  title="Change Subject"
                >
                  Change Subject
                </button>
              </div>
            )}
            {/* Mobile menu button */}
            <nav className="sm:hidden" aria-label="Mobile navigation">
              <div className="flex gap-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `rounded-lg p-2 text-lg ${
                        isActive ? 'bg-primary-500/15' : 'hover:bg-surface-100'
                      }`
                    }
                    aria-label={item.label}
                  >
                    {item.icon}
                  </NavLink>
                ))}
              </div>
            </nav>
          </div>
        </div>

        {/* Learning progress bar (shown during learning flow) */}
        {isLearning && (
          <div className="h-1 bg-surface-800">
            <div
              className="h-full bg-gradient-to-r from-primary-400 to-accent-400 transition-all duration-500"
              style={{ width: '33%' }}
              role="progressbar"
              aria-valuenow={33}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Learning progress"
            />
          </div>
        )}
      </header>

      {/* Main content */}
      <main
        id="main-content"
        className="flex-1"
        role="main"
      >
        <div className="page-enter">
          <Outlet />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-surface-200 bg-white py-4 text-center text-xs text-surface-500">
        EduCity — Adaptive Learning Intelligence System
      </footer>
    </div>
  );
}
