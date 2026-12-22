'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, PlusCircle, X } from 'lucide-react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { buttonStyles } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore' },
  { href: '/categories', label: 'Categories' },
  { href: '/how-it-works', label: 'How it works' },
];

export function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="container-app flex h-16 items-center justify-between gap-4">
        <BrandLogo />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navLinks.map((link) => {
            const isActive =
              link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-soft text-brand'
                    : 'text-ink-muted hover:bg-stone-100 hover:text-ink'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link href="/account" className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
            Account
          </Link>
          <Link href="/list-item" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            <PlusCircle className="h-4 w-4" />
            List an item
          </Link>
          <Link href="/login" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            Sign in
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink md:hidden"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen ? (
        <div className="border-t border-line bg-surface md:hidden">
          <div className="container-app flex flex-col gap-1 py-4">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'rounded-xl px-4 py-2.5 text-sm font-medium',
                    isActive
                      ? 'bg-brand-soft text-brand'
                      : 'text-ink-muted hover:bg-canvas hover:text-ink'
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-4">
              <Link
                href="/list-item"
                className={buttonStyles({ variant: 'secondary', size: 'sm', fullWidth: true })}
              >
                <PlusCircle className="h-4 w-4" />
                List an item
              </Link>
              <Link
                href="/login"
                className={buttonStyles({ variant: 'primary', size: 'sm', fullWidth: true })}
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
