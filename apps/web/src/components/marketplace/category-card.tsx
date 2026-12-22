import Link from 'next/link';
import { type CategorySeed } from '@rentup/shared';
import { ArrowUpRight } from 'lucide-react';
import { CategoryIcon } from './category-icon';
import { cn } from '@/lib/utils';

export function CategoryCard({ category }: { category: CategorySeed }) {
  return (
    <Link
      href={`/explore?category=${encodeURIComponent(category.slug)}`}
      className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-border hover:shadow-card-hover"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
            category.accentBg,
            category.accentText
          )}
        >
          <CategoryIcon name={category.iconName} className="h-5 w-5" />
        </div>
        <ArrowUpRight className="h-4 w-4 text-ink-subtle transition-colors group-hover:text-brand" />
      </div>

      <div className="mt-4 space-y-1">
        <h3 className="font-display text-base font-semibold text-ink group-hover:text-brand">
          {category.name}
        </h3>
        <p className="text-xs leading-relaxed text-ink-muted">{category.shortDescription}</p>
      </div>
    </Link>
  );
}
