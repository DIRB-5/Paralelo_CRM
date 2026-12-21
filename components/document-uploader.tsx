'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { createDocument, registerVersion } from '@/app/(internal)/proyectos/actions';

function safeName(name: string) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-120);
}

export function DocumentUploader({
  projectId, documentId, phases = [],
}: {
  projectId: string;
  documentId?: string;           // si viene, sube una nueva versión
  phases?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !documentId;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get('file');
    if (!(file instanceof File) || file.size === 0) return setError('Selecciona un archivo.');
    if (file.size > 50 * 1024 * 1024) return setError('El archivo supera 50 MB.');

    setBusy(true);
    try {
      let docId = documentId;
      if (isNew) {
        const res = await createDocument({
          projectId,
          title: String(fd.get('title') ?? ''),
          description: String(fd.get('description') ?? ''),
          phaseId: String(fd.get('phase_id') ?? '') || null,
          clientVisible: fd.get('client_visible') === 'on',
        });
        docId = res.id;
      }
      const storagePath = `${projectId}/${docId}/${Date.now()}-${safeName(file.name)}`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage.from('documents').upload(storagePath, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });
      if (upErr) throw new Error(upErr.message);

      await registerVersion({
        documentId: docId!,
        storagePath,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        notes: String(fd.get('notes') ?? ''),
      });

      formRef.current?.reset();
      if (isNew) router.push(`/proyectos/${projectId}/documentos/${docId}`);
      else router.refresh();
    } catch (err) {
      setError((err as Error).message || 'No se pudo subir el archivo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
      {isNew && (
        <>
          <label className="block">
            <span className="label">Título *</span>
            <input name="title" required placeholder="Propuesta de diseño UI v1" className="input" />
          </label>
          <label className="block">
            <span className="label">Fase</span>
            <select name="phase_id" className="input" defaultValue="">
              <option value="">Sin fase</option>
              {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block md:col-span-2">
            <span className="label">Descripción para el cliente</span>
            <textarea name="description" rows={2} className="input" />
          </label>
        </>
      )}
      <label className="block">
        <span className="label">Archivo (máx. 50 MB) *</span>
        <input name="file" type="file" required className="input file:mr-3 file:rounded file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white" />
      </label>
      <label className="block">
        <span className="label">Notas de la versión</span>
        <input name="notes" placeholder="Qué cambió" className="input" />
      </label>
      {isNew && (
        <label className="flex items-center gap-2 text-sm text-white/70 md:col-span-2">
          <input type="checkbox" name="client_visible" defaultChecked className="accent-lime" />
          Visible para el cliente cuando se envíe a revisión
        </label>
      )}
      {error && <p className="text-sm text-red-300 md:col-span-2">{error}</p>}
      <div className="md:col-span-2">
        <button disabled={busy} className="btn-primary">{busy ? 'Subiendo…' : isNew ? 'Crear documento' : 'Subir nueva versión'}</button>
      </div>
    </form>
  );
}
