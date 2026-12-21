'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireInternal } from '@/lib/auth';
import { num, str } from '@/lib/format';

const SALES = ['admin', 'pm'] as const;

export async function createLead(form: FormData) {
  const { supabase, profile } = await requireInternal([...SALES]);
  const company = str(form, 'company');
  if (!company) throw new Error('La empresa es obligatoria');
  const { data, error } = await supabase
    .from('leads')
    .insert({
      company,
      contact_name: str(form, 'contact_name'),
      email: str(form, 'email'),
      phone: str(form, 'phone'),
      source: str(form, 'source'),
      estimated_value: num(form, 'estimated_value'),
      next_action: str(form, 'next_action'),
      next_action_at: str(form, 'next_action_at'),
      notes: str(form, 'notes'),
      owner_id: profile.id,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  revalidatePath('/crm');
  redirect(`/crm/${data.id}`);
}

export async function updateLead(id: string, form: FormData) {
  const { supabase } = await requireInternal([...SALES]);
  const { error } = await supabase
    .from('leads')
    .update({
      company: str(form, 'company') ?? undefined,
      contact_name: str(form, 'contact_name'),
      email: str(form, 'email'),
      phone: str(form, 'phone'),
      source: str(form, 'source'),
      estimated_value: num(form, 'estimated_value'),
      next_action: str(form, 'next_action'),
      next_action_at: str(form, 'next_action_at'),
      notes: str(form, 'notes'),
      owner_id: str(form, 'owner_id'),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath(`/crm/${id}`);
  revalidatePath('/crm');
}

export async function updateLeadStage(id: string, form: FormData) {
  const { supabase } = await requireInternal([...SALES]);
  const stage = str(form, 'stage');
  const { error } = await supabase.from('leads').update({ stage }).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/crm');
  revalidatePath(`/crm/${id}`);
}

export async function addActivity(leadId: string, form: FormData) {
  const { supabase, profile } = await requireInternal([...SALES]);
  const content = str(form, 'content');
  if (!content) return;
  const { error } = await supabase.from('lead_activities').insert({
    lead_id: leadId,
    author_id: profile.id,
    type: str(form, 'type') ?? 'nota',
    content,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/crm/${leadId}`);
}

export async function convertLead(leadId: string) {
  const { supabase } = await requireInternal([...SALES]);
  const { data: lead, error } = await supabase.from('leads').select('*').eq('id', leadId).single();
  if (error || !lead) throw new Error('Prospecto no encontrado');
  if (lead.converted_client_id) redirect(`/clientes/${lead.converted_client_id}`);

  const { data: client, error: cErr } = await supabase
    .from('clients')
    .insert({
      name: lead.company,
      contact_name: lead.contact_name,
      email: lead.email,
      phone: lead.phone,
      notes: lead.notes,
    })
    .select('id')
    .single();
  if (cErr) throw new Error(cErr.message);

  await supabase.from('leads').update({ stage: 'ganado', converted_client_id: client.id }).eq('id', leadId);
  revalidatePath('/crm');
  revalidatePath('/clientes');
  redirect(`/clientes/${client.id}?ok=convertido`);
}

export async function deleteLead(leadId: string) {
  const { supabase } = await requireInternal(['admin']);
  await supabase.from('leads').delete().eq('id', leadId);
  revalidatePath('/crm');
  redirect('/crm');
}
