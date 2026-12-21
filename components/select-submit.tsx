'use client';

import { useFormStatus } from 'react-dom';

/** Select que envía su <form> al cambiar. Úsalo dentro de un form con server action. */
export function SelectSubmit({
  name, defaultValue, options, className = '', disabled,
}: {
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <select
      name={name}
      defaultValue={defaultValue}
      disabled={disabled || pending}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={`rounded-md border border-line bg-ink px-2 py-1 text-xs text-white/80 focus:border-lime/60 focus:outline-none disabled:opacity-50 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
