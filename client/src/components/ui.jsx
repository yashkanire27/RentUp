import React from 'react';
import { AlertCircle, CheckCircle2, Info, PackageOpen, TriangleAlert } from 'lucide-react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  ...props
}) {
  const variants = {
    primary: 'bg-brand text-white hover:bg-brand-hover shadow-sm',
    secondary: 'bg-brand-soft text-brand hover:bg-[#d8ebe6]',
    outline: 'border border-line-strong bg-surface text-ink hover:bg-canvas',
    accent: 'bg-accent text-white hover:bg-accent-hover shadow-sm',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'text-ink-muted hover:bg-stone-100 hover:text-ink',
  };
  const sizes = {
    sm: 'h-9 px-3.5 text-sm rounded-lg gap-1.5',
    md: 'h-11 px-5 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-base rounded-xl gap-2',
  };
  return (
    <button
      className={`inline-flex items-center justify-center font-medium transition disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({ label, error, helperText, className = '', ...props }) {
  return (
    <div className="w-full space-y-1.5">
      {label ? <label className="block text-sm font-medium text-ink">{label}</label> : null}
      <input
        className={`h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${
          error ? 'border-red-400' : 'border-line-strong'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-red-600">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}

export function Select({ label, options = [], placeholder, className = '', ...props }) {
  return (
    <div className="w-full space-y-1.5">
      {label ? <label className="block text-sm font-medium text-ink">{label}</label> : null}
      <select
        className={`h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${className}`}
        {...props}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface shadow-card ${className}`}>
      {children}
    </div>
  );
}

export function Badge({ children, variant = 'neutral', className = '' }) {
  const variants = {
    neutral: 'bg-stone-100 text-ink-muted border-stone-200',
    brand: 'bg-brand-soft text-brand border-brand-border',
    accent: 'bg-accent-soft text-accent border-accent-border',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Alert({ variant = 'info', title, children, className = '' }) {
  const styles = {
    info: { cls: 'bg-sky-50 border-sky-200 text-sky-900', Icon: Info },
    success: { cls: 'bg-emerald-50 border-emerald-200 text-emerald-900', Icon: CheckCircle2 },
    warning: { cls: 'bg-amber-50 border-amber-200 text-amber-900', Icon: TriangleAlert },
    danger: { cls: 'bg-red-50 border-red-200 text-red-900', Icon: AlertCircle },
  }[variant];
  const Icon = styles.Icon;
  return (
    <div className={`flex gap-3 rounded-2xl border p-4 text-sm ${styles.cls} ${className}`}>
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="opacity-90">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <PackageOpen className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Loader({ text = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-ink-muted gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      <span>{text}</span>
    </div>
  );
}
