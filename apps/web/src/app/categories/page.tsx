import Link from 'next/link';
import { ArrowRight, Ban } from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  MAX_REPLACEMENT_VALUE_INR,
  RESTRICTED_ELECTRONICS_ITEMS,
  formatINR,
} from '@rentup/shared';
import { CategoryIcon } from '@/components/marketplace/category-icon';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function CategoriesPage() {
  return (
    <div className="container-app py-10 space-y-10">
      <div className="max-w-2xl space-y-2">
        <Badge variant="brand">Dynamic catalogue</Badge>
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">Marketplace categories</h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Administrators can add, edit, activate, and deactivate categories without code changes.
          Every item across every category must have a replacement value of{' '}
          <span className="font-semibold text-ink">{formatINR(MAX_REPLACEMENT_VALUE_INR)} or less</span>.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {INITIAL_CATEGORIES.map((category) => (
          <Card key={category.slug} className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-2xl',
                      category.accentBg,
                      category.accentText
                    )}
                  >
                    <CategoryIcon name={category.iconName} className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-ink">{category.name}</h2>
                    <p className="text-xs text-ink-muted">{category.shortDescription}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {category.subcategories.map((sub) => (
                  <Badge key={sub} variant="neutral">
                    {sub}
                  </Badge>
                ))}
              </div>

              {category.restrictionNote ? (
                <Alert variant="warning" className="mt-4" title="Category restriction">
                  {category.restrictionNote}
                </Alert>
              ) : null}
            </div>

            <div className="mt-5 flex justify-end border-t border-line pt-4">
              <Link
                href={`/explore?category=${encodeURIComponent(category.slug)}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
              >
                Browse {category.name}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Card className="border-red-200 bg-red-50/50 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
            <Ban className="h-5 w-5" />
          </div>
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-bold text-red-950">Not permitted initially</h2>
              <p className="text-sm text-red-900/80">
                To keep rentals affordable and low-risk, the following high-value electronics are
                blocked across all cities, along with any item priced above{' '}
                {formatINR(MAX_REPLACEMENT_VALUE_INR)} replacement value:
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {RESTRICTED_ELECTRONICS_ITEMS.map((item) => (
                <Badge key={item} variant="danger">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
