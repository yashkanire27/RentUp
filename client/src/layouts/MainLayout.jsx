import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, PlusCircle, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { BRAND_NAME } from '../services/api.js';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore' },
  { to: '/categories', label: 'Categories' },
  { to: '/how-it-works', label: 'How it works' },
];

export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="container-app flex h-16 items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand font-display text-lg font-extrabold text-white shadow-sm">
              {BRAND_NAME[0]}
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold text-ink">{BRAND_NAME}</span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                Rent peer-to-peer
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-soft text-brand'
                      : 'text-ink-muted hover:bg-stone-100 hover:text-ink'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/list-item"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-soft px-3.5 text-sm font-medium text-brand hover:bg-[#d8ebe6]"
            >
              <PlusCircle className="h-4 w-4" />
              List an item
            </Link>
            {user ? (
              <>
                <Link
                  to="/dashboard/renter"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted hover:bg-stone-100"
                >
                  Dashboard
                </Link>
                {user.role === 'ADMIN' || user.role === 'MODERATOR' ? (
                  <Link
                    to="/admin"
                    className="rounded-lg px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
                  >
                    Admin
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  className="rounded-lg border border-line-strong px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
              >
                Sign in
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((p) => !p)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface md:hidden"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen ? (
          <div className="border-t border-line bg-surface md:hidden">
            <div className="container-app flex flex-col gap-1 py-4">
              {navLinks.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink"
                >
                  {l.label}
                </Link>
              ))}
              <Link
                to="/list-item"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-brand bg-brand-soft"
              >
                List an item
              </Link>
              {user ? (
                <>
                  <Link
                    to="/dashboard/renter"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-ink"
                  >
                    Renter Dashboard
                  </Link>
                  <Link
                    to="/dashboard/owner"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-ink"
                  >
                    Owner Dashboard
                  </Link>
                  <Link
                    to="/messages"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-ink"
                  >
                    Messages
                  </Link>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-brand px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Sign in / Register
                </Link>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-20 border-t border-line bg-ink text-stone-300">
        <div className="container-app py-12 grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <p className="font-display text-lg font-bold text-white">{BRAND_NAME}</p>
            <p className="text-sm text-stone-400">
              Rent everyday essentials &amp; occasion wear across Mumbai, Pune &amp; Bengaluru —
              simple Phone + Email verification, zero Aadhaar/PAN hassle.
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Max replacement value: ₹15,000
            </span>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">Marketplace</p>
            <div className="flex flex-col gap-1.5 text-stone-400">
              <Link to="/explore" className="hover:text-white">Explore rentals</Link>
              <Link to="/categories" className="hover:text-white">Categories</Link>
              <Link to="/how-it-works" className="hover:text-white">How it works</Link>
              <Link to="/list-item" className="hover:text-white">List an item</Link>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">Account &amp; Trust</p>
            <div className="flex flex-col gap-1.5 text-stone-400">
              <Link to="/login" className="hover:text-white">Sign in</Link>
              <Link to="/register" className="hover:text-white">Create account</Link>
              <Link to="/verify" className="hover:text-white">Verify Phone &amp; Email</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} {BRAND_NAME} — MERN Stack (React + Vite + Express + MongoDB)
        </div>
      </footer>
    </div>
  );
}
