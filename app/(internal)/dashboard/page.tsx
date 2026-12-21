import Link from 'next/link';
import { requireInternal, isSales } from '@/lib/auth';
import { PageHeader, Stat, Card, SectionTitle, Progress, StatusBadge, Empty, Badge } from '@/components/ui';
import { DOC_STATUS, PROJECT_STATUS, TASK_PRIORITY } from '@/lib/constants';
import { formatDate, formatDateTime, formatMXN, isOverdue } from '@/lib/format';

export default async function DashboardPage() {
  const { supabase, profile } = await requireInternal();
  const sales = isSales(profile.role);

  const [projectsRes, progressRes, tasksRes, docsRes, reviewsRes, leadsRes] = await Promise.all([
    supabase.from('projects').select('id, name, status, due_date, client:clients(name)').neq('status', 'completado').order('due_date', { ascending: true, nullsFirst: false }),
    supabase.rpc('projects_progress'),
    supabase.from('tasks').select('id, title, due_date, priority, status, project_id, project:projects(name)').eq('assignee_id', profile.id).neq('status', 'hecho').order('due_date', { ascending: true, nullsFirst: false }).limit(8),
    supabase.from('documents').select('id, title, status, project_id, project:projects(name)').in('status', ['en_revision', 'cambios_solicitados']).order('updated_at', { ascending: false }),
    supabase.from('document_reviews').select('id, decision, comment, created_at, document:documents(id, title, project_id), reviewer:profiles!reviewer_id(full_name, email)').order('created_at', { ascending: false }).limit(6),
    sales ? supabase.from('leads').select('id, stage, estimated_value').not('stage', 'in', '(ganado,perdido)') : Promise.resolve({ data: [] as { estimated_value: number | null }[] }),
  ]);

  const progress = new Map<string, number>((progressRes.data ?? []).map((r: { project_id: string; progress: number }) => [r.project_id, r.progress]));
  const projects = projectsRes.data ?? [];
  const docs = docsRes.data ?? [];
  const pendingReview = docs.filter((d) => d.status === 'en_revision').length;
  const changes = docs.filter((d) => d.status === 'cambios_solicitados');
  const leads = leadsRes.data ?? [];
  const pipeline = leads.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);

  return (
    <>
      <PageHeader eyebrow="Inicio" title={`Hola, ${(profile.full_name ?? '').split(' ')[0] || 'equipo'}`} description="Lo que necesita atención hoy." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Proyectos activos" value={projects.length} />
        <Stat label="Esperando al cliente" value={pendingReview} hint="Documentos en revisión" />
        <Stat label="Cambios solicitados" value={changes.length} hint="Requieren nueva versión" />
        {sales ? (
          <Stat label="Pipeline abierto" value={formatMXN(pipeline)} hint={`${leads.length} oportunidades`} />
        ) : (
          <Stat label="Mis tareas abiertas" value={tasksRes.data?.length ?? 0} />
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <SectionTitle aside={<Link href="/proyectos" className="link text-xs">Ver todos</Link>}>Proyectos en marcha</SectionTitle>
          {projects.length === 0 ? (
            <Empty>No hay proyectos activos.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {projects.slice(0, 8).map((p) => (
                <li key={p.id} className="py-3">
                  <Link href={`/proyectos/${p.id}`} className="block">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-white/50">
                          {(p.client as unknown as { name: string } | null)?.name} · Entrega {formatDate(p.due_date)}
                        </p>
                      </div>
                      <StatusBadge list={PROJECT_STATUS} value={p.status} />
                    </div>
                    <div className="mt-2"><Progress value={progress.get(p.id) ?? 0} size="sm" /></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <SectionTitle>Mis tareas</SectionTitle>
            {(tasksRes.data ?? []).length === 0 ? (
              <Empty>Sin tareas pendientes.</Empty>
            ) : (
              <ul className="space-y-3">
                {(tasksRes.data ?? []).map((t) => (
                  <li key={t.id}>
                    <Link href={`/proyectos/${t.project_id}?tab=tareas`} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm">{t.title}</p>
                        <p className={`text-xs ${isOverdue(t.due_date) ? 'text-red-300' : 'text-white/50'}`}>
                          {(t.project as unknown as { name: string } | null)?.name} · {formatDate(t.due_date)}
                        </p>
                      </div>
                      <StatusBadge list={TASK_PRIORITY} value={t.priority} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <SectionTitle>Actividad de clientes</SectionTitle>
            {(reviewsRes.data ?? []).length === 0 ? (
              <Empty>Aún no hay revisiones.</Empty>
            ) : (
              <ul className="space-y-3">
                {(reviewsRes.data ?? []).map((r) => {
                  const doc = r.document as unknown as { id: string; title: string; project_id: string } | null;
                  const reviewer = r.reviewer as unknown as { full_name: string | null; email: string } | null;
                  return (
                    <li key={r.id} className="text-sm">
                      <div className="flex items-center gap-2">
                        <Badge tone={r.decision === 'aprobado' ? 'lime' : 'red'}>{r.decision === 'aprobado' ? 'Aprobó' : 'Pidió cambios'}</Badge>
                        <span className="text-xs text-white/40">{formatDateTime(r.created_at)}</span>
                      </div>
                      {doc && (
                        <Link href={`/proyectos/${doc.project_id}/documentos/${doc.id}`} className="mt-1 block truncate hover:text-lime">
                          {doc.title}
                        </Link>
                      )}
                      <p className="text-xs text-white/50">{reviewer?.full_name ?? reviewer?.email}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {changes.length > 0 && (
            <Card className="p-6">
              <SectionTitle>Cambios por atender</SectionTitle>
              <ul className="space-y-2">
                {changes.map((d) => (
                  <li key={d.id}>
                    <Link href={`/proyectos/${d.project_id}/documentos/${d.id}`} className="flex items-center justify-between gap-3 text-sm hover:text-lime">
                      <span className="truncate">{d.title}</span>
                      <StatusBadge list={DOC_STATUS} value={d.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
