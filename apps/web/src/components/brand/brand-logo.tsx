import Link from 'next/link';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function BrandLogo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <Link
      href="/"
      className={cn('inline-flex items-center gap-2.5 focus:outline-none', className)}
      aria-label={`${brand.name} home`}
    >
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl font-display text-lg font-extrabold tracking-tight shadow-sm',
          inverted ? 'bg-white text-brand' : 'bg-brand text-white'
        )}
      >
        {brand.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-lg font-bold tracking-tight',
            inverted ? 'text-white' : 'text-ink'
          )}
        >
          {brand.name}
        </span>
        <span
          className={cn(
            'text-[10px] font-medium uppercase tracking-[0.14em]',
            inverted ? 'text-emerald-100/80' : 'text-ink-subtle'
          )}
        >
          Rent peer-to-peer
        </span>
      </span>
    </Link>
  );
}
