'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const ERRORS: Record<string, string> = {
  enlace: 'El enlace expiró o ya se usó. Pide uno nuevo.',
  inactivo: 'Tu cuenta está desactivada. Contacta a Paralelo.',
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(
    params.get('error') ? { type: 'error', text: ERRORS[params.get('error')!] ?? 'No se pudo iniciar sesión.' } : null,
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage({ type: 'error', text: 'Correo o contraseña incorrectos.' });
      setBusy(false);
      return;
    }
    const next = params.get('next');
    router.replace(next && next.startsWith('/') ? next : '/');
    router.refresh();
  }

  async function onReset() {
    if (!email) {
      setMessage({ type: 'error', text: 'Escribe tu correo para enviarte el enlace.' });
      return;
    }
    setBusy(true);
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(email);
    setBusy(false);
    setMessage({ type: 'ok', text: 'Si el correo existe, te enviamos un enlace para crear una nueva contraseña.' });
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4">
      {message && (
        <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === 'error' ? 'border-red-500/40 bg-red-500/10 text-red-200' : 'border-lime/40 bg-lime/10 text-lime'}`}>
          {message.text}
        </p>
      )}
      <label className="block">
        <span className="label">Correo</span>
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
      </label>
      <label className="block">
        <span className="label">Contraseña</span>
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
      </label>
      <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Entrando…' : 'Entrar'}</button>
      <button type="button" onClick={onReset} disabled={busy} className="w-full text-center text-xs text-white/50 hover:text-white">
        ¿Olvidaste tu contraseña?
      </button>
    </form>
  );
}
