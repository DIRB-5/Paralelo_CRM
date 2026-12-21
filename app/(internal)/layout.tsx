import { requireInternal } from '@/lib/auth';
import { NavLink } from '@/components/nav-link';
import { Logo } from '@/components/logo';
import { optionOf, ROLES } from '@/lib/constants';

export default async function InternalLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireInternal();
  const sales = profile.role === 'admin' || profile.role === 'pm';

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex shrink-0 flex-col border-b border-line bg-ink-2 md:sticky md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r">
        <div className="px-5 py-5">
          <Logo suffix="Hub" />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible">
          <NavLink href="/dashboard">Inicio</NavLink>
          {sales && <NavLink href="/crm">CRM</NavLink>}
          <NavLink href="/clientes">Clientes</NavLink>
          <NavLink href="/proyectos">Proyectos</NavLink>
          {profile.role === 'admin' && <NavLink href="/equipo">Equipo y accesos</NavLink>}
        </nav>
        <div className="hidden border-t border-line px-5 py-4 md:block">
          <p className="truncate text-sm">{profile.full_name ?? profile.email}</p>
          <p className="eyebrow mt-1">{optionOf(ROLES, profile.role).label}</p>
          <form action="/auth/signout" method="post" className="mt-3">
            <button className="text-xs text-white/50 hover:text-white">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
