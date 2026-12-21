import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-6 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold">No encontrado</h1>
      <p className="mt-3 text-sm text-white/60">No existe o no tienes acceso a este recurso.</p>
      <Link href="/" className="btn-ghost mt-6">Volver al inicio</Link>
    </div>
  );
}
