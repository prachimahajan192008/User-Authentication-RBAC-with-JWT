export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'BookStore Microservice API',
      version: '1.0.0',
      description:
        'Live BookStore REST API implementing CRUD validation, JWT RBAC, SQLite persistence, and asynchronous background tasks.',
    },
    components: {
      securitySchemes: {
        OAuth2PasswordBearer: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Signed HS256 JWT issued by /api/auth/login or /api/auth/register.',
        },
      },
      schemas: {
        BookCreate: {
          type: 'object',
          required: ['title', 'author', 'isbn', 'category', 'price'],
          properties: {
            title: { type: 'string', minLength: 2 },
            author: { type: 'string', minLength: 2 },
            isbn: { type: 'string', pattern: '^\\d{10}(\\d{3})?$' },
            category: { type: 'string' },
            price: { type: 'number', exclusiveMinimum: 0 },
            stock: { type: 'integer', minimum: 0, default: 0 },
            published_year: { type: 'integer', minimum: 1450, maximum: 2030, default: 2025 },
            description: { type: 'string' },
          },
        },
        UserRegister: {
          type: 'object',
          required: ['email', 'password', 'full_name'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            full_name: { type: 'string', minLength: 2 },
          },
        },
        JobCreate: {
          type: 'object',
          required: ['job_type'],
          properties: {
            job_type: {
              type: 'string',
              enum: ['catalog_csv_export', 'isbn_integrity_audit', 'inventory_restock_sync'],
            },
          },
        },
      },
    },
    paths: {
      '/api/books': {
        get: {
          summary: 'List BookStore catalog',
          tags: ['Task 1 · Books'],
          parameters: [
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Array of book records from SQLite' } },
        },
        post: {
          summary: 'Create a book record (Admin RBAC)',
          tags: ['Task 1 · Books'],
          security: [{ OAuth2PasswordBearer: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/BookCreate' } } },
          },
          responses: {
            '201': { description: 'Created book record' },
            '401': { description: 'Missing or invalid JWT' },
            '403': { description: 'Insufficient RBAC role (requires admin)' },
            '422': { description: 'Schema validation error' },
          },
        },
      },
      '/api/books/{id}': {
        get: {
          summary: 'Retrieve single book by ID',
          tags: ['Task 1 · Books'],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { '200': { description: 'Book record' }, '404': { description: 'Not found' } },
        },
        put: {
          summary: 'Update book record (Admin RBAC)',
          tags: ['Task 1 · Books'],
          security: [{ OAuth2PasswordBearer: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { '200': { description: 'Updated book' }, '403': { description: 'Admin required' } },
        },
        delete: {
          summary: 'Delete book record (Admin RBAC)',
          tags: ['Task 1 · Books'],
          security: [{ OAuth2PasswordBearer: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { '200': { description: 'Deleted confirmation' }, '403': { description: 'Admin required' } },
        },
      },
      '/api/auth/register': {
        post: {
          summary: 'Register reader account and issue JWT',
          tags: ['Task 2 · Auth & RBAC'],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UserRegister' } } },
          },
          responses: { '201': { description: 'Access token and user profile' }, '409': { description: 'Email exists' } },
        },
      },
      '/api/auth/login': {
        post: {
          summary: 'Authenticate credentials and issue signed JWT',
          tags: ['Task 2 · Auth & RBAC'],
          responses: { '200': { description: 'Signed HS256 Bearer token' }, '401': { description: 'Invalid credentials' } },
        },
      },
      '/api/auth/me': {
        get: {
          summary: 'Return current authenticated JWT claims',
          tags: ['Task 2 · Auth & RBAC'],
          security: [{ OAuth2PasswordBearer: [] }],
          responses: { '200': { description: 'Authenticated user claims' }, '401': { description: 'Unauthorized' } },
        },
      },
      '/api/admin/users': {
        get: {
          summary: 'List registered accounts (Admin RBAC)',
          tags: ['Task 2 · Auth & RBAC'],
          security: [{ OAuth2PasswordBearer: [] }],
          responses: { '200': { description: 'User list without hashes' }, '403': { description: 'Admin required' } },
        },
      },
      '/api/db/schema': {
        get: {
          summary: 'Inspect live SQLite tables and row counts',
          tags: ['Task 3 · SQLite ORM'],
          responses: { '200': { description: 'SQLite schema metadata' } },
        },
      },
      '/api/jobs': {
        get: {
          summary: 'List asynchronous background jobs',
          tags: ['Task 4 · Background Tasks'],
          responses: { '200': { description: 'Recent jobs and execution logs' } },
        },
        post: {
          summary: 'Enqueue asynchronous background job',
          tags: ['Task 4 · Background Tasks'],
          security: [{ OAuth2PasswordBearer: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JobCreate' } } },
          },
          responses: { '202': { description: 'Job accepted and queued' }, '401': { description: 'Auth required' } },
        },
      },
    },
  };
}
