import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, Progress, StatusBadge, Empty } from '@/components/ui';
import { DOC_STATUS, PROJECT_STATUS } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/lib/format';
import type { DocumentRow, Phase } from '@/lib/types';

export default async function PortalProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireClient();

  const { data: project } = await supabase
    .from('projects')
    .select('id, name, description, status, start_date, due_date, pm:profiles!pm_id(full_name, email)')
    .eq('id', id)
    .maybeSingle();
  if (!project) notFound();

  const [phasesRes, progRes, updatesRes, docsRes] = await Promise.all([
    supabase.from('phases').select('*').eq('project_id', id).order('position'),
    supabase.rpc('projects_progress', { p_project: id }),
    supabase.from('project_updates').select('id, content, created_at, author:profiles!author_id(full_name)').eq('project_id', id).order('created_at', { ascending: false }).limit(20),
    supabase.from('documents').select('*').eq('project_id', id).order('updated_at', { ascending: false }),
  ]);
  const phases = (phasesRes.data ?? []) as Phase[];
  const docs = (docsRes.data ?? []) as DocumentRow[];
  const progress = (progRes.data?.[0] as { progress: number } | undefined)?.progress ?? 0;
  const pm = project.pm as unknown as { full_name: string | null; email: string } | null;
  const currentIdx = phases.findIndex((p) => p.status === 'en_curso');

  return (
    <>
      <Link href="/portal" className="eyebrow hover:text-white">← Mis proyectos</Link>
      <div className="mt-4">
        <PageHeader
          title={project.name}
          description={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <StatusBadge list={PROJECT_STATUS} value={project.status} />
              <span>{formatDate(project.start_date)} → {formatDate(project.due_date)}</span>
              {pm && <span>Tu contacto: {pm.full_name ?? pm.email}</span>}
            </span>
          }
        />
      </div>

      <Card className="mb-8 p-6">
        <p className="eyebrow">Avance del proyecto</p>
        <div className="mt-3"><Progress value={progress} /></div>
        {currentIdx >= 0 && <p className="mt-3 text-sm text-white/60">Etapa actual: <span className="text-white">{phases[currentIdx].name}</span></p>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="p-6">
            <SectionTitle>Etapas</SectionTitle>
            {phases.length === 0 ? (
              <Empty>Estamos definiendo las etapas del proyecto.</Empty>
            ) : (
              <ol className="relative space-y-5 border-l border-line pl-6">
                {phases.map((ph) => (
                  <li key={ph.id} className="relative">
                    <span
                      className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 ${
                        ph.status === 'completada' ? 'border-lime bg-lime' : ph.status === 'en_curso' ? 'border-lime bg-ink' : 'border-line bg-ink'
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={`text-sm font-medium ${ph.status === 'pendiente' ? 'text-white/50' : ''}`}>{ph.name}</p>
                      <span className="text-xs text-white/40">
                        {ph.status === 'completada' ? 'Completada' : ph.status === 'en_curso' ? 'En curso' : `Meta ${formatDate(ph.due_date)}`}
                      </span>
                    </div>
                    {ph.description && <p className="mt-1 text-xs text-white/50">{ph.description}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card className="p-6">
            <SectionTitle>Documentos</SectionTitle>
            {docs.length === 0 ? (
              <Empty>Aquí aparecerán los entregables cuando estén listos para ti.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {docs.map((d) => (
                  <li key={d.id}>
                    <Link href={`/portal/documentos/${d.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-lime">
                      <div className="min-w-0">
                        <p className="truncate text-sm">{d.title}</p>
                        <p className="text-xs text-white/40">v{d.current_version} · {formatDateTime(d.updated_at)}</p>
                      </div>
                      <StatusBadge list={DOC_STATUS} value={d.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="h-fit p-6 lg:col-span-2">
          <SectionTitle>Novedades</SectionTitle>
          {(updatesRes.data ?? []).length === 0 ? (
            <Empty>Sin novedades por ahora.</Empty>
          ) : (
            <ul className="space-y-4">
              {(updatesRes.data ?? []).map((u) => (
                <li key={u.id} className="border-l-2 border-line pl-4">
                  <p className="text-xs text-white/40">
                    {(u.author as unknown as { full_name: string | null } | null)?.full_name ?? 'Paralelo'} · {formatDateTime(u.created_at)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-white/80">{u.content}</p>
                </li>
              ))}
            </ul>
          )}
          {project.description && (
            <div className="mt-6 border-t border-line pt-5">
              <p className="eyebrow mb-2">Alcance</p>
              <p className="whitespace-pre-wrap text-sm text-white/60">{project.description}</p>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
