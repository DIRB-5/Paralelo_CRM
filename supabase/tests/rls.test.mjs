import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';

const db = new PGlite();
const sql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8')
  .replace('create extension if not exists "pgcrypto";', '');
const grants = fs.readFileSync(new URL('../migrations/0002_grants.sql', import.meta.url), 'utf8');

await db.exec(`
  create role authenticated; create role anon; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`);
await db.exec(sql);
await db.exec(grants);
// En Supabase estos permisos de auth y storage ya vienen dados.
await db.exec(`
  grant usage on schema auth, storage to authenticated;
  grant all on storage.objects to authenticated;
`);
console.log('✓ Migración aplicada');

const id = {
  A: '00000000-0000-0000-0000-00000000000a', P: '00000000-0000-0000-0000-00000000000b',
  C: '00000000-0000-0000-0000-00000000000c', U: '00000000-0000-0000-0000-00000000000d',
  V: '00000000-0000-0000-0000-00000000000e', X: '10000000-0000-0000-0000-000000000001',
  Y: '10000000-0000-0000-0000-000000000002', P1: '20000000-0000-0000-0000-000000000001',
  P2: '20000000-0000-0000-0000-000000000002', D1: '30000000-0000-0000-0000-000000000001',
  D2: '30000000-0000-0000-0000-000000000002', F1: '40000000-0000-0000-0000-000000000001',
  F2: '40000000-0000-0000-0000-000000000002',
};
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
   ('${id.A}','a@p.mx','{"full_name":"Admin"}'),('${id.P}','p@p.mx','{}'),('${id.C}','c@p.mx','{}'),
   ('${id.U}','u@x.mx','{}'),('${id.V}','v@y.mx','{}');
  insert into clients (id, name) values ('${id.X}','Cliente X'),('${id.Y}','Cliente Y');
  update profiles set role='admin' where id='${id.A}';
  update profiles set role='pm' where id='${id.P}';
  update profiles set role='collaborator' where id='${id.C}';
  update profiles set client_id='${id.X}' where id='${id.U}';
  update profiles set client_id='${id.Y}' where id='${id.V}';
  insert into projects (id, client_id, name, pm_id) values ('${id.P1}','${id.X}','P1','${id.P}'),('${id.P2}','${id.Y}','P2',null);
  insert into project_members values ('${id.P1}','${id.C}');
  insert into project_financials (project_id, budget) values ('${id.P1}', 100000);
  insert into phases (id, project_id, name, status, client_visible) values
    ('${id.F1}','${id.P1}','Diseño','completada',true),('${id.F2}','${id.P1}','Interna','en_curso',false);
  insert into tasks (project_id, phase_id, title, status) values ('${id.P1}','${id.F2}','t1','hecho'),('${id.P1}','${id.F2}','t2','por_hacer');
  insert into documents (id, project_id, title, status, current_version) values
    ('${id.D1}','${id.P1}','Borrador','borrador',1),('${id.D2}','${id.P1}','Propuesta','en_revision',2);
  insert into leads (company) values ('Lead 1');
`);

let fails = 0;
async function as(user, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${user}',false);`);
  try { await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`); }
}
async function count(q) { return Number((await db.query(`select count(*)::int n from (${q}) s`)).rows[0].n); }
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? '✓' : '✗'} ${name}: ${JSON.stringify(got)}${ok ? '' : ' (esperado ' + JSON.stringify(want) + ')'}`);
}
async function throws(name, q) {
  try { await db.query(q); check(name, 'sin error', 'error'); } catch (e) { check(name, 'error', 'error'); }
}

await as(id.U, async () => {
  console.log('\n— Cliente X (U)');
  check('ve proyectos', await count('select * from projects'), 1);
  check('ve fases (solo visibles)', await count('select * from phases'), 1);
  check('ve tareas', await count('select * from tasks'), 0);
  check('ve montos', await count('select * from project_financials'), 0);
  check('ve leads', await count('select * from leads'), 0);
  check('ve documentos (sin borrador)', await count('select * from documents'), 1);
  check('ve clientes (solo el suyo)', await count('select * from clients'), 1);
  check('progreso solo de su proyecto', await count('select * from projects_progress()'), 1);
  check('storage: lee doc en revisión', (await db.query(`select can_read_document_object('${id.P1}/${id.D2}/f.pdf') v`)).rows[0].v, true);
  check('storage: NO lee borrador', (await db.query(`select can_read_document_object('${id.P1}/${id.D1}/f.pdf') v`)).rows[0].v, false);
  check('storage: NO puede subir', (await db.query(`select can_write_document_object('${id.P1}/${id.D2}/f.pdf') v`)).rows[0].v, false);
  await throws('no puede auto-elevar su rol', `update profiles set role='admin' where id='${id.U}'`);
  await throws('no puede insertar revisión directa', `insert into document_reviews (document_id, version, decision) values ('${id.D2}',2,'aprobado')`);
  await throws('pedir cambios sin comentario falla', `select submit_document_review('${id.D2}','cambios_solicitados','')`);
  await db.query(`select submit_document_review('${id.D2}','cambios_solicitados','Cambiar el color del header')`);
  check('estado tras revisión', (await db.query(`select status from documents where id='${id.D2}'`)).rows[0].status, 'cambios_solicitados');
  check('no ve la nota interna generada', await count('select * from project_updates'), 0);
});

await as(id.V, async () => {
  console.log('\n— Cliente Y (V)');
  check('ve proyectos (solo P2)', (await db.query('select name from projects')).rows.map((r) => r.name), ['P2']);
  check('no ve documentos de X', await count('select * from documents'), 0);
  await throws('no puede revisar docs de X', `select submit_document_review('${id.D2}','aprobado',null)`);
});

await as(id.C, async () => {
  console.log('\n— Colaborador (C)');
  check('ve proyectos (solo asignado)', await count('select * from projects'), 1);
  check('ve todas las fases', await count('select * from phases'), 2);
  check('ve tareas', await count('select * from tasks'), 2);
  check('ve leads', await count('select * from leads'), 0);
  check('ve montos', await count('select * from project_financials'), 0);
  check('ve borradores', await count('select * from documents'), 2);
  check('storage: puede subir', (await db.query(`select can_write_document_object('${id.P1}/${id.D1}/f.pdf') v`)).rows[0].v, true);
  check('ve la nota interna de revisión', await count('select * from project_updates where not client_visible'), 1);
  await throws('no puede revisar como cliente', `select submit_document_review('${id.D2}','aprobado',null)`);
  check('no puede editar proyecto (0 filas)', (await db.query(`update projects set name='x' where id='${id.P1}'`)).affectedRows ?? 0, 0);
});

await as(id.P, async () => {
  console.log('\n— PM (P)');
  check('ve proyectos (los suyos)', await count('select * from projects'), 1);
  check('ve leads', await count('select * from leads'), 1);
  check('ve montos', await count('select * from project_financials'), 1);
  const r = await db.query(`select progress from projects_progress('${id.P1}')`);
  check('progreso P1 = (100 + 50)/2', r.rows[0].progress, 75);
});

await as(id.A, async () => {
  console.log('\n— Admin (A)');
  check('ve todos los proyectos', await count('select * from projects'), 2);
  check('ve todos los perfiles', await count('select * from profiles'), 5);
});

console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
