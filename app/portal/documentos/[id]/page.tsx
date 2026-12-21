import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/auth';
import { Card, SectionTitle, StatusBadge, Badge, Flash, PageHeader } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { DOC_STATUS } from '@/lib/constants';
import { formatBytes, formatDateTime } from '@/lib/format';
import type { DocumentReview, DocumentRow, DocumentVersion } from '@/lib/types';
import { submitReview } from '../../actions';

export default async function PortalDocumentPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireClient();

  const { data: docData } = await supabase.from('documents').select('*, project:projects(id, name)').eq('id', id).maybeSingle();
  if (!docData) notFound();
  const doc = docData as DocumentRow & { project: { id: string; name: string } | null };

  const [versionsRes, reviewsRes] = await Promise.all([
    supabase.from('document_versions').select('*').eq('document_id', id).order('version', { ascending: false }),
    supabase.from('document_reviews').select('*, reviewer:profiles!reviewer_id(full_name, email)').eq('document_id', id).order('created_at', { ascending: false }),
  ]);
  const versions = (versionsRes.data ?? []) as DocumentVersion[];
  const reviews = (reviewsRes.data ?? []) as DocumentReview[];
  const current = versions.find((v) => v.version === doc.current_version) ?? versions[0];

  const [download, preview] = current
    ? await Promise.all([
        supabase.storage.from('documents').createSignedUrl(current.storage_path, 60 * 60, { download: current.file_name }),
        supabase.storage.from('documents').createSignedUrl(current.storage_path, 60 * 60),
      ])
    : [null, null];
  const previous = await Promise.all(
    versions.filter((v) => v.id !== current?.id).map(async (v) => ({
      v,
      url: (await supabase.storage.from('documents').createSignedUrl(v.storage_path, 60 * 60, { download: v.file_name })).data?.signedUrl,
    })),
  );

  const mime = current?.mime_type ?? '';
  const previewUrl = preview?.data?.signedUrl;
  const canPreview = previewUrl && (mime === 'application/pdf' || mime.startsWith('image/'));
  const ok =
    sp.ok === 'aprobado' ? '¡Gracias! Registramos tu aprobación y el equipo ya fue notificado.'
    : sp.ok === 'cambios_solicitados' ? 'Recibimos tus comentarios. El equipo preparará una nueva versión.'
    : undefined;

  return (
    <>
      {doc.project && <Link href={`/portal/proyectos/${doc.project.id}`} className="eyebrow hover:text-white">← {doc.project.name}</Link>}
      <div className="mt-4">
        <PageHeader
          title={doc.title}
          description={<span className="flex items-center gap-3"><StatusBadge list={DOC_STATUS} value={doc.status} /><span className="font-mono">Versión {doc.current_version}</span></span>}
          actions={download?.data?.signedUrl ? <a href={download.data.signedUrl} className="btn-ghost">Descargar</a> : undefined}
        />
      </div>
      <Flash error={sp.error} ok={ok} />

      {doc.description && <p className="mb-6 max-w-3xl whitespace-pre-wrap text-sm text-white/70">{doc.description}</p>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card className="overflow-hidden">
            {canPreview ? (
              mime === 'application/pdf' ? (
                <iframe src={previewUrl} className="h-[70vh] w-full bg-white" title={doc.title} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt={doc.title} className="w-full" />
              )
            ) : (
              <div className="p-10 text-center text-sm text-white/50">
                {current ? (
                  <>
                    <p>{current.file_name} · {formatBytes(current.file_size)}</p>
                    <p className="mt-2">Este tipo de archivo no tiene vista previa. Descárgalo para revisarlo.</p>
                  </>
                ) : 'Sin archivo disponible.'}
              </div>
            )}
          </Card>
          {current?.notes && <p className="mt-3 text-xs text-white/50">Notas de esta versión: {current.notes}</p>}
        </div>

        <div className="space-y-6 lg:col-span-2">
          {doc.status === 'en_revision' && (
            <Card className="border-amber-400/30 p-6">
              <SectionTitle>Tu revisión</SectionTitle>
              <form action={submitReview.bind(null, doc.id)} className="space-y-4">
                <textarea
                  name="comment"
                  rows={5}
                  placeholder="Comentarios (obligatorio si pides cambios). Sé lo más específico posible: sección, página, qué cambiar."
                  className="input"
                />
                <div className="flex flex-wrap gap-3">
                  <SubmitButton name="decision" value="aprobado" pendingText="Enviando…">Aprobar v{doc.current_version}</SubmitButton>
                  <SubmitButton name="decision" value="cambios_solicitados" variant="ghost" pendingText="Enviando…">Pedir cambios</SubmitButton>
                </div>
                <p className="text-xs text-white/40">Al aprobar, queda registrado quién aprobó, qué versión y cuándo.</p>
              </form>
            </Card>
          )}

          <Card className="p-6">
            <SectionTitle>Historial</SectionTitle>
            {reviews.length === 0 && previous.length === 0 && <p className="text-sm text-white/40">Primera versión de este documento.</p>}
            <ul className="space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="border-l-2 border-line pl-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.decision === 'aprobado' ? 'lime' : 'red'}>{r.decision === 'aprobado' ? 'Aprobado' : 'Cambios solicitados'}</Badge>
                    <span className="font-mono text-xs text-white/50">v{r.version}</span>
                  </div>
                  <p className="mt-1 text-xs text-white/40">{r.reviewer?.full_name ?? r.reviewer?.email} · {formatDateTime(r.created_at)}</p>
                  {r.comment && <p className="mt-1 whitespace-pre-wrap text-sm text-white/75">{r.comment}</p>}
                </li>
              ))}
            </ul>
            {previous.length > 0 && (
              <div className="mt-6 border-t border-line pt-4">
                <p className="eyebrow mb-3">Versiones anteriores</p>
                <ul className="space-y-2">
                  {previous.map(({ v, url }) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate"><span className="font-mono text-white/50">v{v.version}</span> {v.file_name}</span>
                      {url && <a href={url} className="link text-xs">Descargar</a>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
