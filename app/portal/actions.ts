'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireClient } from '@/lib/auth';
import { str } from '@/lib/format';

export async function submitReview(documentId: string, form: FormData) {
  const { supabase } = await requireClient();
  const decision = str(form, 'decision');
  const comment = str(form, 'comment');
  if (decision !== 'aprobado' && decision !== 'cambios_solicitados') throw new Error('Decisión inválida');

  if (decision === 'cambios_solicitados' && !comment) {
    redirect(`/portal/documentos/${documentId}?error=${encodeURIComponent('Cuéntanos qué cambios necesitas.')}`);
  }

  const { error } = await supabase.rpc('submit_document_review', {
    p_document: documentId,
    p_decision: decision,
    p_comment: comment,
  });
  if (error) redirect(`/portal/documentos/${documentId}?error=${encodeURIComponent(error.message)}`);

  revalidatePath('/portal');
  revalidatePath(`/portal/documentos/${documentId}`);
  redirect(`/portal/documentos/${documentId}?ok=${decision}`);
}
