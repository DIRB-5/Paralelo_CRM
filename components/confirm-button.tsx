'use client';

import { useFormStatus } from 'react-dom';

export function ConfirmButton({ children, message }: { children: React.ReactNode; message: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}
      className="btn-danger"
    >
      {pending ? 'Eliminando…' : children}
    </button>
  );
}
