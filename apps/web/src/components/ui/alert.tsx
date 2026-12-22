import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

const config: Record<
  AlertVariant,
  { classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  info: { classes: 'bg-sky-50 border-sky-200 text-sky-900', icon: Info },
  success: { classes: 'bg-emerald-50 border-emerald-200 text-emerald-900', icon: CheckCircle2 },
  warning: { classes: 'bg-amber-50 border-amber-200 text-amber-900', icon: TriangleAlert },
  danger: { classes: 'bg-red-50 border-red-200 text-red-900', icon: AlertCircle },
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
}

export function Alert({ variant = 'info', title, className, children, ...props }: AlertProps) {
  const Icon = config[variant].icon;
  return (
    <div
      role="alert"
      className={cn(
        'flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed',
        config[variant].classes,
        className
      )}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="opacity-90">{children}</div>
      </div>
    </div>
  );
}
