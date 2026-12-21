# Paralelo Hub

CRM + control de proyectos para el equipo de Paralelo, con portal para clientes.

**Stack:** Next.js 15 (App Router, Server Actions) · Supabase (Postgres, Auth, Storage, RLS) · Tailwind v4 · TypeScript

## Qué incluye

| Módulo | Equipo interno | Cliente |
|---|---|---|
| **CRM** | Pipeline por etapa, valor estimado, siguiente acción, bitácora de seguimiento, convertir a cliente | — |
| **Clientes** | Ficha, proyectos, invitar personas al portal | — |
| **Proyectos** | Fases, tareas por fase, % de avance, bitácora (interna o visible), equipo asignado, presupuesto | Avance, etapas visibles, novedades |
| **Documentos** | Versiones, enviar a revisión, historial de aprobaciones | Vista previa (PDF/imagen), descarga, **aprobar** o **pedir cambios** con comentario |
| **Equipo** | Roles, activar/desactivar, invitar | — |

### Roles

- **Admin:** todo (CRM, montos, equipo, eliminar).
- **PM:** CRM, clientes y los proyectos que lleva o donde está asignado.
- **Colaborador:** solo los proyectos donde está asignado. Sin CRM ni montos.
- **Cliente:** solo proyectos de su empresa. No ve tareas, montos, fases ocultas, borradores ni notas internas.

Los permisos viven en la base de datos (Row Level Security), no solo en la interfaz: aunque alguien manipule la app, Postgres no le entrega datos que no le tocan.

### Cómo se calcula el avance

Promedio de las fases del proyecto. Cada fase vale: **100%** si está completada · **% de tareas hechas** si tiene tareas · **50%** si está en curso sin tareas · **0%** si está pendiente. Se ajusta en la función `projects_progress` del SQL.

### Flujo de un entregable

1. El equipo crea el documento y sube la v1 → queda en **Borrador** (el cliente no lo ve).
2. «Enviar a revisión del cliente» → pasa a **En revisión** y aparece en el portal con aviso en la bitácora.
3. El cliente **aprueba** o **pide cambios** (comentario obligatorio). Queda registrado quién, cuándo y qué versión.
4. Si hay cambios: se sube la v2 y se vuelve a enviar.

---

## Puesta en marcha

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → pega y ejecuta completo `supabase/migrations/0001_init.sql`, y después `supabase/migrations/0002_grants.sql` (permisos de tabla; sin él la app recibe "permission denied").
3. **Authentication → Sign In / Providers → Email:** desactiva *Allow new users to sign up*. Solo se entra por invitación.
4. **Authentication → URL Configuration:**
   - *Site URL:* la URL de la app (ej. `https://hub.studioparalelo.com.mx`, o `http://localhost:3000` en local).
   - *Redirect URLs:* agrega `https://TU-DOMINIO/auth/confirm` y `http://localhost:3000/auth/confirm`.
5. **Authentication → Emails (templates).** Cambia el enlace de estas dos plantillas (y tradúcelas al español):
   - **Invite user:**
     ```html
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password">Aceptar invitación</a>
     ```
   - **Reset password:**
     ```html
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/set-password">Crear nueva contraseña</a>
     ```
6. **Recomendado para producción:** configura SMTP propio (Resend, SendGrid…) en *Authentication → SMTP*. El SMTP de Supabase tiene límite de pocos correos por hora.

### 2. Primer admin

1. *Authentication → Users → Invite user* con tu correo. Acepta la invitación y crea tu contraseña.
2. En el SQL Editor:
   ```sql
   update profiles set role = 'admin', full_name = 'Dominic Ramírez' where email = 'tu@correo.com';
   ```
   A partir de aquí, al resto del equipo y a los clientes los invitas desde la app.

### 3. App en local

```bash
cp .env.example .env.local   # llena las 4 variables (Supabase → Project Settings → API)
npm install
npm run dev                  # http://localhost:3000
```

### 4. Deploy (Vercel)

Importa el repo en Vercel, agrega las mismas 4 variables de entorno (con `NEXT_PUBLIC_SITE_URL` = dominio final) y despliega. Actualiza *Site URL* y *Redirect URLs* en Supabase con ese dominio.

> `SUPABASE_SERVICE_ROLE_KEY` solo se usa en el servidor para enviar invitaciones. Nunca la pongas en una variable `NEXT_PUBLIC_`.

---

## Estructura

```
app/
  (internal)/            Equipo: dashboard, crm, clientes, proyectos, equipo
    proyectos/actions.ts  Server actions de proyectos, fases, tareas y documentos
  portal/                Cliente: proyectos, documentos y revisión
  auth/                  confirm (invitaciones), set-password, signout
  login/
components/              UI compartida (badges, progress, uploader…)
lib/
  supabase/              Clientes server, browser y admin (service role)
  auth.ts                Sesión y guards por rol
  invite.ts              Invitación de usuarios con rol
supabase/
  migrations/0001_init.sql   Esquema, RLS, RPCs y storage
  tests/rls.test.mjs         Pruebas de permisos por rol (Postgres embebido)
```

## Pruebas de permisos

```bash
npm run test:db
```

Levanta un Postgres en memoria, aplica la migración y verifica qué puede ver y hacer cada rol (36 verificaciones). Córrelo cada vez que toques políticas RLS.

## Siguientes pasos sugeridos

- Notificaciones por correo al cliente cuando se envía un documento a revisión, y al PM cuando el cliente responde (Supabase Database Webhooks + Resend).
- Comentarios del cliente en la bitácora del proyecto.
- Tipos generados con `supabase gen types typescript` para tipar las consultas.
- Drag & drop en el pipeline del CRM.
