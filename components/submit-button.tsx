'use client';

import { useFormStatus } from 'react-dom';

export function SubmitButton({
  children, variant = 'primary', className = '', name, value, pendingText,
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'ghost' | 'danger';
  className?: string;
  name?: string;
  value?: string;
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  const cls = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : 'btn-ghost';
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={`${cls} ${className}`}>
      {pending ? pendingText ?? 'Guardando…' : children}
    </button>
  );
}
