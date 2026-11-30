export type WorkspaceTab = 'auth' | 'routes' | 'brief';

export interface BookItem {
  id: number;
  title: string;
  author: string;
  isbn: string;
  category: string;
  price: number;
  stock: number;
  published_year: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface JwtClaims {
  sub: string;
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthSession {
  token: string;
  user: {
    id: number;
    email: string;
    full_name: string;
    role: 'reader' | 'admin';
  };
  claims: JwtClaims;
}

export interface AuthStatus {
  has_admin: boolean;
  env_admin_passcode_configured: boolean;
}

export interface UserDirectoryItem {
  id: number;
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
  is_active: number;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  status_code: number;
  detail: string;
  created_at: string;
}

export interface DbColumnMeta {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

export interface DbTableMeta {
  name: string;
  sql: string;
  row_count: number;
  columns: DbColumnMeta[];
}

export interface DbSchemaSnapshot {
  db_path: string;
  tables: DbTableMeta[];
}

export interface BackgroundJobItem {
  id: string;
  job_type: 'catalog_csv_export' | 'isbn_integrity_audit' | 'inventory_restock_sync';
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  triggered_by: string;
  summary: string;
  logs: string[];
  artifact_filename: string | null;
  has_artifact: boolean;
  created_at: string;
  completed_at: string | null;
}

export interface MilestoneCheckItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface MilestoneVerification {
  task_id: number;
  verified: boolean;
  last_checked_at: string | null;
  checks: MilestoneCheckItem[];
}
