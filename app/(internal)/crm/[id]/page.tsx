import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireInternal } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, Field, StatusBadge, Empty, Badge } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { ConfirmButton } from '@/components/confirm-button';
import { SelectSubmit } from '@/components/select-submit';
import { ACTIVITY_TYPES, LEAD_STAGES, optionOf } from '@/lib/constants';
import { formatDateTime, formatMXN } from '@/lib/format';
import type { Lead } from '@/lib/types';
import { addActivity, convertLead, deleteLead, updateLead, updateLeadStage } from '../actions';

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireInternal(['admin', 'pm']);

  const [leadRes, actRes, teamRes] = await Promise.all([
    supabase.from('leads').select('*').eq('id', id).maybeSingle(),
    supabase.from('lead_activities').select('*, author:profiles!author_id(full_name)').eq('lead_id', id).order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'pm']).eq('active', true),
  ]);
  const lead = leadRes.data as Lead | null;
  if (!lead) notFound();

  return (
    <>
      <PageHeader
        eyebrow="CRM · Prospecto"
        title={lead.company}
        description={<span className="inline-flex items-center gap-3"><StatusBadge list={LEAD_STAGES} value={lead.stage} /> {formatMXN(lead.estimated_value)}</span>}
        actions={
          <>
            <form action={updateLeadStage.bind(null, lead.id)} className="flex items-center">
              <SelectSubmit name="stage" defaultValue={lead.stage} options={LEAD_STAGES} className="py-2 text-sm" />
            </form>
            {lead.converted_client_id ? (
              <Link href={`/clientes/${lead.converted_client_id}`} className="btn-ghost">Ver cliente</Link>
            ) : (
              <form action={convertLead.bind(null, lead.id)}>
                <SubmitButton pendingText="Convirtiendo…">Convertir en cliente</SubmitButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <SectionTitle>Datos</SectionTitle>
          <form action={updateLead.bind(null, lead.id)} className="grid gap-4 md:grid-cols-2">
            <Field label="Empresa"><input name="company" defaultValue={lead.company} className="input" /></Field>
            <Field label="Contacto"><input name="contact_name" defaultValue={lead.contact_name ?? ''} className="input" /></Field>
            <Field label="Correo"><input name="email" type="email" defaultValue={lead.email ?? ''} className="input" /></Field>
            <Field label="Teléfono / WhatsApp"><input name="phone" defaultValue={lead.phone ?? ''} className="input" /></Field>
            <Field label="Origen"><input name="source" defaultValue={lead.source ?? ''} className="input" /></Field>
            <Field label="Valor estimado (MXN)"><input name="estimated_value" defaultValue={lead.estimated_value ?? ''} className="input" /></Field>
            <Field label="Siguiente acción"><input name="next_action" defaultValue={lead.next_action ?? ''} className="input" /></Field>
            <Field label="Fecha"><input name="next_action_at" type="date" defaultValue={lead.next_action_at ?? ''} className="input" /></Field>
            <Field label="Responsable">
              <select name="owner_id" defaultValue={lead.owner_id ?? ''} className="input">
                <option value="">Sin asignar</option>
                {(teamRes.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.email}</option>)}
              </select>
            </Field>
            <Field label="Notas" className="md:col-span-2"><textarea name="notes" rows={4} defaultValue={lead.notes ?? ''} className="input" /></Field>
            <div className="flex items-center justify-between md:col-span-2">
              <SubmitButton>Guardar cambios</SubmitButton>
              {lead.phone && (
                <a href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="link text-xs">Abrir WhatsApp</a>
              )}
            </div>
          </form>
          {profile.role === 'admin' && (
            <form action={deleteLead.bind(null, lead.id)} className="mt-8 border-t border-line pt-4">
              <ConfirmButton message="¿Eliminar este prospecto y su historial? No se puede deshacer.">Eliminar prospecto</ConfirmButton>
            </form>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <SectionTitle>Seguimiento</SectionTitle>
          <form action={addActivity.bind(null, lead.id)} className="space-y-3">
            <select name="type" className="input">
              {ACTIVITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <textarea name="content" rows={3} required placeholder="¿Qué pasó? ¿Qué sigue?" className="input" />
            <SubmitButton variant="ghost">Registrar</SubmitButton>
          </form>
          <ul className="mt-6 space-y-4">
            {(actRes.data ?? []).length === 0 && <Empty>Sin actividad registrada.</Empty>}
            {(actRes.data ?? []).map((a) => {
              const t = optionOf(ACTIVITY_TYPES, a.type);
              return (
                <li key={a.id} className="border-l-2 border-line pl-4">
                  <div className="flex items-center gap-2">
                    <Badge tone={t.tone}>{t.label}</Badge>
                    <span className="text-xs text-white/40">{formatDateTime(a.created_at)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-white/80">{a.content}</p>
                  <p className="mt-1 text-xs text-white/40">{(a.author as { full_name: string | null } | null)?.full_name}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
