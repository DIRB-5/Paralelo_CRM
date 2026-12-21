import Link from 'next/link';
import { requireInternal } from '@/lib/auth';
import { PageHeader, Card, SectionTitle, Flash, Badge, Field } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { SelectSubmit } from '@/components/select-submit';
import { ROLES } from '@/lib/constants';
import { inviteTeamMember, updateMember } from './actions';

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireInternal(['admin']);
  const { data } = await supabase.from('profiles').select('*, client:clients(id, name)').order('created_at');
  const users = data ?? [];
  const internal = users.filter((u) => u.role !== 'client');
  const clients = users.filter((u) => u.role === 'client');
  const internalRoles = ROLES.filter((r) => r.value !== 'client');

  return (
    <>
      <PageHeader eyebrow="Administración" title="Equipo y accesos" description="Quién entra a la plataforma y qué puede ver." />
      <Flash error={sp.error} ok={sp.ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <SectionTitle>Equipo Paralelo</SectionTitle>
          <ul className="divide-y divide-line">
            {internal.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">{u.full_name ?? u.email} {u.id === profile.id && <span className="text-white/40">(tú)</span>}</p>
                  <p className="truncate text-xs text-white/50">{u.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  {!u.active && <Badge tone="red">Inactivo</Badge>}
                  <form action={updateMember.bind(null, u.id)}>
                    <SelectSubmit name="role" defaultValue={u.role} options={internalRoles} disabled={u.id === profile.id} />
                  </form>
                  {u.id !== profile.id && (
                    <form action={updateMember.bind(null, u.id)}>
                      <input type="hidden" name="active" value={u.active ? 'false' : 'true'} />
                      <button className="text-xs text-white/40 hover:text-white">{u.active ? 'Desactivar' : 'Activar'}</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-lg border border-line p-4 text-xs leading-relaxed text-white/50">
            <p><span className="text-white/80">Admin:</span> todo, incluido CRM, montos, equipo y eliminar.</p>
            <p><span className="text-white/80">Project Manager:</span> CRM, clientes y los proyectos que lleva o donde está asignado.</p>
            <p><span className="text-white/80">Colaborador:</span> solo los proyectos donde está asignado (tareas, documentos, bitácora). Sin CRM ni montos.</p>
          </div>
        </Card>

        <Card className="h-fit p-6">
          <SectionTitle>Invitar al equipo</SectionTitle>
          <form action={inviteTeamMember} className="space-y-4">
            <Field label="Nombre"><input name="full_name" className="input" /></Field>
            <Field label="Correo *"><input name="email" type="email" required className="input" /></Field>
            <Field label="Rol">
              <select name="role" defaultValue="collaborator" className="input">
                {internalRoles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </Field>
            <SubmitButton pendingText="Enviando…">Enviar invitación</SubmitButton>
          </form>
          <p className="mt-4 text-xs text-white/40">Los accesos de clientes se invitan desde la ficha de cada cliente.</p>
        </Card>

        <Card className="p-6 lg:col-span-3">
          <SectionTitle>Accesos de clientes</SectionTitle>
          {clients.length === 0 ? (
            <p className="text-sm text-white/40">Ningún cliente tiene acceso todavía.</p>
          ) : (
            <ul className="divide-y divide-line">
              {clients.map((u) => {
                const c = u.client as { id: string; name: string } | null;
                return (
                  <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm">{u.full_name ?? u.email}</p>
                      <p className="truncate text-xs text-white/50">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {c ? <Link href={`/clientes/${c.id}`} className="link text-xs">{c.name}</Link> : <Badge tone="amber">Sin cliente vinculado</Badge>}
                      {!u.active && <Badge tone="red">Inactivo</Badge>}
                      <form action={updateMember.bind(null, u.id)}>
                        <input type="hidden" name="active" value={u.active ? 'false' : 'true'} />
                        <button className="text-xs text-white/40 hover:text-white">{u.active ? 'Desactivar' : 'Activar'}</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
