import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <div className="container-app py-20">
      <EmptyState
        title="Page not found"
        description="The page or listing you are looking for does not exist or may have been moved."
        action={
          <Link href="/" className={buttonStyles({ variant: 'primary', size: 'md' })}>
            Return home
          </Link>
        }
      />
    </div>
  );
}
