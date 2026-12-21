-- Permisos de tabla para los roles de Supabase.
--
-- Los proyectos nuevos de Supabase ya no conceden permisos automáticamente
-- sobre las tablas que se crean en `public`. Sin estos GRANT, tanto la app
-- (rol `authenticated`) como la clave de servidor (`service_role`) reciben
-- "permission denied" (42501), aunque las políticas RLS sean correctas.
--
-- Esto solo abre la puerta a nivel de tabla: lo que cada usuario ve y edita
-- lo siguen decidiendo las políticas RLS de 0001_init.sql.
-- `anon` (visitante sin sesión) no recibe acceso a ninguna tabla.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on all functions in schema public to authenticated, service_role;

-- Tablas, secuencias y funciones que se creen en migraciones futuras.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to authenticated, service_role;
