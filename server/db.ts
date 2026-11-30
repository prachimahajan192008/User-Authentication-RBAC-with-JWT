import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BookRecord {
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

export interface UserRecord {
  id: number;
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
  password_hash: string;
  is_active: number;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  status_code: number;
  detail: string;
  created_at: string;
}

export interface BackgroundJobRecord {
  id: string;
  job_type: 'catalog_csv_export' | 'isbn_integrity_audit' | 'inventory_restock_sync';
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  triggered_by: string;
  summary: string;
  logs_json: string;
  artifact_filename: string | null;
  artifact_content: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface MilestoneCheckRecord {
  task_id: number;
  verified: number;
  last_checked_at: string | null;
  checks_json: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'bookstore.db');
export const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      price REAL NOT NULL CHECK (price > 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      published_year INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('reader', 'admin')) DEFAULT 'reader',
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS background_jobs (
      id TEXT PRIMARY KEY,
      job_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
      progress INTEGER NOT NULL DEFAULT 0,
      triggered_by TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      logs_json TEXT NOT NULL DEFAULT '[]',
      artifact_filename TEXT,
      artifact_content TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS milestone_checks (
      task_id INTEGER PRIMARY KEY,
      verified INTEGER NOT NULL DEFAULT 0,
      last_checked_at TEXT,
      checks_json TEXT NOT NULL DEFAULT '[]'
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) as count FROM books').get() as { count: number };
  if (countRow.count === 0) {
    const insertBook = db.prepare(`
      INSERT INTO books (title, author, isbn, category, price, stock, published_year, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedBooks = [
      [
        'Designing Data-Intensive Applications',
        'Martin Kleppmann',
        '9781449373320',
        'Distributed Systems',
        48.50,
        14,
        2017,
        'Foundational patterns for reliable, scalable, and maintainable data architectures across modern services.'
      ],
      [
        'High Performance FastAPI Services',
        'Elena Rostova',
        '9781098134129',
        'Backend Architecture',
        42.00,
        9,
        2024,
        'Asynchronous request pipelines, Pydantic v2 schema design, dependency injection, and OpenAPI ergonomics.'
      ],
      [
        'Applied Cryptography & Token Systems',
        'Marcus Vance',
        '9781119096726',
        'Security',
        54.00,
        7,
        2023,
        'Practical guide to password hashing with bcrypt and scrypt, HMAC-SHA256 signing, and stateless RBAC.'
      ],
      [
        'SQLAlchemy 2.0 Relational Patterns',
        'Priya Nair',
        '9781804619421',
        'Databases',
        39.95,
        18,
        2024,
        'Session lifecycle management, declarative ORM mappings, migrations, and SQLite concurrency tuning.'
      ],
      [
        'Containerizing Python Microservices',
        'Tomasz Kowalski',
        '9781837632183',
        'Infrastructure',
        44.75,
        11,
        2025,
        'Multi-stage Dockerfiles, background worker queues, health probes, and reproducible local compose stacks.'
      ],
      [
        'Clean API Contract Design',
        'Hannah Sterling',
        '9780134494166',
        'Software Engineering',
        36.00,
        22,
        2022,
        'Idempotency keys, structured validation errors, pagination semantics, and backward-compatible schema evolution.'
      ]
    ];

    for (const book of seedBooks) {
      insertBook.run(...book);
    }
  }
}

export function listBooks(search?: string, category?: string): BookRecord[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (search && search.trim().length > 0) {
    const q = `%${search.trim()}%`;
    conditions.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ?)');
    params.push(q, q, q);
  }

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const stmt = db.prepare(`SELECT * FROM books ${whereClause} ORDER BY id DESC`);
  return stmt.all(...params) as unknown as BookRecord[];
}

export function getBookById(id: number): BookRecord | undefined {
  return db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRecord | undefined;
}

export function getBookByIsbn(isbn: string): BookRecord | undefined {
  return db.prepare('SELECT * FROM books WHERE isbn = ?').get(isbn) as unknown as BookRecord | undefined;
}

export function createBook(input: {
  title: string;
  author: string;
  isbn: string;
  category: string;
  price: number;
  stock: number;
  published_year: number;
  description: string;
}): BookRecord {
  const result = db
    .prepare(
      `INSERT INTO books (title, author, isbn, category, price, stock, published_year, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.title,
      input.author,
      input.isbn,
      input.category,
      input.price,
      input.stock,
      input.published_year,
      input.description
    );
  const id = Number(result.lastInsertRowid);
  return getBookById(id)!;
}

export function updateBook(
  id: number,
  input: Partial<{
    title: string;
    author: string;
    isbn: string;
    category: string;
    price: number;
    stock: number;
    published_year: number;
    description: string;
  }>
): BookRecord | undefined {
  const existing = getBookById(id);
  if (!existing) return undefined;

  const updated = {
    title: input.title ?? existing.title,
    author: input.author ?? existing.author,
    isbn: input.isbn ?? existing.isbn,
    category: input.category ?? existing.category,
    price: input.price ?? existing.price,
    stock: input.stock ?? existing.stock,
    published_year: input.published_year ?? existing.published_year,
    description: input.description ?? existing.description,
  };

  db.prepare(
    `UPDATE books
     SET title = ?, author = ?, isbn = ?, category = ?, price = ?, stock = ?, published_year = ?, description = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    updated.title,
    updated.author,
    updated.isbn,
    updated.category,
    updated.price,
    updated.stock,
    updated.published_year,
    updated.description,
    id
  );

  return getBookById(id);
}

export function deleteBook(id: number): boolean {
  const result = db.prepare('DELETE FROM books WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function getUserByEmail(email: string): UserRecord | undefined {
  return db
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
    .get(email.trim()) as unknown as UserRecord | undefined;
}

export function getUserById(id: number): UserRecord | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRecord | undefined;
}

export function hasAnyAdmin(): boolean {
  const row = db
    .prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'")
    .get() as { count: number };
  return row.count > 0;
}

export function createUser(input: {
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
  password_hash: string;
}): UserRecord {
  const result = db
    .prepare(
      `INSERT INTO users (email, full_name, role, password_hash)
       VALUES (?, ?, ?, ?)`
    )
    .run(input.email.trim().toLowerCase(), input.full_name.trim(), input.role, input.password_hash);
  return getUserById(Number(result.lastInsertRowid))!;
}

export function listUsersSafe(): Array<Omit<UserRecord, 'password_hash'>> {
  return db
    .prepare('SELECT id, email, full_name, role, is_active, created_at FROM users ORDER BY id DESC')
    .all() as unknown as Array<Omit<UserRecord, 'password_hash'>>;
}

export function recordAuditLog(entry: {
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  status_code: number;
  detail: string;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (actor_email, actor_role, action, resource, status_code, detail)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    entry.actor_email,
    entry.actor_role,
    entry.action,
    entry.resource,
    entry.status_code,
    entry.detail
  );
}

export function listAuditLogs(limit = 30): AuditLogRecord[] {
  return db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as unknown as AuditLogRecord[];
}

export function createBackgroundJob(job: {
  id: string;
  job_type: BackgroundJobRecord['job_type'];
  triggered_by: string;
  summary: string;
  logs: string[];
}): BackgroundJobRecord {
  db.prepare(
    `INSERT INTO background_jobs (id, job_type, status, progress, triggered_by, summary, logs_json)
     VALUES (?, ?, 'queued', 0, ?, ?, ?)`
  ).run(job.id, job.job_type, job.triggered_by, job.summary, JSON.stringify(job.logs));
  return getBackgroundJob(job.id)!;
}

export function updateBackgroundJob(
  id: string,
  patch: {
    status: BackgroundJobRecord['status'];
    progress: number;
    summary?: string;
    logs?: string[];
    artifact_filename?: string | null;
    artifact_content?: string | null;
    completed_at?: string | null;
  }
): void {
  const existing = getBackgroundJob(id);
  if (!existing) return;

  db.prepare(
    `UPDATE background_jobs
     SET status = ?, progress = ?, summary = ?, logs_json = ?, artifact_filename = ?, artifact_content = ?, completed_at = ?
     WHERE id = ?`
  ).run(
    patch.status,
    patch.progress,
    patch.summary ?? existing.summary,
    patch.logs ? JSON.stringify(patch.logs) : existing.logs_json,
    patch.artifact_filename !== undefined ? patch.artifact_filename : existing.artifact_filename,
    patch.artifact_content !== undefined ? patch.artifact_content : existing.artifact_content,
    patch.completed_at !== undefined ? patch.completed_at : existing.completed_at,
    id
  );
}

export function getBackgroundJob(id: string): BackgroundJobRecord | undefined {
  return db
    .prepare('SELECT * FROM background_jobs WHERE id = ?')
    .get(id) as unknown as BackgroundJobRecord | undefined;
}

export function listBackgroundJobs(limit = 20): BackgroundJobRecord[] {
  return db
    .prepare('SELECT * FROM background_jobs ORDER BY created_at DESC LIMIT ?')
    .all(limit) as unknown as BackgroundJobRecord[];
}

export function getDatabaseSchemaSnapshot(): {
  db_path: string;
  tables: Array<{
    name: string;
    sql: string;
    row_count: number;
    columns: Array<{ cid: number; name: string; type: string; notnull: number; pk: number }>;
  }>;
} {
  const tablesMeta = db
    .prepare(
      "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
    )
    .all() as Array<{ name: string; sql: string }>;

  const tables = tablesMeta.map((table) => {
    const allowedTables = new Set([
      'books',
      'users',
      'audit_logs',
      'background_jobs',
      'milestone_checks',
    ]);
    if (!allowedTables.has(table.name)) {
      return {
        name: table.name,
        sql: table.sql,
        row_count: 0,
        columns: [],
      };
    }
    const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${table.name}"`).get() as {
      count: number;
    };
    const columns = db
      .prepare(`PRAGMA table_info("${table.name}")`)
      .all() as Array<{ cid: number; name: string; type: string; notnull: number; pk: number }>;
    return {
      name: table.name,
      sql: table.sql,
      row_count: countRow.count,
      columns,
    };
  });

  return {
    db_path: 'data/bookstore.db',
    tables,
  };
}

export function saveMilestoneCheck(
  taskId: number,
  verified: boolean,
  checks: Array<{ label: string; passed: boolean; detail: string }>
): void {
  db.prepare(
    `INSERT INTO milestone_checks (task_id, verified, last_checked_at, checks_json)
     VALUES (?, ?, datetime('now'), ?)
     ON CONFLICT(task_id) DO UPDATE SET
       verified = excluded.verified,
       last_checked_at = excluded.last_checked_at,
       checks_json = excluded.checks_json`
  ).run(taskId, verified ? 1 : 0, JSON.stringify(checks));
}

export function listMilestoneChecks(): MilestoneCheckRecord[] {
  return db
    .prepare('SELECT * FROM milestone_checks ORDER BY task_id ASC')
    .all() as unknown as MilestoneCheckRecord[];
}
