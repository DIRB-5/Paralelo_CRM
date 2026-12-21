'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireInternal } from '@/lib/auth';
import { str } from '@/lib/format';
import { inviteUser } from '@/lib/invite';
import type { Role } from '@/lib/types';

const INTERNAL: Role[] = ['admin', 'pm', 'collaborator'];

export async function inviteTeamMember(form: FormData) {
  await requireInternal(['admin']);
  const email = str(form, 'email')?.toLowerCase();
  const role = str(form, 'role') as Role | null;
  if (!email || !role || !INTERNAL.includes(role)) redirect(`/equipo?error=${encodeURIComponent('Correo y rol son obligatorios')}`);
  try {
    await inviteUser({ email, fullName: str(form, 'full_name'), role });
  } catch (e) {
    redirect(`/equipo?error=${encodeURIComponent((e as Error).message)}`);
  }
  revalidatePath('/equipo');
  redirect(`/equipo?ok=${encodeURIComponent(`Invitación enviada a ${email}`)}`);
}

export async function updateMember(userId: string, form: FormData) {
  const { supabase, profile } = await requireInternal(['admin']);
  const patch: Record<string, unknown> = {};
  if (form.has('role')) patch.role = str(form, 'role');
  if (form.has('active')) patch.active = form.get('active') === 'true';
  if (userId === profile.id && (patch.role && patch.role !== 'admin' || patch.active === false)) {
    redirect(`/equipo?error=${encodeURIComponent('No puedes quitarte a ti mismo el rol de admin ni desactivarte')}`);
  }
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw new Error(error.message);
  revalidatePath('/equipo');
}
