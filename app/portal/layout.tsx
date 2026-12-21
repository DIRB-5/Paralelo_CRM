import Link from 'next/link';
import { requireClient } from '@/lib/auth';
import { Logo } from '@/components/logo';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireClient();
  const { data: client } = profile.client_id
    ? await supabase.from('clients').select('name').eq('id', profile.client_id).maybeSingle()
    : { data: null };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-ink-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/portal" className="flex items-center gap-4">
            <Logo suffix="Portal" />
            {client?.name && <span className="hidden border-l border-line pl-4 text-sm text-white/60 sm:inline">{client.name}</span>}
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-white/60 sm:inline">{profile.full_name ?? profile.email}</span>
            <form action="/auth/signout" method="post">
              <button className="text-xs text-white/50 hover:text-white">Salir</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </div>
  );
}
