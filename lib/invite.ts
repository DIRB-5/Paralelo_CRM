import { createAdminClient } from '@/lib/supabase/admin';
import type { Role } from '@/lib/types';

/**
 * Invita a un usuario por correo y le asigna rol (y cliente si aplica).
 * El trigger crea el perfil con rol 'client' sin acceso; aquí se eleva con service role.
 */
export async function inviteUser({
  email, fullName, role, clientId,
}: { email: string; fullName: string | null; role: Role; clientId?: string | null }) {
  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${site}/auth/confirm?next=/auth/set-password`,
  });
  if (error || !data.user) {
    const msg = error?.message ?? '';
    if (/already|registered|exists/i.test(msg)) throw new Error('Ese correo ya tiene una cuenta.');
    throw new Error(msg || 'No se pudo enviar la invitación.');
  }

  const { error: pErr } = await admin
    .from('profiles')
    .upsert({ id: data.user.id, email, full_name: fullName, role, client_id: role === 'client' ? clientId ?? null : null });
  if (pErr) throw new Error(pErr.message);
}
