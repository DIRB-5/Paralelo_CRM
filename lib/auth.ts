import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile, Role } from '@/lib/types';

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) return null;
  return { supabase, user, profile: profile as Profile };
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (!session.profile.active) redirect('/auth/signout?reason=inactivo');
  return session;
}

/** Equipo interno. Si se pasan roles, restringe además a esos roles. */
export async function requireInternal(roles?: Role[]) {
  const session = await requireSession();
  if (session.profile.role === 'client') redirect('/portal');
  if (roles && !roles.includes(session.profile.role)) redirect('/dashboard');
  return session;
}

export async function requireClient() {
  const session = await requireSession();
  if (session.profile.role !== 'client') redirect('/dashboard');
  return session;
}

export const isSales = (role: Role) => role === 'admin' || role === 'pm';

export function canManage(profile: Profile, project: { pm_id: string | null }, memberIds: string[]) {
  if (profile.role === 'admin') return true;
  if (profile.role !== 'pm') return false;
  return project.pm_id === profile.id || memberIds.includes(profile.id);
}
