import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireInternal, isSales } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, Field, Empty, Flash, StatusBadge, Progress, Badge } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { PROJECT_STATUS } from '@/lib/constants';
import { formatDate } from '@/lib/format';
import type { Client } from '@/lib/types';
import { inviteClientUser, updateClientRecord } from '../actions';

export default async function ClientPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireInternal();
  const sales = isSales(profile.role);

  const [clientRes, projectsRes, usersRes, progressRes] = await Promise.all([
    supabase.from('clients').select('*').eq('id', id).maybeSingle(),
    supabase.from('projects').select('id, name, status, due_date').eq('client_id', id).order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, email, active, created_at').eq('client_id', id).eq('role', 'client'),
    supabase.rpc('projects_progress'),
  ]);
  const client = clientRes.data as Client | null;
  if (!client) notFound();
  const progress = new Map<string, number>((progressRes.data ?? []).map((r: { project_id: string; progress: number }) => [r.project_id, r.progress]));
  const ok = sp.ok === 'convertido' ? 'Prospecto convertido en cliente. Ya puedes crearle un proyecto e invitarlo al portal.' : sp.ok;

  return (
    <>
      <PageHeader
        eyebrow="Cliente"
        title={client.name}
        description={client.industry ?? undefined}
        actions={sales ? <Link href={`/proyectos/nuevo?client=${client.id}`} className="btn-primary">Nuevo proyecto</Link> : undefined}
      />
      <Flash error={sp.error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="p-6">
            <SectionTitle>Proyectos</SectionTitle>
            {(projectsRes.data ?? []).length === 0 ? (
              <Empty>Sin proyectos todavía.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {(projectsRes.data ?? []).map((p) => (
                  <li key={p.id} className="py-3">
                    <Link href={`/proyectos/${p.id}`} className="block">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-white/50">Entrega {formatDate(p.due_date)}</p>
                        </div>
                        <StatusBadge list={PROJECT_STATUS} value={p.status} />
                      </div>
                      <div className="mt-2"><Progress value={progress.get(p.id) ?? 0} size="sm" /></div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <SectionTitle>Datos del cliente</SectionTitle>
            <form action={updateClientRecord.bind(null, client.id)} className="grid gap-4 md:grid-cols-2">
              <Field label="Empresa"><input name="name" defaultValue={client.name} disabled={!sales} className="input" /></Field>
              <Field label="Giro"><input name="industry" defaultValue={client.industry ?? ''} disabled={!sales} className="input" /></Field>
              <Field label="Contacto"><input name="contact_name" defaultValue={client.contact_name ?? ''} disabled={!sales} className="input" /></Field>
              <Field label="Correo"><input name="email" defaultValue={client.email ?? ''} disabled={!sales} className="input" /></Field>
              <Field label="Teléfono"><input name="phone" defaultValue={client.phone ?? ''} disabled={!sales} className="input" /></Field>
              <Field label="Notas internas" className="md:col-span-2"><textarea name="notes" rows={3} defaultValue={client.notes ?? ''} disabled={!sales} className="input" /></Field>
              {sales && <div className="md:col-span-2"><SubmitButton>Guardar</SubmitButton></div>}
            </form>
          </Card>
        </div>

        <Card className="h-fit p-6 lg:col-span-2">
          <SectionTitle>Acceso al portal</SectionTitle>
          <p className="mb-4 text-xs text-white/50">
            Estas personas entran a ver el avance de sus proyectos, descargar entregables y aprobarlos. No ven tareas internas, montos ni borradores.
          </p>
          <ul className="mb-6 space-y-3">
            {(usersRes.data ?? []).length === 0 && <Empty>Nadie del cliente tiene acceso todavía.</Empty>}
            {(usersRes.data ?? []).map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">{u.full_name ?? u.email}</p>
                  <p className="truncate text-xs text-white/50">{u.email}</p>
                </div>
                {!u.active && <Badge tone="red">Inactivo</Badge>}
              </li>
            ))}
          </ul>
          {sales && (
            <form action={inviteClientUser.bind(null, client.id)} className="space-y-3 border-t border-line pt-5">
              <p className="eyebrow">Invitar persona</p>
              <input name="full_name" placeholder="Nombre" className="input" />
              <input name="email" type="email" required placeholder="correo@empresa.com" className="input" />
              <SubmitButton pendingText="Enviando…">Enviar invitación</SubmitButton>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
