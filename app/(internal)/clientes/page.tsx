import Link from 'next/link';
import { requireInternal, isSales } from '@/lib/auth';
import { PageHeader, Field, Empty } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { createClientRecord } from './actions';

export default async function ClientsPage() {
  const { supabase, profile } = await requireInternal();
  const { data } = await supabase.from('clients').select('id, name, contact_name, industry, projects(id, status)').order('name');
  const clients = data ?? [];

  return (
    <>
      <PageHeader eyebrow="Clientes" title="Cartera de clientes" description={`${clients.length} clientes`} />

      {isSales(profile.role) && (
        <details className="card mb-8 p-5">
          <summary className="cursor-pointer text-sm font-medium text-lime">+ Nuevo cliente</summary>
          <form action={createClientRecord} className="mt-5 grid gap-4 md:grid-cols-3">
            <Field label="Empresa *"><input name="name" required className="input" /></Field>
            <Field label="Contacto principal"><input name="contact_name" className="input" /></Field>
            <Field label="Giro"><input name="industry" placeholder="Construcción, aeronáutica…" className="input" /></Field>
            <Field label="Correo"><input name="email" type="email" className="input" /></Field>
            <Field label="Teléfono"><input name="phone" className="input" /></Field>
            <div className="flex items-end"><SubmitButton>Crear cliente</SubmitButton></div>
          </form>
        </details>
      )}

      {clients.length === 0 ? (
        <Empty>Aún no hay clientes.</Empty>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left">
              <tr className="eyebrow">
                <th className="px-5 py-3 font-normal">Empresa</th>
                <th className="hidden px-5 py-3 font-normal md:table-cell">Contacto</th>
                <th className="hidden px-5 py-3 font-normal md:table-cell">Giro</th>
                <th className="px-5 py-3 text-right font-normal">Proyectos activos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clients.map((c) => {
                const projects = (c.projects ?? []) as { status: string }[];
                const active = projects.filter((p) => p.status !== 'completado').length;
                return (
                  <tr key={c.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3"><Link href={`/clientes/${c.id}`} className="font-medium hover:text-lime">{c.name}</Link></td>
                    <td className="hidden px-5 py-3 text-white/60 md:table-cell">{c.contact_name ?? '—'}</td>
                    <td className="hidden px-5 py-3 text-white/60 md:table-cell">{c.industry ?? '—'}</td>
                    <td className="px-5 py-3 text-right font-mono">{active} <span className="text-white/30">/ {projects.length}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
