'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireInternal } from '@/lib/auth';
import { str } from '@/lib/format';
import { inviteUser } from '@/lib/invite';

export async function createClientRecord(form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const name = str(form, 'name');
  if (!name) throw new Error('El nombre es obligatorio');
  const { data, error } = await supabase
    .from('clients')
    .insert({
      name,
      contact_name: str(form, 'contact_name'),
      email: str(form, 'email'),
      phone: str(form, 'phone'),
      industry: str(form, 'industry'),
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  revalidatePath('/clientes');
  redirect(`/clientes/${data.id}`);
}

export async function updateClientRecord(id: string, form: FormData) {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const { error } = await supabase
    .from('clients')
    .update({
      name: str(form, 'name') ?? undefined,
      contact_name: str(form, 'contact_name'),
      email: str(form, 'email'),
      phone: str(form, 'phone'),
      industry: str(form, 'industry'),
      notes: str(form, 'notes'),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${id}`);
}

export async function inviteClientUser(clientId: string, form: FormData) {
  await requireInternal(['admin', 'pm']);
  const email = str(form, 'email')?.toLowerCase();
  if (!email) redirect(`/clientes/${clientId}?error=${encodeURIComponent('Escribe un correo')}`);
  try {
    await inviteUser({ email, fullName: str(form, 'full_name'), role: 'client', clientId });
  } catch (e) {
    redirect(`/clientes/${clientId}?error=${encodeURIComponent((e as Error).message)}`);
  }
  revalidatePath(`/clientes/${clientId}`);
  redirect(`/clientes/${clientId}?ok=${encodeURIComponent(`Invitación enviada a ${email}`)}`);
}
