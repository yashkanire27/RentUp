import * as React from 'react';
import { ExploreClient } from '@/components/marketplace/explore-client';
import { ListingCardSkeleton } from '@/components/ui/loading-state';

export default function ExplorePage() {
  return (
    <React.Suspense
      fallback={
        <div className="container-app py-10">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <ExploreClient />
    </React.Suspense>
  );
}
