'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const tabs = [
  { href: '/dashboard/renter', label: 'Renter dashboard' },
  { href: '/dashboard/owner', label: 'Owner dashboard' },
  { href: '/messages', label: 'Messages' },
  { href: '/account', label: 'Account & KYC' },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-2 border-b border-line pb-4" aria-label="Dashboard navigation">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-brand text-white shadow-sm'
                : 'border border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
