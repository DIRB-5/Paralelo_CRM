export type Tone = 'neutral' | 'lime' | 'amber' | 'red' | 'blue';
type Option = { value: string; label: string; tone: Tone };

export const LEAD_STAGES: Option[] = [
  { value: 'nuevo', label: 'Nuevo', tone: 'neutral' },
  { value: 'contactado', label: 'Contactado', tone: 'blue' },
  { value: 'propuesta', label: 'Propuesta enviada', tone: 'amber' },
  { value: 'negociacion', label: 'Negociación', tone: 'amber' },
  { value: 'ganado', label: 'Ganado', tone: 'lime' },
  { value: 'perdido', label: 'Perdido', tone: 'red' },
];

export const ACTIVITY_TYPES: Option[] = [
  { value: 'nota', label: 'Nota', tone: 'neutral' },
  { value: 'llamada', label: 'Llamada', tone: 'blue' },
  { value: 'reunion', label: 'Reunión', tone: 'amber' },
  { value: 'correo', label: 'Correo', tone: 'neutral' },
  { value: 'whatsapp', label: 'WhatsApp', tone: 'lime' },
];

export const PROJECT_STATUS: Option[] = [
  { value: 'planeacion', label: 'Planeación', tone: 'neutral' },
  { value: 'en_curso', label: 'En curso', tone: 'blue' },
  { value: 'en_revision', label: 'En revisión', tone: 'amber' },
  { value: 'pausado', label: 'Pausado', tone: 'red' },
  { value: 'completado', label: 'Completado', tone: 'lime' },
];

export const PHASE_STATUS: Option[] = [
  { value: 'pendiente', label: 'Pendiente', tone: 'neutral' },
  { value: 'en_curso', label: 'En curso', tone: 'blue' },
  { value: 'completada', label: 'Completada', tone: 'lime' },
];

export const TASK_STATUS: Option[] = [
  { value: 'por_hacer', label: 'Por hacer', tone: 'neutral' },
  { value: 'en_progreso', label: 'En progreso', tone: 'blue' },
  { value: 'hecho', label: 'Hecho', tone: 'lime' },
];

export const TASK_PRIORITY: Option[] = [
  { value: 'baja', label: 'Baja', tone: 'neutral' },
  { value: 'media', label: 'Media', tone: 'amber' },
  { value: 'alta', label: 'Alta', tone: 'red' },
];

export const DOC_STATUS: Option[] = [
  { value: 'borrador', label: 'Borrador', tone: 'neutral' },
  { value: 'en_revision', label: 'En revisión', tone: 'amber' },
  { value: 'aprobado', label: 'Aprobado', tone: 'lime' },
  { value: 'cambios_solicitados', label: 'Cambios solicitados', tone: 'red' },
];

export const ROLES: Option[] = [
  { value: 'admin', label: 'Admin', tone: 'lime' },
  { value: 'pm', label: 'Project Manager', tone: 'blue' },
  { value: 'collaborator', label: 'Colaborador', tone: 'neutral' },
  { value: 'client', label: 'Cliente', tone: 'amber' },
];

export const DEFAULT_PHASES = ['Descubrimiento', 'Diseño UX/UI', 'Desarrollo', 'QA y pruebas', 'Lanzamiento'];

export function optionOf(list: Option[], value: string | null | undefined): Option {
  return list.find((o) => o.value === value) ?? { value: value ?? '', label: value ?? '—', tone: 'neutral' };
}
