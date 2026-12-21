'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-24 text-center">
      <p className="eyebrow">Error</p>
      <h1 className="mt-3 font-display text-2xl font-bold">Algo salió mal</h1>
      <p className="mt-3 text-sm text-white/60">{error.message || 'No pudimos completar la acción.'}</p>
      <button onClick={reset} className="btn-ghost mt-6">Intentar de nuevo</button>
    </div>
  );
}
