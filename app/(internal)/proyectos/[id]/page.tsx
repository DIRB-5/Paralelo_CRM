import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireInternal, canManage } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, Progress, StatusBadge, Empty, Badge, Field } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { ConfirmButton } from '@/components/confirm-button';
import { SelectSubmit } from '@/components/select-submit';
import { DocumentUploader } from '@/components/document-uploader';
import { DOC_STATUS, PHASE_STATUS, PROJECT_STATUS, TASK_PRIORITY, TASK_STATUS, optionOf, ROLES } from '@/lib/constants';
import { formatDate, formatDateTime, formatMXN, isOverdue } from '@/lib/format';
import type { DocumentRow, Phase, Project, Task } from '@/lib/types';
import {
  addMember, addPhase, addTask, deletePhase, deleteProject, deleteTask, deleteUpdate,
  postUpdate, removeMember, updatePhase, updateProject, updateTask,
} from '../actions';

const TABS = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'tareas', label: 'Tareas' },
  { key: 'documentos', label: 'Documentos' },
  { key: 'equipo', label: 'Equipo y ajustes' },
] as const;

type Person = { id: string; full_name: string | null; email: string; role: string };

export default async function ProjectPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam! : 'resumen';
  const { supabase, profile } = await requireInternal();

  const { data: projectData } = await supabase
    .from('projects')
    .select('*, client:clients(id, name), pm:profiles!pm_id(id, full_name, email)')
    .eq('id', id)
    .maybeSingle();
  const project = projectData as Project | null;
  if (!project) notFound();

  const [phasesRes, progRes, finRes, updatesRes, tasksRes, docsRes, membersRes, peopleRes] = await Promise.all([
    supabase.from('phases').select('*').eq('project_id', id).order('position'),
    supabase.rpc('projects_progress', { p_project: id }),
    supabase.from('project_financials').select('budget, currency').eq('project_id', id).maybeSingle(),
    supabase.from('project_updates').select('*, author:profiles!author_id(full_name)').eq('project_id', id).order('created_at', { ascending: false }).limit(30),
    supabase.from('tasks').select('*, assignee:profiles!assignee_id(full_name)').eq('project_id', id).order('created_at'),
    supabase.from('documents').select('*').eq('project_id', id).order('updated_at', { ascending: false }),
    supabase.from('project_members').select('user_id, member:profiles!user_id(id, full_name, email, role)').eq('project_id', id),
    supabase.from('profiles').select('id, full_name, email, role').in('role', ['admin', 'pm', 'collaborator']).eq('active', true),
  ]);

  const phases = (phasesRes.data ?? []) as Phase[];
  const tasks = (tasksRes.data ?? []) as Task[];
  const docs = (docsRes.data ?? []) as DocumentRow[];
  const members = (membersRes.data ?? []).map((m) => m.member as unknown as Person).filter(Boolean);
  const memberIds = members.map((m) => m.id);
  const people = (peopleRes.data ?? []) as Person[];
  const progress = (progRes.data?.[0] as { progress: number } | undefined)?.progress ?? 0;
  const manage = canManage(profile, project, memberIds);
  const showMoney = manage && finRes.data;

  // Asignables: PM + miembros
  const assignable = [
    ...(project.pm ? [{ id: project.pm.id, full_name: project.pm.full_name, email: project.pm.email, role: 'pm' }] : []),
    ...members.filter((m) => m.id !== project.pm_id),
  ];

  const tasksByPhase = (phaseId: string | null) => tasks.filter((t) => t.phase_id === phaseId);
  const phaseName = new Map(phases.map((p) => [p.id, p.name]));

  return (
    <>
      <PageHeader
        eyebrow={project.client?.name ?? 'Proyecto'}
        title={project.name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusBadge list={PROJECT_STATUS} value={project.status} />
            <span>PM: {project.pm?.full_name ?? '—'}</span>
            <span>{formatDate(project.start_date)} → <span className={isOverdue(project.due_date) && project.status !== 'completado' ? 'text-red-300' : ''}>{formatDate(project.due_date)}</span></span>
            {showMoney && <span className="font-mono">{formatMXN(finRes.data?.budget)}</span>}
          </span>
        }
        actions={
          manage ? (
            <form action={updateProject.bind(null, project.id)}>
              <SelectSubmit name="status" defaultValue={project.status} options={PROJECT_STATUS} className="py-2 text-sm" />
            </form>
          ) : undefined
        }
      />

      <Card className="mb-8 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">Avance general</p>
          <p className="text-xs text-white/40">
            {tasks.filter((t) => t.status === 'hecho').length}/{tasks.length} tareas · {phases.filter((p) => p.status === 'completada').length}/{phases.length} fases
          </p>
        </div>
        <div className="mt-3"><Progress value={progress} /></div>
      </Card>

      <nav className="mb-8 flex gap-6 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <Link key={t.key} href={`/proyectos/${id}?tab=${t.key}`} className={`tab ${tab === t.key ? 'tab-active' : ''}`}>
            {t.label}
            {t.key === 'documentos' && docs.length > 0 && <span className="ml-1.5 text-white/30">{docs.length}</span>}
          </Link>
        ))}
      </nav>

      {/* ------------------------------ RESUMEN ------------------------------ */}
      {tab === 'resumen' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="p-6 lg:col-span-3">
            <SectionTitle>Fases</SectionTitle>
            {phases.length === 0 && <Empty>Agrega las fases del proyecto. El cliente verá estas fases como su línea de tiempo.</Empty>}
            <ol className="space-y-3">
              {phases.map((ph, i) => {
                const pt = tasksByPhase(ph.id);
                const done = pt.filter((t) => t.status === 'hecho').length;
                return (
                  <li key={ph.id} className="rounded-lg border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-mono text-xs text-white/30">{String(i + 1).padStart(2, '0')}</span>
                        <p className="truncate text-sm font-medium">{ph.name}</p>
                        {!ph.client_visible && <Badge>Solo interno</Badge>}
                      </div>
                      {manage ? (
                        <form action={updatePhase.bind(null, id, ph.id)}>
                          <SelectSubmit name="status" defaultValue={ph.status} options={PHASE_STATUS} />
                        </form>
                      ) : (
                        <StatusBadge list={PHASE_STATUS} value={ph.status} />
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-8 text-xs text-white/50">
                      <span>{done}/{pt.length} tareas</span>
                      <span>Fecha meta {formatDate(ph.due_date)}</span>
                      {manage && (
                        <>
                          <form action={updatePhase.bind(null, id, ph.id)}>
                            <input type="hidden" name="client_visible" value={ph.client_visible ? 'false' : 'true'} />
                            <button className="hover:text-white">{ph.client_visible ? 'Ocultar al cliente' : 'Mostrar al cliente'}</button>
                          </form>
                          <form action={deletePhase.bind(null, id, ph.id)}>
                            <button className="hover:text-red-300">Eliminar</button>
                          </form>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {manage && (
              <form action={addPhase.bind(null, id)} className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-5">
                <Field label="Nueva fase" className="min-w-48 flex-1"><input name="name" required className="input" /></Field>
                <Field label="Fecha meta"><input name="due_date" type="date" className="input" /></Field>
                <label className="flex items-center gap-2 pb-2 text-xs text-white/60">
                  <input type="checkbox" name="internal_only" className="accent-lime" /> Solo interno
                </label>
                <SubmitButton variant="ghost">Agregar</SubmitButton>
              </form>
            )}
            {project.description && (
              <div className="mt-8 border-t border-line pt-5">
                <p className="eyebrow mb-2">Alcance</p>
                <p className="whitespace-pre-wrap text-sm text-white/70">{project.description}</p>
              </div>
            )}
          </Card>

          <Card className="p-6 lg:col-span-2">
            <SectionTitle>Bitácora</SectionTitle>
            <form action={postUpdate.bind(null, id)} className="space-y-3">
              <textarea name="content" rows={3} required placeholder="Avance, decisión o novedad del proyecto…" className="input" />
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-white/60">
                  <input type="checkbox" name="client_visible" defaultChecked className="accent-lime" /> Visible para el cliente
                </label>
                <SubmitButton variant="ghost">Publicar</SubmitButton>
              </div>
            </form>
            <ul className="mt-6 space-y-4">
              {(updatesRes.data ?? []).length === 0 && <Empty>Sin actualizaciones.</Empty>}
              {(updatesRes.data ?? []).map((u) => (
                <li key={u.id} className="border-l-2 border-line pl-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/40">
                    <span>{(u.author as { full_name: string | null } | null)?.full_name ?? 'Sistema'}</span>
                    <span>·</span>
                    <span>{formatDateTime(u.created_at)}</span>
                    {!u.client_visible && <Badge>Interno</Badge>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-white/80">{u.content}</p>
                  {(u.author_id === profile.id || manage) && (
                    <form action={deleteUpdate.bind(null, id, u.id)}>
                      <button className="mt-1 text-[11px] text-white/30 hover:text-red-300">Eliminar</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* ------------------------------ TAREAS ------------------------------ */}
      {tab === 'tareas' && (
        <div className="space-y-6">
          <Card className="p-5">
            <form action={addTask.bind(null, id)} className="grid gap-3 md:grid-cols-6">
              <Field label="Nueva tarea" className="md:col-span-2"><input name="title" required className="input" /></Field>
              <Field label="Fase">
                <select name="phase_id" className="input" defaultValue={phases.find((p) => p.status === 'en_curso')?.id ?? ''}>
                  <option value="">Sin fase</option>
                  {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Responsable">
                <select name="assignee_id" className="input" defaultValue={profile.id}>
                  <option value="">Sin asignar</option>
                  {assignable.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.email}</option>)}
                </select>
              </Field>
              <Field label="Fecha"><input name="due_date" type="date" className="input" /></Field>
              <Field label="Prioridad">
                <select name="priority" defaultValue="media" className="input">
                  {TASK_PRIORITY.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </Field>
              <div className="md:col-span-6"><SubmitButton variant="ghost">Agregar tarea</SubmitButton></div>
            </form>
          </Card>

          {[...phases.map((p) => ({ id: p.id as string | null, name: p.name })), { id: null, name: 'Sin fase' }].map((group) => {
            const items = tasksByPhase(group.id);
            if (group.id === null && items.length === 0) return null;
            return (
              <Card key={group.id ?? 'none'} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <h3 className="text-sm font-semibold">{group.name}</h3>
                  <span className="font-mono text-xs text-white/40">{items.filter((t) => t.status === 'hecho').length}/{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <p className="px-5 py-4 text-xs text-white/30">Sin tareas.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {items.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                        <form action={updateTask.bind(null, id, t.id)}>
                          <SelectSubmit name="status" defaultValue={t.status} options={TASK_STATUS} />
                        </form>
                        <span className={`min-w-0 flex-1 text-sm ${t.status === 'hecho' ? 'text-white/40 line-through' : ''}`}>{t.title}</span>
                        <StatusBadge list={TASK_PRIORITY} value={t.priority} />
                        <form action={updateTask.bind(null, id, t.id)}>
                          <SelectSubmit
                            name="assignee_id"
                            defaultValue={t.assignee_id ?? ''}
                            options={[{ value: '', label: 'Sin asignar' }, ...assignable.map((p) => ({ value: p.id, label: p.full_name ?? p.email }))]}
                          />
                        </form>
                        <span className={`w-24 text-right text-xs ${isOverdue(t.due_date) && t.status !== 'hecho' ? 'text-red-300' : 'text-white/50'}`}>{formatDate(t.due_date)}</span>
                        {manage && (
                          <form action={deleteTask.bind(null, id, t.id)}>
                            <button className="text-xs text-white/30 hover:text-red-300" aria-label="Eliminar tarea">✕</button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* ------------------------------ DOCUMENTOS ------------------------------ */}
      {tab === 'documentos' && (
        <div className="space-y-6">
          <details className="card p-5" open={docs.length === 0}>
            <summary className="cursor-pointer text-sm font-medium text-lime">+ Nuevo documento / entregable</summary>
            <div className="mt-5"><DocumentUploader projectId={id} phases={phases.map((p) => ({ id: p.id, name: p.name }))} /></div>
          </details>

          {docs.length === 0 ? (
            <Empty>Aún no hay documentos en este proyecto.</Empty>
          ) : (
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="border-b border-line text-left">
                  <tr className="eyebrow">
                    <th className="px-5 py-3 font-normal">Documento</th>
                    <th className="hidden px-5 py-3 font-normal md:table-cell">Fase</th>
                    <th className="px-5 py-3 font-normal">Versión</th>
                    <th className="px-5 py-3 font-normal">Estado</th>
                    <th className="hidden px-5 py-3 font-normal md:table-cell">Cliente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {docs.map((d) => (
                    <tr key={d.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <Link href={`/proyectos/${id}/documentos/${d.id}`} className="font-medium hover:text-lime">{d.title}</Link>
                        <p className="text-xs text-white/40">Actualizado {formatDateTime(d.updated_at)}</p>
                      </td>
                      <td className="hidden px-5 py-3 text-white/60 md:table-cell">{d.phase_id ? phaseName.get(d.phase_id) : '—'}</td>
                      <td className="px-5 py-3 font-mono">v{d.current_version}</td>
                      <td className="px-5 py-3"><StatusBadge list={DOC_STATUS} value={d.status} /></td>
                      <td className="hidden px-5 py-3 text-xs text-white/50 md:table-cell">
                        {!d.client_visible ? 'Oculto' : d.status === 'borrador' ? 'Aún no enviado' : 'Visible'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------ EQUIPO Y AJUSTES ------------------------------ */}
      {tab === 'equipo' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <SectionTitle>Equipo asignado</SectionTitle>
            <ul className="space-y-3">
              {project.pm && (
                <li className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm">{project.pm.full_name ?? project.pm.email}</p>
                    <p className="text-xs text-white/50">{project.pm.email}</p>
                  </div>
                  <Badge tone="blue">PM</Badge>
                </li>
              )}
              {members.filter((m) => m.id !== project.pm_id).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm">{m.full_name ?? m.email}</p>
                    <p className="text-xs text-white/50">{optionOf(ROLES, m.role).label}</p>
                  </div>
                  {manage && (
                    <form action={removeMember.bind(null, id, m.id)}>
                      <button className="text-xs text-white/40 hover:text-red-300">Quitar</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {manage && (
              <form action={addMember.bind(null, id)} className="mt-6 flex gap-3 border-t border-line pt-5">
                <select name="user_id" required className="input" defaultValue="">
                  <option value="" disabled>Agregar persona…</option>
                  {people.filter((p) => !memberIds.includes(p.id) && p.id !== project.pm_id).map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name ?? p.email} · {optionOf(ROLES, p.role).label}</option>
                  ))}
                </select>
                <SubmitButton variant="ghost">Agregar</SubmitButton>
              </form>
            )}
            <p className="mt-4 text-xs text-white/40">Los colaboradores solo ven los proyectos donde están asignados.</p>
          </Card>

          {manage && (
            <Card className="p-6">
              <SectionTitle>Datos del proyecto</SectionTitle>
              <form action={updateProject.bind(null, id)} className="grid gap-4 md:grid-cols-2">
                <Field label="Nombre" className="md:col-span-2"><input name="name" defaultValue={project.name} className="input" /></Field>
                <Field label="Inicio"><input name="start_date" type="date" defaultValue={project.start_date ?? ''} className="input" /></Field>
                <Field label="Entrega"><input name="due_date" type="date" defaultValue={project.due_date ?? ''} className="input" /></Field>
                {profile.role === 'admin' && (
                  <Field label="Project Manager">
                    <select name="pm_id" defaultValue={project.pm_id ?? ''} className="input">
                      {people.filter((p) => p.role !== 'collaborator').map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.email}</option>)}
                    </select>
                  </Field>
                )}
                <Field label="Presupuesto (MXN)"><input name="budget" defaultValue={finRes.data?.budget ?? ''} className="input" /></Field>
                <Field label="Alcance" className="md:col-span-2"><textarea name="description" rows={4} defaultValue={project.description ?? ''} className="input" /></Field>
                <div className="md:col-span-2"><SubmitButton>Guardar</SubmitButton></div>
              </form>
              {profile.role === 'admin' && (
                <form action={deleteProject.bind(null, id)} className="mt-8 border-t border-line pt-4">
                  <ConfirmButton message="¿Eliminar el proyecto con todas sus fases, tareas y documentos? No se puede deshacer.">Eliminar proyecto</ConfirmButton>
                </form>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
