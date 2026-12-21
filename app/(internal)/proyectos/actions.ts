'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireInternal } from '@/lib/auth';
import { num, str } from '@/lib/format';
import { DEFAULT_PHASES } from '@/lib/constants';

const path = (id: string) => `/proyectos/${id}`;
const bool = (form: FormData, key: string) => form.get(key) === 'on' || form.get(key) === 'true';

// ---------- Proyectos ----------
export async function createProject(form: FormData) {
  const { supabase, profile } = await requireInternal(['admin', 'pm']);
  const name = str(form, 'name');
  const clientId = str(form, 'client_id');
  if (!name || !clientId) throw new Error('Nombre y cliente son obligatorios');

  // Un PM solo puede crear proyectos a su cargo
  const pmId = profile.role === 'admin' ? str(form, 'pm_id') ?? profile.id : profile.id;

  const { data, error } = await supabase
    .from('projects')
    .insert({
      name,
      client_id: clientId,
      description: str(form, 'description'),
      pm_id: pmId,
      start_date: str(form, 'start_date'),
      due_date: str(form, 'due_date'),
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  const budget = num(form, 'budget');
  if (budget != null) await supabase.from('project_financials').insert({ project_id: data.id, budget });

  if (bool(form, 'default_phases')) {
    await supabase.from('phases').insert(DEFAULT_PHASES.map((n, i) => ({ project_id: data.id, name: n, position: i })));
  }

  revalidatePath('/proyectos');
  redirect(path(data.id));
}

export async function updateProject(id: string, form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const patch: Record<string, unknown> = {};
  for (const k of ['name', 'description', 'start_date', 'due_date', 'status', 'pm_id']) {
    if (form.has(k)) patch[k] = str(form, k);
  }
  if (patch.name === null) delete patch.name;
  if (patch.status === null) delete patch.status;
  const { error } = await supabase.from('projects').update(patch).eq('id', id);
  if (error) throw new Error(error.message);

  if (form.has('budget')) {
    await supabase.from('project_financials').upsert({ project_id: id, budget: num(form, 'budget') });
  }
  revalidatePath(path(id));
  revalidatePath('/proyectos');
}

export async function deleteProject(id: string) {
  const { supabase } = await requireInternal(['admin']);
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/proyectos');
  redirect('/proyectos');
}

// ---------- Fases ----------
export async function addPhase(projectId: string, form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const name = str(form, 'name');
  if (!name) return;
  const { count } = await supabase.from('phases').select('id', { count: 'exact', head: true }).eq('project_id', projectId);
  const { error } = await supabase.from('phases').insert({
    project_id: projectId,
    name,
    due_date: str(form, 'due_date'),
    position: count ?? 0,
    client_visible: !bool(form, 'internal_only'),
  });
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
}

export async function updatePhase(projectId: string, phaseId: string, form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const patch: Record<string, unknown> = {};
  if (form.has('status')) patch.status = str(form, 'status');
  if (form.has('client_visible')) patch.client_visible = form.get('client_visible') === 'true';
  if (form.has('due_date')) patch.due_date = str(form, 'due_date');
  const { error } = await supabase.from('phases').update(patch).eq('id', phaseId);
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
}

export async function deletePhase(projectId: string, phaseId: string) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  await supabase.from('phases').delete().eq('id', phaseId);
  revalidatePath(path(projectId));
}

// ---------- Tareas ----------
export async function addTask(projectId: string, form: FormData) {
  const { supabase } = await requireInternal();
  const title = str(form, 'title');
  if (!title) return;
  const { error } = await supabase.from('tasks').insert({
    project_id: projectId,
    title,
    phase_id: str(form, 'phase_id'),
    assignee_id: str(form, 'assignee_id'),
    due_date: str(form, 'due_date'),
    priority: str(form, 'priority') ?? 'media',
  });
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
}

export async function updateTask(projectId: string, taskId: string, form: FormData) {
  const { supabase } = await requireInternal();
  const patch: Record<string, unknown> = {};
  for (const k of ['status', 'assignee_id', 'priority', 'due_date', 'phase_id']) {
    if (form.has(k)) patch[k] = str(form, k);
  }
  const { error } = await supabase.from('tasks').update(patch).eq('id', taskId);
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
  revalidatePath('/dashboard');
}

export async function deleteTask(projectId: string, taskId: string) {
  const { supabase } = await requireInternal();
  await supabase.from('tasks').delete().eq('id', taskId);
  revalidatePath(path(projectId));
}

// ---------- Actualizaciones ----------
export async function postUpdate(projectId: string, form: FormData) {
  const { supabase, profile } = await requireInternal();
  const content = str(form, 'content');
  if (!content) return;
  const { error } = await supabase.from('project_updates').insert({
    project_id: projectId,
    author_id: profile.id,
    content,
    client_visible: bool(form, 'client_visible'),
  });
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
}

export async function deleteUpdate(projectId: string, updateId: string) {
  const { supabase } = await requireInternal();
  await supabase.from('project_updates').delete().eq('id', updateId);
  revalidatePath(path(projectId));
}

// ---------- Equipo ----------
export async function addMember(projectId: string, form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const userId = str(form, 'user_id');
  if (!userId) return;
  const { error } = await supabase.from('project_members').insert({ project_id: projectId, user_id: userId });
  if (error && !error.message.includes('duplicate')) throw new Error(error.message);
  revalidatePath(path(projectId));
}

export async function removeMember(projectId: string, userId: string) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  await supabase.from('project_members').delete().eq('project_id', projectId).eq('user_id', userId);
  revalidatePath(path(projectId));
}

// ---------- Documentos ----------
export async function createDocument(input: {
  projectId: string; title: string; description?: string | null; phaseId?: string | null; clientVisible: boolean;
}) {
  const { supabase, profile } = await requireInternal();
  if (!input.title.trim()) throw new Error('El documento necesita un título');
  const { data, error } = await supabase
    .from('documents')
    .insert({
      project_id: input.projectId,
      title: input.title.trim(),
      description: input.description || null,
      phase_id: input.phaseId || null,
      client_visible: input.clientVisible,
      created_by: profile.id,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id as string };
}

/** Registra un archivo ya subido a Storage como nueva versión del documento. */
export async function registerVersion(input: {
  documentId: string; storagePath: string; fileName: string; fileSize: number; mimeType: string; notes?: string | null;
}) {
  const { supabase, profile } = await requireInternal();
  const { data: doc, error } = await supabase
    .from('documents')
    .select('id, project_id, current_version')
    .eq('id', input.documentId)
    .single();
  if (error || !doc) throw new Error('Documento no encontrado');

  const version = (doc.current_version ?? 0) + 1;
  const { error: vErr } = await supabase.from('document_versions').insert({
    document_id: doc.id,
    version,
    storage_path: input.storagePath,
    file_name: input.fileName,
    file_size: input.fileSize,
    mime_type: input.mimeType || null,
    notes: input.notes || null,
    uploaded_by: profile.id,
  });
  if (vErr) throw new Error(vErr.message);
  await supabase.from('documents').update({ current_version: version }).eq('id', doc.id);

  revalidatePath(path(doc.project_id));
  revalidatePath(`${path(doc.project_id)}/documentos/${doc.id}`);
  return { version };
}

export async function sendToReview(projectId: string, documentId: string) {
  const { supabase, profile } = await requireInternal();
  const { data: doc } = await supabase.from('documents').select('title, current_version').eq('id', documentId).single();
  if (!doc || doc.current_version < 1) throw new Error('Sube al menos una versión antes de enviarla a revisión');
  const { error } = await supabase
    .from('documents')
    .update({ status: 'en_revision', client_visible: true })
    .eq('id', documentId);
  if (error) throw new Error(error.message);
  await supabase.from('project_updates').insert({
    project_id: projectId,
    author_id: profile.id,
    content: `Nuevo entregable para tu revisión: «${doc.title}» (v${doc.current_version}).`,
    client_visible: true,
  });
  revalidatePath(path(projectId));
  revalidatePath(`${path(projectId)}/documentos/${documentId}`);
}

export async function updateDocument(projectId: string, documentId: string, form: FormData) {
  const { supabase } = await requireInternal();
  const patch: Record<string, unknown> = {};
  if (form.has('client_visible')) patch.client_visible = form.get('client_visible') === 'true';
  if (form.has('status')) patch.status = str(form, 'status');
  if (form.has('title') && str(form, 'title')) patch.title = str(form, 'title');
  if (form.has('description')) patch.description = str(form, 'description');
  if (form.has('phase_id')) patch.phase_id = str(form, 'phase_id');
  const { error } = await supabase.from('documents').update(patch).eq('id', documentId);
  if (error) throw new Error(error.message);
  revalidatePath(path(projectId));
  revalidatePath(`${path(projectId)}/documentos/${documentId}`);
}

export async function deleteDocument(projectId: string, documentId: string) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const { data: versions } = await supabase.from('document_versions').select('storage_path').eq('document_id', documentId);
  const { error } = await supabase.from('documents').delete().eq('id', documentId);
  if (error) throw new Error(error.message);
  if (versions?.length) await supabase.storage.from('documents').remove(versions.map((v) => v.storage_path));
  revalidatePath(path(projectId));
  redirect(`${path(projectId)}?tab=documentos`);
}
