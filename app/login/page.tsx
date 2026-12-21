import { Suspense } from 'react';
import { Logo } from '@/components/logo';
import { LoginForm } from './login-form';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Logo suffix="Hub" />
        <h1 className="mt-10 font-display text-2xl font-bold">Inicia sesión</h1>
        <p className="mt-2 text-sm text-white/50">Equipo Paralelo y clientes.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
