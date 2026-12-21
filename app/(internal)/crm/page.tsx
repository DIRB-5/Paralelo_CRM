import Link from 'next/link';
import { requireInternal } from '@/lib/auth';
import { PageHeader, Field } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { SelectSubmit } from '@/components/select-submit';
import { LEAD_STAGES } from '@/lib/constants';
import { formatDate, formatMXN, isOverdue } from '@/lib/format';
import type { Lead } from '@/lib/types';
import { createLead, updateLeadStage } from './actions';

export default async function CrmPage() {
  const { supabase } = await requireInternal(['admin', 'pm']);
  const { data } = await supabase
    .from('leads')
    .select('*, owner:profiles!owner_id(full_name)')
    .order('updated_at', { ascending: false });
  const leads = (data ?? []) as Lead[];

  const open = leads.filter((l) => !['ganado', 'perdido'].includes(l.stage));
  const pipeline = open.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
  const won = leads.filter((l) => l.stage === 'ganado').length;
  const closed = won + leads.filter((l) => l.stage === 'perdido').length;

  return (
    <>
      <PageHeader
        eyebrow="CRM"
        title="Pipeline comercial"
        description={
          <>
            {open.length} oportunidades abiertas · {formatMXN(pipeline)} en juego
            {closed > 0 && <> · Tasa de cierre {Math.round((won / closed) * 100)}%</>}
          </>
        }
      />

      <details className="card mb-8 p-5">
        <summary className="cursor-pointer text-sm font-medium text-lime">+ Nuevo prospecto</summary>
        <form action={createLead} className="mt-5 grid gap-4 md:grid-cols-3">
          <Field label="Empresa *"><input name="company" required className="input" /></Field>
          <Field label="Contacto"><input name="contact_name" className="input" /></Field>
          <Field label="Origen"><input name="source" placeholder="Google Ads, LinkedIn, referido…" className="input" /></Field>
          <Field label="Correo"><input name="email" type="email" className="input" /></Field>
          <Field label="Teléfono / WhatsApp"><input name="phone" className="input" /></Field>
          <Field label="Valor estimado (MXN)"><input name="estimated_value" inputMode="decimal" className="input" /></Field>
          <Field label="Siguiente acción"><input name="next_action" placeholder="Enviar propuesta" className="input" /></Field>
          <Field label="Fecha"><input name="next_action_at" type="date" className="input" /></Field>
          <Field label="Notas" className="md:col-span-3"><textarea name="notes" rows={2} className="input" /></Field>
          <div className="md:col-span-3"><SubmitButton>Crear prospecto</SubmitButton></div>
        </form>
      </details>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {LEAD_STAGES.map((stage) => {
          const items = leads.filter((l) => l.stage === stage.value);
          const total = items.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
          return (
            <section key={stage.value} className="w-72 shrink-0">
              <div className="mb-3 flex items-baseline justify-between px-1">
                <h2 className="font-mono text-xs uppercase tracking-wider text-white/60">
                  {stage.label} <span className="text-white/30">({items.length})</span>
                </h2>
                <span className="font-mono text-[11px] text-white/40">{formatMXN(total)}</span>
              </div>
              <div className="space-y-3">
                {items.map((l) => (
                  <div key={l.id} className="card p-4">
                    <Link href={`/crm/${l.id}`} className="block hover:text-lime">
                      <p className="text-sm font-medium">{l.company}</p>
                      <p className="text-xs text-white/50">{l.contact_name ?? 'Sin contacto'}</p>
                    </Link>
                    <p className="mt-2 font-mono text-sm">{formatMXN(l.estimated_value)}</p>
                    {l.next_action && (
                      <p className={`mt-2 text-xs ${isOverdue(l.next_action_at) ? 'text-red-300' : 'text-white/50'}`}>
                        → {l.next_action} · {formatDate(l.next_action_at)}
                      </p>
                    )}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-white/40">{l.owner?.full_name ?? ''}</span>
                      <form action={updateLeadStage.bind(null, l.id)}>
                        <SelectSubmit name="stage" defaultValue={l.stage} options={LEAD_STAGES} />
                      </form>
                    </div>
                  </div>
                ))}
                {items.length === 0 && <div className="rounded-xl border border-dashed border-line py-6 text-center text-xs text-white/30">Vacío</div>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
