import * as React from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-white hover:bg-brand-hover focus-visible:ring-brand/40 shadow-sm',
  secondary:
    'bg-brand-soft text-brand hover:bg-[#d8ebe6] focus-visible:ring-brand/30',
  outline:
    'border border-line-strong bg-surface text-ink hover:bg-canvas hover:border-ink/30 focus-visible:ring-brand/25',
  ghost: 'text-ink-muted hover:bg-stone-100 hover:text-ink focus-visible:ring-brand/25',
  accent:
    'bg-accent text-white hover:bg-accent-hover focus-visible:ring-accent/40 shadow-sm',
  danger:
    'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-400/40 shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-lg gap-1.5',
  md: 'h-11 px-5 text-sm font-medium rounded-xl gap-2',
  lg: 'h-12 px-6 text-base font-medium rounded-xl gap-2.5',
};

export const buttonStyles = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}) =>
  cn(
    'inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className
  );

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', fullWidth = false, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={buttonStyles({ variant, size, fullWidth, className })}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
