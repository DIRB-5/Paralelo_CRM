import Link from 'next/link';
import { requireClient } from '@/lib/auth';
import { PageHeader, Progress, StatusBadge, Empty, Card, SectionTitle } from '@/components/ui';
import { PROJECT_STATUS } from '@/lib/constants';
import { formatDate } from '@/lib/format';

export default async function PortalHome() {
  const { supabase, profile } = await requireClient();

  if (!profile.client_id) {
    return (
      <Empty>
        Tu cuenta aún no está vinculada a una empresa. Escríbenos y la activamos en minutos.
      </Empty>
    );
  }

  const [projectsRes, progRes, pendingRes] = await Promise.all([
    supabase.from('projects').select('id, name, status, due_date, pm:profiles!pm_id(full_name)').order('created_at', { ascending: false }),
    supabase.rpc('projects_progress'),
    supabase.from('documents').select('id, title, project_id, current_version, updated_at, project:projects(name)').eq('status', 'en_revision').order('updated_at', { ascending: false }),
  ]);
  const projects = projectsRes.data ?? [];
  const progress = new Map<string, number>((progRes.data ?? []).map((r: { project_id: string; progress: number }) => [r.project_id, r.progress]));
  const pending = pendingRes.data ?? [];
  const firstName = (profile.full_name ?? '').split(' ')[0];

  return (
    <>
      <PageHeader eyebrow="Portal de clientes" title={firstName ? `Hola, ${firstName}` : 'Tus proyectos'} description="Aquí ves el avance de tus proyectos con Paralelo y revisas los entregables." />

      {pending.length > 0 && (
        <Card className="mb-8 border-amber-400/30 p-6">
          <SectionTitle>Esperando tu revisión ({pending.length})</SectionTitle>
          <ul className="divide-y divide-line">
            {pending.map((d) => (
              <li key={d.id}>
                <Link href={`/portal/documentos/${d.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-lime">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{d.title} <span className="font-mono text-xs text-white/40">v{d.current_version}</span></p>
                    <p className="text-xs text-white/50">{(d.project as unknown as { name: string } | null)?.name}</p>
                  </div>
                  <span className="btn-primary px-3 py-1.5 text-xs">Revisar</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {projects.length === 0 ? (
        <Empty>Todavía no hay proyectos activos.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} href={`/portal/proyectos/${p.id}`} className="card block p-6 transition hover:border-white/20">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold">{p.name}</h3>
                <StatusBadge list={PROJECT_STATUS} value={p.status} />
              </div>
              <div className="mt-5"><Progress value={progress.get(p.id) ?? 0} /></div>
              <div className="mt-4 flex justify-between text-xs text-white/50">
                <span>Tu contacto: {(p.pm as unknown as { full_name: string | null } | null)?.full_name ?? 'Paralelo'}</span>
                <span>Entrega {formatDate(p.due_date)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
