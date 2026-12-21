import Link from 'next/link';
import { requireInternal, isSales } from '@/lib/auth';
import { PageHeader, Progress, StatusBadge, Empty } from '@/components/ui';
import { PROJECT_STATUS } from '@/lib/constants';
import { formatDate, isOverdue } from '@/lib/format';
import type { Project } from '@/lib/types';

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado } = await searchParams;
  const { supabase, profile } = await requireInternal();

  let query = supabase
    .from('projects')
    .select('*, client:clients(id, name), pm:profiles!pm_id(id, full_name, email)')
    .order('created_at', { ascending: false });
  if (estado) query = query.eq('status', estado);
  else query = query.neq('status', 'completado');

  const [{ data }, { data: prog }] = await Promise.all([query, supabase.rpc('projects_progress')]);
  const projects = (data ?? []) as Project[];
  const progress = new Map<string, number>((prog ?? []).map((r: { project_id: string; progress: number }) => [r.project_id, r.progress]));

  const filters = [{ value: '', label: 'Activos' }, ...PROJECT_STATUS];

  return (
    <>
      <PageHeader
        eyebrow="Proyectos"
        title="Control de proyectos"
        actions={isSales(profile.role) ? <Link href="/proyectos/nuevo" className="btn-primary">Nuevo proyecto</Link> : undefined}
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/proyectos?estado=${f.value}` : '/proyectos'}
            className={`rounded-full border px-3 py-1 text-xs ${(estado ?? '') === f.value ? 'border-lime/50 bg-lime/10 text-lime' : 'border-line text-white/60 hover:text-white'}`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {projects.length === 0 ? (
        <Empty>No hay proyectos en esta vista.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/proyectos/${p.id}`} className="card block p-5 transition hover:border-white/20">
              <div className="flex items-start justify-between gap-3">
                <p className="eyebrow truncate">{p.client?.name}</p>
                <StatusBadge list={PROJECT_STATUS} value={p.status} />
              </div>
              <h3 className="mt-3 text-base font-semibold">{p.name}</h3>
              <div className="mt-4"><Progress value={progress.get(p.id) ?? 0} /></div>
              <div className="mt-4 flex items-center justify-between text-xs text-white/50">
                <span>PM: {p.pm?.full_name ?? '—'}</span>
                <span className={isOverdue(p.due_date) && p.status !== 'completado' ? 'text-red-300' : ''}>Entrega {formatDate(p.due_date)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
