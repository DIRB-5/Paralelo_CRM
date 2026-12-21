import { requireInternal } from '@/lib/auth';
import { PageHeader, Card, Field } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { DEFAULT_PHASES } from '@/lib/constants';
import { createProject } from '../actions';

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { client } = await searchParams;
  const { supabase, profile } = await requireInternal(['admin', 'pm']);
  const [{ data: clients }, { data: pms }] = await Promise.all([
    supabase.from('clients').select('id, name').order('name'),
    supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'pm']).eq('active', true),
  ]);

  return (
    <>
      <PageHeader eyebrow="Proyectos" title="Nuevo proyecto" />
      <Card className="max-w-3xl p-6">
        <form action={createProject} className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre del proyecto *" className="md:col-span-2"><input name="name" required className="input" /></Field>
          <Field label="Cliente *">
            <select name="client_id" required defaultValue={client ?? ''} className="input">
              <option value="" disabled>Selecciona…</option>
              {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Project Manager">
            <select name="pm_id" defaultValue={profile.id} disabled={profile.role !== 'admin'} className="input">
              {(pms ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.email}</option>)}
            </select>
          </Field>
          <Field label="Inicio"><input name="start_date" type="date" className="input" /></Field>
          <Field label="Entrega comprometida"><input name="due_date" type="date" className="input" /></Field>
          <Field label="Presupuesto (MXN) · solo interno"><input name="budget" inputMode="decimal" className="input" /></Field>
          <div />
          <Field label="Descripción / alcance" className="md:col-span-2"><textarea name="description" rows={4} className="input" /></Field>
          <label className="flex items-start gap-2 text-sm text-white/70 md:col-span-2">
            <input type="checkbox" name="default_phases" defaultChecked className="mt-1 accent-lime" />
            <span>Crear fases base: <span className="text-white/50">{DEFAULT_PHASES.join(' → ')}</span></span>
          </label>
          <div className="md:col-span-2"><SubmitButton pendingText="Creando…">Crear proyecto</SubmitButton></div>
        </form>
      </Card>
    </>
  );
}
