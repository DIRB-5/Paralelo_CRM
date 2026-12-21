import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireInternal, isSales } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, StatusBadge, Empty, Badge, Field } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { ConfirmButton } from '@/components/confirm-button';
import { SelectSubmit } from '@/components/select-submit';
import { DocumentUploader } from '@/components/document-uploader';
import { DOC_STATUS } from '@/lib/constants';
import { formatBytes, formatDateTime } from '@/lib/format';
import type { DocumentReview, DocumentRow, DocumentVersion } from '@/lib/types';
import { deleteDocument, sendToReview, updateDocument } from '../../../actions';

export default async function InternalDocumentPage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const { supabase, profile } = await requireInternal();

  const [docRes, versionsRes, reviewsRes, projectRes, phasesRes] = await Promise.all([
    supabase.from('documents').select('*').eq('id', docId).eq('project_id', id).maybeSingle(),
    supabase.from('document_versions').select('*, uploader:profiles!uploaded_by(full_name)').eq('document_id', docId).order('version', { ascending: false }),
    supabase.from('document_reviews').select('*, reviewer:profiles!reviewer_id(full_name, email)').eq('document_id', docId).order('created_at', { ascending: false }),
    supabase.from('projects').select('name').eq('id', id).maybeSingle(),
    supabase.from('phases').select('id, name').eq('project_id', id).order('position'),
  ]);
  const doc = docRes.data as DocumentRow | null;
  if (!doc) notFound();
  const versions = (versionsRes.data ?? []) as DocumentVersion[];
  const reviews = (reviewsRes.data ?? []) as DocumentReview[];

  const signed = await Promise.all(
    versions.map((v) => supabase.storage.from('documents').createSignedUrl(v.storage_path, 60 * 60, { download: v.file_name })),
  );
  const urlFor = (i: number) => signed[i]?.data?.signedUrl ?? null;

  const canSend = doc.current_version > 0 && doc.status !== 'en_revision' && doc.status !== 'aprobado';
  const lastReview = reviews[0];

  return (
    <>
      <Link href={`/proyectos/${id}?tab=documentos`} className="eyebrow hover:text-white">← {projectRes.data?.name}</Link>
      <div className="mt-4">
        <PageHeader
          title={doc.title}
          description={
            <span className="flex flex-wrap items-center gap-3">
              <StatusBadge list={DOC_STATUS} value={doc.status} />
              <span className="font-mono">v{doc.current_version}</span>
              <span>{doc.client_visible ? (doc.status === 'borrador' ? 'El cliente lo verá al enviarlo a revisión' : 'Visible para el cliente') : 'Oculto para el cliente'}</span>
            </span>
          }
          actions={
            canSend ? (
              <form action={sendToReview.bind(null, id, doc.id)}>
                <SubmitButton pendingText="Enviando…">Enviar v{doc.current_version} a revisión del cliente</SubmitButton>
              </form>
            ) : undefined
          }
        />
      </div>

      {doc.status === 'cambios_solicitados' && lastReview?.comment && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/5 p-5">
          <p className="eyebrow text-red-300">Cambios solicitados por {lastReview.reviewer?.full_name ?? lastReview.reviewer?.email} · v{lastReview.version}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">{lastReview.comment}</p>
          <p className="mt-3 text-xs text-white/50">Sube una nueva versión y vuelve a enviarla a revisión.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="p-6">
            <SectionTitle>Versiones</SectionTitle>
            {versions.length === 0 ? (
              <Empty>Este documento aún no tiene archivo. Sube la primera versión.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {versions.map((v, i) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-lime">v{v.version}</span>
                        <span className="truncate">{v.file_name}</span>
                        {v.version === doc.current_version && <Badge tone="lime">Actual</Badge>}
                      </p>
                      <p className="text-xs text-white/40">
                        {v.uploader?.full_name} · {formatDateTime(v.created_at)} · {formatBytes(v.file_size)}
                      </p>
                      {v.notes && <p className="mt-1 text-xs text-white/60">{v.notes}</p>}
                    </div>
                    {urlFor(i) && <a href={urlFor(i)!} className="btn-ghost px-3 py-1.5 text-xs">Descargar</a>}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 border-t border-line pt-5">
              <p className="eyebrow mb-4">Subir nueva versión</p>
              <DocumentUploader projectId={id} documentId={doc.id} />
            </div>
          </Card>

          <Card className="p-6">
            <SectionTitle>Historial de revisiones</SectionTitle>
            {reviews.length === 0 ? (
              <Empty>El cliente aún no ha revisado este documento.</Empty>
            ) : (
              <ul className="space-y-4">
                {reviews.map((r) => (
                  <li key={r.id} className="border-l-2 border-line pl-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={r.decision === 'aprobado' ? 'lime' : 'red'}>{r.decision === 'aprobado' ? 'Aprobado' : 'Cambios solicitados'}</Badge>
                      <span className="font-mono text-xs text-white/50">v{r.version}</span>
                      <span className="text-xs text-white/40">{r.reviewer?.full_name ?? r.reviewer?.email} · {formatDateTime(r.created_at)}</span>
                    </div>
                    {r.comment && <p className="mt-1 whitespace-pre-wrap text-sm text-white/80">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="h-fit p-6 lg:col-span-2">
          <SectionTitle>Ajustes</SectionTitle>
          <form action={updateDocument.bind(null, id, doc.id)} className="space-y-4">
            <Field label="Título"><input name="title" defaultValue={doc.title} className="input" /></Field>
            <Field label="Fase">
              <select name="phase_id" defaultValue={doc.phase_id ?? ''} className="input">
                <option value="">Sin fase</option>
                {(phasesRes.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Descripción para el cliente"><textarea name="description" rows={3} defaultValue={doc.description ?? ''} className="input" /></Field>
            <SubmitButton variant="ghost">Guardar</SubmitButton>
          </form>

          <div className="mt-6 space-y-4 border-t border-line pt-5">
            <form action={updateDocument.bind(null, id, doc.id)}>
              <input type="hidden" name="client_visible" value={doc.client_visible ? 'false' : 'true'} />
              <button className="btn-ghost w-full">{doc.client_visible ? 'Ocultar al cliente' : 'Hacer visible al cliente'}</button>
            </form>
            <div className="flex items-center justify-between gap-3">
              <span className="label mb-0">Estado manual</span>
              <form action={updateDocument.bind(null, id, doc.id)}>
                <SelectSubmit name="status" defaultValue={doc.status} options={DOC_STATUS} />
              </form>
            </div>
            <p className="text-xs text-white/40">
              Lo normal es que el estado cambie solo: «Enviar a revisión» lo pasa a En revisión y el cliente lo aprueba o pide cambios.
            </p>
          </div>

          {isSales(profile.role) && (
            <form action={deleteDocument.bind(null, id, doc.id)} className="mt-6 border-t border-line pt-5">
              <ConfirmButton message="¿Eliminar el documento y todas sus versiones? No se puede deshacer.">Eliminar documento</ConfirmButton>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
