export type Role = 'admin' | 'pm' | 'collaborator' | 'client';

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  client_id: string | null;
  active: boolean;
  created_at: string;
};

export type Client = {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
};

export type Lead = {
  id: string;
  company: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  stage: string;
  estimated_value: number | null;
  owner_id: string | null;
  next_action: string | null;
  next_action_at: string | null;
  notes: string | null;
  converted_client_id: string | null;
  created_at: string;
  updated_at: string;
  owner?: { full_name: string | null } | null;
};

export type Project = {
  id: string;
  client_id: string;
  name: string;
  description: string | null;
  status: string;
  pm_id: string | null;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
  client?: { id: string; name: string } | null;
  pm?: { id: string; full_name: string | null; email: string } | null;
};

export type Phase = {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  position: number;
  status: string;
  start_date: string | null;
  due_date: string | null;
  client_visible: boolean;
};

export type Task = {
  id: string;
  project_id: string;
  phase_id: string | null;
  title: string;
  description: string | null;
  assignee_id: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  assignee?: { full_name: string | null } | null;
};

export type DocumentRow = {
  id: string;
  project_id: string;
  phase_id: string | null;
  title: string;
  description: string | null;
  status: string;
  current_version: number;
  client_visible: boolean;
  created_at: string;
  updated_at: string;
};

export type DocumentVersion = {
  id: string;
  document_id: string;
  version: number;
  storage_path: string;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  notes: string | null;
  created_at: string;
  uploader?: { full_name: string | null } | null;
};

export type DocumentReview = {
  id: string;
  document_id: string;
  version: number;
  decision: 'aprobado' | 'cambios_solicitados';
  comment: string | null;
  created_at: string;
  reviewer?: { full_name: string | null; email: string } | null;
};
