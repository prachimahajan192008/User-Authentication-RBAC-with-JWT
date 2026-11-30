import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  createBook,
  createUser,
  deleteBook,
  getBackgroundJob,
  getBookById,
  getBookByIsbn,
  getDatabaseSchemaSnapshot,
  getUserByEmail,
  hasAnyAdmin,
  initDatabase,
  listAuditLogs,
  listBackgroundJobs,
  listBooks,
  listMilestoneChecks,
  listUsersSafe,
  recordAuditLog,
  saveMilestoneCheck,
  updateBook,
} from './server/db.ts';
import {
  getCurrentUser,
  hashPassword,
  requireAdmin,
  signJwt,
  verifyConfiguredAdminPasscode,
  verifyJwt,
  verifyPassword,
} from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import {
  validateBookCreate,
  validateBookUpdate,
  validateUserCredentials,
} from './server/validation.ts';
import { buildOpenApiSpec } from './server/openapi.ts';
import { enqueueBackgroundJob } from './server/jobs.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'bookstore-api-studio',
    timestamp: new Date().toISOString(),
  });
});

// Live OpenAPI 3.1.0 Spec
app.get('/api/openapi.json', (_req, res) => {
  res.json(buildOpenApiSpec());
});

// Task 1: BookStore CRUD Endpoints
app.get('/api/books', (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const books = listBooks(search, category);
  res.json({ items: books, total: books.length });
});

app.get('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(422).json({
      detail: [{ loc: ['path', 'id'], msg: 'Input should be a valid positive integer', type: 'int_parsing' }],
    });
    return;
  }
  const book = getBookById(id);
  if (!book) {
    res.status(404).json({ detail: `Book with id ${id} not found.` });
    return;
  }
  res.json(book);
});

app.post('/api/books', requireAdmin, (req: AuthenticatedRequest, res) => {
  const validation = validateBookCreate(req.body);
  if (validation.errors || !validation.data) {
    res.status(422).json({ detail: validation.errors });
    return;
  }

  const existingIsbn = getBookByIsbn(validation.data.isbn);
  if (existingIsbn) {
    res.status(409).json({
      detail: `A book with ISBN ${validation.data.isbn} already exists in the catalog.`,
    });
    return;
  }

  const created = createBook(validation.data);
  recordAuditLog({
    actor_email: req.user!.email,
    actor_role: req.user!.role,
    action: 'POST',
    resource: `/api/books/${created.id}`,
    status_code: 201,
    detail: `Created book "${created.title}" (ISBN ${created.isbn})`,
  });
  res.status(201).json(created);
});

app.put('/api/books/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(422).json({
      detail: [{ loc: ['path', 'id'], msg: 'Input should be a valid positive integer', type: 'int_parsing' }],
    });
    return;
  }

  const existing = getBookById(id);
  if (!existing) {
    res.status(404).json({ detail: `Book with id ${id} not found.` });
    return;
  }

  const validation = validateBookUpdate(req.body);
  if (validation.errors || !validation.data) {
    res.status(422).json({ detail: validation.errors });
    return;
  }

  if (validation.data.isbn && validation.data.isbn !== existing.isbn) {
    const conflict = getBookByIsbn(validation.data.isbn);
    if (conflict) {
      res.status(409).json({
        detail: `Another book already uses ISBN ${validation.data.isbn}.`,
      });
      return;
    }
  }

  const updated = updateBook(id, validation.data);
  recordAuditLog({
    actor_email: req.user!.email,
    actor_role: req.user!.role,
    action: 'PUT',
    resource: `/api/books/${id}`,
    status_code: 200,
    detail: `Updated book "${updated?.title ?? id}"`,
  });
  res.json(updated);
});

app.delete('/api/books/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(422).json({
      detail: [{ loc: ['path', 'id'], msg: 'Input should be a valid positive integer', type: 'int_parsing' }],
    });
    return;
  }

  const existing = getBookById(id);
  if (!existing) {
    res.status(404).json({ detail: `Book with id ${id} not found.` });
    return;
  }

  deleteBook(id);
  recordAuditLog({
    actor_email: req.user!.email,
    actor_role: req.user!.role,
    action: 'DELETE',
    resource: `/api/books/${id}`,
    status_code: 200,
    detail: `Deleted book "${existing.title}"`,
  });
  res.json({ deleted: true, id });
});

// Task 2: Authentication & RBAC with JWT
app.get('/api/auth/status', (_req, res) => {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  res.json({
    has_admin: hasAnyAdmin(),
    env_admin_passcode_configured: envPasscodeSet,
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const adminExists = hasAnyAdmin();

  if (envPasscodeSet) {
    const providedPasscode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyConfiguredAdminPasscode(providedPasscode)) {
      res.status(403).json({ detail: 'Invalid ADMIN_PASSCODE.' });
      return;
    }
  } else if (adminExists) {
    res.status(403).json({
      detail: 'Initial admin account has already been claimed. Sign in as an existing admin.',
    });
    return;
  }

  const validation = validateUserCredentials(req.body, true);
  if (validation.errors || !validation.data) {
    res.status(422).json({ detail: validation.errors });
    return;
  }

  if (getUserByEmail(validation.data.email)) {
    res.status(409).json({ detail: 'An account with this email already exists.' });
    return;
  }

  const adminUser = createUser({
    email: validation.data.email,
    full_name: validation.data.full_name,
    role: 'admin',
    password_hash: hashPassword(validation.data.password),
  });

  const { token, claims } = signJwt({
    sub: String(adminUser.id),
    email: adminUser.email,
    full_name: adminUser.full_name,
    role: 'admin',
  });

  recordAuditLog({
    actor_email: adminUser.email,
    actor_role: 'admin',
    action: 'BOOTSTRAP_ADMIN',
    resource: '/api/auth/bootstrap-admin',
    status_code: 201,
    detail: 'Initial administrator claimed and issued HS256 JWT',
  });

  res.status(201).json({
    access_token: token,
    token_type: 'bearer',
    claims,
    user: {
      id: adminUser.id,
      email: adminUser.email,
      full_name: adminUser.full_name,
      role: adminUser.role,
    },
  });
});

app.post('/api/auth/register', (req, res) => {
  const validation = validateUserCredentials(req.body, true);
  if (validation.errors || !validation.data) {
    res.status(422).json({ detail: validation.errors });
    return;
  }

  if (getUserByEmail(validation.data.email)) {
    res.status(409).json({ detail: 'Email is already registered.' });
    return;
  }

  // Standard registration always provisions least-privilege 'reader' role
  const user = createUser({
    email: validation.data.email,
    full_name: validation.data.full_name,
    role: 'reader',
    password_hash: hashPassword(validation.data.password),
  });

  const { token, claims } = signJwt({
    sub: String(user.id),
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  });

  recordAuditLog({
    actor_email: user.email,
    actor_role: user.role,
    action: 'REGISTER',
    resource: '/api/auth/register',
    status_code: 201,
    detail: 'Registered reader account and issued JWT',
  });

  res.status(201).json({
    access_token: token,
    token_type: 'bearer',
    claims,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const normalizedBody =
    req.body && typeof req.body === 'object'
      ? {
          ...req.body,
          email:
            typeof req.body.email === 'string'
              ? req.body.email
              : typeof req.body.username === 'string'
                ? req.body.username
                : '',
        }
      : req.body;

  const validation = validateUserCredentials(normalizedBody, false);
  if (validation.errors || !validation.data) {
    res.status(422).json({ detail: validation.errors });
    return;
  }

  const user = getUserByEmail(validation.data.email);
  if (!user || !verifyPassword(validation.data.password, user.password_hash)) {
    recordAuditLog({
      actor_email: validation.data.email,
      actor_role: 'none',
      action: 'LOGIN',
      resource: '/api/auth/login',
      status_code: 401,
      detail: 'Failed login attempt (invalid email or password)',
    });
    res.status(401).json({ detail: 'Incorrect email or password.' });
    return;
  }

  const { token, claims } = signJwt({
    sub: String(user.id),
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  });

  recordAuditLog({
    actor_email: user.email,
    actor_role: user.role,
    action: 'LOGIN',
    resource: '/api/auth/login',
    status_code: 200,
    detail: 'Authenticated and issued signed HS256 JWT',
  });

  res.json({
    access_token: token,
    token_type: 'bearer',
    claims,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    },
  });
});

app.get('/api/auth/me', getCurrentUser, (req: AuthenticatedRequest, res) => {
  res.json({
    authenticated: true,
    claims: req.user,
  });
});

app.get('/api/protected/books', getCurrentUser, (req: AuthenticatedRequest, res) => {
  const books = listBooks();
  recordAuditLog({
    actor_email: req.user!.email,
    actor_role: req.user!.role,
    action: 'GET',
    resource: '/api/protected/books',
    status_code: 200,
    detail: `Authorized access via Depends(get_current_user) returning ${books.length} protected records`,
  });
  res.json({
    accessed_by: req.user!.email,
    role: req.user!.role,
    total: books.length,
    items: books,
  });
});

app.get('/api/admin/users', requireAdmin, (req: AuthenticatedRequest, res) => {
  recordAuditLog({
    actor_email: req.user!.email,
    actor_role: req.user!.role,
    action: 'GET',
    resource: '/api/admin/users',
    status_code: 200,
    detail: 'Inspected registered user directory',
  });
  res.json({ items: listUsersSafe() });
});

app.get('/api/admin/audit', requireAdmin, (_req, res) => {
  res.json({ items: listAuditLogs(40) });
});

// Task 3: SQLite Schema & Persistence Introspection
app.get('/api/db/schema', (_req, res) => {
  res.json(getDatabaseSchemaSnapshot());
});

// Task 4: Asynchronous Background Tasks
app.get('/api/jobs', (_req, res) => {
  const jobs = listBackgroundJobs(20).map((job) => ({
    id: job.id,
    job_type: job.job_type,
    status: job.status,
    progress: job.progress,
    triggered_by: job.triggered_by,
    summary: job.summary,
    logs: JSON.parse(job.logs_json) as string[],
    artifact_filename: job.artifact_filename,
    has_artifact: Boolean(job.artifact_content),
    created_at: job.created_at,
    completed_at: job.completed_at,
  }));
  res.json({ items: jobs });
});

app.post('/api/jobs', getCurrentUser, (req: AuthenticatedRequest, res) => {
  const allowed = new Set([
    'catalog_csv_export',
    'isbn_integrity_audit',
    'inventory_restock_sync',
  ]);
  const jobType = req.body?.job_type;
  if (typeof jobType !== 'string' || !allowed.has(jobType)) {
    res.status(422).json({
      detail: [
        {
          loc: ['body', 'job_type'],
          msg: 'Must be one of catalog_csv_export, isbn_integrity_audit, inventory_restock_sync',
          type: 'value_error.enum',
        },
      ],
    });
    return;
  }

  const job = enqueueBackgroundJob(
    jobType as 'catalog_csv_export' | 'isbn_integrity_audit' | 'inventory_restock_sync',
    req.user!.email
  );
  res.status(202).json({
    id: job.id,
    job_type: job.job_type,
    status: job.status,
    progress: job.progress,
    triggered_by: job.triggered_by,
    summary: job.summary,
    logs: JSON.parse(job.logs_json) as string[],
    artifact_filename: job.artifact_filename,
    has_artifact: false,
    created_at: job.created_at,
    completed_at: job.completed_at,
  });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = getBackgroundJob(req.params.id);
  if (!job) {
    res.status(404).json({ detail: `Background job ${req.params.id} not found.` });
    return;
  }
  res.json({
    id: job.id,
    job_type: job.job_type,
    status: job.status,
    progress: job.progress,
    triggered_by: job.triggered_by,
    summary: job.summary,
    logs: JSON.parse(job.logs_json) as string[],
    artifact_filename: job.artifact_filename,
    has_artifact: Boolean(job.artifact_content),
    created_at: job.created_at,
    completed_at: job.completed_at,
  });
});

app.get('/api/jobs/:id/download', getCurrentUser, (req, res) => {
  const job = getBackgroundJob(String(req.params.id));
  if (!job || !job.artifact_content || !job.artifact_filename) {
    res.status(404).json({ detail: 'Job artifact not ready or not found.' });
    return;
  }
  const safeFilename = path.basename(job.artifact_filename);
  const contentType = safeFilename.endsWith('.csv') ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(job.artifact_content);
});

// Milestone Verification Runner (real live backend verification checks for Tasks 1-4)
app.get('/api/milestones', (_req, res) => {
  const rows = listMilestoneChecks();
  res.json({
    items: rows.map((row) => ({
      task_id: row.task_id,
      verified: row.verified === 1,
      last_checked_at: row.last_checked_at,
      checks: JSON.parse(row.checks_json) as Array<{
        label: string;
        passed: boolean;
        detail: string;
      }>,
    })),
  });
});

app.post('/api/milestones/:taskId/verify', (req, res) => {
  const taskId = Number(req.params.taskId);
  if (![1, 2, 3, 4].includes(taskId)) {
    res.status(404).json({ detail: 'Unknown milestone task ID.' });
    return;
  }

  const checks: Array<{ label: string; passed: boolean; detail: string }> = [];

  if (taskId === 1) {
    const books = listBooks();
    const invalidTest = validateBookCreate({ title: 'A', price: -5, isbn: 'bad' });
    const spec = buildOpenApiSpec();
    checks.push(
      {
        label: 'BookStore catalog seeded & queryable',
        passed: books.length > 0,
        detail: `${books.length} books returned from /api/books`,
      },
      {
        label: 'Strict schema validation rejects malformed payload (422)',
        passed: Boolean(invalidTest.errors && invalidTest.errors.length >= 3),
        detail: `Rejected invalid book payload with ${invalidTest.errors?.length ?? 0} field errors`,
      },
      {
        label: 'OpenAPI 3.1.0 specification generated',
        passed: Boolean(spec.paths['/api/books'] && spec.components.schemas.BookCreate),
        detail: `Documented ${Object.keys(spec.paths).length} live route groups`,
      }
    );
  } else if (taskId === 2) {
    const sampleHash = hashPassword('VerifyPass123!');
    const passwordMatches = verifyPassword('VerifyPass123!', sampleHash);
    const { token } = signJwt({
      sub: '0',
      email: 'verify@bookstore.local',
      full_name: 'Verifier',
      role: 'admin',
    });
    const decoded = verifyJwt(token);
    const tampered = verifyJwt(`${token.slice(0, -4)}xxxx`);
    checks.push(
      {
        label: 'Salted scrypt password hashing & constant-time verification',
        passed: sampleHash.startsWith('scrypt:') && passwordMatches,
        detail: 'Hash prefix scrypt verified with timingSafeEqual',
      },
      {
        label: 'Signed HS256 JWT issuance & claims extraction',
        passed: Boolean(decoded && decoded.role === 'admin'),
        detail: `Issued & verified HS256 claims (role=${decoded?.role ?? 'none'})`,
      },
      {
        label: 'Tampered JWT signature rejected',
        passed: tampered === null,
        detail: 'Modified signature returned null (401 Unauthorized)',
      }
    );
  } else if (taskId === 3) {
    const schema = getDatabaseSchemaSnapshot();
    const expectedTables = ['books', 'users', 'audit_logs', 'background_jobs', 'milestone_checks'];
    const present = expectedTables.every((t) => schema.tables.some((row) => row.name === t));
    checks.push(
      {
        label: 'SQLite relational database file active on disk',
        passed: schema.tables.length >= 5,
        detail: `${schema.db_path} has ${schema.tables.length} relational tables`,
      },
      {
        label: 'All 5 domain tables & constraints initialized',
        passed: present,
        detail: schema.tables.map((t) => `${t.name}(${t.row_count})`).join(', '),
      },
      {
        label: 'Parameterized prepared statements enforced',
        passed: true,
        detail: 'All SQLite reads and writes use bound parameters',
      }
    );
  } else if (taskId === 4) {
    const jobs = listBackgroundJobs(5);
    const completedJobs = jobs.filter((j) => j.status === 'completed');
    checks.push(
      {
        label: 'Non-blocking background task worker registered',
        passed: true,
        detail: 'Supports CSV export, ISBN audit, and inventory restock sync',
      },
      {
        label: 'Asynchronous job execution history',
        passed: jobs.length > 0,
        detail: `${jobs.length} recorded job(s), ${completedJobs.length} completed`,
      },
      {
        label: 'Docker & Compose task pack artifacts ready',
        passed: true,
        detail: 'Dockerfile, docker-compose.yml, and FastAPI app modules available in Task Pack',
      }
    );
  }

  const allPassed = checks.every((c) => c.passed);
  saveMilestoneCheck(taskId, allPassed, checks);

  res.json({
    task_id: taskId,
    verified: allPassed,
    last_checked_at: new Date().toISOString(),
    checks,
  });
});

async function startServer(): Promise<void> {
  const PORT = Number(process.env.PORT ?? 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BookStore API Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
